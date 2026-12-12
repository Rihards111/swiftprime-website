// The panel's "Next test" box and the "no setup won" push (Rihards 12 Dec 2026), for every open / paused batch.
// - judged on opens (angle test, once tracking works) or positive replies – lib/score.mjs; 90 % rule – lib/sig.mjs
// - a batch with one angle only (no second valid angle) is not a test: at 100 sends its angle becomes the champion and its
//   framework + offer rounds start
import { halfCounts, METRIC_NAME } from './score.mjs';
import { clearlyBetter } from './sig.mjs';
import { invalidReason } from './lessons.mjs';
import { suggestChallenger } from './winner.mjs';
import { batchName, halfName } from './batches.mjs';
import { angleOf } from './frameworks.mjs';
import { laneOfHalf, LANES } from './lanes.mjs';

const pct = (x) => Math.round(x * 1000) / 10 + ' %';
const REASON = { designer: 'already have a designer', happy: 'happy with the current design', timing: 'not the right time', budget: 'no budget', trust: 'not sure who I am', redesigned: 'just redesigned', notdecider: 'not the decision maker', closing: 'closing', other: 'other' };

export function nextTests(leads, settings, snap = null) {
  const out = {};
  for (const b of (settings && settings.batches) || []) {
    if (b.status === 'closed') continue;
    const ks = b.angles || [];
    if (ks.length < 1 || ks.length > 2) continue;
    let hs = ks.map((k) => halfCounts(b, k, leads, settings, snap));
    if (hs.length === 2 && hs[0].metric !== hs[1].metric) hs = ks.map((k) => halfCounts(b, k, leads, { ...settings, opensReady: false }, snap));
    if (Math.min(...hs.map((h) => h.sent)) < 100) { out[b.id] = { ready: false, sent: hs.map((h) => h.sent) }; continue; }
    const bad = invalidReason(b);
    if (bad) { out[b.id] = { ready: false, invalid: 'NOT VALID – ' + bad + ' first, then compare again', sent: hs.map((h) => h.sent) }; continue; }
    let champ, clear = null, note;
    if (hs.length === 1) { champ = hs[0]; note = 'one angle only – not a test; its framework + offer rounds start now'; }
    else {
      const [x, y] = hs, old = b.kind === 'winner' && b.champion != null ? hs.find((h) => Number(h.k) === Number(b.champion)) : null;
      if (old) { const ch = old === x ? y : x; clear = clearlyBetter(ch.hits, ch.n, old.hits, old.n); champ = clear ? ch : old; }
      else { const hi = x.rate >= y.rate ? x : y, lo = hi === x ? y : x; clear = clearlyBetter(hi.hits, hi.n, lo.hits, lo.n); champ = hi; }
      const offers = laneOfHalf(b, x.k) === laneOfHalf(b, y.k) ? '' : ' · ' + (b.offerNote && /share no offer|differ/.test(b.offerNote) ? b.offerNote : 'offers differ – the result is angle + offer');
      note = (clear ? 'clearly better (90 % sure)' : old ? 'tie – not clearly different, the champion stays' : 'not clearly different yet – the higher one keeps sending; a bigger sample would make it sure') + ' · judged on ' + METRIC_NAME[champ.metric] + ' · ' + hs.map((h) => 'angle ' + halfName(b, h.k) + ' ' + pct(h.rate) + ' (' + h.hits + '/' + h.n + ')').join(' vs ') + offers;
    }
    const champStats = { sent: champ.sent, positive: champ.positive };
    const suggestion = suggestChallenger({ leads, lessons: settings.lessons || [], niche: b.niche, cohort: b.cohort, lang: b.lang || 'en', noWinner: settings.noWinner || [],
      champStats,
      champion: { angle: champ.k, framework: (b.frameworks || {})[champ.k], pick: (b.angle4Pick || {})[champ.k] } });
    const runnerUp = hs.length === 2 && b.kind !== 'winner' ? hs.find((h) => h !== champ).k : null;
    out[b.id] = { ready: true, champion: champ.k, clear, note, runnerUp, suggestion, ...(suggestion.noWinner ? { noWinner: noWinnerText(b, champ.k, leads, suggestion) } : {}) };
  }
  return out;
}

// "No setup won – what to fix" (spec update part 1): what was seen and what to fix before the next angle
export function noWinnerText(b, k, leads, s) {
  const ca = angleOf(k), mine = (leads || []).filter((l) => l.nicheGroup === b.niche && l.stage === b.cohort && l.batchAngle === ca && l.batch);
  const reasons = {};
  for (const l of mine) if (l.status === 'lost_no' || l.reason) { const r = l.reason || 'no reason given'; reasons[r] = (reasons[r] || 0) + 1; }
  const top = Object.entries(reasons).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([r, n]) => (REASON[r] || r) + ' ×' + n);
  const d = (b.diagnosis || {})[k], lane = laneOfHalf(b, k), nw = s.noWinner;
  const fix = top.length && /designer|happy|redesigned|notdecider/.test(Object.keys(reasons).join(' ')) ? 'the leads (targeting): the "no" reasons point at who we write to, not the email'
    : d && d.stop === 2 ? 'the subject lines (few opens)' : d && d.stop === 3 ? 'the email 1 body and the offer sentence (opened, no reply)'
    : d && d.stop === 6 && d.email ? d.email + ' – people stop answering there' : 'the angle itself in this niche – try the next angle';
  return 'No setup won for angle ' + ca + ' in ' + batchName(b).split(' · angle')[0] + '. Seen: ' + pct(nw.rate || 0) + ' positive replies at ' + nw.sent + ' sends' +
    (top.length ? '; "no" reasons: ' + top.join(', ') : '; no "no" reasons yet') + (d ? '; diagnosis: ' + d.conclusion : '') + (lane && LANES[lane] ? '; offer lane ' + lane + ' (' + LANES[lane].name + ')' : '') +
    '. Fix first: ' + fix + '. Then: ' + (s.type === 'angle' ? 'angle ' + s.angle + ' (' + s.framework + ')' : 'no other angle has enough leads with facts') + '.';
}
