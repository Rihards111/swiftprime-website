import { byNiche, strengthOf } from '../../netlify/functions/lib/niches.mjs';
import { routeLeads } from '../../netlify/functions/lib/batches.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const mk = (n, niche, st, o = {}) => Array.from({ length: n }, (_, i) => ({ id: niche[0] + st + i, nicheGroup: niche, status: st, country: 'US', ...o }));
const L = [...mk(300, 'cosmetics & personal care', 'contacted'), ...mk(3, 'cosmetics & personal care', 'won', { value: 450, priceQuoted: 450 }), ...mk(2, 'cosmetics & personal care', 'interested'),
  ...mk(310, 'food & drink', 'contacted'), ...mk(1, 'food & drink', 'won', { value: 900 }), ...mk(5, 'food & drink', 'approved'), { id: 'test-1', nicheGroup: 'food & drink', status: 'won', value: 9999 }];
const r = byNiche(L), c = r.rows.find((x) => x.niche === 'cosmetics & personal care'), f = r.rows.find((x) => x.niche === 'food & drink');
t(c.contacted === 305 && c.paid === 3 && c.interested === 5 && c.paidEur === 1350 && c.quoted === 1350, 'cosmetics counted (won counts as interested and paid)', JSON.stringify(c));
t(f.contacted === 311 && f.paidEur === 900, 'approved (not sent) and test leads left out');
t(r.rows[0].niche === 'cosmetics & personal care' && /cosmetics & personal care brings the most money/.test(r.verdict), 'more € per 100 contacted ranks first', r.verdict);
t(/too early/.test(byNiche(L.slice(0, 50)).verdict), 'under 300 per niche → too early');
t(strengthOf(20).startsWith('too early') && strengthOf(50) === 'early signal' && strengthOf(400) === 'high', 'strength labels');
t(byNiche(L, 'lv').rows.length === 0, 'language split works (no LV leads here)');
// US only per English test batch
const batches = [{ id: 'B1', status: 'open', niche: 'food & drink', cohort: 'running', angles: [1, 3], lang: 'en' }];
const lead = (id, country) => ({ id, status: 'found', country, nicheGroup: 'food & drink', stage: 'running', angleScores: { 1: 2, 2: 0, 3: 2, 4: 0 }, angle: 1, company: 'Acme', niche: 'sauce', history: [],
  personalLines: { 1: "I came across Acme's sauce – a fine name, and with a label family it could stand out even more on the shelf.", 3: "I saw Acme added sauce in November – a great pick, and with a label ready as fast as the product it could be in your customers' hands right away." } });
const us = lead('u', 'US'), gb = lead('g', 'GB'), gq = { ...lead('q', 'DE'), status: 'queued', queueReason: 'x' };
routeLeads([us, gb, gq], batches, Date.parse('2026-12-08'));
t(us.batch === 'B1', 'US lead goes into the English test batch');
t(!gb.batch && gb.status === 'found', 'UK lead stays out of the batch and keeps its normal path (EU – English)');
t(gq.status === 'found' && !gq.queueReason, 'a non-US lead waiting in the Queue is released back to the normal path');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
