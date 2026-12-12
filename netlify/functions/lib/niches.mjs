// Rihards 7 Dec 2026, 16:41: which niche brings the most clients and money.
// Per niche group (all languages together, and split EN / LV): contacted → interested → brief in → paid,
// € quoted and € paid, clients per 100 contacted, and a strength label (the smaller niche decides when comparing).
import { rankOf } from './diagnosis.mjs';

const isTest = (l) => /^test-/.test(l.id || '') || l.source === 'Test' || /^TEST/.test(l.company || '');
export const strengthOf = (n) => (n < 30 ? 'too early (' + n + '/30)' : n < 100 ? 'early signal' : n < 300 ? 'moderate – clients still too few' : n < 380 ? 'moderate' : 'high');

export function byNiche(leads, lang = '') {
  const rows = {};
  for (const l of leads || []) {
    if (isTest(l)) continue;
    const r = rankOf(l);
    if (r < 1) continue;                                                     // only leads that got the first email
    const lg = l.country === 'LV' || /^LV/.test(l.campaign || '') ? 'lv' : 'en';
    if (lang && lg !== lang) continue;
    const k = l.nicheGroup || 'niche not set';
    const x = (rows[k] = rows[k] || { niche: k, contacted: 0, interested: 0, brief: 0, paid: 0, quoted: 0, paidEur: 0, quotes: 0 });
    x.contacted++;
    if (r >= 3) x.interested++;
    if (r >= 4) x.brief++;
    if (r >= 6) x.paid++;
    if (Number(l.priceQuoted) > 0) { x.quoted += Number(l.priceQuoted); x.quotes++; }
    if (Number(l.value) > 0) x.paidEur += Number(l.value);
  }
  const out = Object.values(rows).map((x) => ({ ...x, per100: x.contacted ? Math.round(x.paid / x.contacted * 1000) / 10 : 0, eurPer100: x.contacted ? Math.round(x.paidEur / x.contacted * 100) : 0, strength: strengthOf(x.contacted) }))
    .sort((a, b) => b.eurPer100 - a.eurPer100 || b.per100 - a.per100 || b.contacted - a.contacted);
  const real = out.filter((x) => x.niche !== 'niche not set');
  let verdict = 'too early – no niche has 300 contacted yet';
  if (real.length >= 2 && Math.min(...real.slice(0, 2).map((x) => x.contacted)) >= 300) {
    const [a, b] = real;
    verdict = a.paid === 0 ? 'no paying clients yet in the leading niches' : a.niche + ' brings the most money per 100 contacted (€' + a.eurPer100 + ' vs €' + b.eurPer100 + ', ' + a.per100 + ' vs ' + b.per100 + ' clients per 100) – ' + strengthOf(Math.min(a.contacted, b.contacted));
  }
  return { rows: out, verdict };
}

// Active niches (Rihards 12 Dec 2026, 17:06: four niches that need labels for the spring season). Angles stay 1–4 only –
// a niche never gets its own angle types. Panel settings.niches can change the list (max 4).
export const NICHE_INFO = {
  'cosmetics & personal care': { label: 'Cosmetics & personal care', what: 'skincare, SPF, body and hair care' },
  'beverages': { label: 'Beverages', what: 'ready-to-drink, craft drinks, cold brew, botanical / functional drinks' },
  'specialty food & snacks': { label: 'Specialty food & snacks', what: 'specialty food, snacks and pantry goods' },
  'candles & home fragrance': { label: 'Candles & home fragrance', what: 'candles and home fragrance only: candles, candle jars, wax melts, diffusers, room sprays (no wellness, supplements or merch – Rihards 12 Dec 17:33)' }
};
export const DEFAULT_NICHES = Object.keys(NICHE_INFO);
export const MAX_NICHES = 4;
export const nicheList = (settings) => {
  const l = ((settings && settings.niches) || []).map((x) => String(x || '').trim().toLowerCase()).filter(Boolean);
  return (l.length ? [...new Set(l)] : DEFAULT_NICHES).slice(0, MAX_NICHES);
};
export const nicheLabel = (n) => (NICHE_INFO[n] ? NICHE_INFO[n].label : n === 'food & drink' ? 'Food & drink (old – to be split)' : String(n || '').replace(/^./, (c) => c.toUpperCase()));
