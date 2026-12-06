import { LANES, laneOf, laneFollowups } from '../../netlify/functions/lib/lanes.mjs';
import { checkJob, checkMoves, checkLead, render, fieldsOf } from '../../netlify/functions/lib/selfcheck.mjs';
import { FRAMEWORKS } from '../../netlify/functions/lib/frameworks.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
// 14 setups → 5 lanes
const all = Object.entries(FRAMEWORKS).flatMap(([a, l]) => l.map((f) => [Number(a), f]));
const setups = all.flatMap(([a, f]) => (/ \/ /.test(f) ? [[a, f, 4], [a, f, 5]] : [[a, f, laneOf(f)]]));
t(setups.length === 14, '14 valid email-1 setups', setups.length);
const count = {}; setups.forEach(([, , l]) => { count[l] = (count[l] || 0) + 1; });
t(JSON.stringify(count) === '{"1":4,"2":1,"3":1,"4":4,"5":4}', 'lanes hold 4 / 1 / 1 / 4 / 4 setups', JSON.stringify(count));
const words = (s) => s.trim().split(/\s+/).length;
const lead = { id: 'x', company: 'Acme', firstName: 'Anna', country: 'US', stage: 'running', firstProofDate: '2020-01-01', proof: { name: 'MILL Coffee & Roasters' }, personalLineOn: false };
const f = { ...fieldsOf(lead), example_link: 'https://swiftprimedesign.com/b/abc123' };
for (const [a, fw, lane] of setups) {
  for (const e of laneFollowups(lane)) {
    const hits = [...checkMoves(e, fw).hits, ...checkJob(e, lane)];
    const n = words(render(e.body, f)), [lo, hi] = e.step === 'fu1' ? [30, 50] : [25, 45];
    t(!hits.length && n >= lo && n <= hi, 'lane ' + lane + ' · angle ' + a + ' ' + fw + ' · ' + e.step + ' (' + n + ' words)', hits.join(' | '));
  }
}
t(checkJob({ step: 'fu1', body: "I'm Rihards, a designer. Here: {{example_link}}.", parts: ['intro', 'sample'] }, 1).some((h) => /no intro/.test(h)), 'intro in a follow-up flagged');
t(checkJob({ step: 'fu2', body: '{{personal_line}} Ok?', parts: ['personal', 'cta'] }, 1).some((h) => /personal_line/.test(h)), '{{personal_line}} in a follow-up flagged');
t(checkJob({ step: 'fu1', body: 'See {{example_link}}. Is it you?', parts: ['sample', 'DQ:question'] }, 5).some((h) => /no sample link/.test(h)), 'sample link in the direct-question lane flagged');
t(checkJob({ step: 'fu1', options: [], isOption: true, body: 'x', parts: [] }, 1).some((h) => /no options/.test(h)), 'follow-up options no longer allowed');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
