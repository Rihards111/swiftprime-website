// The rules agreed 8 Dec 16:50: 90 % rule, tie = champion stays, frameworks settled after 2 failed challengers, "getting weaker" push
import { clearlyBetter, pBetter } from '../../netlify/functions/lib/sig.mjs';
import { suggestChallenger } from '../../netlify/functions/lib/winner.mjs';
import { lessonCards } from '../../netlify/functions/lib/lessons.mjs';
import { panelPushes, weakerPackages } from '../../netlify/functions/lib/panelpush.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
// 90 % rule
t(clearlyBetter(10, 100, 4, 100) && !clearlyBetter(9, 100, 4, 100), '100 each: champion 4 → challenger needs 10 (9 is not enough)', pBetter(4, 100, 10, 100).toFixed(3) + ' / ' + pBetter(4, 100, 9, 100).toFixed(3));
t(clearlyBetter(24, 380, 15, 380) && !clearlyBetter(23, 380, 15, 380), '380 each: 15 → 24');
t(!clearlyBetter(4, 100, 10, 100) && !clearlyBetter(5, 100, 5, 100) && !clearlyBetter(1, 0, 0, 100), 'worse, equal or empty never wins');
// lesson cards: a tie
const b = { id: 'w1', kind: 'winner', champion: 1, round: 'framework', niche: 'n', cohort: 'new', lang: 'en', angles: [1, 11], frameworks: { 1: 'PAS', 11: 'Mix 1 (PAS + Value-First)' }, diagnosis: {} };
const L = [];
for (let i = 0; i < 100; i++) L.push({ id: 'a' + i, batch: 'w1', batchHalf: 1, status: i < 4 ? 'replied' : 'contacted', history: [] });
for (let i = 0; i < 100; i++) L.push({ id: 'c' + i, batch: 'w1', batchHalf: 11, status: i < 7 ? 'replied' : 'contacted', history: [] });
const cards = lessonCards(b, L, { tplNotes: [], lessons: [] });
const ch = cards.find((c) => c.role === 'challenger'), cp = cards.find((c) => c.role === 'champion');
t(ch && cp && /^TIE – not clearly different \(moderate/.test(ch.verdict) && ch.round === 'framework', '4 vs 7 at 100 each → TIE, roles saved', ch && ch.verdict);
// frameworks settled after 2 failed challengers in a row
const base = { niche: 'n', cohort: 'new', lang: 'en' };
const leads = Array.from({ length: 40 }, () => ({ status: 'found', nicheGroup: 'n', stage: 'new', angleScores: { 1: 3, 2: 0, 3: 0, 4: 0 } }));
const fr = (fw, v, at) => ({ ...base, angle: 1, framework: fw, role: 'challenger', round: 'framework', verdict: v, at });
let s = suggestChallenger({ ...base, leads, lessons: [fr('Mix 1 (PAS + Value-First)', 'TIE – not clearly different (moderate, 100 each)', '2026-12-01')], champion: { angle: 1, framework: 'PAS' } });
t(s.type === 'framework', '1 failed challenger → still a framework round', s.reason);
s = suggestChallenger({ ...base, leads, lessons: [fr('Mix 1 (PAS + Value-First)', 'TIE – not clearly different (moderate, 100 each)', '2026-12-01'), fr('Mix 4 (AIDA + Value-First)', 'LOST (moderate, 100 each)', '2026-12-05')], champion: { angle: 1, framework: 'PAS' } });
t(s.type === null && s.settled && /frameworks settled/.test(s.reason) && /getting weaker/.test(s.reason), '2 failed in a row → settled, keep the champion', s.reason);
s = suggestChallenger({ ...base, leads, lessons: [fr('Mix 1 (PAS + Value-First)', 'TIE – not clearly different (moderate, 100 each)', '2026-12-01'), fr('Mix 4 (AIDA + Value-First)', 'WON (moderate, 100 each)', '2026-12-05')], champion: { angle: 1, framework: 'Mix 4 (AIDA + Value-First)' } });
t(s.type !== null || !s.settled, 'a win resets the count');
// getting weaker
const now = new Date('2026-12-30T10:00:00Z'), st = { batches: [{ id: 'w2', status: 'open', kind: 'winner', champion: 1, angles: [1, 11] }] };
const pk = { nicheGroup: 'n', stage: 'new', batchAngle: 1, framework: 'PAS', lane: 1, status: 'contacted' };
const W = [];
for (let i = 0; i < 150; i++) W.push({ ...pk, id: 'e' + i, batch: 'old', batchHalf: 1, exportedAt: '2026-11-0' + (1 + (i % 9)) + 'T10:00:00Z', replies: i % 10 === 0 ? [{}] : [] });   // 10 %
for (let i = 0; i < 100; i++) W.push({ ...pk, id: 'l' + i, batch: 'w2', batchHalf: 1, exportedAt: '2026-12-1' + (i % 9) + 'T10:00:00Z', replies: i < 3 ? [{}] : [] });               // 3 %
const w = weakerPackages(W, st, now);
t(w.length === 1 && w[0].last === 3 && w[0].before === 10, 'last 100 at under half the earlier rate → weaker', JSON.stringify(w));
const p1 = panelPushes(W, st, [], now).filter((x) => /getting weaker/.test(x[1])), p2 = panelPushes(W, st, [], now).filter((x) => /getting weaker/.test(x[1]));
t(p1.length === 1 && p2.length === 0, 'one push only', p1[0] && p1[0][1]);
t(weakerPackages(W, st, new Date('2026-12-20T10:00:00Z')).length === 0, 'sends younger than a week are not counted yet');
if (bad) { console.log(bad + ' failed'); process.exit(1); }
