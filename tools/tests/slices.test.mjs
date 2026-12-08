import { bySlice } from '../../netlify/functions/lib/slices.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const L = [
  ...Array.from({ length: 50 }, (_, i) => ({ id: 'a' + i, batch: 'b1', batchHalf: 1, batchAngle: 1, framework: 'PAS', lane: 2, nicheGroup: 'cosmetics & personal care', stage: 'running', status: i < 3 ? 'replied' : 'contacted', history: [] })),
  ...Array.from({ length: 40 }, (_, i) => ({ id: 'b' + i, batch: 'b2', batchHalf: 11, framework: 'Mix 2 (PAS + Social Proof)', lane: 4, nicheGroup: 'cosmetics & personal care', stage: 'running', status: i === 0 ? 'won' : 'contacted', value: i === 0 ? 450 : 0, history: [] })),
  ...Array.from({ length: 20 }, (_, i) => ({ id: 'c' + i, nicheGroup: 'cosmetics & personal care', status: i < 2 ? 'replied' : 'contacted', history: [] })),
  { id: 'd', batch: 'b1', batchHalf: 1, status: 'approved', history: [] }, { id: 'test-1', batch: 'b1', status: 'won', value: 999, history: [] }
];
const r = bySlice(L, ['niche', 'angle', 'framework', 'lane']);
t(r.rows.length === 2, 'two slices from two batches');
const top = r.rows[0];
t(top.parts.join(' | ') === 'cosmetics & personal care | 1 | Mix 2 (PAS + Social Proof) | lane 4' && top.eurPer100 === 1125, 'ranked by € per 100 sent; half key 11 reads as angle 1', top.key);
t(r.rows[1].sent === 50 && r.rows[1].replyRate === 6, 'reply rate per slice');
t(r.before.sent === 20 && r.before.replied === 2, 'leads from before the batches are one separate row');
t(r.rows.every((x) => x.strength === 'early signal'), 'strength label per slice');
t(bySlice(L, ['cohort']).rows.length === 1, 'any grouping works (by new/running only)');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
