import { syncLine, mergeLines, editLine } from '../../netlify/functions/lib/lines.mjs';
import { routeLeads } from '../../netlify/functions/lib/batches.mjs';
import { applyAngles } from '../../netlify/functions/lib/angles.mjs';
const L1 = "I came across Acme's sauce – a fine name, and with a label family it could stand out even more on the shelf.", L3 = "I saw Acme added sauce in November – a great pick, and with a label ready as fast as the product it could be in your customers' hands right away.";
let fails = 0; const ok = (n, c, x = '') => { console.log(c ? 'PASS' : 'FAIL', n, x); if (!c) fails++; };
const now = Date.parse('2026-12-10');
const lead = () => ({ id: 'x', status: 'found', nicheGroup: 'food & drink', stage: 'running',
  facts: [{ letter: 'A', kind: 'label-family', date: '2026-12-06', source: 'photos' }, { letter: 'C', kind: 'new-product', date: '2026-11-20', source: 'shop' }],
  company: 'Acme', niche: 'sauce', personalLines: { 1: L1, 3: L3 } });

// top angle picks its line
let l = applyAngles(lead(), now); ok('top angle 1 → angle-1 line', l.angle === 1 && l.personalLine === L1);
// batch half 3 picks the angle-3 line
const B = [{ id: 'b', niche: 'food & drink', cohort: 'running', angles: [1, 3], size: 380, status: 'open' }];
let a = applyAngles(lead(), now), b = applyAngles(lead(), now); b.id = 'y'; routeLeads([a, b], B, now);
ok('first lead → half 1, angle-1 line', a.batchHalf === 1 && a.personalLine === L1);
ok('second lead → half 3, angle-3 line', b.batchHalf === 3 && b.personalLine === L3);
// missing line for a test angle → Queue
let c = applyAngles({ ...lead(), personalLines: { 1: 'only one' } }, now); routeLeads([c], B, now);
ok('no line for angle 3 → Queue, not the test', c.status === 'queued' && /personal line/.test(c.queueReason), c.queueReason);
// Rihards edits → kept through a nightly re-run and a recount
let d = applyAngles(lead(), now); editLine(d, "I came across Acme's sauce – my own words, and with a label family it could stand out even more on the shelf.");
mergeLines(d, { 1: 'nightly rewrite', 3: 'new L3' }); applyAngles(d, now);
ok('edited slot survives nightly rewrite + recount', /my own words/.test(d.personalLines[1]) && d.personalLine === d.personalLines[1] && d.personalLinesEdited[1]);
ok('other slot still updates', d.personalLines[3] === 'new L3');
ok('unchanged text is not an edit', editLine(d, "I came across Acme's sauce – my own words, and with a label family it could stand out even more on the shelf.") === false);
// older lead with only personalLine → slot 1
let e = syncLine({ personalLine: 'old line', angle: 3 }); ok('old line goes to slot 1', e.personalLines[1] === 'old line');
console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exitCode = fails ? 1 : 0;
