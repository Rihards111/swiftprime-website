import { keywordsFor, finderSkip, FINDER_KEYWORDS } from '../../netlify/functions/lib/finder.mjs';
import { supplyBySource } from '../../netlify/functions/lib/supply.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
// A – search words and skip list
t(keywordsFor('cosmetics & personal care').every((k) => FINDER_KEYWORDS['cosmetics & personal care'].includes(k)) && !keywordsFor('cosmetics & personal care').includes('coffee'), 'cosmetics focus → cosmetics words only');
t(keywordsFor('').includes('cold brew') && keywordsFor('').includes('candles') && keywordsFor('')[0] === 'skincare' && keywordsFor('')[1] === 'cold brew' && keywordsFor('')[3] === 'candles', 'no focus → all four niches alternating (12 Dec)');
const skip = ['Bright Smile Dental', 'Smith Orthodontics', 'Glow Med Spa', 'Anna Lee Photography', 'Austin Dermatology', 'Back In Line Chiropractic', 'Lux Lash Studio', 'Pure Aesthetics Clinic', 'Core Fitness'];
const keep = ['Lavender Aromatherapy Soap Co', 'Spatula Sauce Co', 'Studio Soap Works', 'Wildflower Honey', 'Bold Beautiful Cosmetics', 'Tallowbourn', 'Cafecito Coffee Roasters', 'Lash Serum Labs'];
const s = skip.filter((n) => !finderSkip({ companyName: n }));
t(!s.length, 'services skipped before export', s.join(', '));
const k = keep.filter((n) => finderSkip({ companyName: n }));
t(!k.length, 'product brands kept (aromatherapy, spatula, studio, cafecito, lash serum)', k.join(', '));
t(finderSkip({ companyName: 'Glow', industry: 'Health, Wellness and Fitness – Dental' }) && finderSkip({ companyName: 'X', domain: 'brightdental.com' }), 'industry and domain are checked too');
// C – supply per source
const now = Date.parse('2026-12-08T12:00:00Z');
const runs = [
  { at: '2026-12-08T03:40:00Z', sources: { 'Warmerly finder': 7, USPTO: 3 }, dropped: 25, droppedBySource: { 'Warmerly finder': { 'not a product brand': 9, 'score 1': 4 }, USPTO: { 'lawyer-filed': 12 } } },
  { at: '2026-12-05T03:40:00Z', sources: { 'Warmerly finder': 18 }, dropped: 30, droppedReasons: { 'lawyer-filed': 30 } },
  { at: '2026-11-01T03:40:00Z', sources: { USPTO: 50 }, dropped: 99 },
];
const L = [
  ...Array.from({ length: 5 }, (_, i) => ({ id: 'w' + i, source: 'Warmerly finder', status: 'approved', createdAt: '2026-12-08T03:41:00Z' })),
  { id: 'w9', source: 'Warmerly finder', status: 'bad_lead', createdAt: '2026-12-08T03:41:00Z' },
  { id: 'test-1', source: 'Warmerly finder', status: 'bad_lead', createdAt: '2026-12-08T03:41:00Z' },
  { id: 'u1', source: 'USPTO', status: 'contacted', createdAt: '2026-10-01T03:41:00Z' },
];
const r = supplyBySource(L, runs, 14, now), wf = r.rows.find((x) => x.source === 'Warmerly finder'), us = r.rows.find((x) => x.source === 'USPTO');
t(wf.added === 25 && wf.dropped === 13 && wf.top[0] === 'not a product brand 9', 'finder: added from both runs, drops only from the split run', JSON.stringify(wf.top));
t(wf.droppedLater === 1 && wf.usable === 5, 'later address-check drops counted, test leads ignored');
t(!wf.splitKnown && r.oldRuns === 1, 'an old run without the split marks the row as not fully known');
t(us.added === 3 && us.dropped === 12 && us.splitKnown, 'USPTO: run older than 14 days left out');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
