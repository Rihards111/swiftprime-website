import { suggestChallenger, winnerBatch, applyCaps, capsFromBatches } from '../../netlify/functions/lib/winner.mjs';
import { routeLeads, batchName } from '../../netlify/functions/lib/batches.mjs';
import { angleOf } from '../../netlify/functions/lib/frameworks.mjs';
import { lineSlot } from '../../netlify/functions/lib/lines.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const mk = (n, sc, o = {}) => Array.from({ length: n }, (_, i) => ({ id: 'w' + Math.random(), status: 'found', nicheGroup: 'cosmetics & personal care', stage: 'running', angleScores: sc, ...o }));
const base = { niche: 'cosmetics & personal care', cohort: 'running', lang: 'en' };
// angle round: untested angle with most leads
let leads = [...mk(30, { 1: 3, 2: 2, 3: 0, 4: 2 }), ...mk(12, { 1: 2, 2: 0, 3: 0, 4: 2 })];
let s = suggestChallenger({ ...base, leads, lessons: [], champion: { angle: 1, framework: 'PAS' } });
t(s.type === 'angle' && s.angle === 4 && /42 waiting leads/.test(s.reason) && /angle 3 \(only 0 leads/.test(s.reason), 'angle round: untested angle with most leads, reasons for the others', s.reason);
// angle 4 lost with its default → comes back once with an untested framework; angle 2 untested is preferred
const lessons = [{ ...base, angle: 4, framework: 'Social Proof / Direct Question', verdict: 'LOST (moderate, 120 each)' }];
s = suggestChallenger({ ...base, leads, lessons, champion: { angle: 1, framework: 'PAS' } });
t(s.angle === 2, 'untested angle 2 beats the second chance of lost angle 4');
leads = mk(40, { 1: 3, 2: 0, 3: 0, 4: 2 });
s = suggestChallenger({ ...base, leads, lessons, champion: { angle: 1, framework: 'PAS' } });
t(s.angle === 4 && s.framework === 'Mix 5 (AIDA + Social Proof)' && /second chance/.test(s.reason), 'lost angle 4 comes back with an untested framework', s.framework);
// framework round when no other angle has leads
leads = mk(40, { 1: 3, 2: 0, 3: 0, 4: 0 });
const l2 = [{ ...base, angle: 1, framework: 'Mix 1 (PAS + Value-First)', verdict: 'LOST (moderate, 100 each)' }];
s = suggestChallenger({ ...base, leads, lessons: l2, champion: { angle: 1, framework: 'PAS' } });
t(s.type === 'framework' && s.angle === 1 && s.framework === 'Mix 2 (PAS + Social Proof)', 'framework round: same angle, lost Mix 1 skipped, untested Mix 2', s.framework);
// offer round only for pure angle 4
s = suggestChallenger({ ...base, leads: mk(40, { 4: 3 }), lessons: [{ ...base, angle: 4, framework: 'Mix 5 (AIDA + Social Proof)', verdict: 'LOST (high, 400 each)' }, { ...base, angle: 4, framework: 'Mix 6 (AIDA + Direct Question)', verdict: 'LOST (high, 400 each)' }], champion: { angle: 4, framework: 'Social Proof / Direct Question', pick: 'sp' } });
t(s.type === 'offer' && s.pick === 'dq', 'offer round: pure angle 4 switches Social Proof → Direct Question');
s = suggestChallenger({ ...base, leads: mk(40, { 3: 3 }), lessons: [{ ...base, angle: 3, framework: 'Mix 4 (AIDA + Value-First)', verdict: 'LOST (moderate, 100 each)' }], champion: { angle: 3, framework: 'Value-First' } });
t(s.type === null && /keep the champion/.test(s.reason), 'nothing left → keep the champion');
// framework-round batch: two halves of the same angle, keys 1 and 11
const from = { id: 'b0', ...base, angles: [1, 3], frameworks: { 1: 'PAS', 3: 'Value-First' } };
const nb = winnerBatch(from, 1, { type: 'framework', angle: 1, framework: 'Mix 2 (PAS + Social Proof)' }, null, () => 'b9');
t(nb.angles.join() === '1,11' && nb.frameworks[11] === 'Mix 2 (PAS + Social Proof)' && angleOf(11) === 1, 'same-angle challenger gets half key 11');
t(/angle 1 \(PAS\) vs 1 \(Mix 2/.test(batchName(nb)), 'batch name shows both frameworks', batchName(nb));
const lines = { 1: "I came across Acme's soap – a fine name, and with a label family it could stand out even more on the shelf." };
const ld = Array.from({ length: 4 }, (_, i) => ({ id: 'r' + i, status: 'found', country: 'US', nicheGroup: base.niche, stage: 'running', angleScores: { 1: 3 }, angle: 1, company: 'Acme', niche: 'soap', history: [], personalLines: lines }));
routeLeads(ld, [nb], Date.parse('2026-12-08'));
t(ld.filter((l) => l.batchHalf === 11).length === 2 && ld.every((l) => l.batchAngle === 1 && l.lane), 'leads split 50/50 over keys 1 and 11, angle + lane saved', ld.map((l) => l.batchHalf + '/' + l.lane).join(' '));
t(lineSlot({ batchHalf: 11 }) === '1', 'personal line slot of half 11 is angle 1');
// 20 % cap
const caps = capsFromBatches([{ status: 'open', share: 0.2, wmCampaign: { 1: 'x', 3: 'y' } }]);
const out = applyCaps({ x: 8, y: 7, z: 5 }, { EN: 20 }, { x: 'EN', y: 'EN', z: 'EN' }, caps);
t(out.x === 2 && out.y === 2 && out.z === 16 && out.x + out.y + out.z === 20, 'losing lane capped at 20% (2 + 2 of 20), the rest goes to the others', JSON.stringify(out));
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
