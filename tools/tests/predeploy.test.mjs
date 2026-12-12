// Pre-deploy alignment checks (Rihards 12 Dec 17:52)
import { metricOf } from '../../netlify/functions/lib/score.mjs';
import { checkHalf } from '../../netlify/functions/lib/selfcheck.mjs';
import { nextTests } from '../../netlify/functions/lib/nexttest.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
// opens only for batches started after the tracking test passed
const ab = { angles: [1, 3] };
t(metricOf({ ...ab, opensTracked: true }, { opensReady: true }) === 'opens' && metricOf({ ...ab, opensTracked: false }, { opensReady: true }) === 'replies' && metricOf(ab, {}) === 'replies' && metricOf({ angles: [1, 11] }, { opensReady: true }) === 'positive', 'opens only when tracking was on from Go; framework rounds always positive');
// row 12 subject: 3–4 words and max 30 characters
const lead = { id: 'x', company: 'Acme', country: 'US', personalLineOn: false, proof: { name: 'BB Factory' } };
const mk = (subject) => ({ emails: [
  { step: 'email1', subject, body: '{{greeting}} Quick question about the labels for {{companyName}}. Who handles label and packaging design on your team right now? A one-line answer is plenty.', parts: ['greeting', 'detail', 'DQ:question', 'cta'] },
  { step: 'fu1', subject: '', body: 'A bit more context on my question: for a new line I usually handle the print specs, barcodes and the versions per size, so nothing goes to print with an error. Is that something {{companyName}} keeps in-house?', parts: ['detail', 'DQ:question'] },
  { step: 'fu2', subject: '', body: 'Last note from me. If you are not the right person, could you point me to whoever handles label and packaging design at {{companyName}}? A one-line reply is plenty. Is it you?', parts: ['signoff', 'cta', 'cta', 'cta'] }] });
const f = (s) => JSON.stringify(checkHalf(mk(s), 'Social Proof / Direct Question', 4, [lead], 5));
t(!/3–4 simple words/.test(f('Your label files')), 'row 12: "Your label files" (3 words) passes the subject rule', f('Your label files'));
t(/3–4 simple words/.test(f('Labels')) && /3–4 simple words/.test(f('A question about your new labels')), 'row 12: 1 word or 6 words → flagged');
// offers differ note on a 3 vs 4 test
const b = { id: 'b', niche: 'n', cohort: 'new', angles: [3, 4], frameworks: { 3: 'Value-First', 4: 'Social Proof / Direct Question' }, angle4Pick: { 4: 'sp' }, offerNote: 'angles 3 and 4 share no offer – the result is angle + offer' };
const L = [];
for (let i = 0; i < 110; i++) L.push({ id: 'a' + i, batch: 'b', batchHalf: 3, status: 'contacted', history: [] }, { id: 'c' + i, batch: 'b', batchHalf: 4, status: 'contacted', history: [] });
const nt = nextTests(L, { batches: [b], lessons: [] }, null).b;
t(/share no offer/.test(nt.note), 'a 3 vs 4 result says the offers differ', nt.note);
if (bad) { console.log(bad + ' failed'); process.exit(1); }
