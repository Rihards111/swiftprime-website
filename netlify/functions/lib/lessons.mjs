// Lesson memory (Rihards 7 Dec 2026, 19:53–20:13): what each batch half taught, so the next draft starts from it.
// (B) Rihards' "why I changed it" note when he edits a half's email → settings.tplNotes, with a scope tag.
// (A) a lesson card for each half when its batch closes → settings.lessons: package, result + strength, the diagnosis,
//     his notes, a scope SUGGESTED from the diagnosis (he can change it), and an optional own line.
// Scope: 'general' (every email) or an object of the blocks it applies to: {angle, framework, lane, niche, cohort, lang, part}.
// Notes are principles (what felt wrong · how it should feel · why · an example not to copy) – the Improver applies the
// principle and never copies the example word for word.
import { rankOf } from './diagnosis.mjs';
import { clearlyBetter } from './sig.mjs';
import { halfCounts } from './score.mjs';
import { laneOfHalf } from './lanes.mjs';
import { lineOn, angleOf } from './frameworks.mjs';
import { batchName } from './batches.mjs';

export const SCOPE_KINDS = ['general', 'angle', 'framework', 'offer', 'personal line', 'subject line', 'niche + new/running'];
const tier = (n) => (n < 30 ? 'too early' : n < 100 ? 'early signal' : n < 380 ? 'moderate' : 'high');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function halfOf(b, a) {
  return { batchId: b.id, batch: batchName(b), half: Number(a), angle: angleOf(a), framework: (b.frameworks || {})[a], lane: laneOfHalf(b, a), niche: b.niche, cohort: b.cohort, lang: b.lang || 'en' };
}

// a chosen scope kind → the scope object stored with the note / card
export function scopeFor(kind, h) {
  switch (kind) {
    case 'general': return 'general';
    case 'angle': return { angle: h.angle };
    case 'framework': return { angle: h.angle, framework: h.framework };
    case 'offer': return { lane: h.lane };
    case 'personal line': return { part: 'personal line', angle: h.angle };
    case 'subject line': return { part: 'subject line', angle: h.angle, framework: h.framework };
    case 'niche + new/running': return { niche: h.niche, cohort: h.cohort };
    case 'not a message lesson': return { none: true };
    default: return { angle: h.angle, framework: h.framework };
  }
}

// NOT VALID (Rihards 8 Dec 17:18): when either half's diagnosis stopped at the data check, check 0 (bounces) or check 1
// (delivery), the A/B result says nothing about the emails – no WON / LOST / TIE, nothing becomes champion.
const STOP_NAME = { data: 'the data check (panel vs Gmail / Warmerly)', 0: 'check 0 (bounces – the list)', 1: 'check 1 (delivery / spam)' };
export function invalidReason(b) {
  for (const a of b.angles || []) {
    const d = (b.diagnosis || {})[a];
    if (d && Object.prototype.hasOwnProperty.call(STOP_NAME, d.stop)) return 'angle ' + a + ' half failed ' + STOP_NAME[d.stop] + ' – fix that';
  }
  return null;
}

// the diagnosis decides which block a lesson belongs to (Rihards agreed 7 Dec 20:05)
export function suggestScope(diag) {
  if (!diag) return { kind: 'framework', why: 'no diagnosis yet – the half\'s angle + framework' };
  const s = diag.stop;
  if (s === 'data' || s === 0 || s === 1) return { kind: 'not a message lesson', why: 'the diagnosis stopped at ' + (s === 'data' ? 'the data check' : s === 0 ? 'check 0 (bounces – the list)' : 'check 1 (delivery)') + ' – the email text is not blamed' };
  if (s === 'leak') return { kind: 'not a message lesson', why: 'the leak is after the reply (' + ((diag.leak && diag.leak.step) || 'later step') + ') – not the cold email' };
  if (s === 2) return { kind: 'subject line', why: 'check 2 – few opens: the subject line (or sender name) of this angle + framework' };
  if (s === 3) return { kind: 'framework', why: 'check 3 – opened but no reply: the email 1 body of this angle + framework' };
  if (s === 4) return { kind: 'personal line', why: 'check 4 – too many generic / wrong personal lines' };
  if (s === 5) return { kind: 'niche + new/running', why: 'check 5 – mostly "wrong lead" reasons: targeting, not the email' };
  if (s === 6) return { kind: 'framework', why: 'check 6 – ' + (diag.email || 'one email') + ' is the weakest: this angle + framework' };
  return { kind: 'framework', why: diag.tooEarly ? 'too little data for a diagnosis' : 'no check failed' };
}

function resultOf(leads) {
  const sent = leads.filter((l) => rankOf(l) >= 1).length;
  return {
    sent, replied: leads.filter((l) => rankOf(l) >= 2).length, interested: leads.filter((l) => rankOf(l) >= 3).length,
    brief: leads.filter((l) => rankOf(l) >= 4).length, paid: leads.filter((l) => rankOf(l) >= 6).length,
    paidEur: leads.reduce((s, l) => s + (Number(l.value) > 0 ? Number(l.value) : 0), 0)
  };
}

// one card per half of a batch that has just closed (never twice for the same half)
export function lessonCards(b, leads, settings, now = new Date().toISOString(), snap = null) {
  const have = new Set((settings.lessons || []).map((x) => x.batchId + '|' + (x.half != null ? x.half : x.angle)));
  const res = {}, cards = [];
  for (const a of b.angles || []) res[a] = resultOf(leads.filter((l) => l.batch === b.id && String(l.batchHalf) === String(a)));
  for (const a of b.angles || []) {
    if (have.has(b.id + '|' + a)) continue;
    const h = halfOf(b, a), r = res[a], other = (b.angles || []).find((x) => x !== a), o = other != null ? res[other] : null;
    const rate = (x) => (x.sent ? x.replied / x.sent : 0);
    // judged on opens (angle test, once tracking works) or positive replies (12 Dec) – both halves on the same measure
    let hc = halfCounts(b, a, leads, settings, snap), ho = other != null ? halfCounts(b, other, leads, settings, snap) : null;
    if (ho && hc.metric !== ho.metric) { const s2 = { ...settings, opensReady: false }; hc = halfCounts(b, a, leads, s2, snap); ho = halfCounts(b, other, leads, s2, snap); }
    let verdict = 'no other half';
    const bad = invalidReason(b);
    if (o && bad) verdict = 'NOT VALID – ' + bad + ' first';   // 8 Dec 17:18: a half broken by the list / delivery / data → no winner
    else if (o) {   // 90 % rule (8 Dec 16:50): WON / LOST only when clearly better; otherwise a tie (the champion stays)
      const n = Math.min(r.sent, o.sent), t = tier(n);
      verdict = t === 'too early' || t === 'early signal' ? t + ' (' + n + ' each)'
        : (clearlyBetter(hc.hits, hc.n, ho.hits, ho.n) ? 'WON' : clearlyBetter(ho.hits, ho.n, hc.hits, hc.n) ? 'LOST' : 'TIE – not clearly different') + ' (' + t + ', ' + n + ' each, on ' + hc.metric + ')';
    }
    const role = b.kind === 'winner' ? (Number(a) === Number(b.champion) ? 'champion' : 'challenger') : 'test';
    const diag = (b.diagnosis || {})[a] || null, sug = suggestScope(diag);
    cards.push({
      id: uid(), at: now, ...h, personalLine: lineOn(h.framework) ? 'ON' : 'OFF',
      role, round: b.round || null, metric: hc.metric, rate: Math.round(hc.rate * 1000) / 10, vsRate: ho ? Math.round(ho.rate * 1000) / 10 : null, positive: hc.positive, result: r, replyRate: Math.round(rate(r) * 1000) / 10, vs: o ? { angle: other, replyRate: Math.round(rate(o) * 1000) / 10 } : null, verdict,
      diagnosis: diag ? diag.conclusion : 'no diagnosis yet', diagStop: diag ? diag.stop : null, diagEmail: diag && diag.email ? diag.email : null,
      notes: (settings.tplNotes || []).filter((n) => n.batchId === b.id && String(n.half != null ? n.half : n.angle) === String(a)).map((n) => n.text),
      scopeKind: sug.kind, scopeWhy: sug.why, scope: scopeFor(sug.kind, h), own: ''
    });
  }
  return cards;
}

// Rihards' edit note when he saves a half's email
export function editNote(b, a, text, kind, before, after, now = new Date().toISOString()) {
  const h = halfOf(b, a), k = SCOPE_KINDS.includes(kind) ? kind : 'framework';
  return { id: uid(), at: now, ...h, text: String(text).slice(0, 600), scopeKind: k, scope: scopeFor(k, h), before: before || null, after: after || null };
}

// a note repeated in 2+ different places → offer to make it general (Rihards 7 Dec 20:05)
export function promoteHints(notes) {
  const by = {};
  for (const n of notes || []) { if (n.scope === 'general') continue; const k = String(n.text || '').trim().toLowerCase(); if (!k) continue; (by[k] = by[k] || new Set()).add(n.batchId + '|' + n.angle); }
  return Object.entries(by).filter(([, s]) => s.size >= 2).map(([k]) => k);
}
