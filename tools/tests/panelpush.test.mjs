import { morningList, panelPushes } from '../../netlify/functions/lib/panelpush.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const B = { id: 'b', status: 'open', niche: 'cosmetics & personal care', cohort: 'new', angles: [1, 3], frameworks: { 1: 'PAS', 3: 'Value-First' },
  templates: { 1: {}, 3: {} }, selfCheck: { 1: { tplFails: [] }, 3: { tplFails: [] } } };
const leads = [{ id: 'a', status: 'found', batch: 'b', batchHalf: 1 }, { id: 'c', status: 'found', batch: 'b', batchHalf: 3, personalLineOn: true },
  ...Array.from({ length: 22 }, (_, i) => ({ id: 'q' + i, status: 'queued', nicheGroup: 'food & drink', stage: 'running', queueReason: 'no open batch for food & drink · running' }))];
const st = { batches: [B] };
const m = morningList(leads, st);
t(m.some((x) => /2 lead\(s\) to approve/.test(x)) && m.some((x) => /1 personal line/.test(x)) && m.some((x) => /emails waiting for Go/.test(x)) && m.some((x) => /22 leads waiting – no open batch for food & drink · running/.test(x)), 'morning list items', m.join(' | '));
const morning = new Date('2026-12-09T07:05:00Z');   // 08:05 Stockholm
let p = panelPushes(leads, st, [], morning);
t(p.length === 1 && /Panel today/.test(p[0][1]), 'one morning push');
t(panelPushes(leads, st, [], new Date('2026-12-09T08:05:00Z')).length === 0, 'not repeated the same day');
// Go pressed, link missing
B.goAt = 'x'; st.panelPush = {};
t(morningList(leads, st).some((x) => /paste the Warmerly campaign link/.test(x)), 'missing campaign link listed after Go');
// 100 sent
const sent = Array.from({ length: 100 }, (_, i) => ({ id: 's' + i, status: 'contacted', batch: 'b', batchHalf: 3, history: [] }));
p = panelPushes(sent, st, [], new Date('2026-12-09T13:00:00Z'));
t(p.some((x) => /angle 3: 100 sent – first real result/.test(x[1])) && panelPushes(sent, st, [], new Date('2026-12-09T14:00:00Z')).length === 0, '100 sent pushed once');
// finder low
st.finderFocus = 'cosmetics & personal care';
const runs = [{ at: '2026-12-09T03:40:00Z', trigger: 'nightly', niches: { 'cosmetics & personal care': 2 } }, { at: '2026-12-08T03:40:00Z', trigger: 'nightly', niches: { 'cosmetics & personal care': 1 } }];
p = panelPushes([], st, runs, new Date('2026-12-09T13:00:00Z'));
t(p.some((x) => x[0] === 'warn' && /under 3 cosmetics/.test(x[1])) && panelPushes([], st, runs, new Date('2026-12-09T14:00:00Z')).length === 0, 'finder push after 2 low nights, once');
t(panelPushes([], { ...st, panelPush: {} }, [runs[0], { ...runs[1], niches: { 'cosmetics & personal care': 5 } }], new Date('2026-12-09T13:00:00Z')).length === 0, 'one low night is not enough');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
