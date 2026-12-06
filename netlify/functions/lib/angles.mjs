import { syncLine } from './lines.mjs';
// B2 – angle points (Rihards, approved and locked 6 Dec 2026, 17:04). Pure counting, no judgment:
// angle 1 = A (shelf & competitors), 2 = B (brand image), 3 = C (news & speed), 4 = D (complaints & trust, risk only).
// No qualifying fact = 0 · first qualifying fact = 2 · each further SEPARATE qualifying fact +1 · max 5.
// Separate = a different source or a different event/date (one About page, one filing, one listing = one fact).
// Things every lead has never count (photos, storefront, score, new/running, brand name, several products, "fits the offer").
// Each fact carries a "kind" written by the nightly run (or by the server for its own facts); unknown kinds do not count.

export const KINDS = {
  A: ['label-family', 'competitors', 'other-place', 'amazon-rank', 'chains'],
  B: ['story', 'press'],
  C: ['new-product', 'filing', 'launch', 'seasonal', 'event'],
  D: ['special-rule', 'complaint', 'big', 'recall']          // 'rating' (good ratings) is kept for writing, never scored
};
const ANGLE_OF = { A: 1, B: 2, C: 3, D: 4 };
const TIE_ORDER = [1, 3, 2, 4];
const DAY = 864e5;

const srcKey = (s) => String(s || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[?#].*$/, '').replace(/\/+$/, '').trim();

function qualifies(f, now) {
  if (!f || f.none || !f.letter || !KINDS[f.letter]) return false;
  if (!KINDS[f.letter].includes(f.kind)) return false;
  if (f.letter === 'C') {                          // C: dated, from the last 12 months or upcoming
    const t = Date.parse(f.date || '');
    if (!t || now - t > 365 * DAY) return false;
  }
  return true;
}

export function scoreAngles(lead, now = Date.now()) {
  const all = [].concat(lead.factsAuto || [], lead.facts || []);
  const seen = { A: new Set(), B: new Set(), C: new Set(), D: new Set() }, used = { A: [], B: [], C: [], D: [] };
  for (const f of all) {
    if (!qualifies(f, now)) continue;
    const key = srcKey(f.source) + '|' + (f.date || '');
    if (seen[f.letter].has(key)) continue;           // same source + same date = the same fact
    seen[f.letter].add(key); used[f.letter].push(f);
  }
  const scores = {};
  for (const L of Object.keys(ANGLE_OF)) { const n = used[L].length; scores[ANGLE_OF[L]] = n ? Math.min(5, 2 + n - 1) : 0; }
  const out = { angleScores: scores, angleAt: new Date(now).toISOString() };
  const max = Math.max(...Object.values(scores));
  if (!max) return Object.assign(out, { angle: null, angleNoFacts: true, angleWhy: 'NO_FACTS – no qualifying fact for any angle; re-check in 30 days' });

  const special = used.D.some((f) => f.kind === 'special-rule');
  const big = lead.size === 'big' || used.D.some((f) => f.kind === 'big');
  let cand = TIE_ORDER.filter((a) => scores[a] === max), why;
  let angle;
  if (cand.length === 1) { angle = cand[0]; why = 'highest points'; }
  else if (cand.includes(3) && cand.includes(4) && special) { angle = 4; why = 'tie 3/4 with a special label rule → angle 4'; }
  else { angle = cand[0]; why = 'tie ' + cand.join('/') + ' → order 1, 3, 2, 4'; }
  let override = null;
  if (angle === 3 && big) {                         // written override: a big producer never gets the angle-3 48-hour concept offer
    const rest = TIE_ORDER.filter((a) => a !== 3 && scores[a] > 0).sort((a, b) => scores[b] - scores[a] || TIE_ORDER.indexOf(a) - TIE_ORDER.indexOf(b));
    override = 'big producer – no 48-hour concept offer, angle 3 skipped';
    if (rest.length) { angle = rest[0]; why = override + ' → angle ' + angle; }
    else return Object.assign(out, { angle: null, angleNoFacts: false, angleOverride: override, angleWhy: override + '; no other angle has a fact – waits for facts (30-day re-check)' });
  }
  return Object.assign(out, { angle, angleNoFacts: false, angleWhy: why, ...(override ? { angleOverride: override } : {}) });
}

// apply onto a lead object (clears an old override first)
export function applyAngles(lead, now = Date.now()) { delete lead.angleOverride; Object.assign(lead, scoreAngles(lead, now)); syncLine(lead); return lead; }
