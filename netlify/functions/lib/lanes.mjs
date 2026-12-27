// C9 follow-ups (Rihards, 6 Dec 2026, 19:42): the follow-ups are fixed per OFFER LANE, never random, never improvised.
// The 14 valid email-1 setups (angle + framework / mix) fall into 5 lanes by their offer. Follow-up 1 gives one concrete
// thing tied to email 1's offer; follow-up 2 is a short clean close. CTA system (Rihards 27 Dec 2026): one ask per email –
// a question OR "reply yes", never both; follow-up 2 = one "just reply \"yes\"" line, no question (lane 5: one redirect question). Both are threaded
// replies: no intro line, no {{personal_line}}. Follow-up 1 30–50 words, follow-up 2 25–45 words.
// Fields only: {{companyName}}, {{proof_name}} (MILL Coffee & Roasters / BB Factory by niche), {{example_link}} (tracked).
// The sample is never called a client or a case study. Wording without "unasked" / "free" (Rihards 19:55).
const CODES = [['PAS', /\bPAS\b/], ['BAB', /\bBAB\b/], ['AIDA', /\bAIDA\b/], ['VF', /Value-First/], ['SP', /Social Proof/], ['DQ', /Direct Question/]];
const codesOf = (fw) => CODES.filter(([, re]) => re.test(String(fw || ''))).map(([c]) => c);

// offer of a mix = the offer of its second part (the part after "+"); AIDA has no offer of its own
export function laneOf(fw) {
  const c = codesOf(fw), s = String(fw || '');
  if (c.includes('DQ') && !/ \/ /.test(s)) return 5;
  if (/^Social Proof \/ Direct Question$/.test(s)) return null;   // pure angle 4: Social Proof → lane 4, Direct Question → lane 5 (chosen per batch)
  if (c.includes('VF')) return 1;
  if (c.includes('SP')) return 4;
  if (c.includes('BAB')) return 3;
  if (c.includes('PAS')) return 2;
  return null;
}

export const LANES = {
  1: { name: '2 concepts in 48h', setups: ['angle 3 Value-First', 'angle 3 Mix 4 (AIDA + Value-First)', 'angle 1 Mix 1 (PAS + Value-First)', 'angle 2 Mix 7 (BAB + Value-First)'],
    line: 'ON for Value-First and Mix 7 (BAB + VF); OFF for Mix 1 (PAS + VF) and Mix 4 (AIDA + VF)',
    fu1: { body: 'To show what the 2 introductory concepts look like, here is a concept direction I built for {{proof_name}}: {{example_link}}. I can put together 2 custom directions for {{companyName}} within 48 hours, with no obligation. Should I start?', parts: ['sample', 'sample', 'cta'] },
    fu2: { body: 'Last note from me on this. If 2 introductory label concepts for {{companyName}} within 48 hours could help at some point, just reply "yes" and I will start on them.', parts: ['signoff', 'cta'] } },
  2: { name: '3-point mini-audit', setups: ['angle 1 PAS'], line: 'OFF',
    fu1: { body: 'To show what the 3 points cover, here is a label concept I built for {{proof_name}} around what the eye catches first, second, and third: {{example_link}}. Happy to send a complimentary 3-point audit for one {{companyName}} label. Useful?', parts: ['sample', 'sample', 'cta'] },
    fu2: { body: 'Last note from me. If a complimentary 3-point mini-audit of one {{companyName}} label would be useful, now or later, just reply "yes" and I will send it over.', parts: ['signoff', 'cta'] } },
  3: { name: 'Before / after portfolio', setups: ['angle 2 BAB'], line: 'ON (BAB)',
    fu1: { body: "Here is one example of the 'after' – a concept direction I built for {{proof_name}}, where the label tells the story at first glance: {{example_link}}. Want to see a few more before-and-after examples like this?", parts: ['sample', 'cta'] },
    fu2: { body: 'Last note from me. If a few before-and-after label examples from my portfolio would be useful for {{companyName}}, now or later, just reply "yes" and I will send them.', parts: ['signoff', 'cta'] } },
  4: { name: 'Concept piece + portfolio', setups: ['angle 4 Social Proof', 'angle 4 Mix 5 (AIDA + Social Proof)', 'angle 1 Mix 2 (PAS + Social Proof)', 'angle 2 Mix 8 (BAB + Social Proof)'],
    line: 'OFF, except Mix 8 (BAB) = ON',
    fu1: { body: 'Here is the concept piece I mentioned, built for {{proof_name}}: {{example_link}}. The rest of my label and packaging work is on the same site. Would a similar direction be useful for {{companyName}}?', parts: ['sample', 'sample', 'cta'] },
    fu2: { body: 'Last note from me. If a dedicated label designer for {{companyName}} could be useful at some point, now or later, just reply "yes" and I will follow up.', parts: ['signoff', 'cta'] } },
  5: { name: 'Direct question / no offer', setups: ['angle 4 Direct Question', 'angle 4 Mix 6 (AIDA + Direct Question)', 'angle 1 Mix 3 (PAS + Direct Question)', 'angle 2 Mix 9 (BAB + Direct Question)'],
    line: 'OFF, except Mix 9 (BAB) = ON',
    note: 'assumes email 1 asks who looks after the labels (as in the Klar & Co sample) – in OTHER words than follow-up 2, which already says "handles label and packaging design" (no 5-word repeat; found 12 Dec); no sample link – a concept piece would add a Social Proof move, and Social Proof + Direct Question is a forbidden mix',
    fu1: { body: 'A bit more context on my question: for a new line I usually handle the label files, print specs and the versions per size, so the team only reviews. Is that something {{companyName}} keeps in-house?', parts: ['detail', 'DQ:question'] },
    fu2: { body: 'Last note from me. If you are not the right person for this, could you point me to whoever handles label and packaging design at {{companyName}}? A one-line reply is plenty.', parts: ['signoff', 'cta', 'cta'] } }
};

// the lane of one batch half: from its framework, or for pure angle 4 from the batch's choice (sp / dq)
export const laneOfHalf = (b, a) => {
  const fw = (b.frameworks || {})[a], l = laneOf(fw);
  return l != null ? l : ((b.angle4Pick || {})[a] === 'dq' ? 5 : (b.angle4Pick || {})[a] === 'sp' ? 4 : null);
};
// Follow-up table (Rihards 8 Dec 2026, 12:14; texts approved 13:02): follow-up 1 = the lane's text + the row's angle hook.
// Key = angle + framework (pure angle 4: "4|sp" or "4|dq"). Lanes 2 and 3 have one row each and keep the lane text.
const L1 = (concept, offer, tail) => 'To show what the 2 introductory concepts look like, here is ' + concept + ' I built for {{proof_name}}: {{example_link}}. I can ' + offer + ' within 48 hours, with no obligation' + (tail || '') + '. Should I start?';
const L4 = (hook) => 'Here is the concept piece I mentioned, built for {{proof_name}} ' + hook + ': {{example_link}}. The rest of my label and packaging work is on the same site. Would a similar direction be useful for {{companyName}}?';
const L5 = (what) => 'A bit more context on my question: for a new line I usually handle ' + what + '. Is that something {{companyName}} keeps in-house?';
export const FU1_ROWS = {
  '1|Mix 1 (PAS + Value-First)': L1('a concept direction', 'put together 2 high-contrast shelf directions for {{companyName}}'),
  '2|Mix 7 (BAB + Value-First)': L1('a concept direction', 'put together 2 retail-ready, premium-looking directions for {{companyName}}'),
  '3|Value-First': L1('a concept direction', 'turn around 2 custom directions for {{companyName}}', ', so the labels never hold things up'),
  '3|Mix 4 (AIDA + Value-First)': L1('a modern concept direction', 'put together 2 custom directions for {{companyName}} in that spirit'),
  '1|Mix 2 (PAS + Social Proof)': L4('to stand out on a crowded shelf'),
  '2|Mix 8 (BAB + Social Proof)': L4('to lift the whole brand look'),
  '4|sp': L4('with a clear layout and information hierarchy'),
  '4|Mix 5 (AIDA + Social Proof)': L4('around proven category standards'),
  '1|Mix 3 (PAS + Direct Question)': L5('the retail-ready contrast and the label files, so the team only reviews'),
  '2|Mix 9 (BAB + Direct Question)': L5('the premium print specs and keep every label in the line consistent, so the team only reviews'),
  '4|dq': L5('the print specs, barcodes and the versions per size, so nothing goes to print with an error'),
  '4|Mix 6 (AIDA + Direct Question)': L5('the technical label specs and the roll-out across every SKU, so the team only reviews')
};
export const fu1RowKey = (angle, fw, pick) => angle + '|' + (fw === 'Social Proof / Direct Question' ? (pick === 'dq' ? 'dq' : 'sp') : fw);
// follow-ups of a lane, ready to put into a template; with angle + framework, follow-up 1 carries the row's angle hook
export const laneFollowups = (lane, angle, fw, pick) => {
  if (!LANES[lane]) return [];
  const row = angle != null ? FU1_ROWS[fu1RowKey(angle, fw, pick)] : null;
  return [{ step: 'fu1', subject: '', ...LANES[lane].fu1, ...(row ? { body: row } : {}) }, { step: 'fu2', subject: '', ...LANES[lane].fu2 }];
};

// ---- Same-offer angle test (Rihards 12 Dec 2026, 16:47) -------------------------------------------------------------
// Until opens work, an ANGLE test is judged on replies – so both halves get a setup that ends with the SAME offer, and the
// difference in replies comes mostly from the angle. Only setups from the 14-row table, never a new one.
// Angles 1, 2, 3 share Lane 1 (2 concepts in 48 h); angles 1, 2, 4 share Lane 4 (concept piece + portfolio).
// 3 vs 4 share no offer → each keeps its default (the panel says "offers differ").
const SAME_OFFER = {
  1: { 1: 'Mix 1 (PAS + Value-First)', 2: 'Mix 7 (BAB + Value-First)', 3: 'Value-First' },
  4: { 1: 'Mix 2 (PAS + Social Proof)', 2: 'Mix 8 (BAB + Social Proof)', 4: 'Social Proof / Direct Question' }
};
const DEFAULT_FW = { 1: 'PAS', 2: 'BAB', 3: 'Value-First', 4: 'Social Proof / Direct Question' };
export function sameOfferPair(a, b) {
  for (const lane of [1, 4]) {                         // Lane 1 first: the 48-hour concept offer is the main offer
    const t = SAME_OFFER[lane];
    if (t[a] && t[b]) return { lane, frameworks: { [a]: t[a], [b]: t[b] }, angle4Pick: Object.fromEntries([a, b].filter((x) => x === 4).map((x) => [x, 'sp'])), sameOffer: true };
  }
  return { lane: null, frameworks: { [a]: DEFAULT_FW[a], [b]: DEFAULT_FW[b] }, angle4Pick: Object.fromEntries([a, b].filter((x) => x === 4).map((x) => [x, 'sp'])), sameOffer: false };
}
// the setup of angle `a` that has the given lane (for an angle switch against a champion), or null
export function frameworkForLane(a, lane) {
  if (lane === 1 || lane === 4) { const f = (SAME_OFFER[lane] || {})[a]; if (f) return { framework: f, pick: f === 'Social Proof / Direct Question' ? 'sp' : null }; }
  if (lane === 5 && a === 4) return { framework: 'Social Proof / Direct Question', pick: 'dq' };
  return null;
}

// ---- Emotion layer (Rihards 12 Dec 2026, spec update part 3) ---------------------------------------------------------
// Target emotion of the subject, body, follow-up 1 and follow-up 2 for each of the 14 setups. Word budgets, personal-line
// rules, lane locks and the note / scope flow stay as they are. Key = fu1RowKey(angle, framework, pick).
export const EMOTIONS = {
  '1|PAS': { row: 1, subject: 'quiet recognition (no blame around shelf competition)', body: 'mild tension + relief (lost shelf attention -> 3-point mini-audit)', fu1: 'helpful clarity (1 concrete visual example without pressure, removing the PAS tension)', fu2: 'zero-pressure close (a safe, easy choice to give a simple "yes" or "no")' },
  '1|Mix 1 (PAS + Value-First)': { row: 2, subject: 'quiet recognition (shelf competition)', body: 'mild tension -> helpful relief (shelf friction -> 2 concepts within 48h)', fu1: 'tangible proof (real concept sample + fast 48h delivery with no obligation)', fu2: 'zero-pressure close (light, non-pushy reminder feel in case useful later)' },
  '1|Mix 2 (PAS + Social Proof)': { row: 3, subject: 'quiet recognition (shelf competition)', body: 'mild tension -> grounded calm (shelf friction -> category concept work and portfolio)', fu1: 'grounded confidence (real work sample lowering skepticism without bragging)', fu2: 'zero-pressure close (calmly leaving the door open for now or later)' },
  '1|Mix 3 (PAS + Direct Question)': { row: 4, subject: 'quiet recognition (shelf competition)', body: 'mild tension -> practical simplicity (shelf friction -> 5-second question, no offer)', fu1: 'practical simplicity (clear technical support on files/specs so a 1-sentence reply is easy, no link)', fu2: 'respectful redirect (polite question helping point to the right owner)' },
  '2|BAB': { row: 5, subject: 'clean ambition (visual elevation of the brand)', body: 'tangible contrast (current product -> credible premium shelf look -> Before/After examples)', fu1: 'credible ambition (one concrete "After" visual transformation making the vision feel real)', fu2: 'zero-pressure close (one calm "just reply yes" line about more examples, no question)' },
  '2|Mix 7 (BAB + Value-First)': { row: 6, subject: 'clean ambition (raising brand tier)', body: 'tangible contrast -> low-pressure helpfulness (vision -> 2 premium concepts in 48h)', fu1: 'tangible proof (real concept sample + 48h turnaround with no obligation)', fu2: 'zero-pressure close (a safe, easy choice to give a simple "yes")' },
  '2|Mix 8 (BAB + Social Proof)': { row: 7, subject: 'clean ambition (raising brand tier)', body: 'tangible contrast -> validation from similar examples (vision -> concept work and portfolio)', fu1: 'grounded confidence (real work sample confirming quality)', fu2: 'zero-pressure close (calmly leaving the door open for now or later)' },
  '2|Mix 9 (BAB + Direct Question)': { row: 8, subject: 'clean ambition (raising brand tier)', body: 'tangible contrast -> practical simplicity (vision -> short question about a brand refresh)', fu1: 'practical simplicity (concrete technical context on series consistency and print files, no sales pressure, no link)', fu2: 'respectful redirect (polite question about who owns this at the company)' },
  '3|Value-First': { row: 9, subject: 'low-pressure curiosity (quick concept for the product)', body: 'pure helpfulness and speed (personal observation -> 2 concepts within 48h with no obligation)', fu1: 'tangible proof (what a finished concept looks like + 48h speed)', fu2: 'zero-pressure close (light, non-pushy reminder feel)' },
  '3|Mix 4 (AIDA + Value-First)': { row: 10, subject: 'timely intriguing interest (launch window / trend)', body: 'forward momentum -> low-pressure helpfulness (market direction -> 2 concepts in 48h)', fu1: 'tangible proof (sample in that modern direction + 48h delivery)', fu2: 'zero-pressure close (a safe, easy choice to give a simple "yes")' },
  '4|sp': { row: 11, subject: 'industry fit (credible category context)', body: 'grounded confidence and calm (category work sample + portfolio, no bragging)', fu1: 'grounded confidence (real work sample lowering skepticism and print/design risk)', fu2: 'zero-pressure close (calmly leaving the door open for now or later)' },
  '4|dq': { row: 12, subject: 'neutral clarity (3–4 simple words about labels)', body: 'practical simplicity (1 direct question under 45 words, no offer)', fu1: 'practical simplicity (taking over files and print specs so the team has no extra work, no link)', fu2: 'respectful redirect (polite question routing to the right decision-maker)' },
  '4|Mix 5 (AIDA + Social Proof)': { row: 13, subject: 'timely intriguing interest (category standard)', body: 'forward momentum -> grounded confidence (market standard -> concept work and portfolio)', fu1: 'grounded confidence (real work sample confirming a safe, proven approach)', fu2: 'zero-pressure close (calmly leaving the door open for now or later)' },
  '4|Mix 6 (AIDA + Direct Question)': { row: 14, subject: 'timely intriguing interest (category standard)', body: 'forward momentum -> practical simplicity (market standard -> short question about upcoming updates)', fu1: 'practical simplicity (concrete detail on technical execution and size versions without pressure, no link)', fu2: 'respectful redirect (polite question about who owns this at the company)' }
};
export const emotionsOf = (angle, fw, pick) => EMOTIONS[fu1RowKey(angle, fw, pick)] || null;
