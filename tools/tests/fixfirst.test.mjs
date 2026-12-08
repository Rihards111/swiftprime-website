// Diagnosis memory (8 Dec 17:18): the same setup failed before → the Improver gets "fix this part first"
import { fixFirst } from '../../netlify/functions/lib/improver.mjs';
import { suggestScope, scopeFor } from '../../netlify/functions/lib/lessons.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const h = { angle: 1, framework: 'PAS', lane: 1, niche: 'n', cohort: 'new', lang: 'en' };
const card = (o) => ({ ...h, at: '2026-12-10T10:00:00Z', verdict: 'LOST (moderate, 100 each)', diagnosis: 'Stops at check 2 (opens)', diagStop: 2, ...o });
let f = fixFirst([card({})], h);
t(f.length === 1 && /subject line/.test(f[0].fix) && /failed at check 2/.test(f[0].line), 'bad opens last time → fix the subject first', f[0] && f[0].line);
f = fixFirst([card({ diagStop: 6, diagEmail: 'fu1' })], h);
t(/^fu1/.test(f[0].fix), 'check 6 names the weakest email', f[0].fix);
t(fixFirst([card({ framework: 'BAB' })], h).length === 0 && fixFirst([card({ niche: 'other' })], h).length === 0 && fixFirst([card({ lang: 'lv' })], h).length === 0, 'only the exact same setup');
t(fixFirst([card({ diagStop: 1 })], h).length === 0 && fixFirst([card({ verdict: 'NOT VALID – x first' })], h).length === 0, 'delivery problems and NOT VALID tests are not email lessons');
f = fixFirst([card({ at: '2026-12-01' }), card({ at: '2026-12-20', diagStop: 4 })], h);
t(f[0].check === 4, 'newest first');
const sg = suggestScope({ stop: 2 });
t(sg.kind === 'subject line' && scopeFor(sg.kind, h).part === 'subject line', 'check 2 → a subject-line lesson for that angle + framework');
if (bad) { console.log(bad + ' failed'); process.exit(1); }
