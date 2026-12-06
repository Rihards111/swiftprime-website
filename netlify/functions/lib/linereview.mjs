// D5 (Rihards, 6 Dec 2026, 21:46): line reviews – Good · Generic · Wrong (wrong product or fact) + optional note.
// A Generic / Wrong line can't go out until it changes: the nightly run rewrites it (it learns from the reviewed examples),
// or Rihards edits it himself – his edit always wins. The verdict belongs to the exact text it was given on.
// Check 4 of the diagnosis (personal line accuracy) FAILS when Generic + Wrong are over 20 % of the reviewed lines
// of a batch half, judged from 10 reviews; a fail = red in the panel + ntfy push; the fix is the line writing.
import { batchName } from './batches.mjs';

const VERDICTS = ['good', 'generic', 'wrong'];

export function reviewLine(lead, angle, verdict, note = '', by = 'Rihards', now = new Date().toISOString()) {
  const slot = String(angle), line = String((lead.personalLines || {})[slot] || '').trim();
  if (!VERDICTS.includes(verdict)) throw new Error('verdict must be good, generic or wrong');
  if (!line) throw new Error('no personal line for angle ' + slot);
  lead.lineReviews = lead.lineReviews || {};
  lead.lineReviews[slot] = { verdict, note: String(note || '').slice(0, 300), line, at: now, by };
  (lead.lineReviewLog = lead.lineReviewLog || []).push({ angle: Number(slot), verdict, note: String(note || '').slice(0, 300), line, at: now });
  // Generic / Wrong: the nightly run may rewrite this slot again, even if Rihards had edited it before
  if (verdict !== 'good' && lead.personalLinesEdited && lead.personalLinesEdited[slot]) { delete lead.personalLinesEdited[slot]; }
  return lead.lineReviews[slot];
}

// the line of this slot is blocked while its current text still carries a Generic / Wrong verdict
export function reviewBlocked(lead, angle) {
  const slot = String(angle), r = (lead.lineReviews || {})[slot], line = String((lead.personalLines || {})[slot] || '').trim();
  return !!(r && r.verdict !== 'good' && r.line === line);
}

// counts for one set of leads (a batch half): the verdict on the line of that half's angle
export function check4(leads, angle) {
  const out = { reviewed: 0, good: 0, generic: 0, wrong: 0 };
  for (const l of leads) {
    const r = (l.lineReviewLog || []).filter((x) => String(x.angle) === String(angle)).slice(-1)[0];
    if (!r) continue;
    out.reviewed++; out[r.verdict]++;
  }
  out.rate = out.reviewed ? (out.generic + out.wrong) / out.reviewed : 0;
  out.status = out.reviewed < 10 ? 'not-yet' : out.rate > 0.2 ? 'fail' : 'pass';
  return out;
}

export function runCheck4(leads, batches, now = new Date().toISOString()) {
  const pushes = [];
  for (const b of batches || []) {
    if (b.status === 'closed') continue;
    b.check4 = b.check4 || {};
    for (const a of b.angles || []) {
      const r = check4(leads.filter((l) => l.batch === b.id && String(l.batchHalf) === String(a)), a), was = b.check4[a] && b.check4[a].status;
      b.check4[a] = { ...r, at: now };
      if (r.status === 'fail' && was !== 'fail') pushes.push('Check 4 failed – personal lines, angle ' + a + ' half of ' + batchName(b) + ': ' + (r.generic + r.wrong) + ' of ' + r.reviewed + ' reviewed lines are generic or wrong (' + Math.round(r.rate * 100) + '%, limit 20%). Fix the line writing, not the email.');
    }
  }
  return pushes;
}

// what the nightly run learns from: the newest reviewed lines, good ones and generic / wrong ones with Rihards' notes
export function lineExamples(leads, n = 25) {
  const all = [];
  for (const l of leads) for (const r of l.lineReviewLog || []) all.push({ company: l.company, niche: l.nicheGroup || l.niche || '', country: l.country || '', angle: r.angle, verdict: r.verdict, note: r.note, line: r.line, at: r.at });
  all.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { good: all.filter((x) => x.verdict === 'good').slice(0, n), bad: all.filter((x) => x.verdict !== 'good').slice(0, n), total: all.length };
}
