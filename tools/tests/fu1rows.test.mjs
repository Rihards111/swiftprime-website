import { laneOf, laneFollowups, FU1_ROWS } from '../../netlify/functions/lib/lanes.mjs';
import { FRAMEWORKS } from '../../netlify/functions/lib/frameworks.mjs';
import * as sc from '../../netlify/functions/lib/selfcheck.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
let rows = 0;
for (const [a, list] of Object.entries(FRAMEWORKS)) for (const fw of list) for (const pick of fw === 'Social Proof / Direct Question' ? ['sp', 'dq'] : [null]) {
  rows++;
  const lane = laneOf(fw) ?? (pick === 'dq' ? 5 : 4), fu = laneFollowups(lane, Number(a), fw, pick);
  const w = fu[0].body.split(/\s+/).length;
  t(w >= 30 && w <= 50 && fu[1].step === 'fu2', 'row angle ' + a + ' · ' + fw + (pick ? ' (' + pick + ')' : '') + ' · lane ' + lane + ' · fu1 ' + w + ' words');
  t(lane === 5 ? !/\{\{example_link\}\}/.test(fu[0].body) : /\{\{example_link\}\}/.test(fu[0].body), '  link rule for lane ' + lane);
  if (sc.checkJob) { const r = sc.checkJob({ step: 'fu1', subject: '2 label directions, in 48h', body: fu[0].body, parts: fu[0].parts }, lane); t(!r || !r.length, '  self-check passes', JSON.stringify(r)); }
}
t(rows === 14, '14 rows of the table covered', rows);
t(Object.keys(FU1_ROWS).length === 12, '12 rows carry an angle hook (lanes 2 and 3 keep their lane text)');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
