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
export function checkEmail({ subject = '', body = '', directQuestion = false }, lead, now = Date.now()) {
  const hits = [...checkText(subject + '\n' + body, lead, now)];
  const words = String(body).trim().split(/\s+/).filter(Boolean).length, [lo, hi] = directQuestion ? [45, 55] : [50, 70];
  if (words < lo || words > hi) hits.push(words + ' words – must be ' + lo + '–' + hi);
  if (String(subject).length > 30) hits.push('subject ' + String(subject).length + ' characters – max 30');
  return hits;
}

// flag personal lines that break the lead's level; a flagged line is not used in a batch until it is fixed
export function flagLines(lead, now = Date.now()) {
  const flags = {};
  for (const [k, v] of Object.entries(lead.personalLines || {})) { const h = v ? checkText(v, lead, now) : []; if (h.length) flags[k] = h; }
  if (Object.keys(flags).length) lead.lineFlags = flags; else delete lead.lineFlags;
  lead.wordLevel = levelOf(lead, now);
  return lead;
}
