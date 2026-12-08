import { improverQueue, matchLessons } from '../../netlify/functions/lib/improver.mjs';
import { repeatedPhrase, runSelfCheck } from '../../netlify/functions/lib/selfcheck.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const B = { id: 'b1', status: 'open', niche: 'cosmetics & personal care', cohort: 'new', lang: 'en', angles: [1, 3], frameworks: { 1: 'PAS', 3: 'Value-First' } };
const leads = [{ id: 'l1', status: 'found', batch: 'b1', batchHalf: 1, company: 'Glow Co', niche: 'face cream', stage: 'new', facts: [{ letter: 'A', kind: 'other-place', text: 'sells on Etsy' }] }];
const st = { batches: [B], lessons: [{ scope: { angle: 1, framework: 'PAS' }, text: 'PAS opening too negative' }, { scope: 'general', text: 'never sound pushy' }, { scope: { angle: 2 }, text: 'other angle' }], tplNotes: [] };
runSelfCheck(leads, st.batches);
const q = improverQueue(leads, st);
t(q.length === 2 && q.every((h) => h.why === 'no email yet'), 'both halves without an email are listed', q.map((h) => h.angle).join(','));
const h1 = q.find((h) => h.angle === 1), h3 = q.find((h) => h.angle === 3);
t(h1.lane === 2 && /OFF/.test(h1.personalLine) && h1.structure.moves.PAS.join() === 'problem,agitate,solve', 'angle 1 · PAS: lane 2, line OFF, PAS moves given');
t(h3.lane === 1 && /ON/.test(h3.personalLine) && /so the labels never hold things up/.test(h3.followups.given[0].body), 'angle 3 · Value-First: lane 1, line ON, row follow-up given');
t(h1.leads[0].facts.includes('sells on Etsy'), 'real leads of the half with their facts for that angle');
t(h1.lessons.length === 2 && h1.lessons[0].text === 'PAS opening too negative' && !h1.lessons.some((x) => x.text === 'other angle'), 'matching lessons first, general included, other angles left out');
// a clean template drops out of the queue
B.templates = { 1: { emails: [] } }; B.selfCheck = { 1: { tplFails: [] } };
t(!improverQueue(leads, st).some((h) => h.angle === 1), 'a clean saved half is not listed again (waits for Go)');
B.selfCheck = { 1: { tplFails: ['email1: too long'] } };
t(improverQueue(leads, st).find((h) => h.angle === 1).why === 'self-check failed – fix it', 'a failing half comes back to be fixed');
// 5-word repeat
t(repeatedPhrase('I can put together 2 custom directions for {{companyName}} fast.', 'Again, I can put together 2 custom directions.') === 'i can put together 2', '5-word repeat caught');
t(repeatedPhrase('Your labels could stand out more.', 'Would a similar direction help {{companyName}}?') === null, 'no repeat → passes');
t(repeatedPhrase('for {{companyName}} within 48 hours', 'and {{companyName}} within 48 hours') === null, 'fields do not count as words');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
