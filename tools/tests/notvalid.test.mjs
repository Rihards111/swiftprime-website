// NOT VALID (8 Dec 17:18): a half that failed the data check, check 0 or check 1 → no winner from this batch
import { lessonCards, invalidReason } from '../../netlify/functions/lib/lessons.mjs';
import { suggestChallenger } from '../../netlify/functions/lib/winner.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const mk = (diag) => ({ id: 'b9', niche: 'n', cohort: 'new', lang: 'en', angles: [1, 3], frameworks: { 1: 'PAS', 3: 'Value-First' }, diagnosis: diag });
const L = [];
for (let i = 0; i < 120; i++) L.push({ id: 'a' + i, batch: 'b9', batchHalf: 1, status: i < 2 ? 'interested' : 'contacted', history: [] });
for (let i = 0; i < 120; i++) L.push({ id: 'c' + i, batch: 'b9', batchHalf: 3, status: i < 12 ? 'interested' : 'contacted', history: [] });
const st = () => ({ tplNotes: [], lessons: [] });
let cards = lessonCards(mk({ 1: { stop: 1, conclusion: 'spam' }, 3: { stop: 6 } }), L, st());
t(cards.every((c) => /^NOT VALID – angle 1 half failed check 1/.test(c.verdict)), 'one half in spam → both cards NOT VALID', cards[0].verdict);
t(cards.find((c) => c.angle === 1).scopeKind === 'not a message lesson', 'the spam half is not a message lesson');
t(/check 0/.test(invalidReason(mk({ 3: { stop: 0 } }))) && /data check/.test(invalidReason(mk({ 1: { stop: 'data' } }))), 'check 0 and the data check also make it not valid');
t(invalidReason(mk({ 1: { stop: 6 }, 3: { stop: 4 } })) === null && invalidReason(mk({})) === null, 'checks 4–6 or no diagnosis → valid');
cards = lessonCards(mk({ 1: { stop: 6 }, 3: { stop: 6 } }), L, st());
t(/^WON/.test(cards.find((c) => c.angle === 3).verdict), 'normal case still gives WON');
// NOT VALID never counts as a failed framework challenger
const base = { niche: 'n', cohort: 'new', lang: 'en' };
const leads = Array.from({ length: 40 }, () => ({ status: 'found', nicheGroup: 'n', stage: 'new', angleScores: { 1: 3, 2: 0, 3: 0, 4: 0 } }));
const fr = (fw, v, at) => ({ ...base, angle: 1, framework: fw, role: 'challenger', round: 'framework', verdict: v, at });
const s = suggestChallenger({ ...base, leads, lessons: [fr('Mix 1 (PAS + Value-First)', 'NOT VALID – x first', '2026-12-01'), fr('Mix 4 (AIDA + Value-First)', 'NOT VALID – y first', '2026-12-05')], champion: { angle: 1, framework: 'PAS' } });
t(s.type === 'framework', 'NOT VALID rounds do not settle the frameworks', s.reason);
if (bad) { console.log(bad + ' failed'); process.exit(1); }
