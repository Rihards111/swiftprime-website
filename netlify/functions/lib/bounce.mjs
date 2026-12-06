// D2 (Rihards, 6 Dec 2026, 21:02): bounce rate per batch half and check 0 of the diagnosis (list quality).
// Every bounce is re-checked with Warmerly Verify (handleBounce → lead.bounceCheck):
//   invalid           → address does not exist  = LIST problem
//   valid             → address exists          = OUR SENDING problem (check 1, spam) – not counted for check 0
//   anything else     → can't confirm           = LIST problem
//   not re-checked yet → shown apart, not counted until checked
// Check 0 FAILS when list bounces are over 2 % of the half's sends, judged only from 30 sends and with at least
// 2 list bounces. A fail = red in the panel + a push to the ntfy app; no automatic pause (the 20 % spike stop stays).
import { batchName } from './batches.mjs';
export const gotEmail1 = (l) => !!((l.wm && Number(l.wm.sent) >= 1) || l.wmBouncedAt || (l.history || []).some((h) => h.s === 'contacted') || (l.status === 'contacted'));

export function bounceKind(l) {
  if (!l.wmBouncedAt) return null;
  const st = String((l.bounceCheck && l.bounceCheck.status) || '').toLowerCase();
  if (!st) return 'unchecked';
  if (st === 'invalid') return 'list-missing';
  if (st === 'valid') return 'sending';
  return 'list-unconfirmed';
}

export function check0(leads) {
  const sent = leads.filter(gotEmail1), out = { sends: sent.length, list: 0, sending: 0, unchecked: 0, bySource: {}, byVerify: {} };
  for (const l of sent) {
    const k = bounceKind(l);
    if (!k) continue;
    if (k === 'sending') { out.sending++; continue; }
    if (k === 'unchecked') { out.unchecked++; continue; }
    out.list++;
    const src = l.source || 'other', v = l.verify || 'not verified';
    out.bySource[src] = (out.bySource[src] || 0) + 1;
    out.byVerify[v] = (out.byVerify[v] || 0) + 1;
  }
  out.rate = out.sends ? out.list / out.sends : 0;
  out.status = out.sends < 30 ? 'not-yet' : out.list >= 2 && out.rate > 0.02 ? 'fail' : 'pass';
  const worst = Object.entries(out.bySource).sort((a, b) => b[1] - a[1])[0];
  out.worstSource = worst ? worst[0] + ' (' + worst[1] + ' of ' + out.list + ')' : null;
  return out;
}

// all open / paused batches: store the result per half, and return a push text for every half that newly failed
export function runCheck0(leads, batches, now = new Date().toISOString()) {
  const pushes = [];
  for (const b of batches || []) {
    if (b.status === 'closed') continue;
    b.check0 = b.check0 || {};
    for (const a of b.angles || []) {
      const r = check0(leads.filter((l) => l.batch === b.id && String(l.batchHalf) === String(a)));
      const was = b.check0[a] && b.check0[a].status;
      b.check0[a] = { ...r, at: now, alertedAt: (b.check0[a] && b.check0[a].alertedAt) || null };
      if (r.status === 'fail' && was !== 'fail') {
        b.check0[a].alertedAt = now;
        pushes.push('Check 0 failed – list quality: angle ' + a + ' half of ' + batchName(b) + ' has ' + r.list + ' list bounces of ' + r.sends + ' sent (' + (Math.round(r.rate * 1000) / 10) + '%, limit 2%). Fix the list, not the email' + (r.worstSource ? ' – worst source: ' + r.worstSource : '') + '.');
      }
    }
  }
  return pushes;
}
