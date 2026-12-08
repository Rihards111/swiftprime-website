// Winner lane (Rihards 7–8 Dec 2026). After a test, the winning half keeps sending as the CHAMPION; the other half of the
// new batch is a CHALLENGER that changes ONE part: first the angle, then the framework (same angle), then the offer.
// Rules for the suggestion (agreed 7 Dec 20:13 / 20:17):
// - angle round: the next angle with 2+ points for enough waiting leads, that has not already lost in this niche + cohort;
//   untested first; tie → the one most leads have facts for. None → no suggestion (move on to the framework round).
// - framework round: same angle, only frameworks the table allows for it and with a lane; skip one that already lost with
//   this angle in this niche + cohort; untested first. None → move on to the offer round.
// - offer round: only offers of that exact angle + framework (in the table only the pure angle-4 framework has two:
//   Social Proof = lane 4, Direct Question = lane 5). One offer → no offer round.
// 90 % rule (8 Dec 16:50): a challenger wins only when clearly better (lib/sig.mjs); a tie keeps the champion.
// Every suggestion carries a reason line with the numbers; Rihards makes the final pick.
// The losing cohort of a niche gets its own lane with share 0.2 = up to 20 % of the daily sends (8 Dec 13:02).
import { FRAMEWORKS, angleOf } from './frameworks.mjs';
import { laneOf } from './lanes.mjs';

const WAITING = new Set(['found', 'queued']);
const lost = (x) => /^LOST \((moderate|high)/.test(x.verdict || '');

export function suggestChallenger({ leads, lessons, niche, cohort, lang = 'en', champion, minLeads = 10 }) {
  const mine = (lessons || []).filter((x) => x.niche === niche && x.cohort === cohort && (x.lang || 'en') === lang);
  const tried = (pred) => mine.filter(pred);
  const ca = angleOf(champion.angle), cfw = champion.framework, pick = champion.pick || null;
  const pool = (leads || []).filter((l) => WAITING.has(l.status) && l.nicheGroup === niche && l.stage === cohort && l.angleScores && (l.angleScores[ca] || 0) >= 2);

  // 1) angle round
  const angles = [1, 2, 3, 4].filter((a) => a !== ca).map((a) => {
    const n = pool.filter((l) => (l.angleScores[a] || 0) >= 2).length;
    const hist = tried((x) => x.angle === a), lostOnce = hist.some(lost), testedFw = new Set(hist.map((x) => x.framework));
    const fw = lostOnce ? (FRAMEWORKS[a].find((f) => !testedFw.has(f)) || null) : FRAMEWORKS[a][0];   // a lost angle comes back once with an untested framework
    return { a, n, tested: hist.length > 0, lostOnce, fw, skip: lostOnce && !fw };
  }).filter((x) => !x.skip && x.n >= minLeads);
  angles.sort((x, y) => (x.tested - y.tested) || (y.n - x.n));
  if (angles.length) {
    const s = angles[0], skipped = [1, 2, 3, 4].filter((a) => a !== ca && a !== s.a);
    return { type: 'angle', angle: s.a, framework: s.fw,
      reason: 'angle ' + s.a + (s.tested ? (s.lostOnce ? ' – second chance with ' + s.fw + ' (it lost before with another framework)' : ' – tried before') : ' – untested in this niche + cohort') +
        ' · ' + s.n + ' waiting leads with 2+ points for angles ' + ca + ' and ' + s.a +
        (skipped.length ? ' · not suggested: ' + skipped.map((a) => 'angle ' + a + whyNot(a, pool, tried, minLeads)).join(', ') : '') };
  }
  // 2) framework round (same angle) – settled after 2 failed challengers in a row (Rihards 8 Dec 16:50)
  const fwRounds = mine.filter((x) => x.role === 'challenger' && x.round === 'framework' && angleOf(x.angle) === ca).sort((x, y) => String(y.at).localeCompare(String(x.at)));
  let failed = 0; for (const x of fwRounds) { if (/^WON/.test(x.verdict || '')) break; if (/^(LOST|TIE)[^(]*\((moderate|high)/.test(x.verdict || '')) failed++; }
  const fwSettled = failed >= 2;
  const fws = fwSettled ? [] : FRAMEWORKS[ca].filter((f) => f !== cfw && (laneOf(f) != null || f === 'Social Proof / Direct Question'))
    .map((f) => ({ f, tested: tried((x) => x.angle === ca && x.framework === f).length > 0, lostIt: tried((x) => x.angle === ca && x.framework === f).some(lost) }))
    .filter((x) => !x.lostIt);
  fws.sort((x, y) => x.tested - y.tested);
  if (fws.length) {
    const s = fws[0];
    return { type: 'framework', angle: ca, framework: s.f, reason: 'same angle ' + ca + ', ' + s.f + (s.tested ? ' – tried before, not lost' : ' – untested with angle ' + ca) + ' · ' + pool.length + ' waiting leads with 2+ points for angle ' + ca };
  }
  // 3) offer round – only the pure angle-4 framework has two offers
  if (cfw === 'Social Proof / Direct Question') {
    const other = pick === 'dq' ? 'sp' : 'dq';
    if (!tried((x) => x.angle === 4 && x.framework === cfw && x.lane === (other === 'dq' ? 5 : 4)).some(lost))
      return { type: 'offer', angle: 4, framework: cfw, pick: other, reason: 'same angle 4 + framework, the other offer: ' + (other === 'dq' ? 'Direct Question (lane 5, no link)' : 'Social Proof (lane 4, concept + portfolio)') };
  }
  return { type: null, settled: fwSettled, reason: (fwSettled ? 'frameworks settled – 2 challengers in a row did not clearly beat the champion. ' : '') + 'Nothing left to test for angle ' + ca + ' + ' + cfw + ' in ' + niche + ' · ' + cohort + ' – keep the champion (the "getting weaker" push tells you when to test again)' };
}

function whyNot(a, pool, tried, minLeads) {
  const n = pool.filter((l) => (l.angleScores[a] || 0) >= 2).length;
  if (n < minLeads) return ' (only ' + n + ' leads with facts)';
  const hist = tried((x) => x.angle === a);
  if (hist.some(lost) && FRAMEWORKS[a].every((f) => hist.some((x) => x.framework === f))) return ' (lost with every framework)';
  return '';
}

// the new batch: champion half keeps its key; a framework-round challenger with the same angle gets key angle + 10
export function winnerBatch(from, champKey, ch, share, uid) {
  const ca = angleOf(champKey), cfw = (from.frameworks || {})[champKey];
  const chKey = angleOf(ch.angle) === ca ? ca + 10 : angleOf(ch.angle);
  const frameworks = { [ca]: cfw, [chKey]: ch.framework || FRAMEWORKS[angleOf(ch.angle)][0] };
  const angle4Pick = {};
  if (cfw === 'Social Proof / Direct Question') angle4Pick[ca] = (from.angle4Pick || {})[champKey] || 'sp';
  if (frameworks[chKey] === 'Social Proof / Direct Question') angle4Pick[chKey] = ch.pick || 'sp';
  return { id: uid(), kind: 'winner', parent: from.id, round: ch.type, champion: ca, niche: from.niche, cohort: from.cohort, lang: from.lang || 'en',
    angles: [ca, chKey], frameworks, angle4Pick, ...(share ? { share } : {}), size: from.size || 380, status: 'open', openedAt: new Date().toISOString() };
}

// 20 % rule: cap the daily allocation of a lane's campaigns at its share of the side's total (spread over its halves)
export function capsFromBatches(batches) {
  const caps = {};
  for (const b of batches || []) {
    if (b.status === 'closed' || !b.share) continue;
    const ids = Object.values(b.wmCampaign || {});
    for (const id of ids) caps[id] = b.share / Math.max(1, ids.length);
  }
  return caps;
}
export function applyCaps(limits, sideTotals, sideOf, caps) {
  const out = { ...limits };
  for (const side of Object.keys(sideTotals)) {
    const ids = Object.keys(out).filter((id) => sideOf[id] === side), T = sideTotals[side];
    let freed = 0;
    for (const id of ids) if (caps[id] != null) { const max = Math.max(1, Math.floor(T * caps[id])); if (out[id] > max) { freed += out[id] - max; out[id] = max; } }
    const free = ids.filter((id) => caps[id] == null);
    for (let i = 0; freed > 0 && free.length; i = (i + 1) % free.length, freed--) out[free[i]]++;
  }
  return out;
}
