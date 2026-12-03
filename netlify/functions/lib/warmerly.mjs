// Warmerly API client + hourly snapshot + safety checks (3 Dec 2026).
// Read-only except: pausing/resuming campaigns (emergency stop, holidays) – never texts, never leads' panel status.
import { readJSON, writeJSON, env, uid } from './common.mjs';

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
    return { ok: r.status < 400, status: r.status };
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
  return { at: s.at, problems: probs, stopped, errors: s.errors };
}
