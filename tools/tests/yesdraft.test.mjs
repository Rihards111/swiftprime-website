import { applyReply, checkYesDraft } from '../../netlify/functions/lib/doorbell.mjs';
import { readFileSync } from 'node:fs';
let fails = 0; const ok = (n, c, x = '') => { console.log(c ? 'PASS' : 'FAIL', n, x); if (!c) fails++; };
const rr = JSON.parse(readFileSync(new URL('../reply-rules.json', import.meta.url)));
const settings = { replyRules: rr };
const lead = (o = {}) => ({ id: 'L1', email: 'Anna@Brand.com', company: 'Brand', firstName: 'Anna', country: 'GB', campaign: 'Cosmetics', status: 'contacted', ...o });
const setStatus = (l, s) => { l.status = s; };
const run = (l, result, dq = []) => ({ out: applyReply(l, { reply: { messageId: 'm' + Math.random(), threadId: 't1', subject: 'Labels for Brand', coldIndex: 1 }, result }, { setStatus, dq, settings }), dq });
const goodEN = 'Hi Anna,\n\nGreat – happy to start. For 1 label the prices are 300 €, 450 € (most popular) or 750 €.\n\n1. Which product is it: its exact name and size?\n2. Who usually buys it, and where?\n\nAs soon as I have your answers, you\'ll get the 2 concepts within 48 hours.\n\nRihards';

// the checker
ok('approved draft passes', checkYesDraft(goodEN).ok);
ok('a price not in the list is refused', !checkYesDraft(goodEN.replace('750 €', '700 €')).ok);
ok('EUR written before the number is checked too', !checkYesDraft(goodEN.replace('300 €', '€ 320')).ok);
ok('"1 090 €" (space) is read as 1090 and allowed', checkYesDraft(goodEN.replace('750 €', '1 090 €')).ok);
ok('a discount is refused', !checkYesDraft(goodEN.replace('Great', 'I can give you a discount. Great')).ok);
ok('the 10 % deadline guarantee is allowed', checkYesDraft(goodEN.replace('Great – happy to start.', 'If I miss the deadline you get 10 % off.')).ok);
ok('20 % is refused', !checkYesDraft(goodEN.replace('Great', 'Pay 20 % now. Great')).ok);
ok('"free" is refused', !checkYesDraft(goodEN.replace('Great', 'Free shipping. Great')).ok);
ok('its own sign-off is refused', !checkYesDraft(goodEN.replace('\nRihards', '\nBest regards,\nRihards')).ok);
ok('must end with Rihards', !checkYesDraft(goodEN + '\nP.S. hi').ok);
ok('a foreign link is refused', !checkYesDraft(goodEN.replace('Great', 'See https://example.com. Great')).ok);
ok('our own link is allowed', checkYesDraft(goodEN.replace('Great', 'See swiftprimedesign.com and https://swiftprimedesign.com/medus. Great')).ok);
ok('gaps are counted', checkYesDraft(goodEN.replace('Great', '[Rihards: confirm print size] Great')).gaps.length === 1);

// applyReply
let l = lead(), r = run(l, { kind: 'yes', status: 'interested', replyType: 'price', yesDraft: goodEN, needsRihards: [], summary: 'asks price' });
const d = r.dq[0];
ok('yes → status interested', l.status === 'interested');
ok('one yes_reply draft queued', r.dq.length === 1 && d.kind === 'yes_reply');
ok('draft goes to the lead in the same thread', d.to === 'anna@brand.com' && d.threadId === 't1' && d.subject === 'Re: Labels for Brand');
ok('approved sign-off + stop footer added', d.body.includes('Best regards,\nRihards\nLabel & packaging design') && /Reply "stop"/.test(d.body));
ok('push says draft ready, no "answer yourself"', /reply draft coming to Gmail Drafts – check it and press Send/.test(r.out.notify[1]) && !/answer yourself/.test(r.out.notify[1]));
ok('yesDraftAt set', !!l.yesDraftAt);
r = run(l, { kind: 'yes', status: 'interested', replyType: 'plain', yesDraft: goodEN }, r.dq);
ok('second yes from the same lead → no second draft', r.dq.length === 1);

l = lead(); r = run(l, { kind: 'yes', status: 'interested', replyType: 'price', yesDraft: goodEN.replace('300 €', '280 €') });
ok('bad price → no draft, push says answer yourself', r.dq.length === 0 && /answer yourself/.test(r.out.notify[1]) && r.out.notes.some((n) => /280/.test(n)));

l = lead(); r = run(l, { kind: 'yes', status: 'interested', replyType: 'call', yesDraft: null, needsRihards: ['wants a call on Tuesday'] });
ok('call request → no draft, push names what they want', r.dq.length === 0 && /wants a call on Tuesday/.test(r.out.notify[1]));

l = lead(); r = run(l, { kind: 'yes', status: 'interested', replyType: 'question', yesDraft: goodEN.replace('Great', '[Rihards: can you do a 250 ml jar?] Great') });
ok('gap → push warns with the gap', /needs 1 answer\(s\) from you: can you do a 250 ml jar\?/.test(r.out.notify[1]));

l = lead({ status: 'concept_sent' }); r = run(l, { kind: 'yes', status: 'interested', yesDraft: goodEN });
ok('advanced lead (concept sent) → no yes draft', r.dq.length === 0);
l = lead({ status: 'dnc' }); r = run(l, { kind: 'yes', status: 'interested', yesDraft: goodEN });
ok('dnc lead → no draft', r.dq.length === 0);

l = lead({ country: 'LV', campaign: 'LV producers – labels', firstName: 'Ilze' });
r = run(l, { kind: 'yes', status: 'interested', replyType: 'plain', yesDraft: 'Labdien, Ilze!\n\nPaldies par atbildi.\n\n1. Kurš produkts tas ir – precīzs nosaukums un izmērs?\n\nTiklīdz saņemšu atbildes, 48 stundu laikā nosūtīšu 2 koncepcijas.\n\nRihards' });
ok('LV draft gets the LV sign-off + footer', r.dq[0] && r.dq[0].body.includes('Ar cieņu,\nRihards\nEtiķešu un iepakojuma dizains') && r.dq[0].body.includes('Atbildiet „stop“'));

// answers after the yes draft → qualified
l = lead({ status: 'interested', yesDraftAt: '2026-12-28T10:00:00Z' });
r = run(l, { kind: 'brief', status: 'qualified', briefAnswers: { Product: 'Honey 250 g' }, summary: 'answered the questions' });
ok('answers to our questions after a yes draft → qualified', l.status === 'qualified' && l.briefAnswers.Product === 'Honey 250 g' && r.dq.some((x) => x.kind === 'brief_ack') === false || l.status === 'qualified');
l = lead({ status: 'interested' });
run(l, { kind: 'brief', status: 'qualified' });
ok('without a yes draft, interested stays interested (old rule)', l.status === 'interested');
// 30 Dec: before/after images
const baText = 'Hi Anna,\n\nHere are two of them – on the left each brand\'s current label, on the right a concept direction I made on my own initiative (not client projects). Same product, same photo – only the label changes:\n[[img:ba-dabas]]\n[[img:ba-bbfactory]]\nIf you\'d like the same for Brand, I can make 2 introductory label concepts within 48 hours, with no obligation. Four short questions so they fit your product:\n\n1. Which product is it?\n\nAs soon as I have your answers, you\'ll get the 2 concepts within 48 hours.\n\nRihards';
ok('before/after lead with both images passes', checkYesDraft(baText, { lane: 3 }).ok);
ok('before/after lead missing one image is refused', !checkYesDraft(baText.replace('[[img:ba-bbfactory]]\n', ''), { lane: 3 }).ok);
ok('an image that is not approved is refused', !checkYesDraft(baText.replace('ba-bbfactory', 'ba-mill'), { lane: 3 }).ok);
ok('a 2-concepts lead (no lane) may not get images', !checkYesDraft(baText, {}).ok);
ok('a concept-piece lead (lane 4) may get the images', checkYesDraft(baText, { lane: 4 }).ok);
l = lead({ lane: 3 }); r = run(l, { kind: 'yes', status: 'interested', replyType: 'plain', yesDraft: baText });
ok('before/after yes → draft queued with the image lines kept', r.dq.length === 1 && r.dq[0].body.includes('[[img:ba-dabas]]') && r.dq[0].body.includes('Best regards,'));
// 30 Dec: direct question (lane 5) + mini-audit (lane 2)
const leadsAdded = [];
const addLead = (f) => { if (f.email === 'dup@brand.com') return { id: 'X', created: false }; leadsAdded.push(f); return { id: 'N' + leadsAdded.length, created: true }; };
const runC = (l, result, dq = []) => ({ out: applyReply(l, { reply: { messageId: 'm' + Math.random(), threadId: 't1', subject: 'Labels for Brand', coldIndex: 1 }, result }, { setStatus, dq, settings, addLead }), dq });
const sig = '\n\nRihards';
l = lead({ lane: 5 }); r = runC(l, { kind: 'dq', status: 'interested', labelOwner: 'owner', yesDraft: 'Hi Anna,\n\nThanks – good to know you do it yourself. I can make 2 introductory label concepts for Brand within 48 hours, with no obligation.' + sig });
ok('lane 5 owner → interested + one reply draft', l.status === 'interested' && r.dq.length === 1 && r.dq[0].kind === 'dq_reply' && l.labelOwner === 'owner');
r = runC(l, { kind: 'dq', status: 'interested', labelOwner: 'owner', yesDraft: 'Hi Anna,\n\nAgain.' + sig }, r.dq);
ok('lane 5: a second answer → no second draft', r.dq.length === 1);
l = lead({ lane: 5 }); r = runC(l, { kind: 'dq', status: 'recontact', recontactAt: '2027-04-01', labelOwner: 'agency', yesDraft: 'Hi Anna,\n\nThanks! If you ever want a second option, I can make 2 introductory label concepts within 48 hours.' + sig });
ok('lane 5 agency with timing → recontact + only our reply (no "talk later" double)', l.status === 'recontact' && r.dq.length === 1 && r.dq[0].kind === 'dq_reply');
l = lead({ lane: 5, firstName: 'Tom' }); r = runC(l, { kind: 'dq', status: 'replied', reason: 'notdecider', labelOwner: 'referral', referral: { name: 'Anna Berzina', email: 'Anna@Brand.com' },
  referralDraft: 'Hi Anna,\n\nYour colleague Tom mentioned you handle label and packaging design at Brand. I can make 2 introductory label concepts within 48 hours – just reply and I\'ll send 4 short questions.' + sig, referralSubject: 'Labels for Brand' });
ok('referral with email → new lead + draft to her in a new thread', leadsAdded.length === 1 && leadsAdded[0].email === 'anna@brand.com' && leadsAdded[0].referredBy === 'L1' && r.dq.length === 1 && r.dq[0].to === 'anna@brand.com' && r.dq[0].threadId === '' && r.dq[0].kind === 'referral');
ok('referral push names the new lead', /new lead anna@brand.com/.test(r.out.notify[1]));
l = lead({ lane: 5, firstName: 'Tom' }); r = runC(l, { kind: 'dq', status: 'replied', labelOwner: 'referral', referral: { name: 'Anna', email: 'dup@brand.com' }, referralDraft: 'Hi Anna,\n\nHello.' + sig });
ok('referral to someone already in the leads → no new lead, no draft', r.dq.length === 0);
l = lead({ lane: 5, firstName: 'Tom' }); r = runC(l, { kind: 'dq', status: 'replied', labelOwner: 'referral', referral: { name: 'Anna', email: null }, yesDraft: 'Hi Tom,\n\nThanks, Tom! Could you share Anna\'s email, so I can write to her directly?' + sig });
ok('name without email → one "could you share her email" draft to the referrer', r.dq.length === 1 && r.dq[0].kind === 'ask_email' && r.dq[0].to === 'anna@brand.com' && l.referralNeedsEmail === true);
l = lead({ lane: 5 }); r = runC(l, { kind: 'dq', status: 'replied', labelOwner: 'unclear', yesDraft: 'Hi Anna,\n\nHm.' + sig });
ok('unclear who does it → no draft', r.dq.length === 0);
l = lead({ lane: 2 }); r = runC(l, { kind: 'yes', status: 'interested', replyType: 'plain', yesDraft: 'Hi Anna,\n\nGreat – which label should I look at? A photo of the front (straight on) or a link to the product is enough, and you\'ll have the 3-point mini-audit within 48 hours.' + sig });
ok('lane 2 yes → draft + audit flag + push "make the mini-audit"', r.dq.length === 1 && l.auditRequestedAt && /make the 3-point mini-audit/.test(r.out.notify[1]));
// 30 Dec: objections after concepts / offer
const od = (w) => 'Labdien, Viola!\n\n' + w + '\n\nRihards';
l = lead({ status: 'concept_sent', country: 'LV', campaign: 'LV producers – labels', firstName: 'Viola' }); r = runC(l, { kind: 'objection', status: null, objection: { main: 'PRICE', second: 'THINK', how: 'soft' }, quote: 'daudz izdevumu',
  yesDraft: od('Saprotu. Ja neskaita cenu – vai virziens Jums der? Ja jā, varam sākt ar galveno etiķeti.') });
ok('objection after concepts → status stays, one draft, logged', l.status === 'concept_sent' && r.dq.length === 1 && r.dq[0].kind === 'objection_reply' && l.objections.length === 1 && l.objections[0].main === 'PRICE' && l.objections[0].step === 'concept_sent');
ok('objection push names the type', /objection: PRICE \+ THINK/.test(r.out.notify[1]) && /check it and press Send/.test(r.out.notify[1]));
r = runC(l, { kind: 'go', status: null }, r.dq);
ok('the next reply is saved as the result of the last objection', l.objections[0].next === 'go');
l = lead({ status: 'concept_sent' }); r = runC(l, { kind: 'objection', objection: { main: 'UNCLEAR' }, needsRihards: ['maybe price?'], yesDraft: od('x y z') });
ok('unclear objection → no draft, push says answer yourself', r.dq.length === 0 && /objection: UNCLEAR – answer yourself/.test(r.out.notify[1]));
l = lead({ status: 'concept_sent' }); r = runC(l, { kind: 'objection', objection: { main: 'PRICE' }, yesDraft: od('Saprotu. Varu dot 20 % atlaidi, ja sākam.') });
ok('a discount in an objection draft is refused', r.dq.length === 0);
l = lead({ status: 'concept_sent' }); r = runC(l, { kind: 'objection', objection: { main: 'hack<script>' }, yesDraft: od('Saprotu. Vai sākam ar galveno etiķeti?') });
ok('an unknown code is stored as UNCLEAR and gets no draft', l.objections[0].main === 'UNCLEAR' && r.dq.length === 0);
l = lead({ status: 'concept_sent' }); r = runC(l, { kind: 'objection', objection: { main: 'NEW:bad experience', second: 'TRUST' }, yesDraft: od('Pilnībā saprotu. Vai Jums derētu darbs pa posmiem – maksājot tikai pēc katra posma?') });
ok('a NEW objection is kept with its name and drafted', l.objections[0].main === 'NEW:bad experience' && r.dq.length === 1);
const live = { replyRules: { ...rr, texts: { noq: rr.texts.noq } } };
l = lead({ status: 'interested', yesDraftAt: '2026-12-28T10:00:00Z' }); const dq2 = [];
let threw = false; try { applyReply(l, { reply: { messageId: 'mx', threadId: 't1', subject: 's' }, result: { kind: 'brief', status: 'qualified' } }, { setStatus, dq: dq2, settings: live }); } catch (e) { threw = true; }
ok('answers arrive while "brief received" text is not live → no crash, still qualified', !threw && l.status === 'qualified' && dq2.length === 0);
console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exitCode = fails ? 1 : 0;

// 31 Dec: an objection answer to a before/after (lane 3) lead needs no images; the first yes still needs both
{
  const { checkYesDraft: chk } = await import('../../netlify/functions/lib/doorbell.mjs');
  const lead = { lane: 3, status: 'concept_sent' };
  const txt = 'Hi Tanya,\n\nThat makes sense. What does it include?\n\nRihards';
  console.assert(chk(txt, lead).ok === true, 'objection draft for lane 3 without images must pass');
  console.assert(chk(txt, lead, { firstYes: true }).ok === false, 'first yes for lane 3 without images must fail');
  console.log('lane 3 objection images: ' + (chk(txt, lead).ok && !chk(txt, lead, { firstYes: true }).ok ? 'PASS' : 'FAIL'));
}

// 31 Dec: the lead gives the decider's email → summary draft to the decider (new email, concept link filled) + thanks to the lead
{
  const l2 = lead({ status: 'concept_sent', country: 'LV', campaign: 'LV teas', firstName: 'Sandra', conceptLinks: [{ code: 'abc123', url: 'https://x.y', at: 'z' }] });
  const r2 = runC(l2, { kind: 'objection', objection: { main: 'NOT_DECIDER' }, decider: { name: 'Jānis', email: 'janis@teas.lv', relation: 'husband' },
    deciderDraft: 'Labdien, Jāni!\n\nSandra lūdza nosūtīt kopsavilkumu.\n[[concept-link]]\n[Rihards: price for how many products?]\nVai sākam ar galveno etiķeti?\n\nRihards', deciderSubject: 'Etiķetes – Brand',
    yesDraft: 'Labdien, Sandra!\n\nPaldies – kopsavilkums jau ceļā pie Jāņa.\n\nRihards' });
  const d1 = r2.dq.find((x) => x.kind === 'decider'), d2 = r2.dq.find((x) => x.kind === 'decider_thanks');
  ok('decider: summary draft to the decider as a new email, with the tracked concept link', d1 && d1.to === 'janis@teas.lv' && d1.threadId === '' && /swiftprimedesign\.com\/b\/abc123/.test(d1.body) && !/\[\[concept-link\]\]/.test(d1.body));
  ok('decider: thanks draft to the lead in the same thread', d2 && d2.to === 'anna@brand.com' && d2.threadId === 't1');
  ok('decider: saved on the lead, push names it', l2.decider && l2.decider.email === 'janis@teas.lv' && /summary goes to janis@teas\.lv/.test(r2.out.notify[1]));
  const r3 = runC(lead({ status: 'contacted' }), { kind: 'yes', decider: { email: 'boss@brand.com' }, deciderDraft: 'Hi,\n\nx\n\nRihards' });
  ok('decider: ignored before a yes (status contacted)', !r3.dq.some((x) => x.kind === 'decider'));
}

// 31 Dec: a pick → Step 4 draft, status stays, not GO
{
  const l4 = lead({ status: 'concept_sent' });
  const s4 = 'Hi Anna,\n\nGlad you like direction B! We haven\'t talked about price yet, so here\'s how it works.\nFixed price, no hourly billing: from €300 for a single label.\n2. Range: €300–450, €450–750, €750+, or not sure yet?\nI\'ll send the exact quote the same day you reply. If I don\'t hear from you, I\'ll check in on Tuesday, 5 January.\n\nRihards';
  const r4 = run(l4, { kind: 'pick', status: null, direction: 'B', yesDraft: s4, summary: 'picked B' });
  ok('pick: step 4 draft queued, status stays concept_sent, no GO', r4.dq.length === 1 && r4.dq[0].kind === 'step4' && l4.status === 'concept_sent' && l4.pickedDirection === 'B' && !/said GO/.test(r4.out.notify[1]) && /picked B/.test(r4.out.notify[1]));
  const r5 = run(lead({ status: 'contacted' }), { kind: 'pick', yesDraft: s4 });
  ok('pick: ignored before concepts', !r5.dq.some((x) => x.kind === 'step4'));
}

// 31 Dec: [Rihards: …] gaps are skipped by the word checks; long Step 4 drafts pass
{
  const lv = lead({ status: 'concept_sent', country: 'LV' });
  ok('gap text with "free" does not block the draft', checkYesDraft('Labdien, Elīna!\n\nPrieks, ka patīk 1. variants! [Rihards: can a watermark-free PDF go out before payment?]\n\nRihards', lv).ok === true);
  ok('"free" in the lead text still blocks', checkYesDraft('Hi Anna,\n\nThe concepts are free of charge, of course.\n\nRihards', lead()).ok === false);
  ok('a 2 000-character Step 4 draft passes the length check', checkYesDraft('Labdien, Mārtiņ!\n\n' + 'Etiķetes pabeigšana ir vairāk nekā vizuālais koncepts. '.repeat(34) + '\n\nRihards', lv).ok === true);
}

// 31 Dec: a no after a yes closes the lead; the closing-line typo is corrected
{
  const l6 = lead({ status: 'brief_sent' });
  run(l6, { kind: 'no', status: 'lost_no', summary: 'not interested' });
  ok('no after a yes → lost_no (reminders stop)', l6.status === 'lost_no');
  const l7 = lead({ status: 'contacted', country: 'LV', campaign: 'LV x' });
  const r7 = run(l7, { kind: 'yes', status: 'interested', replyType: 'plain', yesDraft: 'Labdien, Anna!\n\n1. Kurš produkts tas ir?\n\nTiklīz saņemšu atbildes, 48 stundu laikā nosūtīšu 2 koncepcijas.\n\nRihards' });
  ok('„Tiklīz” is corrected to „Tiklīdz” in the draft', r7.dq.length === 1 && /Tiklīdz saņemšu/.test(r7.dq[0].body) && !/Tiklīz /.test(r7.dq[0].body));
}

// 31 Dec: timing objection after concepts with its own draft → recontact date set, no second "talk later" draft
{
  const l8 = lead({ status: 'concept_sent', country: 'LV', campaign: 'LV x', firstName: 'Edgars' });
  const r8 = run(l8, { kind: 'objection', status: 'recontact', recontactAt: '2027-04-01', objection: { main: 'TIMING' }, yesDraft: 'Labdien, Edgar!\n\nSaprotu. Ja etiķetes ir gatavas pirms maija, jaunās pudeles izskatīsies vienoti. Vai sākam aprīļa sākumā?\n\nRihards' });
  ok('timing objection after concepts: recontact set, only the objection draft', l8.status === 'recontact' && l8.recontactAt === '2027-04-01' && r8.dq.length === 1 && r8.dq[0].kind === 'objection_reply');
  const r9 = run(lead({ status: 'concept_sent' }), { kind: 'objection', objection: { main: 'KEEP_CURRENT' }, yesDraft: 'Hi Anna,\n\nThat makes sense. Will it stand out as well in the new shop?\n\nRihards' });
  ok('KEEP_CURRENT is a known objection code', r9.dq.length === 1 && /KEEP_CURRENT/.test(r9.out.notify[1]));
}

// 31 Dec: price check reads „€300, 1 direction” as 300 and allows a smaller start's total (450 + 8 × 60 = 930)
{
  ok('„€300, 1 direction” is read as 300', checkYesDraft('Hi Ashley,\n\nStarts, €300, 1 direction and 1 revision round.\n\nRihards', lead()).ok === true);
  ok('a smaller-start total (€930) passes', checkYesDraft('Hi Gwen,\n\nStandarts for one plus 8 more comes to €930, while all 9 as one line is €690.\n\nRihards', lead()).ok === true);
  ok('a made-up price (€333) is still refused', checkYesDraft('Hi Gwen,\n\nIt would be €333 for you.\n\nRihards', lead()).ok === false);
  ok('„1 090 €” still reads as 1090', checkYesDraft('Labdien, Anna!\n\nPremium 1 090 €.\n\nRihards', lead()).ok === true);
}
