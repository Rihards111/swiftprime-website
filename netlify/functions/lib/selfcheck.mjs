// C8 (Rihards, 6 Dec 2026, 18:29) – self-check of the Improver's batch emails, run on the RENDERED email of each lead
// (fields filled in), never on the raw template. Email 1 + follow-up 1 + follow-up 2.
//
// Template of one batch half (stored by C9 as batch.templates[angle]):
//   { emails: [ { step: 'email1' | 'fu1' | 'fu2', subject, body, ps?, parts: ['personal', 'BAB:before', ...] } ] }
// body = what is counted (sign-off, legal footer and the email-1 P.S. are separate and not counted).
// parts = one label per sentence of the template body: which framework move each sentence is. Neutral labels
// (greeting, personal, intro, cta, signoff) belong to every framework.
import { FRAMEWORKS, lineOn, angleOf } from './frameworks.mjs';
import { hasLine } from './lines.mjs';
import { checkEmail } from './wording.mjs';
import { laneOfHalf } from './lanes.mjs';

// framework names → short codes; move labels per framework
const CODES = [['PAS', /\bPAS\b/], ['BAB', /\bBAB\b/], ['AIDA', /\bAIDA\b/], ['VF', /Value-First/], ['SP', /Social Proof/], ['DQ', /Direct Question/]];
export const MOVES = { PAS: ['problem', 'agitate', 'solve'], BAB: ['before', 'after', 'bridge'], AIDA: ['attention', 'interest', 'desire', 'action'],
  VF: ['value'], SP: ['proof'], DQ: ['question'] };
const NEUTRAL = ['greeting', 'personal', 'intro', 'cta', 'signoff', 'sample', 'detail'];   // detail = a concrete fact about the offer (lane 5 follow-up 1)   // sample = the unsolicited concept + tracked link (C9)
// Rihards' forbidden hybrid pairs
export const FORBIDDEN_PAIRS = [['PAS', 'BAB'], ['PAS', 'AIDA'], ['BAB', 'AIDA'], ['VF', 'SP'], ['VF', 'DQ'], ['SP', 'DQ']];

export const codesOf = (fw) => CODES.filter(([, re]) => re.test(String(fw || ''))).map(([c]) => c);

// Framework of the batch half: must be on the angle's list and must not be a forbidden pair.
// "Social Proof / Direct Question" (angle 4, pure) = one OR the other per email, never both (SP + DQ is forbidden).
export function checkFramework(fw, angle) {
  const hits = [];
  if (!(FRAMEWORKS[angle] || []).includes(fw)) hits.push('framework "' + fw + '" is not allowed for angle ' + angle);
  if (!/ \/ /.test(fw)) { const c = codesOf(fw); for (const [a, b] of FORBIDDEN_PAIRS) if (c.includes(a) && c.includes(b)) hits.push('forbidden mix ' + a + ' + ' + b); }
  return hits;
}

// {{greeting}} and {{personal_line}} each count as one sentence of the template
const split = (t) => String(t || '').split(/(?<=[.!?]|\{\{greeting\}\}|\{\{personal_line\}\})\s+/).map((x) => x.trim()).filter(Boolean);

// Moves inside one email: every sentence labelled, every label from the batch's framework (or neutral),
// no forbidden pair inside the email, and the moves of the chosen framework / mix actually present.
export function checkMoves(email, fw) {
  const hits = [], allowed = codesOf(fw), sn = split(email.body), parts = email.parts || [];
  if (parts.length !== sn.length) { hits.push('framework map has ' + parts.length + ' labels for ' + sn.length + ' sentences'); return { hits, used: [] }; }
  const used = new Set();
  parts.forEach((p, i) => {
    if (NEUTRAL.includes(p)) return;
    const [code, move] = String(p).split(':');
    if (!MOVES[code] || !MOVES[code].includes(move)) { hits.push('sentence ' + (i + 1) + ': unknown label "' + p + '"'); return; }
    if (!allowed.includes(code)) hits.push('sentence ' + (i + 1) + ' is a ' + code + ' move – not part of ' + fw);
    used.add(code);
  });
  for (const [a, b] of FORBIDDEN_PAIRS) if (used.has(a) && used.has(b)) hits.push('forbidden mix inside the email: ' + a + ' + ' + b);
  // pure "Social Proof / Direct Question" needs one of the two; a mix needs both of its parts
  // the moves of the framework must all be in email 1; follow-ups continue the same lane and may use fewer (C9)
  const first = !email.step || email.step === 'email1';
  const need = !first || / \/ /.test(fw) ? [] : allowed;
  if (first && / \/ /.test(fw) && !allowed.some((c) => used.has(c))) hits.push('no ' + fw + ' move in the email');
  for (const c of need) if (!used.has(c)) hits.push(fw + ': no ' + c + ' move in the email');
  return { hits, used: [...used] };
}

// Backup for wrong labels: plain words that give away a move from another framework (Rihards, 6 Dec 2026, 18:37).
// "risk" counts as PAS only outside angle 4 (risk / mistakes is angle 4's own topic). "sample" and the sample names
// (MILL Coffee & Roasters, BB Factory) are never flagged – only a sample presented as a client is.
const MARKERS = {
  PAS: { en: /\b(frustrat\w*|headaches?|costly|worse|pain(ful)?|hassles?|stuck|bottlenecks?)\b/i },
  BAB: { en: /\b(imagine|picture this)\b/i },
  SP: { en: /\b(other (brands|producers)|brands like|we('ve| have) worked with|our clients|case stud(y|ies)|similar producers)\b/i,
    lv: /citi zīmoli|līdzīg(i|ie) ražotāj|mūsu klient/i }
};
const RISK = /\brisk(s|y)?\b/i;
const SAMPLE_AS_CLIENT = /\b(client|customer|worked (with|for)|klient)\w*[^.?!]{0,40}\b(MILL|BB ?Factory)\b|\b(MILL|BB ?Factory)\b[^.?!]{0,40}\b(client|customer|klient)\w*/i;
export function checkMarkers(text, fw, lv, angle) {
  const allowed = codesOf(fw), hits = [], lang = lv ? 'lv' : 'en';
  for (const [c, m] of Object.entries(MARKERS)) if (!allowed.includes(c) && m[lang] && m[lang].test(text)) hits.push('"' + text.match(m[lang])[0] + '" reads like a ' + c + ' move – not part of ' + fw);
  if (!lv && Number(angle) !== 4 && !allowed.includes('PAS') && RISK.test(text)) hits.push('"' + text.match(RISK)[0] + '" reads like a PAS move – not part of ' + fw);
  if (SAMPLE_AS_CLIENT.test(text)) hits.push('a sample (MILL / BB Factory) is presented as a client – it is an unsolicited concept, never a client');
  return hits;
}

// fields as the hourly import sends them to Warmerly (example_link is a fixed-length short link)
export function fieldsOf(lead) {
  const line = lead.personalLineOn === false ? '' : (lead.personalLine || '');
  return { firstName: lead.firstName || '', companyName: String(lead.company || '').replace(/\s*\(.*?\)\s*/g, ' ').trim(),
    personal_line: line, example_link: 'https://swiftprimedesign.com/b/xxxxxx', proof_name: (lead.proof && lead.proof.name) || '',
    website: lead.website || '', greeting: (lead.firstName && lead.firstName.toLowerCase() !== 'there') ? (lead.country === 'LV' ? 'Labdien, ' + lead.firstName + '!' : 'Hi ' + lead.firstName + ',') : (lead.country === 'LV' ? 'Labdien!' : 'Hi,') };   // 12 Dec: Latvian greeting
}
export const render = (t, f) => String(t || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (k in f && f[k] !== '' ? f[k] : m));

// C9: follow-up slots may carry several approved options ({ step: 'fu1', options: [{ subject, body, parts }, …] });
// every option is checked as if it were the email (option n is tagged fu1#n)
export function emailsOf(tpl) {
  const out = [];
  for (const e of (tpl && tpl.emails) || []) {
    if (Array.isArray(e.options) && e.options.length) e.options.forEach((o, i) => out.push({ ...o, step: e.step, tag: e.step + '#' + (i + 1), isOption: true }));
    else out.push(e);
  }
  return out;
}

// C9 (Rihards, 6 Dec 2026, 18:54): the job of each slot, same lane as email 1.
// email 1 has a subject (FLAG = the writer could not make one ≤ 30 – needs Rihards); follow-up 1 = proof / concept
// step with the tracked link and a "sample" sentence; follow-up 2 = short nudge: only neutral sentences, ends in a question.
// "just reply yes" in English or Latvian ("atbildiet „jā”"), with or without quote marks
const REPLY_YES = /\breply\s+["“'„]?yes\b|\batbild(iet|i)\s+[„"“']?jā(?![a-zāčēģīķļņšūž])/i;
export function checkJob(e, lane = null) {
  const hits = [], sn = split(e.body), parts = e.parts || [];
  if (e.step === 'email1' && !String(e.subject || '').trim()) hits.push('email 1 has no subject');
  // 13 Dec (Rihards 23:37): Warmerly does not thread follow-ups and will not send a step without a subject – each follow-up needs its own
  if ((e.step === 'fu1' || e.step === 'fu2') && !String(e.subject || '').trim()) hits.push((e.step === 'fu1' ? 'follow-up 1' : 'follow-up 2') + ' has no subject – Warmerly sends every follow-up as its own email');
  if (String(e.subject || '').trim().toUpperCase() === 'FLAG') hits.push('subject is FLAG – no subject fits in 30 characters, needs Rihards');
  if (e.isOption) hits.push('one fixed text per follow-up – no options (Rihards 19:42)');
  if ((e.step === 'fu1' || e.step === 'fu2') && sn.some((x) => /^(I'm|I am|Esmu) Rihards\b/i.test(x))) hits.push('threaded reply – no intro line in a follow-up');
  if ((e.step === 'fu1' || e.step === 'fu2') && /\{\{\s*personal_line\s*\}\}/.test(e.body)) hits.push('threaded reply – no {{personal_line}} in a follow-up');
  if (e.step === 'fu1' && lane !== 5) {
    if (!/\{\{\s*example_link\s*\}\}/.test(e.body)) hits.push('follow-up 1 has no tracked sample link {{example_link}}');
    if (!parts.includes('sample')) hits.push('follow-up 1 has no sample / concept sentence');
  }
  if (lane === 5 && /\{\{\s*example_link\s*\}\}/.test(e.body)) hits.push('direct question lane – no sample link (Social Proof + Direct Question is a forbidden mix)');
  if (e.step === 'fu2') {
    const moves = parts.filter((p) => !NEUTRAL.includes(p));
    if (moves.length) hits.push('follow-up 2 must be a short nudge – no framework moves (' + moves.join(', ') + ')');
    // CTA system (Rihards 27 Dec 2026): follow-up 2 = one calm "just reply yes" line, no question; lane 5 (no offer) = one redirect question
    if (lane === 5) { if ((e.body.match(/\?/g) || []).length !== 1) hits.push('follow-up 2 (direct question lane) must have exactly one question'); }
    else {
      if (!REPLY_YES.test(e.body)) hits.push('follow-up 2 must close with one "just reply yes" line (CTA system 27 Dec)');
      if (/\?/.test(e.body)) hits.push('follow-up 2 must not ask a question – the "reply yes" line is its only ask (CTA system 27 Dec)');
    }
  }
  // CTA system (27 Dec): one ask per email – never a "reply yes" instruction AND a question in the same email
  if (REPLY_YES.test(e.body) && /\?/.test(e.body)) hits.push('two asks – a "reply yes" line and a question in one email (CTA system 27 Dec: one ask per email)');
  if (e.step === 'fu1' && (e.body.match(/\?/g) || []).length > 1) hits.push('follow-up 1 must have one question only (CTA system 27 Dec)');
  return hits;
}

// One lead, one batch half: render every email and run every check on the rendered text.
export function checkLead(tpl, fw, angle, lead) {
  const f = fieldsOf(lead), on = lead.personalLineOn !== false && lineOn(fw), out = [];
  const line = String((lead.personalLines && lead.personalLines[angle]) || '').trim();
  if (on && !hasLine(lead, angle)) out.push('personal line ' + (line ? 'is flagged – fix it first' : 'is empty'));
  for (const e of emailsOf(tpl)) {
    const tag = (e.tag || e.step || 'email') + ': ', raw = [e.subject, e.body, e.ps].join('\n');
    const subject = render(e.subject, f), body = render(e.body, f), ps = render(e.ps, f);
    for (const t of [subject, body, ps]) { const left = String(t).match(/\{\{[^}]*\}\}/g); if (left) out.push(tag + 'not filled in: ' + [...new Set(left)].join(', ')); }
    if (on && e.step === 'email1' && line && !body.includes(line)) out.push(tag + 'the personal line is not in the email');
    if (!on && (/\{\{\s*personal_line\s*\}\}/.test(raw) || (line && body.includes(line)))) out.push(tag + 'personal line is OFF for ' + fw + ' but the email has one');
    const { used } = checkMoves(e, fw);
    // word count per slot: email 1 50–70 (45–55 Direct Question mixes, 20–44 pure Direct Question), follow-ups 20–45; a follow-up threaded under
    // email 1 has no subject of its own, so only a subject it has is checked
    // row 12 = pure Direct Question (Social Proof / Direct Question with the DQ offer): under 45 words (Rihards 12 Dec 16:47)
    const pureDQ = fw === 'Social Proof / Direct Question' && used.includes('DQ') && !used.includes('SP');
    const range = e.step === 'email1' ? (pureDQ ? [20, 44] : null) : e.step === 'fu1' ? [30, 50] : [25, 45];   // Rihards 19:42: follow-up 1 30–50, follow-up 2 25–45
    const hits = checkEmail({ subject, body, directQuestion: used.includes('DQ'), range }, lead);
    // row 12 (pure Direct Question): subject = neutral clarity, 3–4 simple words (and still max 30 characters)
    if (pureDQ && e.step === 'email1') { const sw = String(subject || '').trim().split(/\s+/).filter(Boolean).length; if (sw < 3 || sw > 4) hits.push('subject ' + sw + ' words – row 12 (Direct Question) needs 3–4 simple words'); }
    // the intro / word rules for follow-ups: intro only in email 1
    out.push(...hits.filter((h) => e.step === 'email1' || !/^intro /.test(h)).map((h) => tag + h));
    out.push(...checkMarkers(body + ' ' + ps, fw, lead.country === 'LV', angle).map((h) => tag + h));
  }
  return [...new Set(out)];
}

// Whole half: template-level fails (framework, moves, or the same fail for every lead) block Go;
// lead-level fails keep that lead in "Leads to approve" in red, and the hourly import skips it.
const words = (t) => String(t || '').replace(/\{\{[^}]*\}\}/g, ' | ').toLowerCase().replace(/[^\p{L}\p{N}|' ]+/gu, ' ').split(/\s+/).filter(Boolean);
export function repeatedPhrase(a, b, n = 5) {
  const wa = words(a), seen = new Set();
  for (let i = 0; i + n <= wa.length; i++) { const g = wa.slice(i, i + n); if (!g.includes('|')) seen.add(g.join(' ')); }
  const wb = words(b);
  for (let i = 0; i + n <= wb.length; i++) { const g = wb.slice(i, i + n).join(' '); if (seen.has(g)) return g; }
  return null;
}

export function checkHalf(tpl, fw, angle, leads, lane = null) {
  const tplFails = [...checkFramework(fw, angle)];
  if (!tpl || !(tpl.emails || []).length) return { tplFails: ['no template for this half yet'], leadFails: {} };
  for (const e of emailsOf(tpl)) tplFails.push(...[...checkMoves(e, fw).hits, ...checkJob(e, lane)].map((h) => (e.tag || e.step || 'email') + ': ' + h));
  for (const s of ['email1', 'fu1', 'fu2']) if (!tpl.emails.some((e) => e.step === s)) tplFails.push(s + ' missing');
  // Rihards 7 Dec 2026: a follow-up may not repeat any phrase of 5+ words from email 1 (fields like {{companyName}} ignored)
  const e1 = tpl.emails.find((e) => e.step === 'email1');
  if (e1) for (const e of tpl.emails.filter((x) => x.step === 'fu1' || x.step === 'fu2')) { const r = repeatedPhrase(e1.body, e.body); if (r) tplFails.push(e.step + ': repeats "' + r + '" from email 1'); }
  if (/ \/ /.test(fw) && (lane === 4 || lane === 5)) {   // pure angle 4: email 1 uses the move chosen for the half
    const e1 = tpl.emails.find((e) => e.step === 'email1'), used = e1 ? checkMoves(e1, fw).used : [];
    const want = lane === 5 ? 'DQ' : 'SP';
    if (e1 && !used.includes(want)) tplFails.push('email1: this half is ' + (lane === 5 ? 'Direct Question' : 'Social Proof') + ' – email 1 has no ' + want + ' move');
  }
  const leadFails = {};
  for (const l of leads) { const f = checkLead(tpl, fw, angle, l); if (f.length) leadFails[l.id] = f; }
  const ids = Object.keys(leadFails);
  if (leads.length && ids.length === leads.length) {
    const common = leadFails[ids[0]].filter((h) => ids.every((id) => leadFails[id].includes(h)));
    tplFails.push(...common.map((h) => 'every lead: ' + h));
    // 13 Dec: every lead failed with a different number (94, 96, 99 words) – no "common" fail, so the half showed "passed"
    if (!common.length) tplFails.push('every lead fails its own check (e.g. ' + leadFails[ids[0]][0] + ')');
  }
  return { tplFails: [...new Set(tplFails)], leadFails };
}

// C9: subject per batch. 'shared' = one neutral subject in both halves (subject not part of the test);
// 'per-angle' = each half its own angle-fitting subject, and the test is logged as testing angle + subject.
export function checkSubjects(b) {
  const t = b.templates || {}, [a1, a2] = b.angles || [];
  const s = (a) => { const e = ((t[a] || {}).emails || []).find((x) => x.step === 'email1'); return e ? String(e.subject || '').trim() : null; };
  if ((b.angles || []).length < 2) return [];                       // 13 Dec: a one-angle test has nothing to share or split
  if (!b.subjectMode) return ['choose the subject mode: shared or per angle'];
  if (b.subjectMode === 'shared' && s(a1) !== null && s(a2) !== null && s(a1) !== s(a2)) return ['subject mode is shared but the halves have different subjects ("' + s(a1) + '" / "' + s(a2) + '")'];
  return [];
}
export const testedLabel = (b) => (b.subjectMode === 'per-angle' ? 'angle + subject' : 'angle');
// a half is locked once its first email is out (any lead of the half past "approved" or already in Warmerly)
const SENT = ['contacted', 'followup1', 'followup2', 'replied', 'interested', 'brief_sent', 'qualified', 'won', 'lost', 'lost_brief', 'recontact', 'bad'];
export const halfLocked = (leads, b, a) => leads.some((l) => l.batch === b.id && String(l.batchHalf) === String(a) && (SENT.includes(l.status) || l.wmAdded || l.exportedAt));

// Store the result on the batch and on each of its leads (called after routing).
const LIVE = ['found', 'approved'];   // leads that can still be sent (bad_lead / rejected never are)
export function runSelfCheck(leads, batches) {
  for (const b of batches || []) {
    if (b.status === 'closed') continue;
    b.selfCheck = {};
    for (const a of b.angles || []) {
      const fw = (b.frameworks || {})[a], mine = leads.filter((l) => l.batch === b.id && String(l.batchHalf) === String(a) && l.status !== 'contacted');
      if (fw === 'Social Proof / Direct Question' && !(b.angle4Pick || {})[a]) { b.selfCheck[a] = { tplFails: ['angle 4: choose Social Proof or Direct Question for this half'], at: new Date().toISOString() }; for (const l of mine) l.selfCheck = { fails: b.selfCheck[a].tplFails }; continue; }
      const r = checkHalf((b.templates || {})[a], fw, angleOf(a), mine, laneOfHalf(b, a));
      // 27 Dec 2026: a half that is already sending keeps the texts Warmerly sends – the new CTA rules apply only to halves not sent yet
      if (halfLocked(leads, b, a)) { const keep = (h) => !/CTA system 27 Dec/.test(h); r.tplFails = r.tplFails.filter(keep); for (const k of Object.keys(r.leadFails)) r.leadFails[k] = r.leadFails[k].filter(keep); }
      // 13 Dec: the leads' own fails are kept on the half too, so the panel, Go and the Improver see them (live leads only)
      const lf = {};
      for (const l of mine) if (LIVE.includes(l.status) && (r.leadFails[l.id] || []).length) lf[l.company || l.id] = r.leadFails[l.id];
      b.selfCheck[a] = { tplFails: r.tplFails, leadFails: lf, at: new Date().toISOString() };
      for (const l of mine) l.selfCheck = { fails: [...r.tplFails, ...(r.leadFails[l.id] || [])] };
    }
  }
  for (const l of leads) if (!l.batch) delete l.selfCheck;
}
// the hourly import: a batch lead goes out only with a clean self-check
export const selfCheckOk = (l) => !l.batch || !!(l.selfCheck && l.selfCheck.fails && l.selfCheck.fails.length === 0);
// can Go be pressed: both halves written, no template-level fail, subject mode fine
export function goBlockers(b) {
  const out = [...checkSubjects(b)];
  for (const a of b.angles || []) if (laneOfHalf(b, a) == null) out.push('angle ' + a + ': its framework has no offer lane in the follow-up table – pick a framework from the table');   // guardrail 3
  for (const a of b.angles || []) { const sc = (b.selfCheck || {})[a]; if (!sc) out.push('angle ' + a + ': not checked yet'); else { out.push(...sc.tplFails.map((h) => 'angle ' + a + ': ' + h)); out.push(...Object.entries(sc.leadFails || {}).map(([c, f]) => 'angle ' + a + ' – ' + c + ': ' + f.join(', ') + ' (the Improver fixes the email, or you reject the lead)')); } }
  return out;
}
