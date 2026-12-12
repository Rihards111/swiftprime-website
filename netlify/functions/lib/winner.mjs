// Winner lane (Rihards 7–8 Dec 2026; flow changed 12 Dec 2026 – spec update + answers 16:07 / 16:47).
// After a test, the winning half keeps sending as the CHAMPION; the other half of the next batch is a CHALLENGER.
// THE FLOW (12 Dec):
// 1) Angle test: the top 2 valid angles of a niche + new/running + language (same offer where the lanes allow it).
//    The better one (angle A) becomes the champion; the other (angle B) is the RUNNER-UP, kept in the lesson cards.
// 2) Framework + offer rounds on angle A: EVERY valid setup of angle A from the 14-row table is tried as a challenger
//    (untested first). A challenger wins only when clearly better (90 % rule, lib/sig.mjs); a tie keeps the champion.
//    No cut-off: the old "two-loss" second chance and the "frameworks settled after 2 failed challengers" stop are gone.
// 3) When every setup of angle A has been tried: if one of its challengers won (the angle improved) → keep the champion
//    ("getting weaker" push says when to test again). If none beat the angle-test setup → "NO SETUP WON" message (what was
//    seen, what to fix) and the next angle is the runner-up B; after B, the next untested angle by lead points. Relative only –
//    no fixed % (Rihards 12 Dec 17:06).
// Every suggestion carries a reason line with the numbers; Rihards makes the final pick.
// The losing cohort of a niche gets its own lane with share 0.2 = up to 20 % of the daily sends (8 Dec 13:02).
import { FRAMEWORKS, angleOf } from './frameworks.mjs';
import { laneOf, frameworkForLane, sameOfferPair } from './lanes.mjs';

const WAITING = new Set(['found', 'queued']);
const PURE4 = 'Social Proof / Direct Question';
const decided = (x) => /^(WON|LOST|TIE)/.test(x.verdict || '') && /\((moderate|high)/.test(x.verdict || '');
const pickOfCard = (x) => (x.framework === PURE4 ? (x.lane === 5 ? 'dq' : 'sp') : null);
const setupKey = (fw, pick) => fw + '|' + (fw === PURE4 ? (pick === 'dq' ? 'dq' : 'sp') : '');

// every valid framework + offer setup of an angle (pure angle 4 has two offers)
export const setupsOf = (a) => FRAMEWORKS[a].flatMap((f) => (f === PURE4 ? [{ framework: f, pick: 'sp' }, { framework: f, pick: 'dq' }] : [{ framework: f, pick: null }]))
  .filter((s) => s.framework === PURE4 || laneOf(s.framework) != null);

// the runner-up of the angle test: the other angle of the first (non-winner) test batch of this niche + cohort + language
export function runnerUpOf(lessons, niche, cohort, lang, championAngle) {
  const tests = (lessons || []).filter((x) => x.niche === niche && x.cohort === cohort && (x.lang || 'en') === lang && x.role === 'test' && !/^NOT VALID/.test(x.verdict || ''))
    .sort((x, y) => String(x.at).localeCompare(String(y.at)));
  const other = tests.find((x) => angleOf(x.angle) !== angleOf(championAngle));
  return other ? angleOf(other.angle) : null;
}

export function suggestChallenger({ leads, lessons, niche, cohort, lang = 'en', champion, champStats = null, noWinner = [], minLeads = 10 }) {
  const mine = (lessons || []).filter((x) => x.niche === niche && x.cohort === cohort && (x.lang || 'en') === lang);
  const ca = angleOf(champion.angle), cfw = champion.framework, cpick = champion.pick || null;
  const pool = (leads || []).filter((l) => WAITING.has(l.status) && l.nicheGroup === niche && l.stage === cohort && l.angleScores && (l.angleScores[ca] || 0) >= 2);
  const tried = new Set(mine.filter((x) => angleOf(x.angle) === ca && decided(x)).map((x) => setupKey(x.framework, pickOfCard(x))));
  tried.add(setupKey(cfw, cpick));

  // 2) framework + offer rounds on the champion angle – every valid setup, untested first
  const left = setupsOf(ca).filter((s) => !tried.has(setupKey(s.framework, s.pick)));
  if (left.length) {
    const s = left[0], offer = s.framework === cfw;
    return { type: offer ? 'offer' : 'framework', angle: ca, framework: s.framework, pick: s.pick,
      reason: 'same angle ' + ca + ', ' + (offer ? 'the other offer: ' + (s.pick === 'dq' ? 'Direct Question (lane 5, no link)' : 'Social Proof (lane 4, concept + portfolio)') : s.framework + (s.pick ? ' (' + s.pick + ')' : '')) +
        ' – untested with angle ' + ca + ' · ' + left.length + ' of ' + setupsOf(ca).length + ' setups of angle ' + ca + ' still to try · ' + pool.length + ' waiting leads with 2+ points for angle ' + ca };
  }
  // 3) every setup of angle A tried (Rihards 12 Dec 17:06: relative, no fixed %). If a challenger of angle A ever won, the
  //    angle improved → keep the champion. If NONE of its setups beat the angle-test setup → "NO SETUP WON", then the runner-up.
  const rate = champStats && champStats.sent ? champStats.positive / champStats.sent : null;
  const improved = mine.some((x) => angleOf(x.angle) === ca && x.role === 'challenger' && /^WON/.test(x.verdict || ''));
  if (improved || !champStats || champStats.sent < 100) {
    return { type: null, done: true, reason: 'Every framework + offer of angle ' + ca + ' has been tried in ' + niche + ' · ' + cohort + '. Best setup: ' + cfw + (cpick ? ' (' + cpick + ')' : '') +
      (rate != null ? ' – ' + Math.round(rate * 1000) / 10 + ' % positive replies' : '') + '. Keep it; the "getting weaker" push tells you when to test again.' };
  }
  // NO SETUP WON → next angle: the runner-up, then the untested angle most leads have points for
  const failed = new Set([ca, ...noWinner.filter((x) => x.niche === niche && x.cohort === cohort && (x.lang || 'en') === lang).map((x) => angleOf(x.angle))]);
  const ru = runnerUpOf(lessons, niche, cohort, lang, ca);
  const allPool = (leads || []).filter((l) => WAITING.has(l.status) && l.nicheGroup === niche && l.stage === cohort && l.angleScores);
  const count = (a) => allPool.filter((l) => (l.angleScores[a] || 0) >= 2).length;
  const cands = [1, 2, 3, 4].filter((a) => !failed.has(a) && count(a) >= minLeads).sort((x, y) => (x === ru ? -1 : y === ru ? 1 : count(y) - count(x)));
  const nw = { angle: ca, niche, cohort, lang, champion: cfw, pick: cpick, sent: champStats.sent, positive: champStats.positive, rate };
  if (!cands.length) return { type: null, noWinner: nw, reason: 'NO SETUP WON for angle ' + ca + ' (' + Math.round(rate * 1000) / 10 + ' % positive at ' + champStats.sent + ' sends) and no other angle has enough leads with facts – fix what the message says first.' };
  const b = cands[0], same = frameworkForLane(b, laneOf(cfw) != null ? laneOf(cfw) : (cpick === 'dq' ? 5 : 4)) || { framework: sameOfferPair(ca, b).frameworks[b], pick: b === 4 ? 'sp' : null };
  return { type: 'angle', angle: b, framework: same.framework, pick: same.pick, noWinner: nw,
    reason: 'NO SETUP WON for angle ' + ca + ' (every setup tried, none beat the first one; ' + Math.round(rate * 1000) / 10 + ' % positive at ' + champStats.sent + ' sends). Next: angle ' + b +
      (b === ru ? ' – the runner-up of the angle test' : ' – ' + count(b) + ' waiting leads with facts') + ', with ' + same.framework + (same.pick ? ' (' + same.pick + ')' : '') + ' so the offer matches the champion where it can.' };
}

// the new batch: champion half keeps its key; a framework-round challenger with the same angle gets key angle + 10
export function winnerBatch(from, champKey, ch, share, uid) {
  const ca = angleOf(champKey), cfw = (from.frameworks || {})[champKey];
  const chKey = angleOf(ch.angle) === ca ? ca + 10 : angleOf(ch.angle);
  const frameworks = { [ca]: cfw, [chKey]: ch.framework || FRAMEWORKS[angleOf(ch.angle)][0] };
  const angle4Pick = {};
  if (cfw === PURE4) angle4Pick[ca] = (from.angle4Pick || {})[champKey] || 'sp';
  if (frameworks[chKey] === PURE4) angle4Pick[chKey] = ch.pick || 'sp';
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
