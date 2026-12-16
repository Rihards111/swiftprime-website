import { lineToSend, reviewBlockedLine, lineSlot } from './lines.mjs';
import { panelPushes } from './panelpush.mjs';
import { applyCaps, capsFromBatches } from './winner.mjs';
import { keywordsFor, finderSkip } from './finder.mjs';
import { selfCheckOk } from './selfcheck.mjs';
import { batchName } from './batches.mjs';
import { runCheck0 } from './bounce.mjs';
import { runCheck1 } from './deliver.mjs';
import { runCheck4 } from './linereview.mjs';
import { runCheck5 } from './reasons.mjs';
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
  // up to 3 tries when Warmerly has a hiccup (network error, 429 or 5xx) – 4 Dec 2026, after the holiday drill failed once
  let r, text;
  for (let i = 0; ; i++) {
    try {
      r = await fetch(WM + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      text = await r.text();
      if (r.ok || !(r.status === 429 || r.status >= 500) || i >= 2) break;
    } catch (err) { if (i >= 2) throw err; }
    // 7 Dec 2026: Warmerly's rate limit (429) – wait as long as it asks (Retry-After, max 8 s), otherwise 2 s, then 5 s
    const ra = r && r.status === 429 ? Number(r.headers.get('retry-after')) : NaN;
    await new Promise((res) => setTimeout(res, ra > 0 ? Math.min(ra, 8) * 1000 : [2000, 5000][i] || 5000));
  }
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
// C9: the batch halves' own Warmerly campaigns count everywhere the fixed campaigns do (snapshot, numbers,
// daily split, bounce check, emergency stop, holidays). Name + side (LV / EN) come from the batch.
export function allCampaigns(settings) {
  const out = { ...CAMPAIGNS };
  for (const b of (settings && settings.batches) || []) for (const [a, id] of Object.entries(b.wmCampaign || {}))
    if (id && !out[id]) out[id] = { name: batchName(b) + ' · angle ' + a, side: b.lang === 'lv' ? 'LV' : 'EN', batch: b.id, angle: Number(a) };
  return out;
}
const nameOf = (id, list) => ((list || CAMPAIGNS)[id] ? (list || CAMPAIGNS)[id].name : id);

export async function snapshot() {
  const LIST = allCampaigns(await readJSON('settings', {}));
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
  for (const [id, meta] of Object.entries(LIST)) {
    const [c, st, ld, steps] = await Promise.all([
      safe(meta.name + ' campaign', () => wm('/campaigns/' + id)),
      safe(meta.name + ' stats', () => wm('/campaigns/' + id + '/stats')),
      safe(meta.name + ' leads', () => wm('/campaigns/' + id + '/leads?limit=1000')),
      safe(meta.name + ' steps', () => wm('/campaigns/' + id + '/steps'))
    ]);
    const cc = c && (c.campaign || c);
    campaigns[id] = {
      name: meta.name, side: meta.side, batch: meta.batch || null, angle: meta.angle || null,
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
export function problems(s, prev, inject) {
  const out = inject ? [inject] : [];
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
  // 7 Dec: Warmerly's "degraded" flag is NOT "got worse" – the 6 Dec test scored 100 (2 of 2 inbox) and was still
  // degraded: a limited test (only 2 seed inboxes, no Gmail / Outlook). Warn only on spam / missing seeds or a low score.
  const pl = s.placement && s.placement.summary, t0 = s.placement && (s.placement.tests || [])[0], sm = t0 && t0.details && t0.details.summary;
  if (pl && pl.latestStatus === 'done' && ((sm && (sm.spam > 0 || sm.missing > 0)) || (pl.latestScore != null && pl.latestScore < 80))) add('warn', 'placement', 'Inbox placement test: score ' + pl.latestScore + (sm ? ' (inbox ' + sm.inbox + ', spam ' + sm.spam + ', missing ' + sm.missing + ')' : ''));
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
  const paused = [], failed = [], LIST = allCampaigns(await readJSON('settings', {}));
  for (const [id, meta] of Object.entries(LIST)) {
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
  await logChange('Safety', '⛔ Emergency stop (' + by + '): paused ' + (paused.map((i) => nameOf(i, LIST)).join(', ') || 'nothing (none active)') + ' – ' + reason + (failed.length ? ' · FAILED: ' + failed.join('; ') : ''));
  await addAlert('stop', 'Paused ' + paused.length + ' campaign(s): ' + reason + (failed.length ? ' (some failed – pause them in Warmerly!)' : ''));
  return { paused: paused.map((i) => nameOf(i, LIST)), failed };
}

// Resume only what the emergency stop paused.
export async function emergencyResume(by = 'you') {
  const settings = await readJSON('settings', {});
  const ep = settings.emergencyPaused, LIST = allCampaigns(settings);
  if (!ep || !(ep.ids || []).length) return { resumed: [], note: 'nothing was paused by the emergency stop' };
  const resumed = [], failed = [];
  for (const id of ep.ids) {
    try { await wm('/campaigns/' + id + '/resume', { method: 'POST' }); resumed.push(id); }
    catch (e) { failed.push(nameOf(id, LIST) + ': ' + (e.message || e)); }
  }
  settings.emergencyPaused = failed.length ? { ...ep, ids: ep.ids.filter((i) => !resumed.includes(i)) } : null;
  await writeJSON('settings', settings);
  await logChange('Safety', '▶ Resumed after emergency stop (' + by + '): ' + resumed.map((i) => nameOf(i, LIST)).join(', ') + (failed.length ? ' · FAILED: ' + failed.join('; ') : ''));
  return { resumed: resumed.map((i) => nameOf(i, LIST)), failed };
}

export async function logChange(step, text) {
  const cl = await readJSON('changelog', []);
  cl.unshift({ id: uid(), at: new Date().toISOString(), step, text: String(text).slice(0, 1500) });
  await writeJSON('changelog', cl);
}

// Alerts: shown in the panel; Claude workers push the unsent ones to Rihards' phone.
export async function addAlert(level, text) {
  const al = await readJSON('alerts', []);
  const recent = al.find((x) => x.text === text && Date.now() - new Date(x.at).getTime() < 12 * 3600e3);
  if (recent) return;
  const item = { id: uid(), at: new Date().toISOString(), level, text: String(text).slice(0, 300), pushed: false };
  if (await ntfy(level, item.text)) item.pushed = true;          // instant push to Rihards' phone (ntfy app)
  al.unshift(item);
  await writeJSON('alerts', al.slice(0, 100));
}

// ntfy.sh push (topic kept in panel settings, never in this public code)
export async function ntfy(level, text, title) {
  // JSON publish: titles/messages may contain emoji and "–" (HTTP headers can't carry those)
  try {
    const st = await readJSON('settings', {});
    if (!st.ntfyTopic) return false;
    const pr = { stop: 5, reply: 4, warn: 3, info: 2 }[level] || 3;
    const r = await fetch('https://ntfy.sh/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: st.ntfyTopic, message: String(text).slice(0, 1000), priority: pr, tags: [level],
        title: title || ({ stop: '⛔ Swiftprime – action needed', reply: '📩 Swiftprime – new reply', warn: '⚠️ Swiftprime', info: 'Swiftprime' }[level] || 'Swiftprime') })
    });
    if (!r.ok) console.log('ntfy failed', r.status);
    return r.ok;
  } catch (e) { console.log('ntfy error', e.message); return false; }
}

// The hourly job: snapshot → store → daily history → check → auto-stop on hard problems.
export async function hourly({ inject = null, skipPipeline = false } = {}) {
  const prev = await readJSON('wm-snapshot', null);
  const s = await snapshot();
  const probs = problems(s, prev, inject);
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
  if (!skipPipeline) try { pipe = await pipeline(s); } catch (e) { pipe = { errors: [String(e.message || e)] }; }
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

export const greetingFor = (l, lv) => { const n = l.firstName && l.firstName.toLowerCase() !== 'there' ? l.firstName : ''; return lv ? (n ? 'Labdien, ' + n + '!' : 'Labdien!') : (n ? 'Hi ' + n + ',' : 'Hi,'); };

function wmLead(l, group, links, batch = null) {
  const o = { email: l.email, companyName: String(l.company || '').replace(/\s*\(.*?\)\s*/g, ' ').trim(),
    customVars: { personal_line: lineToSend(l), example_link: exampleUrl(l, links), proof_name: (l.proof && l.proof.name) || '', website: l.website || '' } };
  if (group !== 'LV – bez vārda') o.firstName = l.firstName || (group.startsWith('LV') ? '' : 'there');
  // A4 (Rihards 6 Dec): English emails greet by name only with proof, otherwise just "Hi,".
  // Used once the English templates start with {{greeting}} instead of "Hi {{firstName}},"; until then nothing reads it.
  // 12 Dec (found in the Līvānu ķiploks demo): Latvian batch emails also start with {{greeting}} – same approved pattern as
  // the Latvian drafts: "Labdien, <first name>!" or "Labdien!" when no first name is known.
  o.customVars.greeting = greetingFor(l, group.startsWith('LV') || l.country === 'LV');
  return o;
}

// Verify page result → Rihards' four labels
function label(r) {
  const st = String(r.status || '').toLowerCase();
  if (st === 'valid' || st === 'deliverable' || st === 'safe') return 'Safe';
  if (st === 'invalid' || st === 'undeliverable' || st === 'disposable') return "Don't send";
  if (st === 'unknown') return 'Unknown';
  return 'Caution';                                               // risky, catch_all, accept_all …
}

// approved → Warmerly Verify (same check as the Verify page) → Safe: into its campaign · otherwise Rihards' rule
// C9: a batch lead goes into its half's own Warmerly campaign – only after Go and once that campaign id is set
function batchTarget(l, settings) {
  const b = ((settings && settings.batches) || []).find((x) => x.id === l.batch);
  const id = b && b.goAt && b.status !== 'closed' && (b.wmCampaign || {})[l.batchHalf];
  return id ? { id, b, group: (b.lang === 'lv' ? 'LV' : 'EN') + ' batch ' + b.id + ' angle ' + l.batchHalf } : null;
}
export async function verifyAndImport(leads, links, log, alerts, settings = {}) {
  // batch leads (Rihards 19:42): verified as soon as they are approved; imported only after Go + campaign + clean check
  const ready = (l) => !!(batchTarget(l, settings) && selfCheckOk(l));
  const oneRoute = ((settings && settings.batches) || []).length > 0;   // 13 Dec (Rihards' 7 Dec rule "one route"): once tests exist, only leads in a test are ever imported – never into the old campaigns
  const lineOk = (l) => l.personalLineOn === false || !reviewBlockedLine(l, lineSlot(l));   // D5: a line marked Generic / Wrong never goes out
  const todo = leads.filter((l) => l.status === 'approved' && l.email && !l.exportedAt &&
    (l.batch ? (!l.verify || l.verifyRetry || (l.verify === 'Safe' && ready(l) && lineOk(l))) : (!oneRoute && groupOf(l) && selfCheckOk(l) && lineOk(l)))).slice(0, 20);   // C8: batch leads only with a clean email check (20 per hour – 7 Dec, rate limit)
  const now = new Date().toISOString();
  // 7 Dec 2026 (429 rate limit): calls are spaced out, the step stops after ~12 s of work, and a 429 ends it quietly –
  // the leads not reached yet simply wait for the next hourly sync. Rihards is only alerted when it happens 3 hours in a row.
  const t0 = Date.now(), PAUSE = 700, BUDGET = 12000, sleep = (ms) => new Promise((res) => setTimeout(res, ms));
  let calls = 0, left = 0;
  const call = async (path, opts) => { if (calls++) await sleep(PAUSE); return wm(path, opts); };
  try {
  for (const l of todo) {
    if (Date.now() - t0 > BUDGET) { left = todo.length - todo.indexOf(l); break; }
    // verify (reuse an earlier result; retry "Unknown – retryable" once a day, max 3 tries)
    if (l.verifyRetry && l.verifyRetry.next > now) continue;        // waiting for tomorrow's retry
    if (!l.verify || l.verifyRetry) {
      const res = (await call('/verify', { method: 'POST', body: { email: l.email } })).result || {};
      const lab = label(res);
      const tries = ((l.verifyRetry && l.verifyRetry.n) || 0) + 1;
      l.verifyDetail = { status: res.status, confidence: res.confidence, reason: res.reason, at: now, tries };
      if (lab === 'Unknown' && res.retryable && tries < 3) {
        l.verifyRetry = { n: tries, next: new Date(Date.now() + 22 * 3600e3).toISOString() };
        log.push((l.company || l.email) + ': Unknown (' + res.reason + ') – retry tomorrow (' + tries + '/3)');
        continue;
      }
      delete l.verifyRetry;
      l.verify = lab; l.wmVerdict = lab + ' (' + (res.reason || res.status) + ', ' + (res.confidence ?? '?') + '%)';
    }
    const bt = l.batch ? batchTarget(l, settings) : null, group = bt ? bt.group : groupOf(l);
    if (l.verify === 'Safe' && l.batch && !(ready(l) && lineOk(l))) { log.push((l.company || l.email) + ': verified Safe – waits for Go, the campaign link and a clean email check'); continue; }
    if (l.verify === 'Safe') {
      const r = await call('/campaigns/' + (bt ? bt.id : NAME_TO_ID[group]) + '/leads', { method: 'POST', body: { leads: [wmLead(l, group, links, bt && bt.b)] } });
      if ((r.added || 0) + (r.skipped || 0) < 1) { alerts.push(['warn', (l.company || l.email) + ': Warmerly did not take it into ' + group + ' (' + JSON.stringify(r) + ')']); continue; }
      l.exportedAt = now; l.campaign = group;
      log.push((l.company || l.email) + ' → ' + group);
      continue;
    }
    if (NEVER_CHANGE.includes(l.email.toLowerCase())) { alerts.push(['warn', (l.company || l.email) + ': verify says ' + l.verify + ' – left approved (exception list)']); continue; }
    // Rihards' rule (same as the 12:37 sync had): Caution/Unknown + score 3 → on hold · Caution/Unknown + score 2 or Don't send → bad lead
    const st = l.verify !== "Don't send" && Number(l.score) >= 3 ? 'on_hold' : 'bad_lead';
    setStatus(l, st, 'Warmerly verification: ' + l.wmVerdict + ' + score ' + (l.score || '?'));
    log.push((l.company || l.email) + ' → ' + st + ' (' + l.wmVerdict + ')');
  }
  } catch (e) {
    if (e.status !== 429) throw e;
    settings.wm429Streak = (settings.wm429Streak || 0) + 1;
    log.push('Warmerly busy (rate limit) – the rest waits for the next hourly sync (' + settings.wm429Streak + ' hour(s) in a row)');
    if (settings.wm429Streak === 3) alerts.push(['warn', 'Warmerly rate limit 3 hours in a row – approved leads are going in slowly. Nothing is lost; tell Claude if it keeps happening.']);
    return;
  }
  settings.wm429Streak = 0;
  if (left) log.push(left + ' approved lead(s) left for the next hourly sync (time limit)');
}

// Bad address or blocked sending? Re-check the address: invalid = bad lead; still fine = WE were blocked.
export async function handleBounce(l, log, alerts) {
  let res = {};
  try { res = (await wm('/verify', { method: 'POST', body: { email: l.email } })).result || {}; } catch (e) { res = { status: 'error' }; }
  l.bounceCheck = { status: res.status, reason: res.reason, at: new Date().toISOString() };
  if (String(res.status).toLowerCase() === 'invalid' && !PROTECTED.includes(l.status) && !NEVER_CHANGE.includes(String(l.email).toLowerCase())) {
    setStatus(l, 'bad_lead', 'Warmerly: bounced – address does not exist (Verify: ' + (res.reason || 'invalid') + ')');
    log.push((l.company || l.email) + ' → bad lead (bounced, address invalid)');
    return 'bad_lead';
  }
  if (String(res.status).toLowerCase() === 'valid') {
    alerts.push(['stop', (l.company || l.email) + ' bounced but the address is valid – probably OUR sending was blocked. Check domain/DNS. Lead kept.']);
    return 'blocked_alert';
  }
  // catch-all / risky / unknown: we cannot tell – stop emailing it, ask Rihards
  if (!PROTECTED.includes(l.status) && !NEVER_CHANGE.includes(String(l.email).toLowerCase())) setStatus(l, 'on_hold', 'Warmerly: bounced – address cannot be confirmed (Verify: ' + (res.status || '?') + ')');
  alerts.push(['warn', (l.company || l.email) + ' bounced and the address cannot be confirmed (' + (res.status || '?') + ') – put on hold. Check the bounce email in Gmail.']);
  return 'on_hold';
}

// sending progress from Warmerly → panel (forward only; replies and bounces are NOT decided here)
async function progressSync(leads, snap, log, alerts) {
  const byEmail = Object.fromEntries(leads.filter((l) => l.email).map((l) => [l.email.toLowerCase(), l]));
  for (const c of Object.values(snap.campaigns || {})) {
    if (!c.settings || c.settings.status === 'draft') continue;
    for (const x of c.leads || []) {
      const l = byEmail[(x.email || '').toLowerCase()];
      if (!l) continue;
      l.wm = { status: x.status, step: x.currentStep, sent: x.sentCount, lastSentAt: x.lastSentAt, nextRunAt: x.nextRunAt, repliedAt: x.repliedAt, bouncedAt: x.bouncedAt, at: snap.at };
      if ((x.repliedAt || x.status === 'replied') && l.wmReplyPinged !== (x.repliedAt || 'yes')) {
        // backup bell only: the Gmail doorbell normally sorts + pings within 10 min. Ping here only if it hasn't after 30 min.
        const rt = x.repliedAt ? new Date(x.repliedAt).getTime() : Date.now();
        const handled = l.lastReplyAt && new Date(l.lastReplyAt).getTime() >= rt - 30 * 60e3;
        if (handled) l.wmReplyPinged = x.repliedAt || 'yes';
        else if (Date.now() - rt > 30 * 60e3) {
          l.wmReplyPinged = x.repliedAt || 'yes';
          await ntfy('reply', 'New reply from ' + (l.company || l.email) + ' (' + c.name + ') – not sorted automatically yet. Open Gmail; the evening check will sort it.');
        }
      }
      if (x.repliedAt || x.status === 'replied') {                // reply belongs to Gmail – only the safety alarm here
        const unhandled = ['approved', 'contacted', 'followup1', 'followup2', 'lost_silent'].includes(l.status);
        if (unhandled && Date.now() - new Date(x.repliedAt || snap.at).getTime() > 3 * 3600e3) alerts.push(['warn', 'Reply from ' + (l.company || l.email) + ' not handled yet (Warmerly saw it ' + String(x.repliedAt || '').slice(0, 16) + ')']);
        continue;
      }
      if (x.bouncedAt || x.status === 'bounced') {
        if (!l.wmBouncedAt) { l.wmBouncedAt = x.bouncedAt || snap.at; await handleBounce(l, log, alerts); }
        continue;
      }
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
// 16 Dec 2026 (Rihards): when no active campaign has a ramp any more (the old ones paused, the tests run with the ramp off),
// the panel keeps its own climb: the last day's total + 1 per sending day since, up to the mailbox's own limit (30).
// Never a jump – the same +1 a day as Warmerly's ramp.
export function ownRamp(prev, date, cap) {
  const max = cap || 30;
  if (!prev || !prev.T || !prev.date) return Math.min(15, max);
  let n = 0;
  for (let d = new Date(prev.date + 'T12:00:00Z'); ; ) {
    d = new Date(d.getTime() + 864e5);
    if (d.toISOString().slice(0, 10) > date.toISOString().slice(0, 10)) break;
    if ([1, 2, 3, 4, 5].includes(d.getUTCDay())) n++;
  }
  return Math.min(max, prev.T + n);
}
export function splitPlan(snap, date, prev = null) {
  const camps = Object.entries(snap.campaigns || {}).map(([id, c]) => ({ id, name: c.name, side: c.side, se: c.settings,
    q: ((c.stats && c.stats.leads) || {}).queued + ((c.stats && c.stats.leads) || {}).active || 0 }))
    .filter((c) => c.se && c.se.status === 'active' && c.q > 0);
  let T = Math.max(0, ...camps.map((c) => rampFor(c.se, date) || 0));
  const cap = snap.mailbox && snap.mailbox.dailyCampaignLimit;
  let source = 'warmerly ramp';
  if (!T && camps.length) { T = ownRamp(prev, date, cap); source = 'panel climb'; }
  if (cap) T = Math.min(T, cap);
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
  return { date: date.toISOString().slice(0, 10), T, source, lv, en, limits: { ...share(LV, lv), ...share(EN, en) }, names: Object.fromEntries(camps.map((c) => [c.id, c.name])) };
}

function nextSendingDay(from) {
  let d = new Date(from.getTime() + 864e5);
  while ([0, 6].includes(d.getUTCDay())) d = new Date(d.getTime() + 864e5);
  return new Date(d.toISOString().slice(0, 10) + 'T12:00:00Z');
}

async function dailyBalance(snap, settings, log, force = false) {
  const now = new Date();
  if (!force && now.getUTCHours() !== 23) return null;           // after every sending window has closed
  const plan = splitPlan(snap, nextSendingDay(now), settings.wmBalance);
  if (!plan) return null;
  if (!force && settings.wmBalanceDone === plan.date) return null;
  // 20 % rule (8 Dec 2026): a lane with a share (the losing cohort) is capped; the rest goes to the other campaigns of that side
  const sideOf = Object.fromEntries(Object.entries(snap.campaigns || {}).map(([id, c]) => [id, c.side]));
  plan.limits = applyCaps(plan.limits, { LV: plan.lv, EN: plan.en }, sideOf, capsFromBatches(settings.batches));
  const changed = [];
  for (const [id, n] of Object.entries(plan.limits)) {
    const cur = snap.campaigns[id] && snap.campaigns[id].settings && snap.campaigns[id].settings.dailyLimit;
    if (n > 0 && n !== cur) { await wm('/campaigns/' + id, { method: 'PATCH', body: { dailyLimit: n } }); changed.push(plan.names[id] + ' ' + cur + '→' + n); }
  }
  settings.wmBalanceDone = plan.date; settings.wmBalance = plan;
  log.push('daily split for ' + plan.date + ': T=' + plan.T + ' (' + plan.source + ') · LV ' + plan.lv + ' · EN ' + plan.en + (changed.length ? ' · ' + changed.join(', ') : ' · no change'));
  return plan;
}

// The hourly pipeline after the snapshot. Leads are re-read and written once.
export async function pipeline(snap, { forceBalance = false, forceFinder = false } = {}) {
  const [leads, settings, links] = await Promise.all([readJSON('leads', []), readJSON('settings', {}), readJSON('brief-links', {})]);
  const before = Object.fromEntries(leads.map((l) => [l.id, JSON.stringify(l)]));
  const linksBefore = new Set(Object.keys(links));
  const log = [], alerts = [], errors = [];
  const step = async (name, fn) => { try { await fn(); } catch (e) { errors.push(name + ': ' + (e.message || e)); } };
  const stopped = settings.emergencyPaused && (settings.emergencyPaused.ids || []).length;
  if (settings.cloudHolidays !== false) await step('holidays', () => holidays(settings, log, alerts));
  await step('progress', () => progressSync(leads, snap, log, alerts));
  await step('check 0', () => { for (const t of runCheck0(leads, settings.batches)) alerts.push(['warn', t]); });
  await step('check 1', () => { for (const t of runCheck1(snap, settings.batches, settings)) alerts.push(['warn', t]); });
  await step('check 4', () => { for (const t of runCheck4(leads, settings.batches)) alerts.push(['warn', t]); });
  await step('check 5', () => { for (const t of runCheck5(leads, settings.batches)) alerts.push(['warn', t]); });   // D6: reply reasons per batch half   // D5: personal-line reviews per batch half   // D3: deliverability per batch half → panel + ntfy   // D2: list quality per batch half → panel + ntfy
  await step('panel pushes', async () => { for (const x of panelPushes(leads, settings, await readJSON('runs', []), new Date(), snap)) alerts.push(x); });   // 8 Dec: you're-needed pushes to ntfy
  if (!stopped) {
    if (settings.cloudImport !== false) await step('verify + import', () => verifyAndImport(leads, links, log, alerts, settings));
    await step('daily split', () => dailyBalance(snap, settings, log, forceBalance));
    if (settings.cloudFinder !== false) await step('lead finder', () => leadFinder(leads, settings, log, alerts, { force: forceFinder }));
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
  for (const k of ['wmBalanceDone', 'wmBalance', 'finderDay', 'holidayPaused', 'holidayDone', 'wm429Streak', 'panelPush']) if (settings[k] !== undefined) fs2[k] = settings[k];
  for (const b of settings.batches || []) { const f = (fs2.batches || []).find((x) => x.id === b.id); if (f && b.check0) f.check0 = b.check0; if (f && b.check1) f.check1 = b.check1; if (f && b.check4) f.check4 = b.check4; if (f && b.check5) f.check5 = b.check5; }   // D2 / D3: only the check results
  await writeJSON('settings', fs2);
  const newCodes = Object.keys(links).filter((k) => !linksBefore.has(k));
  if (newCodes.length) { const fl = await readJSON('brief-links', {}); newCodes.forEach((k) => { fl[k] = links[k]; }); await writeJSON('brief-links', fl); }
  for (const [lvl, t] of alerts) await addAlert(lvl, t);
  for (const e of errors) await addAlert('warn', 'Cloud sync error – ' + e);
  if (log.length) await logChange('Warmerly', 'Cloud sync ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC: ' + log.join(' · '));
  return { log, errors };
}

// ======================= STEP 3 (3 Dec 2026): lead finder → panel waiting list (weekdays, once a day) =======================
// Two niches only (Rihards 6 Dec 2026): food & drink and cosmetics & personal care, alternating so both fill up.
// E2 (7 Dec): search words per niche + wider skip list live in finder.mjs; settings.finderFocus picks the niche.
const domOf = (u) => String(u || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];

function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const head = rows.shift() || [];
  return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

export async function leadFinder(leads, settings, log, alerts, { force = false } = {}) {
  const now = new Date(), day = now.toISOString().slice(0, 10);
  if (!force && ([0, 6].includes(now.getUTCDay()) || now.getUTCHours() !== 10 || settings.finderDay === day)) return;
  const quota = await wm('/leads/quota');
  if ((quota.used || 0) >= 480) { alerts.push(['warn', 'Warmerly lead exports almost used up (' + quota.used + '/' + quota.limit + ') – lead finder skipped']); settings.finderDay = day; return; }
  const fi = await readJSON('finder-inbox', []);
  const known = new Set(), doms = new Set();
  leads.forEach((x) => { if (x.email) known.add(x.email.toLowerCase()); if (x.website) doms.add(domOf(x.website)); });
  fi.forEach((x) => { known.add(x.email); if (x.website) doms.add(domOf(x.website)); });
  const start = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5) % keywordsFor(settings.finderFocus).length;
  const KEYWORDS = keywordsFor(settings.finderFocus);
  const picked = [], used = [];
  for (let k = 0; k < 3 && picked.length < 20; k++) {
    const kw = KEYWORDS[(start + k) % KEYWORDS.length]; used.push(kw);
    let res = null;
    for (const lim of [50, 25]) {                                   // big searches can time out (503) – narrow and retry
      try { res = await wm('/leads/search?q=' + encodeURIComponent(kw) + '&country=US&cat=onlinestores&limit=' + lim); break; }
      catch (e) { if (e.status !== 503) throw e; }
    }
    if (!res) { log.push('lead finder: "' + kw + '" timed out'); continue; }
    const rows = res.rows || [];
    const stat = { rows: rows.length, noEmail: 0, known: 0, skipWord: 0 };
    for (const r of rows) {
      const d = domOf(r.domain || r.websiteUrl), em = String(r.contactEmail || (r.allEmails || [])[0] || '').toLowerCase();
      if (!d) continue;
      if (em && !em.includes('@')) { stat.noEmail++; continue; }     // masked / no address
      if (doms.has(d) || (em && known.has(em))) { stat.known++; continue; }
      if (finderSkip({ companyName: r.companyName, industry: r.industry, domain: d })) { stat.skipWord++; continue; }
      if (picked.find((p) => p.d === d)) continue;
      picked.push({ d, kw, city: r.city || '' });
      if (picked.length >= 20) break;
    }
    log.push('lead finder "' + kw + '": ' + JSON.stringify(stat));
  }
  if (!picked.length) { log.push('lead finder: nothing new (' + used.join(', ') + ')'); settings.finderDay = day; return; }
  const csv = await wm('/leads/export', { method: 'POST', body: { domains: picked.map((p) => p.d) }, raw: true });
  let added = 0;
  for (const row of parseCsv(csv)) {
    const d = domOf(row.domain || row.website_url), em = String(row.email || '').trim().toLowerCase();
    if (!em.includes('@') || known.has(em) || doms.has(d)) continue;
    const p = picked.find((x) => x.d === d) || {};
    fi.push({ email: em, company: String(row.company_name || '').slice(0, 160), website: row.website_url || ('https://' + d), city: String(row.city || p.city || '').slice(0, 80), country: 'US', search: (p.kw || used[0]) + ' · US · Online stores', at: now.toISOString() });
    known.add(em); doms.add(d); added++;
  }
  await writeJSON('finder-inbox', fi);
  settings.finderDay = day;
  log.push('lead finder: exported ' + picked.length + ' (' + used.join(', ') + ') → ' + added + ' new in the waiting list (' + fi.length + ' waiting)');
}

// ======================= STEP 4 (3 Dec 2026): holiday pause / resume through the API =======================
const GROUPS = {
  LV: ['6d27b0ae-2788-492b-8a2f-a00f36db76da', '11c0a815-203f-4390-bc7a-2a7742c1edc0'],
  US: ['b61b6287-27e4-4292-9ee5-da52aaf7698f', 'bfe0ece0-6879-43a0-a661-9dead184ffa5'],
  EU: ['fa9cf352-f985-4dbd-bebc-b90e8b3b0882']
};
GROUPS.all = [...GROUPS.LV, ...GROUPS.US, ...GROUPS.EU];
export const HOLIDAYS = [
  ['2026-12-18', 'pause', ['all'], 'Christmas/New Year'], ['2027-01-05', 'resume', ['all'], 'Christmas over'],
  ['2027-03-25', 'pause', ['LV', 'EU'], 'Easter'], ['2027-03-30', 'resume', ['LV', 'EU'], 'Easter over'],
  ['2027-05-03', 'pause', ['LV'], '4 May holiday'], ['2027-05-05', 'resume', ['LV'], '4 May over'],
  ['2027-06-22', 'pause', ['LV'], 'Līgo/Jāņi'], ['2027-06-25', 'resume', ['LV'], 'Jāņi over'],
  ['2027-07-02', 'pause', ['US'], 'July 4'], ['2027-07-06', 'resume', ['US'], 'July 4 over'],
  ['2027-11-17', 'pause', ['LV'], '18 Nov holiday'], ['2027-11-19', 'resume', ['LV'], '18 Nov over'],
  ['2027-11-24', 'pause', ['US'], 'Thanksgiving + Black Friday'], ['2027-11-29', 'resume', ['US'], 'Thanksgiving over'],
  ['2027-12-17', 'pause', ['all'], 'Christmas/New Year'], ['2028-01-04', 'resume', ['all'], 'Christmas over']
];

// runs at 05:00 UTC (06:00 Stockholm) on the date – before any campaign starts sending
export async function holidays(settings, log, alerts, { force = false, date = null, entry = null } = {}) {
  const now = new Date(), day = date || now.toISOString().slice(0, 10);
  const h = entry || HOLIDAYS.find((x) => x[0] === day);
  // runs at 06:00 Stockholm; if anything failed it tries again every hour until 11:00 (UTC 5–10) – 4 Dec 2026
  if (!h || (!force && (now.getUTCHours() < 5 || now.getUTCHours() > 10 || settings.holidayDone === day))) return;
  const LIST = allCampaigns(settings), extra = Object.entries(LIST).filter(([, m]) => m.batch);
  // batch campaigns: all of them with 'all', Latvian ones with 'LV'
  const ids = [...new Set([...h[2].flatMap((g) => GROUPS[g] || []), ...extra.filter(([, m]) => h[2].includes('all') || (h[2].includes('LV') && m.side === 'LV')).map(([id]) => id)])];
  const done = [], failed = [];
  settings.holidayPaused = settings.holidayPaused || [];
  for (const id of ids) {
    try {
      if (h[1] === 'pause') {
        const c = await wm('/campaigns/' + id);
        if ((c.campaign || c).status !== 'active') continue;
        await wm('/campaigns/' + id + '/pause', { method: 'POST' });
        if (!settings.holidayPaused.includes(id)) settings.holidayPaused.push(id);
        done.push(nameOf(id, LIST));
      } else if (settings.holidayPaused.includes(id)) {
        await wm('/campaigns/' + id + '/resume', { method: 'POST' });
        settings.holidayPaused = settings.holidayPaused.filter((x) => x !== id);
        done.push(nameOf(id, LIST));
      }
    } catch (e) { failed.push(nameOf(id, LIST) + ': ' + (e.message || e)); }
  }
  const lastTry = force || now.getUTCHours() >= 10;
  if (failed.length && !lastTry) {           // not done yet: next hour tries the ones still missing
    log.push('Holiday ' + h[1] + ' (' + h[3] + '): ' + (done.join(', ') || 'none yet') + ' · will retry next hour: ' + failed.join('; '));
    return;
  }
  settings.holidayDone = day;
  const txt = 'Holiday ' + h[1] + ' (' + h[3] + '): ' + (done.join(', ') || 'nothing to do');
  log.push(txt);
  alerts.push([failed.length ? 'stop' : 'warn', (h[1] === 'pause' ? '🎄 Paused ' : '▶ Resumed ') + (done.join(', ') || 'nothing') + ' – ' + h[3] + (failed.length ? ' · FAILED: ' + failed.join('; ') + ' – do it in Warmerly yourself' : '')]);
}
