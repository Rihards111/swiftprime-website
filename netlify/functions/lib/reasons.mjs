// D6 (Rihards, 6 Dec 2026, 21:54): reply reasons per batch half → check 5 of the diagnosis (wrong leads or wrong email).
// The doorbell saves one reason per lead (lead.reason). Groups:
//   WRONG LEADS: designer · redesigned · notdecider · closing
//   WRONG EMAIL: happy · trust · budget
//   NEUTRAL (counted, not judged): timing · other · no reason given (also a "stop" with no reason)
// judged = wrong leads + wrong email. Under 5 judged → "Too few reasons yet (x/5)". 5–9 = early signal, 10+ = stronger.
// Wrong leads more than half of judged → FAIL: fix the targeting (lead finding), not the email; tie → inconclusive,
// look at the leads; wrong email bigger → passes on to check 6 (which email). One ntfy push when a half newly fails.
import { batchName } from './batches.mjs';

export const WRONG_LEADS = ['designer', 'redesigned', 'notdecider', 'closing'];
export const WRONG_EMAIL = ['happy', 'trust', 'budget'];
const STEPS = ['email1', 'fu1', 'fu2'];

// Rihards 22:08: reasons come from the NO, LATER and STOP replies to the cold emails – consistently; a "yes" is not counted.
// One per lead: its latest no / later / stop reply; the reason on that reply, else the lead's saved reason
// (an answer to the "why no?" question lands on the lead), else "no reason given".
const PUSHBACK = ['no', 'later', 'stop'];
function pushback(l) {
  const rs = (l.replies || []).filter((r) => STEPS.includes(r.after) && PUSHBACK.includes(r.kind));
  if (rs.length) { const last = rs[rs.length - 1]; return { kind: last.kind, reason: last.reason || l.reason || 'none' }; }
  // older leads without a reply log: their status tells the kind
  if (!(l.replies || []).length && STEPS.includes(l.repliedAfter)) {
    const k = l.status === 'dnc' ? 'stop' : l.status === 'recontact' ? 'later' : ['lost_no', 'lost_price'].includes(l.status) ? 'no' : null;
    if (k) return { kind: k, reason: l.reason || 'none' };
  }
  return null;
}

export function check5(leads) {
  const out = { answered: 0, wrongLeads: 0, wrongEmail: 0, neutral: 0, byKind: { no: 0, later: 0, stop: 0 }, byReason: {}, bySource: {}, byCohort: {} };
  for (const l of leads) {
    const p = pushback(l);
    if (!p) continue;
    out.answered++; out.byKind[p.kind]++;
    const r = p.reason;
    out.byReason[r] = (out.byReason[r] || 0) + 1;
    if (WRONG_LEADS.includes(r)) {
      out.wrongLeads++;
      const s = l.source || 'other', c = l.stage || 'stage unknown';
      out.bySource[s] = (out.bySource[s] || 0) + 1; out.byCohort[c] = (out.byCohort[c] || 0) + 1;
    } else if (WRONG_EMAIL.includes(r)) out.wrongEmail++;
    else out.neutral++;
  }
  out.judged = out.wrongLeads + out.wrongEmail;
  const top = (o) => { const e = Object.entries(o).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] + ' (' + e[1] + ')' : null; };
  out.source = top(out.bySource); out.cohort = top(out.byCohort);
  out.strength = out.judged >= 10 ? 'stronger signal' : out.judged >= 5 ? 'early signal' : null;
  if (out.judged < 5) { out.status = 'not-yet'; out.text = 'Too few reasons yet (' + out.judged + '/5)'; }
  else if (out.wrongLeads === out.wrongEmail) { out.status = 'inconclusive'; out.text = 'Inconclusive – ' + out.wrongLeads + ' wrong-lead vs ' + out.wrongEmail + ' wrong-email reasons: look at the leads'; }
  else if (out.wrongLeads * 2 > out.judged) { out.status = 'fail'; out.text = 'Wrong leads – ' + out.wrongLeads + ' of ' + out.judged + ' judged reasons (' + out.strength + '): fix the targeting, not the email' + (out.source ? ' – mostly from ' + out.source : '') + (out.cohort ? ', cohort ' + out.cohort : ''); }
  else { out.status = 'pass'; out.text = 'Wrong email – ' + out.wrongEmail + ' of ' + out.judged + ' judged reasons (' + out.strength + '): go on to check 6 (which email)'; }
  return out;
}

export function runCheck5(leads, batches, now = new Date().toISOString()) {
  const pushes = [];
  for (const b of batches || []) {
    if (b.status === 'closed') continue;
    b.check5 = b.check5 || {};
    for (const a of b.angles || []) {
      const r = check5(leads.filter((l) => l.batch === b.id && String(l.batchHalf) === String(a))), was = b.check5[a] && b.check5[a].status;
      b.check5[a] = { ...r, at: now };
      if (r.status === 'fail' && was !== 'fail') pushes.push('Check 5 failed – angle ' + a + ' half of ' + batchName(b) + ': ' + r.text + '.');
    }
  }
  return pushes;
}
