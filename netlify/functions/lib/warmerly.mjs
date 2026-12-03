// Warmerly API client + hourly snapshot + safety checks (3 Dec 2026).
// Read-only except: pausing/resuming campaigns (emergency stop, holidays) – never texts, never leads' panel status.
import { readJSON, writeJSON, env, uid } from './common.mjs';
import crypto from 'node:crypto';

export const WM = 'https://app.warmerly.com/api/v1';
export const WM_PROJECT = 'a8d219bc-3780-4854-b993-eeac1258eb57';
export const WM_ACCOUNT = '1f0c8d2f-31fc-4bb4-9f71-37c5927ba783';
export const CAMPAIGNS = {
  '6d27b0ae-2788-492b-8a2f-a00f36db76da': { name: 'LV producers – labels', side: 'LV' },
  '11c0a815-203f-4390-bc7a-2a7742c1edc0': { name: 'LV – bez vārda', side: 'LV' },
  'b61b6287-27e4-4292-9ee5-da52aaf7698f': { name: 'US – labels', side: 'EN' },
  'fa9cf352-f985-4dbd-bebc-b90e8b3b0882': { name: 'EU – English', side: 'EN' },
  'bfe0ece0-6879-43a0-a661-9dead184ffa5': { name: 'EN – running businesses', side: 'EN' }
};

export async function wm(path, { method = 'GET', body, raw = false } = {}) {
  const key = env('WARMERLY_API_KEY');
  if (!key) throw new Error('WARMERLY_API_KEY missing');
  const headers = { 'X-Api-Key': key, 'X-Project-Id': WM_PROJECT };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const r = await fetch(WM + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  if (!r.ok) { const e = new Error('Warmerly ' + r.status + ' ' + method + ' ' + path + ': ' + text.slice(0, 200)); e.status = r.status; throw e; }
  if (raw) return text;
  try { return JSON.parse(text); } catch { return text; }
}

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]]));

// Does our own website answer? (catches a suspended / mis-pointed domain)
async function siteUp() {
  try {
    const r = await fetch('https://swiftprimedesign.com/', { redirect: 'manual', signal: AbortSignal.timeout(8000) });
    // must be OUR site on Netlify – a suspended domain shows a registrar page that also answers 200
    const ours = !!(r.headers.get('x-nf-request-id') || /netlify/i.test(r.headers.get('server') || ''));
    return { ok: r.status < 400 && ours, status: r.status, ours };
  } catch (e) { return { ok: false, error: String(e.message || e).slice(0, 120) }; }
}

// Everything the panel, stats worker and Improver need from Warmerly, in one object.
export async function snapshot() {
  const errors = [];
  const safe = async (label, fn) => { try { return await fn(); } catch (e) { errors.push(label + ': ' + (e.message || e)); return null; } };
  const [acc, health, placement, site] = await Promise.all([
    safe('account', () => wm('/accounts/' + WM_ACCOUNT)),
    safe('domain-health', () => wm('/accounts/' + WM_ACCOUNT + '/domain-health')),
    safe('placement', () => wm('/accounts/' + WM_ACCOUNT + '/placement')),
    siteUp()
  ]);
  const a = acc && (acc.account || acc);
  const mailbox = a ? pick(a, ['email', 'status', 'needsReconnect', 'disconnectReason', 'consecutiveFailures', 'lastHealthScore', 'lastSendAt',
    'lastCampaignSendAt', 'campaignSendingPausedAt', 'campaignSendingPauseReason', 'dailyCampaignLimit', 'todayQuota', 'warmupActiveDays',
    'dnsOverallStatus', 'trackingDomainVerified', 'spamPlacementScore']) : null;
  const dns = health ? {
    spf: health.dns && health.dns.spfStatus, dkim: health.dns && health.dns.dkimStatus, dmarc: health.dns && health.dns.dmarcStatus, mx: health.dns && health.dns.mxStatus,
    findings: ((health.dns && health.dns.findings) || []).map((f) => f.title).slice(0, 8),
    domainBlocklist: health.domainBlocklist || null, ipBlocklist: health.ipBlocklist || null
  } : null;
  const place = placement ? { summary: placement.summary || null, tests: (placement.tests || []).slice(0, 5) } : null;

  const campaigns = {};
  for (const [id, meta] of Object.entries(CAMPAIGNS)) {
    const [c, st, ld, steps] = await Promise.all([
      safe(meta.name + ' campaign', () => wm('/campaigns/' + id)),
      safe(meta.name + ' stats', () => wm('/campaigns/' + id + '/stats')),
      safe(meta.name + ' leads', () => wm('/campaigns/' + id + '/leads?limit=1000')),
      safe(meta.name + ' steps', () => wm('/campaigns/' + id + '/steps'))
    ]);
    const cc = c && (c.campaign || c);
    campaigns[id] = {
      name: meta.name, side: meta.side,
      settings: cc ? pick(cc, ['status', 'dailyLimit', 'sendingDays', 'sendingHourStart', 'sendingHourEnd', 'timezone', 'rampEnabled',
        'rampStartPerSender', 'rampStepPerDay', 'rampMaxPerSender', 'startedAt', 'trackOpens', 'trackClicks', 'plainTextOnly', 'stopOnReply']) : null,
      stats: st ? { leads: st.leads, emails: st.emails, rates: st.rates, variantSteps: st.variantSteps || [], activity: (st.activity || []).slice(-14) } : null,
      leads: ((ld && ld.leads) || []).map((x) => pick(x, ['email', 'status', 'currentStep', 'sentCount', 'lastSentAt', 'nextRunAt', 'repliedAt',
        'bouncedAt', 'unsubscribedAt', 'verificationStatus', 'verificationReason', 'openedCount'])),
      steps: ((steps && steps.nodes) || []).filter((n) => n.kind === 'email').map((n) => ({ order: n.stepOrder, subject: n.subject, body: (n.bodyText || '').slice(0, 3000) }))
    };
  }
  return { at: new Date().toISOString(), mailbox, dns, placement: place, site, campaigns, errors };
}

// Problems: 'stop' = pause sending now; 'warn' = tell Rihards.
export function problems(s, prev) {
  const out = [];
  const add = (level, code, text) => out.push({ level, code, text });
  const m = s.mailbox;
  if (!m) add('warn', 'no_account', 'Could not read the mailbox from Warmerly');
  else {
    if (m.needsReconnect) add('stop', 'reconnect', 'Warmerly lost the Gmail connection (needs reconnect)' + (m.disconnectReason ? ': ' + m.disconnectReason : ''));
    if (['flagged', 'dead'].includes(m.status)) add('stop', 'mailbox_' + m.status, 'Mailbox status is ' + m.status);
    if ((m.consecutiveFailures || 0) >= 5) add('stop', 'send_failures', m.consecutiveFailures + ' failed sends in a row');
    else if ((m.consecutiveFailures || 0) >= 2) add('warn', 'send_failures', m.consecutiveFailures + ' failed sends in a row');
  }
  const bad = (v) => v && !['pass', 'warn', 'softfail', 'ok'].includes(String(v).toLowerCase());
  if (s.dns) {
    const failing = ['spf', 'dkim', 'mx'].filter((k) => bad(s.dns[k]));
    const prevFailing = prev && prev.dns ? ['spf', 'dkim', 'mx'].filter((k) => bad(prev.dns[k])) : [];
    if (failing.length) add(failing.some((k) => prevFailing.includes(k)) ? 'stop' : 'warn', 'dns', 'Email authentication failing: ' + failing.map((k) => k.toUpperCase() + '=' + s.dns[k]).join(', '));
    const bl = [s.dns.domainBlocklist, s.dns.ipBlocklist].filter(Boolean).map((b) => JSON.stringify(b)).join(' ');
    if (/"listed":\s*true|"status":"listed"/.test(bl)) add('warn', 'blocklist', 'Domain or sending IP is on a blocklist');
  }
  if (s.site && !s.site.ok) add(prev && prev.site && !prev.site.ok ? 'stop' : 'warn', 'site_down', 'swiftprimedesign.com is not answering (' + (s.site.status || s.site.error) + ') – domain suspended or DNS broken?');
  if (s.placement && s.placement.summary && s.placement.summary.latestDegraded) add('warn', 'placement', 'Inbox placement got worse (latest score ' + s.placement.summary.latestScore + ')');
  // Bounce spike today: 3+ bounces and ≥20 % of today's sends across all campaigns
  const day = new Date().toISOString().slice(0, 10);
  let sent = 0, bounced = 0;
  for (const c of Object.values(s.campaigns || {})) {
    const d = ((c.stats && c.stats.activity) || []).find((x) => x.date === day);
    if (d) { sent += d.sent || 0; bounced += d.bounced || 0; }
  }
  if (bounced >= 3 && bounced / Math.max(sent, 1) >= 0.2) add('stop', 'bounce_spike', bounced + ' of ' + sent + ' emails bounced today');
  return out;
}

// Emergency stop: pause every ACTIVE campaign, remember which, log it.
export async function emergencyPause(reason, by = 'system') {
  const paused = [], failed = [];
  for (const [id, meta] of Object.entries(CAMPAIGNS)) {
    try {
      const c = await wm('/campaigns/' + id);
      if ((c.campaign || c).status !== 'active') continue;
      await wm('/campaigns/' + id + '/pause', { method: 'POST' });
      paused.push(id);
    } catch (e) { failed.push(meta.name + ': ' + (e.message || e)); }
  }
  const settings = await readJSON('settings', {});
  const prev = settings.emergencyPaused || { ids: [] };
  settings.emergencyPaused = { ids: [...new Set([...(prev.ids || []), ...paused])], reason, at: new Date().toISOString(), by };
  await writeJSON('settings', settings);
  await logChange('Safety', '⛔ Emergency stop (' + by + '): paused ' + (paused.map((i) => CAMPAIGNS[i].name).join(', ') || 'nothing (none active)') + ' – ' + reason + (failed.length ? ' · FAILED: ' + failed.join('; ') : ''));
  await addAlert('stop', 'Paused ' + paused.length + ' campaign(s): ' + reason + (failed.length ? ' (some failed – pause them in Warmerly!)' : ''));
  return { paused: paused.map((i) => CAMPAIGNS[i].name), failed };
}

// Resume only what the emergency stop paused.
export async function emergencyResume(by = 'you') {
  const settings = await readJSON('settings', {});
  const ep = settings.emergencyPaused;
  if (!ep || !(ep.ids || []).length) return { resumed: [], note: 'nothing was paused by the emergency stop' };
  const resumed = [], failed = [];
  for (const id of ep.ids) {
    try { await wm('/campaigns/' + id + '/resume', { method: 'POST' }); resumed.push(id); }
    catch (e) { failed.push((CAMPAIGNS[id] ? CAMPAIGNS[id].name : id) + ': ' + (e.message || e)); }
  }
  settings.emergencyPaused = failed.length ? { ...ep, ids: ep.ids.filter((i) => !resumed.includes(i)) } : null;
  await writeJSON('settings', settings);
  await logChange('Safety', '▶ Resumed after emergency stop (' + by + '): ' + resumed.map((i) => CAMPAIGNS[i].name).join(', ') + (failed.length ? ' · FAILED: ' + failed.join('; ') : ''));
  return { resumed: resumed.map((i) => CAMPAIGNS[i].name), failed };
}

export async function logChange(step, text) {
  const cl = await readJSON('changelog', []);
  cl.unshift({ id: uid(), at: new Date().toISOString(), step, text: String(text).slice(0, 500) });
  await writeJSON('changelog', cl);
}

// Alerts: shown in the panel; Claude workers push the unsent ones to Rihards' phone.
export async function addAlert(level, text) {
  const al = await readJSON('alerts', []);
  const recent = al.find((x) => x.text === text && Date.now() - new Date(x.at).getTime() < 12 * 3600e3);
  if (recent) return;
  al.unshift({ id: uid(), at: new Date().toISOString(), level, text: String(text).slice(0, 300), pushed: false });
  await writeJSON('alerts', al.slice(0, 100));
}

// The hourly job: snapshot → store → daily history → check → auto-stop on hard problems.
export async function hourly() {
  const prev = await readJSON('wm-snapshot', null);
  const s = await snapshot();
  const probs = problems(s, prev);
  s.problems = probs;
  await writeJSON('wm-snapshot', s);
  // one compact row per day for trends (stats worker / Improver)
  const hist = await readJSON('wm-daily', {});
  const day = s.at.slice(0, 10);
  hist[day] = {
    at: s.at, mailbox: s.mailbox && pick(s.mailbox, ['status', 'lastHealthScore', 'todayQuota', 'consecutiveFailures', 'dnsOverallStatus']),
    dns: s.dns && pick(s.dns, ['spf', 'dkim', 'dmarc', 'mx']), placement: s.placement && s.placement.summary,
    campaigns: Object.fromEntries(Object.entries(s.campaigns).map(([id, c]) => [c.name, { status: c.settings && c.settings.status, dailyLimit: c.settings && c.settings.dailyLimit, leads: c.stats && c.stats.leads, emails: c.stats && c.stats.emails }])),
    problems: probs.map((p) => p.code)
  };
  const days = Object.keys(hist).sort();
  for (const d of days.slice(0, Math.max(0, days.length - 180))) delete hist[d];
  await writeJSON('wm-daily', hist);

  for (const p of probs) await addAlert(p.level, p.text);
  const stops = probs.filter((p) => p.level === 'stop');
  const settings = await readJSON('settings', {});
  let stopped = null;
  if (stops.length && !(settings.emergencyPaused && (settings.emergencyPaused.ids || []).length)) {
    stopped = await emergencyPause(stops.map((p) => p.text).join(' · '), 'auto');
  }
  let pipe = null;
  try { pipe = await pipeline(s); } catch (e) { pipe = { errors: [String(e.message || e)] }; }
  return { at: s.at, problems: probs, stopped, errors: s.errors, pipeline: pipe };
}

// ======================= STEP 2 (3 Dec 2026): waiting room · import · progress · daily split =======================

const NAME_TO_ID = Object.fromEntries(Object.entries(CAMPAIGNS).map(([id, c]) => [c.name, id]));
const NEVER_CHANGE = ['info@livo.lv', 'info@ozolziles.lv'];           // Rihards' exception list
const PROTECTED = ['replied', 'interested', 'brief_sent', 'qualified', 'concept_sent', 'revision', 'won', 'delivered',
  'lost_no', 'recontact', 'dnc', 'bad_lead', 'on_hold', 'rejected', 'lost_brief', 'lost_ghost', 'lost_price', 'lost_concept'];
const RANK = { approved: 0, contacted: 1, followup1: 2, followup2: 3, lost_silent: 4 };

function setStatus(lead, status, note) {
  lead.status = status;
  lead.history = lead.history || [];
  lead.history.push({ s: status, at: new Date().toISOString(), by: 'warmerly-cloud', note });
}

// which Warmerly campaign a panel lead belongs to (null = not a cloud campaign, e.g. Kickstarter)
export function groupOf(l) {
  let g = String(l.campaign || '').replace(' (not in Warmerly yet)', '').trim();
  if (g === 'LV producers – labels' && !l.firstName) g = 'LV – bez vārda';
  return NAME_TO_ID[g] ? g : null;
}

function exampleUrl(l, links) {
  if (!l.exampleCode || !links[l.exampleCode]) {
    const code = crypto.randomBytes(4).toString('base64url').replace(/[-_]/g, 'x').slice(0, 6);
    links[code] = { id: l.id, kind: 'example', url: l.exampleUrl || 'https://swiftprimedesign.com/mill', at: new Date().toISOString() };
    l.exampleCode = code; l.exampleUrl = links[code].url;
  }
  return 'https://swiftprimedesign.com/b/' + l.exampleCode;
}

function wmLead(l, group, links) {
  const o = { email: l.email, companyName: String(l.company || '').replace(/\s*\(.*?\)\s*/g, ' ').trim(),
    customVars: { personal_line: l.personalLine || '', example_link: exampleUrl(l, links), website: l.website || '' } };
  if (group !== 'LV – bez vārda') o.firstName = l.firstName || (group.startsWith('LV') ? '' : 'there');
  return o;
}

async function waitingRoom(settings) {
  if (settings.wmWaitingRoom) {
    try { const c = await wm('/campaigns/' + settings.wmWaitingRoom); if ((c.campaign || c).status === 'draft') return settings.wmWaitingRoom; } catch (e) { if (e.status !== 404) throw e; }
  }
  const c = await wm('/campaigns', { method: 'POST', body: { name: '⏳ Waiting room – NEVER START (cloud checks addresses here)' } });
  settings.wmWaitingRoom = (c.campaign || c).id;
  return settings.wmWaitingRoom;
}

// approved leads → waiting room (Warmerly checks each address on import)
async function importApproved(leads, settings, links, log) {
  const todo = leads.filter((l) => l.status === 'approved' && l.email && !l.exportedAt && !l.wmQueuedAt && groupOf(l));
  if (!todo.length) return;
  const wr = await waitingRoom(settings);
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const r = await wm('/campaigns/' + wr + '/leads', { method: 'POST', body: { leads: batch.map((l) => wmLead(l, groupOf(l), links)) } });
    const now = new Date().toISOString();
    batch.forEach((l) => { l.wmQueuedAt = now; l.wmGroup = groupOf(l); });
    log.push('waiting room: +' + (r.added || 0) + (r.rejected ? ', rejected ' + r.rejected : '') + (r.skipped ? ', skipped ' + r.skipped : ''));
  }
}

// waiting room verdicts → real campaign / on hold / bad lead
async function processWaitingRoom(leads, settings, links, log, alerts) {
  if (!settings.wmWaitingRoom) return;
  const byEmail = Object.fromEntries(leads.filter((l) => l.email).map((l) => [l.email.toLowerCase(), l]));
  const wrLeads = ((await wm('/campaigns/' + settings.wmWaitingRoom + '/leads?limit=1000')).leads) || [];
  const inWr = new Set(wrLeads.map((x) => x.email.toLowerCase()));
  const now = new Date().toISOString();
  // rejected outright at import: queued but not in the waiting room
  for (const l of leads.filter((x) => x.wmQueuedAt && !x.exportedAt && x.status === 'approved' && !inWr.has(x.email.toLowerCase()))) {
    if (Date.now() - new Date(l.wmQueuedAt).getTime() < 5 * 60e3) continue;
    l.wmVerdict = 'rejected';
    if (NEVER_CHANGE.includes(l.email.toLowerCase())) { alerts.push(['warn', l.company + ': Warmerly rejected the address – left approved (exception list)']); continue; }
    setStatus(l, 'bad_lead', 'Warmerly import check: address rejected (invalid)');
    log.push(l.company + ' → bad lead (rejected)');
  }
  let moved = 0;
  for (const x of wrLeads) {
    const l = byEmail[x.email.toLowerCase()];
    const v = x.verificationStatus;
    if (!v) continue;                                            // not checked yet – next hour
    if (!l || l.status !== 'approved') { await wm('/campaigns/' + settings.wmWaitingRoom + '/leads/' + x.id, { method: 'DELETE' }); continue; }
    l.wmVerdict = v + (x.verificationReason ? ' (' + x.verificationReason + ')' : '');
    const group = l.wmGroup || groupOf(l);
    if (v === 'valid') {
      const r = await wm('/campaigns/' + NAME_TO_ID[group] + '/leads', { method: 'POST', body: { leads: [wmLead(l, group, links)] } });
      if ((r.added || 0) + (r.skipped || 0) < 1) { alerts.push(['warn', l.company + ': could not be added to ' + group + ' (' + JSON.stringify(r) + ')']); continue; }
      l.exportedAt = now; l.campaign = group; l.verify = 'Safe (cloud: valid)';
      moved++;
    } else if (NEVER_CHANGE.includes(l.email.toLowerCase())) {
      alerts.push(['warn', l.company + ': Warmerly says ' + l.wmVerdict + ' – left approved (exception list)']); continue;
    } else if (v === 'invalid') {
      setStatus(l, 'bad_lead', 'Warmerly import check: ' + l.wmVerdict); l.verify = "Don't send (cloud)";
    } else {                                                     // risky / catch_all / unknown → Rihards' Caution rule
      const st = Number(l.score) >= 3 ? 'on_hold' : 'bad_lead';
      setStatus(l, st, 'Warmerly import check: ' + l.wmVerdict + ' + score ' + (l.score || '?')); l.verify = 'Caution (cloud: ' + v + ')';
    }
    await wm('/campaigns/' + settings.wmWaitingRoom + '/leads/' + x.id, { method: 'DELETE' });
    log.push(l.company + ' → ' + (v === 'valid' ? group : l.status) + ' (' + l.wmVerdict + ')');
  }
  if (moved) log.push('moved ' + moved + ' into campaigns');
}

// sending progress from Warmerly → panel (forward only; replies and bounces are NOT decided here)
function progressSync(leads, snap, log, alerts) {
  const byEmail = Object.fromEntries(leads.filter((l) => l.email).map((l) => [l.email.toLowerCase(), l]));
  for (const c of Object.values(snap.campaigns || {})) {
    if (!c.settings || c.settings.status === 'draft') continue;
    for (const x of c.leads || []) {
      const l = byEmail[(x.email || '').toLowerCase()];
      if (!l) continue;
      l.wm = { status: x.status, step: x.currentStep, sent: x.sentCount, lastSentAt: x.lastSentAt, nextRunAt: x.nextRunAt, repliedAt: x.repliedAt, bouncedAt: x.bouncedAt, at: snap.at };
      if (x.repliedAt || x.status === 'replied') {                // reply belongs to Gmail – only the safety alarm here
        const unhandled = ['approved', 'contacted', 'followup1', 'followup2', 'lost_silent'].includes(l.status);
        if (unhandled && Date.now() - new Date(x.repliedAt || snap.at).getTime() > 3 * 3600e3) alerts.push(['warn', 'Reply from ' + (l.company || l.email) + ' not handled yet (Warmerly saw it ' + String(x.repliedAt || '').slice(0, 16) + ')']);
        continue;
      }
      if (x.bouncedAt || x.status === 'bounced') { if (!l.wmBouncedAt) { l.wmBouncedAt = x.bouncedAt || snap.at; alerts.push(['warn', (l.company || l.email) + ' bounced – the 17:53 reply check reads the reason in Gmail']); } continue; }
      if (PROTECTED.includes(l.status)) continue;
      let target = null;
      if (x.status === 'unsubscribed') target = 'dnc';
      else if (x.status === 'completed') target = 'lost_silent';
      else if ((x.sentCount || 0) >= 3) target = 'followup2';
      else if (x.sentCount === 2) target = 'followup1';
      else if (x.sentCount === 1) target = 'contacted';
      if (!target || target === l.status) continue;
      if (target !== 'dnc' && (RANK[target] ?? 0) <= (RANK[l.status] ?? 0)) continue;   // never backwards
      setStatus(l, target, 'Warmerly: ' + x.status + ', ' + (x.sentCount || 0) + ' sent');
      log.push((l.company || l.email) + ' → ' + target);
    }
  }
}

// ramp allowance for a date (start + step per sending day since start, capped)
function rampFor(se, date) {
  if (!se || !se.rampEnabled || !se.startedAt) return null;
  const days = se.sendingDays || [1, 2, 3, 4, 5];
  let n = 0;
  for (let d = new Date(se.startedAt.slice(0, 10) + 'T12:00:00Z'); d <= date; d = new Date(d.getTime() + 864e5)) {
    if (d.toISOString().slice(0, 10) === se.startedAt.slice(0, 10) && new Date(se.startedAt).getUTCHours() >= 12) continue;
    if (days.includes(d.getUTCDay())) n++;
  }
  if (!n) return se.rampStartPerSender || 3;
  return Math.min(se.rampMaxPerSender || 15, (se.rampStartPerSender || 3) + (se.rampStepPerDay || 1) * (n - 1));
}

// Rihards' rule: half LV / half English; inside each half the biggest queue first; min 1 each.
export function splitPlan(snap, date) {
  const camps = Object.entries(snap.campaigns || {}).map(([id, c]) => ({ id, name: c.name, side: c.side, se: c.settings,
    q: ((c.stats && c.stats.leads) || {}).queued + ((c.stats && c.stats.leads) || {}).active || 0 }))
    .filter((c) => c.se && c.se.status === 'active' && c.q > 0);
  let T = Math.max(0, ...camps.map((c) => rampFor(c.se, date) || 0));
  const cap = snap.mailbox && snap.mailbox.dailyCampaignLimit; if (cap) T = Math.min(T, cap);
  if (!T || !camps.length) return null;
  const side = (s) => camps.filter((c) => c.side === s).sort((a, b) => b.q - a.q);
  const LV = side('LV'), EN = side('EN');
  const qLV = LV.reduce((a, c) => a + c.q, 0), qEN = EN.reduce((a, c) => a + c.q, 0);
  let lv, en;
  if (!LV.length) { lv = 0; en = T; } else if (!EN.length) { lv = T; en = 0; }
  else { lv = Math.floor(T / 2); en = T - lv; if (T % 2 && qLV > qEN) { lv++; en--; } }
  const share = (list, n) => {
    const out = Object.fromEntries(list.map((c) => [c.id, 0])); if (!n || !list.length) return out;
    if (n === 1) { out[list[0].id] = 1; return out; }
    const tot = list.reduce((a, c) => a + c.q, 0);
    list.forEach((c) => { out[c.id] = Math.floor(n * c.q / tot); });
    let left = n - Object.values(out).reduce((a, b) => a + b, 0);
    for (let i = 0; left > 0; i = (i + 1) % list.length, left--) out[list[i].id]++;
    for (const c of list) if (!out[c.id]) { const big = list.find((b) => out[b.id] > 1); if (big) { out[big.id]--; out[c.id] = 1; } }
    return out;
  };
  return { date: date.toISOString().slice(0, 10), T, lv, en, limits: { ...share(LV, lv), ...share(EN, en) }, names: Object.fromEntries(camps.map((c) => [c.id, c.name])) };
}

function nextSendingDay(from) {
  let d = new Date(from.getTime() + 864e5);
  while ([0, 6].includes(d.getUTCDay())) d = new Date(d.getTime() + 864e5);
  return new Date(d.toISOString().slice(0, 10) + 'T12:00:00Z');
}

async function dailyBalance(snap, settings, log, force = false) {
  const now = new Date();
  if (!force && now.getUTCHours() !== 23) return null;           // after every sending window has closed
  const plan = splitPlan(snap, nextSendingDay(now));
  if (!plan) return null;
  if (!force && settings.wmBalanceDone === plan.date) return null;
  const changed = [];
  for (const [id, n] of Object.entries(plan.limits)) {
    const cur = snap.campaigns[id] && snap.campaigns[id].settings && snap.campaigns[id].settings.dailyLimit;
    if (n > 0 && n !== cur) { await wm('/campaigns/' + id, { method: 'PATCH', body: { dailyLimit: n } }); changed.push(plan.names[id] + ' ' + cur + '→' + n); }
  }
  settings.wmBalanceDone = plan.date; settings.wmBalance = plan;
  log.push('daily split for ' + plan.date + ': T=' + plan.T + ' · LV ' + plan.lv + ' · EN ' + plan.en + (changed.length ? ' · ' + changed.join(', ') : ' · no change'));
  return plan;
}

// The hourly pipeline after the snapshot. Leads are re-read and written once.
export async function pipeline(snap, { forceBalance = false } = {}) {
  const [leads, settings, links] = await Promise.all([readJSON('leads', []), readJSON('settings', {}), readJSON('brief-links', {})]);
  const before = Object.fromEntries(leads.map((l) => [l.id, JSON.stringify(l)]));
  const linksBefore = new Set(Object.keys(links));
  const log = [], alerts = [], errors = [];
  const step = async (name, fn) => { try { await fn(); } catch (e) { errors.push(name + ': ' + (e.message || e)); } };
  const stopped = settings.emergencyPaused && (settings.emergencyPaused.ids || []).length;
  await step('progress', async () => progressSync(leads, snap, log, alerts));
  if (!stopped) {
    await step('import', () => importApproved(leads, settings, links, log));
    await step('waiting room', () => processWaitingRoom(leads, settings, links, log, alerts));
    await step('daily split', () => dailyBalance(snap, settings, log, forceBalance));
  } else log.push('emergency stop active – no imports, no limit changes');
  // merge only what this run changed into FRESH copies (a worker may have saved in the meantime)
  const changed = leads.filter((l) => before[l.id] !== JSON.stringify(l));
  if (changed.length) {
    const fresh = await readJSON('leads', []);
    const byId = Object.fromEntries(fresh.map((l) => [l.id, l]));
    for (const l of changed) {
      const f = byId[l.id]; if (!f) continue;
      const old = JSON.parse(before[l.id]);
      for (const k of Object.keys(l)) if (JSON.stringify(l[k]) !== JSON.stringify(old[k])) {
        if (k === 'history') { f.history = [...(f.history || []), ...(l.history || []).slice((old.history || []).length)]; }
        else if (k === 'status' && f.status !== old.status) { /* someone else moved it – keep theirs */ }
        else f[k] = l[k];
      }
    }
    await writeJSON('leads', fresh);
  }
  const fs2 = await readJSON('settings', {});
  for (const k of ['wmWaitingRoom', 'wmBalanceDone', 'wmBalance']) if (settings[k] !== undefined) fs2[k] = settings[k];
  await writeJSON('settings', fs2);
  const newCodes = Object.keys(links).filter((k) => !linksBefore.has(k));
  if (newCodes.length) { const fl = await readJSON('brief-links', {}); newCodes.forEach((k) => { fl[k] = links[k]; }); await writeJSON('brief-links', fl); }
  for (const [lvl, t] of alerts) await addAlert(lvl, t);
  for (const e of errors) await addAlert('warn', 'Cloud sync error – ' + e);
  if (log.length) await logChange('Warmerly', 'Cloud sync ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC: ' + log.join(' · '));
  return { log, errors };
}
