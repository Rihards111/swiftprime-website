// D3 (Rihards, 6 Dec 2026, 21:17): check 1 of the diagnosis – does the email reach the inbox (deliverability).
// Read from the hourly Warmerly reading (snapshot) + D2's "valid address" bounces of the half.
//   FAIL  (diagnosis stops here, ntfy push; fix = deliverability, not the email text):
//         SPF / DKIM / DMARC not passing · domain or IP on a blocklist · mailbox needs reconnecting or its sending is
//         paused · latest placement test marked worse or below the pass score · 2+ bounces with a VALID address in the half
//   NOT PROVEN (diagnosis stops here, no push): no placement test that is under 30 days old AND newer than the batch's
//         opening – run one in Warmerly (1 before each new batch, 1 a month in between, 1 extra if replies drop)
//   WARN  (shown, never fails): DNS findings such as SPF ~all / DMARC p=none
// The placement pass score is 80 (Rihards 8 Dec 17:04; settings.placementPassScore can override it);
// until then a fresh test passes with the note "pass score not set yet".
import { batchName } from './batches.mjs';
const DAY = 864e5;
const okDns = (v) => String(v || '').toLowerCase() === 'pass';

export function check1(snap, batch, check0Half, settings = {}, now = Date.now()) {
  const fails = [], warns = [], s = snap || {}, d = s.dns || {}, m = s.mailbox || {}, pl = (s.placement && s.placement.summary) || {};
  if (!s.at) return { status: 'not-proven', fails, warns, note: 'no Warmerly reading yet' };
  for (const k of ['spf', 'dkim', 'dmarc']) if (!okDns(d[k])) fails.push(k.toUpperCase() + ' is ' + (d[k] || 'missing'));
  const dbl = d.domainBlocklist && String(d.domainBlocklist.status || '').toLowerCase();
  if (dbl && dbl !== 'clean') fails.push('domain on a blocklist (' + ((d.domainBlocklist.listings || []).join(', ') || dbl) + ')');
  const ibl = d.ipBlocklist && String(d.ipBlocklist.status || '').toLowerCase();
  if (ibl && ibl !== 'clean') fails.push('sending IP on a blocklist');
  if (m.needsReconnect) fails.push('mailbox needs reconnecting in Warmerly');
  if (m.campaignSendingPausedAt) fails.push('mailbox sending paused by Warmerly' + (m.campaignSendingPauseReason ? ' (' + m.campaignSendingPauseReason + ')' : ''));
  if (check0Half && check0Half.sending >= 2) fails.push(check0Half.sending + ' bounces with a VALID address in this half – our sending is being blocked');
  for (const f of d.findings || []) warns.push(f);
  // placement test
  const at = pl.latestStartedAt ? Date.parse(pl.latestStartedAt) : NaN, opened = batch && batch.openedAt ? Date.parse(batch.openedAt) : 0;
  const fresh = !isNaN(at) && now - at <= 30 * DAY && at >= opened;
  let note = '';
  if (fresh) {
    const pass = Number(settings.placementPassScore ?? 80);   // 80 agreed by Rihards 8 Dec 17:04
    // Warmerly's "degraded" = a limited test (few seed inboxes), not "worse" (7 Dec) – noted, never a fail
    const t0 = (snap.placement.tests || [])[0], sm = t0 && t0.details && t0.details.summary;
    if (sm && (sm.spam > 0 || sm.missing > 0)) fails.push('placement test: ' + sm.spam + ' in spam, ' + sm.missing + ' missing of ' + (sm.inbox + sm.spam + sm.missing + (sm.promotions || 0)) + ' test inboxes');
    if (pl.latestScore != null && pass && Number(pl.latestScore) < pass) fails.push('placement score ' + pl.latestScore + ' below the pass score ' + pass);
    note = 'placement score ' + (pl.latestScore ?? '?') + ' (' + String(pl.latestStartedAt).slice(0, 10) + ')' + (pl.latestDegraded ? ' – limited test (few test inboxes)' : '') + (pass ? '' : ' – pass score not set yet');
  }
  const status = fails.length ? 'fail' : fresh ? 'pass' : 'not-proven';
  if (!fresh) note = isNaN(at) ? 'no placement test yet – run one in Warmerly' : 'placement test from ' + String(pl.latestStartedAt).slice(0, 10) + ' is too old or older than this batch – run a new one';
  return { status, fails, warns, note };
}

export function runCheck1(snap, batches, settings = {}, now = Date.now()) {
  const pushes = [];
  for (const b of batches || []) {
    if (b.status === 'closed') continue;
    b.check1 = b.check1 || {};
    for (const a of b.angles || []) {
      const r = check1(snap, b, (b.check0 || {})[a], settings, now), was = b.check1[a] && b.check1[a].status;
      b.check1[a] = { ...r, at: new Date(now).toISOString() };
      if (r.status === 'fail' && was !== 'fail') pushes.push('Check 1 failed – deliverability, angle ' + a + ' half of ' + batchName(b) + ': ' + r.fails.join('; ') + '. Fix the sending, not the email text.');
    }
  }
  return pushes;
}
