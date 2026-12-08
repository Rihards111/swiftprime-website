import { routeLeads, noLane1 } from '../../netlify/functions/lib/batches.mjs';
import { goBlockers } from '../../netlify/functions/lib/selfcheck.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const lines = { 1: "I came across Acme's sauce – a fine name, and with a label family it could stand out even more on the shelf.", 3: "I saw Acme added sauce in November – a great pick, and with a label ready as fast as the product it could be in your customers' hands right away." };
const L = (id, o = {}) => ({ id, status: 'found', country: 'US', nicheGroup: 'food & drink', stage: 'running', angleScores: { 1: 2, 2: 0, 3: 2, 4: 0 }, angle: 1, company: 'Acme', niche: 'sauce', history: [], personalLines: lines, ...o });
const now = Date.parse('2026-12-08');
// batch: angle 1 = Mix 1 (PAS + VF) = Lane 1, angle 3 = Value-First = Lane 1  → a big producer fits nowhere
const B1 = [{ id: 'b1', status: 'open', niche: 'food & drink', cohort: 'running', angles: [1, 3], frameworks: { 1: 'Mix 1 (PAS + Value-First)', 3: 'Value-First' } }];
const big = L('big', { size: 'big' }), small = L('s');
routeLeads([big, small], B1, now);
t(noLane1(big) && !noLane1(small), 'big producer recognised (size or a "big" fact)');
t(!big.batch && big.status === 'queued' && /big producer/.test(big.queueReason), 'big producer kept out when every half is Lane 1', big.queueReason);
t(small.batch === 'b1', 'a small producer still goes in');
// batch: angle 1 = PAS (Lane 2), angle 3 = Value-First (Lane 1) → big producer goes to the angle-1 half only
const B2 = [{ id: 'b2', status: 'open', niche: 'food & drink', cohort: 'running', angles: [1, 3], frameworks: { 1: 'PAS', 3: 'Value-First' } }];
const bigs = [L('g1', { size: 'big' }), L('g2', { facts: [{ letter: 'D', kind: 'big' }] }), L('g3', { size: 'big' })];
routeLeads(bigs, B2, now);
t(bigs.every((l) => l.batch === 'b2' && l.batchHalf === 1), 'big producers take the non-Lane-1 half only', bigs.map((l) => l.batchHalf).join(','));
// guardrail 3: a framework without a lane blocks Go with a clear message
const gb = goBlockers({ angles: [1, 3], frameworks: { 1: 'AIDA', 3: 'Value-First' }, selfCheck: { 1: { tplFails: [] }, 3: { tplFails: [] } } });
t(gb.some((x) => /angle 1: its framework has no offer lane/.test(x)), 'unmapped framework (solo AIDA) blocks Go with a message', gb.join(' | '));
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
