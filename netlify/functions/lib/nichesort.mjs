// One-time niche sort for old leads (Rihards 7 Dec 2026): leads found before niche groups existed get one, from their own
// product text (lead.niche = what they sell, written from their site / filing). A lead is sorted only when its text names
// products of exactly ONE group; mixed or unknown text stays unset (it waits in the Queue as "niche group missing").
// The word that decided it is saved as the proof.
const COS = /\b(skin ?care|skincare|soaps?|cosmetics?|lotions?|(?<!ice )creams?|hair\w*|nail|gels?|salves?|ziepes|krēm\w*|balms?|lip ?balm|serums?|shampoos?|conditioners?|hair ?care|deodorants?|body ?butter|bath ?bombs?|bath ?salts?|scrubs?|beard ?oil|makeup|mascara|nail ?polish|perfumes?|fragrances?|sunscreen|moisturi[sz]ers?|cleansers?|face ?masks?|tallow)\b/i;
const FOOD = /\b(food|honey|jams?|jelly|sauces?|hot ?sauce|spices?|seasonings?|salt|snacks?|chocolates?|candy|sweets|cookies?|baked|bread|granola|coffee|teas?|juices?|wines?|beers?|ciders?|spirits?|gin|vodka|liqueurs?|kombucha|drinks?|beverages?|syrups?|oils?|vinegar|nuts?|cheese|meat|jerky|pickles?|garlic|mustard|ketchup|flour|pasta|nectars?|berries|marmalades?|candied|fruits?|lollipops?|quince|elixirs?|vinegars|pizzas?|bitters|pecans?|vegetables?|bakery|soups?|cakes?|flan|waters?|pastr(?:y|ies)|ice ?cream|desserts?|beef|milk|pumpkins?|sandwich(?:es)?|sula|tēj\w*|medus|ievārījum\w*|sīrup\w*|maize|siers|gaļ\w*|caramels?|crackers?|chips|salsa|kimchi|sauerkraut|yog(?:h)?urt|espresso)\b/i;
const NOT_OURS = /\b(automobile|automotive|engine|lubricants?|cleaning|clothing|apparel|t-?shirts?|supplements?|vitamins?|pet|dog|cat|jewel?ry|furniture)\b/i;
// 12 Dec 2026: four niches – candles & home fragrance is ours now; food & drink splits into beverages and specialty food
const HOME = /\b(candles?|home ?fragrance|room ?sprays?|reed ?diffusers?|diffusers?|wax ?melts?|incense)\b/i;
const BEV = /\b(coffee|cold ?brew|teas?|juices?|wines?|beers?|ciders?|spirits?|gin|vodka|liqueurs?|kombucha|drinks?|beverages?|sodas?|lemonades?|nectars?|mocktails?|water)\b/i;

export const foodOrDrink = (t, proof) => { const b = String(t || '').match(BEV); return b ? { group: 'beverages', proof: b[1] } : { group: 'specialty food & snacks', proof }; };
export function sortNiche(text) {
  const t = String(text || '');
  if (NOT_OURS.test(t)) return null;                 // clothing, supplements, pet … are not our niches
  const h = t.match(HOME);
  if (h) return { group: 'candles & home fragrance', proof: h[1] };
  const c = t.match(COS), f = t.match(FOOD);
  if (c && f) {
    // cosmetics made WITH food ingredients ("goat milk and honey soap", "bath salt", "dessert soaps"): ingredient words don't count
    const INGR = /\b(oils?|salts?|honey|milk|sugar|desserts?|elixirs?|butter|fruits?|berries|food)\b/gi;
    if (!t.replace(INGR, ' ').match(FOOD)) return { group: 'cosmetics & personal care', proof: c[1] };
    return null;
  }
  if (c) return { group: 'cosmetics & personal care', proof: c[1] };
  if (f) return foodOrDrink(t, f[1]);
  return null;
}

export function runNicheSort(leads, now = new Date().toISOString()) {
  let sorted = 0, left = 0;
  for (const l of leads) {
    if (/^test-/.test(l.id || '')) continue;
    if (l.nicheGroup === 'food & drink') {           // 12 Dec: the old food & drink group splits into beverages / specialty food
      const r = foodOrDrink(l.niche, 'food'); l.nicheGroup = r.group; l.nicheGroupProof = 'split from food & drink: "' + r.proof + '" (' + now.slice(0, 10) + ')'; sorted++; continue;
    }
    if (l.nicheGroup) continue;
    const r = sortNiche(l.niche);
    if (!r) { left++; continue; }
    l.nicheGroup = r.group; l.nicheGroupProof = 'sorted from what they sell: "' + r.proof + '" (' + now.slice(0, 10) + ')'; sorted++;
  }
  return { sorted, left };
}
