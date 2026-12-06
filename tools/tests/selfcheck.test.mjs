import { checkFramework, checkMoves, checkLead, checkHalf, runSelfCheck, selfCheckOk } from '../../netlify/functions/lib/selfcheck.mjs';
import { INTRO } from '../../netlify/functions/lib/wording.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const old = new Date(Date.now() - 3 * 365 * 864e5).toISOString().slice(0, 10);
const LINE = "I read the story behind Acme – a label that tells it on the shelf would let Acme sauce look as established as it is.";
const lead = (o = {}) => ({ id: 'L1', company: 'Acme', firstName: 'Anna', country: 'US', stage: 'running', firstProofDate: old, selling: true, chains: true,
  personalLines: { 2: LINE }, personalLine: LINE, personalLineOn: true, batch: 'b1', batchHalf: 2, status: 'found', proof: { name: 'MILL' }, ...o });
// BAB email 1: greeting + personal + before + after + intro + bridge + cta  (word count 50-70 once filled)
const body = "{{greeting}} {{personal_line}} Today the jar tells it alone. A label built on that story says it at a glance. " +
  INTRO.en + " I could show {{companyName}} a version like {{proof_name}}: {{example_link}}. Worth a look?";
const parts = ['greeting', 'personal', 'BAB:before', 'BAB:after', 'intro', 'BAB:bridge', 'cta'];
const tpl = { emails: [{ step: 'email1', subject: 'A label for Acme', body, parts }] };

t(checkFramework('BAB', 2).length === 0, 'BAB allowed for angle 2');
t(checkFramework('PAS', 2).length === 1, 'PAS not allowed for angle 2', checkFramework('PAS', 2));
t(checkFramework('Social Proof / Direct Question', 4).length === 0, 'angle 4 pure = one or the other, allowed');
t(checkMoves({ body: 'A. B.', parts: ['BAB:before', 'PAS:agitate'] }, 'BAB').hits.some((h) => /PAS move/.test(h)), 'PAS move inside a BAB email flagged');
t(checkMoves({ body: 'A. B?', parts: ['SP:proof', 'DQ:question'] }, 'Social Proof / Direct Question').hits.some((h) => /SP \+ DQ/.test(h)), 'SP + DQ in one email flagged');
t(checkMoves({ body: 'A. B.', parts: ['BAB:before', 'BAB:after'] }, 'Mix 7 (BAB + Value-First)').hits.some((h) => /no VF move/.test(h)), 'mix missing its second part flagged');
t(checkMoves({ body: 'A.', parts: [] }, 'BAB').hits.length === 1, 'unlabelled sentences flagged');
const ok = checkLead(tpl, 'BAB', 2, lead());
t(ok.length === 0, 'clean BAB email passes', ok);
t(checkLead(tpl, 'BAB', 2, lead({ lineFlags: { 2: ['x'] } })).some((h) => /flagged/.test(h)), 'flagged line fails');
t(checkLead(tpl, 'BAB', 2, lead({ personalLines: {}, personalLine: '' })).some((h) => /not filled in: \{\{personal_line\}\}/.test(h)), 'empty line leaves {{personal_line}} → fails');
t(checkLead(tpl, 'BAB', 2, lead({ proof: null })).some((h) => /proof_name/.test(h)), 'missing proof field fails');
const long = lead({ personalLines: { 2: LINE + ' ' + 'And more words here.'.repeat(5) }, personalLine: LINE + ' ' + 'And more words here.'.repeat(5) });
t(checkLead(tpl, 'BAB', 2, long).some((h) => /words – must be 50–70/.test(h)), 'long line pushes the rendered email over 70 → fails');
t(checkLead(tpl, 'PAS', 1, lead({ personalLineOn: false })).some((h) => /OFF for PAS but the email has one/.test(h)), 'line in a PAS email fails');
t(checkLead({ emails: [{ step: 'email1', subject: 'Hi', body: 'Hi. ' + INTRO.en + ' This is costly for you. Offer?', parts: ['greeting', 'intro', 'BAB:before', 'cta'] }] }, 'BAB', 2, lead())
  .some((h) => /reads like a PAS move/.test(h)), 'PAS word in a BAB email flagged as backup');
const L2 = lead({ id: 'L2' }), L3 = lead({ id: 'L3', proof: null });
const r = checkHalf(tpl, 'BAB', 2, [L2, L3]);
t(r.tplFails.length === 0 && r.leadFails.L3 && !r.leadFails.L2, 'one bad lead → lead-level fail only', JSON.stringify(r));
const r2 = checkHalf({ emails: [{ ...tpl.emails[0], subject: 'This subject line is far too long for us' }] }, 'BAB', 2, [L2, L3]);
t(r2.tplFails.some((h) => /^every lead: email1: subject/.test(h)), 'same fail for every lead → template-level (Go blocked)');
const batches = [{ id: 'b1', status: 'open', angles: [2, 3], frameworks: { 2: 'BAB', 3: 'Value-First' }, templates: { 2: tpl } }];
const leads = [lead({ id: 'A' }), lead({ id: 'B', batchHalf: 3 }), { id: 'C', status: 'found' }];
runSelfCheck(leads, batches);
t(selfCheckOk(leads[0]), 'clean batch lead → import allowed');
t(!selfCheckOk(leads[1]) && /no template/.test(leads[1].selfCheck.fails[0]), 'half without a template → not imported');
t(selfCheckOk(leads[2]), 'lead outside batches → import as today');
import { checkMarkers } from '../../netlify/functions/lib/selfcheck.mjs';
const FU = (b) => ({ emails: [tpl.emails[0], { step: 'fu1', subject: '', body: b, parts: b.split(/(?<=[.!?])\s+/).map((_, i, a) => i === a.length - 1 ? 'cta' : 'BAB:bridge') }] });
const fu30 = 'Quick follow-up on the label idea for {{companyName}}. The {{proof_name}} concept shows the kind of story label I mean, and it took two days. Want me to sketch one for you?';
t(checkLead(FU(fu30), 'BAB', 2, lead()).length === 0, 'follow-up of ~30 words passes (20–45)', checkLead(FU(fu30), 'BAB', 2, lead()));
t(checkLead(FU('Any thoughts?'), 'BAB', 2, lead()).some((h) => /^fu1: 2 words – must be 20–45/.test(h)), 'follow-up too short flagged');
t(checkLead(FU(fu30 + ' ' + fu30), 'BAB', 2, lead()).some((h) => /^fu1: \d+ words – must be 20–45/.test(h)), 'follow-up over 45 flagged');
t(checkMarkers('There is a risk the label fails.', 'BAB', false, 2).some((h) => /PAS/.test(h)), '"risk" in a BAB email (angle 2) flagged');
t(checkMarkers('The risk is a missing Drug Facts panel.', 'Social Proof / Direct Question', false, 4).length === 0, '"risk" on angle 4 not flagged');
t(checkMarkers('Production is stuck.', 'Value-First', false, 3).length === 1, '"stuck" flagged outside PAS');
t(checkMarkers('Imagine the shelf.', 'Mix 7 (BAB + Value-First)', false, 2).length === 0, '"imagine" allowed in a BAB mix');
t(checkMarkers('Here is a case study.', 'BAB', false, 2).length === 1, '"case study" flagged outside Social Proof');
t(checkMarkers('Here is a case study.', 'Mix 8 (BAB + Social Proof)', false, 2).length === 0, '"case study" allowed in Mix 8');
t(checkMarkers('Līdzīgi ražotāji to jau dara.', 'BAB', true, 2).length === 1, 'LV "līdzīgi ražotāji" flagged outside Social Proof');
t(checkMarkers('Here is a sample I made for MILL Coffee & Roasters.', 'BAB', false, 2).length === 0, 'MILL as a sample not flagged');
t(checkMarkers('MILL Coffee & Roasters, a client of mine, loved it.', 'Mix 8 (BAB + Social Proof)', false, 2).some((h) => /never a client/.test(h)), 'MILL as a client flagged even in Social Proof');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
