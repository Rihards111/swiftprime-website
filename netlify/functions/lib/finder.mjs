// E2 (Rihards 7 Dec 2026): smarter lead-finder picks.
// A – search words per niche (settings.finderFocus = the niche the finder looks for; empty = both, alternating)
//     and a wider skip list, so no export is spent on dentists, clinics, photographers and other services.

export const FINDER_KEYWORDS = {
  'cosmetics & personal care': ['skincare', 'sunscreen', 'mineral sunscreen', 'body lotion', 'hair care', 'face serum', 'body butter', 'natural deodorant', 'lip balm', 'shampoo bar', 'body oil', 'face cream'],
  'beverages': ['cold brew', 'craft soda', 'kombucha', 'functional drinks', 'botanical drinks', 'ready to drink coffee', 'sparkling water', 'craft beer', 'herbal tea', 'energy drink', 'mocktail', 'cider'],
  'specialty food & snacks': ['hot sauce', 'snacks', 'chocolate', 'spices', 'granola', 'jam', 'honey', 'olive oil', 'barbecue sauce', 'cookies', 'jerky', 'pantry'],
  'candles & home fragrance': ['candles', 'soy candles', 'home fragrance', 'room spray', 'reed diffuser', 'wax melts', 'scented candles', 'incense', 'essential oil diffuser', 'aromatherapy']
};

// all niches, alternating word by word (when no focus niche is set)
const BOTH = (() => {
  const lists = Object.values(FINDER_KEYWORDS), out = [];
  for (let i = 0; i < Math.max(...lists.map((x) => x.length)); i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
})();

export const keywordsFor = (focus) => FINDER_KEYWORDS[focus] || BOTH;

// Shops, marketplaces and service businesses – checked on company name + industry + domain before the export.
// Words are chosen so real product brands are not hit (e.g. "aromatherapy" products stay in; only "therapist" / "physical therapy" are skipped).
export const SKIP_WORDS = new RegExp([
  'amazon', 'walmart', 'ebay', 'etsy', 'target\\.com', 'marketplace', 'wholesale', 'distribut',
  'pharma', 'medical', 'clinic', 'hospital', 'dental', 'dentist', 'orthodont', 'dermatolog', 'chiropract', 'physio', 'physical therap',
  'therapist', 'optometr', 'veterinar', 'surgery', 'surgical', 'urgent care', 'health center', 'wellness center', 'med ?spa', 'medspa',
  'aesthetic(s)? (clinic|center|studio|institute)', 'salon', '\\bspa\\b', 'massage', 'barber', 'tattoo', 'nail (salon|studio|bar)', 'lash (studio|bar|lounge)', 'brow bar',
  'photograph', 'videograph', 'wedding', 'event planning', 'restaurant', '\\bcafe\\b', 'catering', 'agency', 'consult', 'marketing',
  'fitness', '\\bgym\\b', 'yoga studio', 'academy', 'school', 'realty', 'real estate', 'insurance', 'law firm', 'attorney', 'repair', 'plumbing', 'hvac',
].join('|'), 'i');

export const finderSkip = (r) => SKIP_WORDS.test([r.companyName, r.industry, r.domain || r.websiteUrl].filter(Boolean).join(' '));
