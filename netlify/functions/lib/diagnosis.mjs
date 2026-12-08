// D7 (Rihards, 6 Dec 2026, 22:08): the weekly diagnosis per batch half – System part one step 5.
// Order: data check (done by the weekly task: 5 random leads, panel vs Gmail and Warmerly; a mismatch stops it)
//   → too early under 30 sends → find the leak (funnel step furthest below target)
//   → checks 0–6 in order, stop at the first that FAILS (check 1 also stops when "not proven")
//   → conclusion: "fix X, not the email" or "which email + why".
// Checks 2–3 (opens) are "not available" until Warmerly support answers – skipped with a note.
// A check without enough data yet (0, 4, 5 "not yet", 5 "inconclusive") is skipped with a note, never guessed.
// Check 6: the email with the lowest reply rate (replies after it ÷ sent) among emails with 30+ sends, email 1 first
// on a tie; the box also shows sent / answered / yes / no / later / stop and the positive rate per email.
import { check0, gotEmail1 } from './bounce.mjs';
import { check1 } from './deliver.mjs';
import { check4 } from './linereview.mjs';
import { check5 } from './reasons.mjs';
import { batchName } from './batches.mjs';

const RANK = { contacted: 1, followup1: 1, followup2: 1, lost_silent: 1, replied: 2, recontact: 2, lost_no: 2, interested: 3, brief_sent: 3, lost_brief: 3,
  qualified: 4, concept_sent: 5, revision: 5, lost_ghost: 5, lost_price: 5, lost_concept: 5, won: 6, delivered: 6 };
export const rankOf = (l) => Math.max(RANK[l.status] || 0, ...(l.history || []).map((h) => RANK[h.s] || 0), (l.replies || []).length ? 2 : 0, gotEmail1(l) ? 1 : 0);
// funnel steps: [name, rank reached, target share of the step before]
const FUNNEL = [['replied', 2, 0.04], ['interested', 3, 0.30], ['brief', 4, 0.50], ['concept', 5, 0.90], ['paid', 6, 0.30]];
const STEPS = ['email1', 'fu1', 'fu2'], POS = { yes: 1, go: 1, brief: 1, changes: 1, reason: 1 };
const pct = (x) => Math.round(x * 1000) / 10 + '%';

export function funnel(leads) {
  const n = (r) => leads.filter((l) => rankOf(l) >= r).length, rows = [];
  let base = n(1);
  for (const [name, r, target] of FUNNEL) {
    const got = n(r);
    rows.push({ step: name, base, got, rate: base ? got / base : 0, target, judged: base >= 10 });
    base = got;
  }
  return rows;
}
export function leakOf(rows) {
  const judged = rows.filter((r) => r.judged && r.rate < r.target);
  if (!judged.length) return null;
  return judged.sort((a, b) => a.rate / a.target - b.rate / b.target)[0];   // furthest below its target
}

// per cold email: sent / answered / yes / no / later / stop
export function perEmail(leads) {
  const s = {}; STEPS.forEach((k) => { s[k] = { sent: 0, answered: 0, yes: 0, no: 0, later: 0, stop: 0 }; });
  for (const l of leads) {
    const sent = Number(l.wm && l.wm.sent) || 0, h = (st) => l.status === st || (l.history || []).some((x) => x.s === st);
    if (gotEmail1(l)) s.email1.sent++;
    if (sent >= 2 || h('followup1') || h('followup2')) s.fu1.sent++;
    if (sent >= 3 || h('followup2')) s.fu2.sent++;
    const seen = {};
    for (const r of l.replies || []) {
      if (!STEPS.includes(r.after)) continue;
      if (!seen[r.after]) { s[r.after].answered++; seen[r.after] = 1; }
      const k = POS[r.kind] ? 'yes' : ['no', 'later', 'stop'].includes(r.kind) ? r.kind : null;
      if (k) s[r.after][k]++;
    }
  }
  for (const k of STEPS) { const x = s[k]; x.replyRate = x.sent ? x.answered / x.sent : 0; x.yesRate = x.sent ? x.yes / x.sent : 0; }
  return s;
}
export function check6(stats) {
  const ok = STEPS.filter((k) => stats[k].sent >= 30);
  if (!ok.length) return { status: 'not-yet', text: 'no email has 30 sends yet' };
  const pick = ok.reduce((a, b) => (stats[b].replyRate < stats[a].replyRate ? b : a));   // STEPS order → email 1 wins a tie
  return { status: 'pick', email: pick, text: pick + ' has the lowest reply rate: ' + pct(stats[pick].replyRate) + ' (' + stats[pick].answered + ' of ' + stats[pick].sent + ')' };
}

const NAMES = ['list quality', 'deliverability', 'opens', 'opened but no reply', 'personal lines', 'targeting', 'which email'];
const FIX = { 0: 'the lead list', 1: 'the sending (deliverability)', 4: 'the personal-line writing', 5: 'the targeting (lead finding)' };
const LEAK_FIX = { interested: 'the reply handling / offer after the reply', brief: 'the brief form', concept: 'the concept speed', paid: 'the price / concept' };

export function diagnose(b, angle, leads, snap, settings = {}, dataCheck = null, now = Date.now()) {
  const at = new Date(now).toISOString(), out = { at, angle: Number(angle), checks: [], dataCheck };
  if (dataCheck && dataCheck.ok === false) return { ...out, stop: 'data', conclusion: 'Data check failed – the panel does not match Gmail / Warmerly (' + (dataCheck.note || 'see the run') + '). Fix the data first; no diagnosis this week.' };
  const sends = leads.filter(gotEmail1).length;
  if (sends < 30) return { ...out, tooEarly: true, conclusion: 'Too early – ' + sends + '/30 sent. No change.' };
  out.funnel = funnel(leads); out.leak = leakOf(out.funnel); out.emails = perEmail(leads);
  if (out.leak && LEAK_FIX[out.leak.step]) return { ...out, stop: 'leak', conclusion: 'The leak is after the reply – ' + out.leak.step + ' ' + pct(out.leak.rate) + ' (target ' + pct(out.leak.target) + '). Fix ' + LEAK_FIX[out.leak.step] + ', not the email.' };
  if (!out.leak) return { ...out, conclusion: 'No step is below its target – nothing to fix this week.' };
  const c0 = check0(leads), c1 = check1(snap, b, c0, settings, now), c4 = check4(leads, Number(angle) > 4 ? Number(angle) % 10 : Number(angle)), c5 = check5(leads);
  const list = [
    [0, c0.status, c0.status === 'fail' ? 'list bounces ' + pct(c0.rate) + (c0.worstSource ? ', worst source ' + c0.worstSource : '') : c0.status === 'pass' ? 'list bounces ' + pct(c0.rate) : 'from 30 sends'],
    [1, c1.status, c1.status === 'fail' ? c1.fails.join('; ') : c1.note || ''],
    [2, 'n/a', 'not available yet – waiting for Warmerly support'],
    [3, 'n/a', 'not available yet – waiting for Warmerly support'],
    [4, c4.status, c4.reviewed ? (c4.generic + c4.wrong) + ' of ' + c4.reviewed + ' reviewed lines generic / wrong' : 'no reviews yet'],
    [5, c5.status, c5.text]
  ];
  for (const [n, status, text] of list) {
    out.checks.push({ n, name: NAMES[n], status, text });
    if (status === 'fail' || (n === 1 && status === 'not-proven')) {
      return { ...out, stop: n, conclusion: 'Stops at check ' + n + ' (' + NAMES[n] + '): ' + text + '. Fix ' + FIX[n] + ', not the email.' + (n === 1 && status === 'not-proven' ? ' Run a placement test in Warmerly.' : '') };
    }
  }
  const c6 = check6(out.emails);
  out.checks.push({ n: 6, name: NAMES[6], status: c6.status, text: c6.text });
  if (c6.status !== 'pick') return { ...out, conclusion: 'Checks 0–5 passed or have too little data, but ' + c6.text + ' – too early to pick an email.' };
  const e = out.emails[c6.email];
  return { ...out, stop: 6, email: c6.email, conclusion: 'Which email: ' + c6.email + '. Why: ' + c6.text + '; yes ' + e.yes + ' (' + pct(e.yesRate) + '), no ' + e.no + ', later ' + e.later + ', stop ' + e.stop +
    '. Leak: replied ' + pct(out.leak.rate) + ' of contacted (target 4%). Checks 0, 1, 4, 5 passed or not judged yet; 2–3 not available.' };
}

export function runDiagnosis(leads, batches, snap, settings = {}, dataChecks = {}, now = Date.now()) {
  const pushes = [];
  for (const b of batches || []) {
    if (b.status === 'closed') continue;
    b.diagnosis = b.diagnosis || {};
    for (const a of b.angles || []) {
      const r = diagnose(b, a, leads.filter((l) => l.batch === b.id && String(l.batchHalf) === String(a)), snap, settings, dataChecks[b.id + '|' + a] || null, now);
      b.diagnosis[a] = r;
      pushes.push('Weekly diagnosis – ' + batchName(b) + ', angle ' + a + ' half: ' + r.conclusion);
    }
  }
  return pushes;
}
