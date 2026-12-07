// E2 (Rihards 7 Dec 2026): smarter lead-finder picks.
// A – search words per niche (settings.finderFocus = the niche the finder looks for; empty = both, alternating)
//     and a wider skip list, so no export is spent on dentists, clinics, photographers and other services.

export const FINDER_KEYWORDS = {
  'cosmetics & personal care': ['skincare', 'soap', 'cosmetics', 'body butter', 'lip balm', 'bath bombs', 'hair care', 'natural deodorant', 'beard oil', 'body scrub', 'face serum', 'body lotion', 'shea butter', 'bath salts'],
  'food & drink': ['coffee', 'tea', 'honey', 'hot sauce', 'spices', 'snacks', 'chocolate', 'jam', 'granola', 'olive oil', 'craft beer', 'barbecue sauce', 'cookies', 'kombucha'],
};

// both niches, alternating word by word (the order used before 7 Dec)
const BOTH = (() => {
  const a = FINDER_KEYWORDS['cosmetics & personal care'], b = FINDER_KEYWORDS['food & drink'], out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) out.push(a[i]); if (b[i]) out.push(b[i]); }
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
