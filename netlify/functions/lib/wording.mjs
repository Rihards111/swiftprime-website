// C5 (Rihards, 6 Dec 2026, 17:57): wording must fit the brand's real stage.
// The level is computed every time from the stored proof date and today's date – never guessed:
//   pre-launch  = new, not selling yet (USPTO intent to use, no dated sale)    – or no proof at all (strictest)
//   new-selling = oldest dated proof (first sale / product / register) under 12 months ago
//   running     = oldest dated proof 12 months or older
// The same check is used for personal lines and (C8) for the Improver's emails, subjects and follow-ups.

const DAY = 864e5;

export function levelOf(lead, now = Date.now()) {
  const t = Date.parse(lead.firstProofDate || '');
  if (t) return now - t >= 365 * DAY ? 'running' : 'new-selling';
  if (lead.stageUnproven) return 'new-selling';                          // 13 Dec: selling now, age not proven → no "established" / "for years"
  if (lead.stage === 'running') return 'running';
  return 'pre-launch';
}

const BANNED = {
  'pre-launch': [
    [/\bcustomers?\b/i, 'customers'], [/\bbuyers?\b/i, 'buyers'], [/\bfans?\b/i, 'fans'], [/\breviews?\b/i, 'reviews'],
    [/\bratings?\b/i, 'ratings'], [/\bshel(f|ves)\b/i, 'shelf'], [/\bsales?\b|\bselling\b|\bbest[- ]?sell(er|ing)\b/i, 'sales / selling / best-seller'],
    [/\b(current|existing|your old)\s+(label|labels|packaging|package|design)\b/i, 'current / existing label or packaging'],
    [/\b(re-?design(ed|ing)?|refresh(ed|ing)?|updat(e|ed|ing)|improv(e|ed|ing|ement))\b/i, 'redesign / refresh / update / improve']
  ],
  'new-selling': [
    [/\bestablished\b/i, 'established'], [/\bfor years\b|\byears of\b/i, 'for years'], [/\blong[- ]time\b/i, 'long-time'],
    [/\bloyal (customers|fans|following)\b/i, 'loyal customers']
  ],
  running: []
};

// "since 2019" is only allowed when the proof is at least that old
function sinceHits(text, lead) {
  const out = []; const proofYear = Date.parse(lead.firstProofDate || '') ? new Date(lead.firstProofDate).getUTCFullYear() : null;
  for (const m of String(text).matchAll(/\bsince (19|20)(\d\d)\b/gi)) { const y = +(m[1] + m[2]); if (!proofYear || y < proofYear) out.push('"since ' + y + '" – older than the proof'); }
  return out;
}

export function checkText(text, lead, now = Date.now()) {
  const level = levelOf(lead, now), hits = [];
  for (const [re, label] of BANNED[level]) if (re.test(String(text || ''))) hits.push('"' + label + '" – not allowed for a ' + level + ' brand');
  if (level !== 'running') hits.push(...sinceHits(text, lead));
  return hits;
}

// C8 will use this for whole emails: words, subject length and the same stage words
export function checkEmail({ subject = '', body = '', directQuestion = false, offer = '', range = null }, lead, now = Date.now()) {
  const hits = [...checkText(subject + '\n' + body, lead, now), ...checkClaims(subject + '\n' + body, lead)];
  const words = String(body).trim().split(/\s+/).filter(Boolean).length, [lo, hi] = range || (directQuestion ? [45, 55] : [50, 70]);
  if (words < lo || words > hi) hits.push(words + ' words – must be ' + lo + '–' + hi);
  if (String(subject).length > 30) hits.push('subject ' + String(subject).length + ' characters – max 30');
  return [...hits, ...checkIntro({ body, directQuestion, offer }, lead)];
}

// C7 (Rihards, 6 Dec 2026, 18:20 – option 2): live campaigns keep their own intros; every Improver batch email uses
// the System part one intro. Exact wording, its own sentence, never the first sentence, right before the offer.
// Direct Question: EN short form or no intro. LV Direct Question: no intro until Rihards approves a LV short form.
export const INTRO = { en: "I'm Rihards, a designer who makes labels and packaging for small producers.",
  lv: 'Esmu Rihards, dizainers, kas veido etiķetes un iepakojumus maziem ražotājiem.' };
export const INTRO_SHORT = { en: "I'm Rihards, a label designer.", lv: null };
export function checkIntro({ body = '', directQuestion = false, offer = '' }, lead) {
  const lv = lead && lead.country === 'LV', lang = lv ? 'lv' : 'en', hits = [];
  const sn = String(body).split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
  const at = sn.findIndex((x) => /^(I'm|I am|Esmu) Rihards\b/i.test(x));
  const allowed = directQuestion ? [INTRO_SHORT[lang]].filter(Boolean) : [INTRO[lang]];
  if (at < 0) { if (!directQuestion) hits.push('intro line missing'); return hits; }
  if (!allowed.includes(sn[at])) hits.push(directQuestion && !INTRO_SHORT[lang] ? 'no intro with Direct Question (LV short form not approved yet)' : 'intro wording must be exactly: ' + allowed.join(' / '));
  if (at === 0) hits.push('intro is the first sentence');
  if (offer) { const o = sn.findIndex((x) => x.includes(offer)); if (o >= 0 && o !== at + 1) hits.push('intro must come right before the offer'); }
  return hits;
}

// C6 (Rihards, 6 Dec 2026, 18:10): claims only about what we can see. Asserted claims about their internal state
// (sales, money, what customers think, struggles, needs) are flagged; an open QUESTION about a need is allowed
// (Direct Question). Criticism of their current design is flagged even in a question. Verified label / legal rules
// ("labels have to carry the Drug Facts panel") are facts, not guesses, and are not flagged.
const CLAIMS_EN = [[/\byour (sales|revenue|profits?|margins?)\b|\brevenue\b/i, 'claims about their sales / money'], [/\blos(e|ing|t) (money|sales|customers)\b|\bcosting you\b/i, 'claims they lose money'],
  [/\b(your )?customers (think|feel|are confused|don't|do not|can't|cannot)\b/i, 'claims what their customers think'], [/\bstruggl/i, 'claims they are struggling'],
  [/\byou need\b|\bnot working\b|\bhurting\b/i, 'claims what they need / what is not working']];
const CRITIC_EN = [[/\b(looks?|looking) (cheap|amateur|amateurish|outdated|dated|unprofessional|generic|boring)\b|\b(outdated|unprofessional|amateurish) (label|labels|packaging|design|logo)\b/i, 'criticises their current design']];
const CLAIMS_LV = [[/pārdošan(a|as|u)\s+apjom|ieņēmum|peļņ/i, 'apgalvo par pārdošanu / ieņēmumiem'], [/zaudē|zaudēj/i, 'apgalvo, ka zaudē'],
  [/klient(i|iem)\s+(domā|šķiet|nesaprot|nepatīk)/i, 'apgalvo, ko domā klienti'], [/\bvajag\b|\bvajadzētu\b|neveicas|grūtīb/i, 'apgalvo, kas vajag / neveicas']];
const CRITIC_LV = [[/novecoj|neprofesionāl|lēt(s|i|a) izskat|amatier/i, 'kritizē esošo dizainu'], [/uzlabo|\blabāk|problēm|trūkst|\bvāj/i, 'aizliegts vārds (LV noteikumi)']];
export function checkClaims(text, lead) {
  const lv = lead && lead.country === 'LV', hits = [];
  const sentences = String(text || '').split(/(?<=[.!?])\s+/);
  for (const sn of sentences) {
    const question = /\?\s*$/.test(sn.trim());
    if (!question) for (const [re, label] of (lv ? CLAIMS_LV : CLAIMS_EN)) if (re.test(sn)) hits.push(label);
    for (const [re, label] of (lv ? CRITIC_LV : CRITIC_EN)) if (re.test(sn)) hits.push(label);
  }
  return [...new Set(hits)];
}

// Line checks (Rihards, 6 Dec 2026, 18:05) – everything about a personal line that code can judge without taste.
// Taste (weak / generic compliment) stays with Rihards (D5 "wrong line" button) and the reply numbers.
// 27 Dec (Rihards): angle 2 – a real origin story → "I read the story behind …"; only a slogan → "I read how <brand> describes itself – …"
const START = { 1: [/^I came across /], 2: [/^I read the story behind /, /^I read how .+ describes (itself|themselves) – /], 3: [/^I saw /, / is a name that sticks/], 4: [/ labels have to carry the full /, / clearly has fans/] };
const FORBIDDEN = [[/\bbut\b/i, '"but"'], [/\bbetter\b/i, '"better"'], [/trademark|\bfil(ed|ing)\b|uspto/i, 'mentions the trademark / filing'],
  [/\breviews?\b|\bcomplain/i, 'mentions reviews / complaints'], [/lead ?finder|warmerly|found you/i, 'says how we found them']];
const words = (t) => String(t).trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;   // dashes are not words
function productOf(line, angle) {
  const m = angle === 1 ? line.match(/'s (.+?) – /) : angle === 2 ? line.match(/would let (.+?) look as/) :
    angle === 3 ? (line.match(/ added (.+?) in [A-Z][a-z]+ – /) || line.match(/before the first (.+?) ships/)) :
    angle === 4 ? line.match(/'s (.+?) clearly has fans/) : null;
  return m ? m[1] : null;
}
function corpus(lead) {
  return [lead.niche, lead.scoreReasons, lead.company, ...(lead.products || []), ...[].concat(lead.facts || [], lead.factsAuto || []).map((f) => f && f.text)]
    .filter(Boolean).join(' ').toLowerCase();
}
export function checkLine(text, angle, lead, now = Date.now()) {
  const t = String(text || ''), hits = [...checkText(t, lead, now), ...checkClaims(t, lead)];
  if (lead.country === 'LV') return hits;                                   // Latvian lines: C6 + LV word rules only (own approved pattern)
  const max = / clearly has fans/.test(t) ? 25 : 32;   // the approved patterns run 24–32 words; the whole email (50–70) is the real limit (fixed 6 Dec 18:10)
  if (words(t) > max) hits.push(words(t) + ' words – max ' + max);
  for (const [re, label] of FORBIDDEN) if (re.test(t)) hits.push(label + ' – not allowed in a personal line');
  // 13 Dec: compare with the brand as the email shows it ({{companyName}} drops an owner in brackets, e.g. "Glow (Glow LLC)" → "Glow")
  const brand = String(lead.company || '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
  if (brand && !t.includes(brand)) hits.push('brand name "' + brand + '" missing or written differently');
  if (START[angle] && !START[angle].some((re) => re.test(t))) hits.push('not the approved angle-' + angle + ' pattern');
  const prod = productOf(t, angle);
  if (prod) {
    const c = corpus(lead), sig = prod.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !['the', 'and', 'new', 'your', 'their'].includes(w));
    if (sig.length && sig.filter((w) => c.includes(w)).length < Math.ceil(sig.length / 2)) hits.push('product "' + prod + '" not found in their products or facts');
  }
  if (angle !== 1 && /\bshel(f|ves)\b/i.test(t)) {
    const shelf = [].concat(lead.facts || [], lead.factsAuto || []).some((f) => f && (f.kind === 'chains' || (f.kind === 'other-place' && /store|shop|market|retail|walmart|whole foods|target|kroger/i.test(f.text || '') && !/amazon|etsy|online/i.test(f.text || ''))));
    if (!shelf) hits.push('"shelf" without a proven physical shelf');
  }
  if (lead.angleScores && (lead.angleScores[angle] || 0) < 2) hits.push('no qualifying angle-' + angle + ' fact behind this line');
  return hits;
}

// flag personal lines that break any check; a flagged line is not used in a batch until it is fixed
export function flagLines(lead, now = Date.now()) {
  const flags = {};
  for (const [k, v] of Object.entries(lead.personalLines || {})) { const h = v ? checkLine(v, +k, lead, now) : []; if (h.length) flags[k] = h; }
  if (Object.keys(flags).length) lead.lineFlags = flags; else delete lead.lineFlags;
  lead.wordLevel = levelOf(lead, now);
  return lead;
}
