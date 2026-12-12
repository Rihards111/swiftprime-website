// What a test is judged on (Rihards 12 Dec 2026 – spec update, answers 16:07 / 16:27 / 16:47):
// - ANGLE stage (the two halves have different angles): OPENS once open tracking works (settings.opensReady = true, set when
//   the tracking test has passed). The subject carries the angle, so opens test the angle alone. Warmerly's campaign open
//   rate leaves out bot opens (timing + known provider IPs); every half has its own campaign, so we get one rate per half.
//   Until then: REPLIES in % (Rihards 12 Dec 17:06: "which angle gets more replies in % is the better angle"), with both
//   halves on the same offer where the lanes allow it (same-offer angle test).
// - FRAMEWORK + OFFER stage (same angle in both halves): POSITIVE replies = yes, later, brief, paid / price questions.
import { rankOf } from './diagnosis.mjs';
import { angleOf } from './frameworks.mjs';

const POS_KINDS = new Set(['yes', 'go', 'brief', 'changes', 'later']);
export const isPositive = (l) => rankOf(l) >= 3 || l.status === 'recontact' || (l.history || []).some((h) => h.s === 'recontact') || (l.replies || []).some((r) => POS_KINDS.has(r.kind));
export const isAngleStage = (b) => { const as = (b.angles || []).map(angleOf); return as.length === 2 && as[0] !== as[1]; };
// opens only when tracking was on from the batch's first email (b.opensTracked is set at Go); a batch started before the
// tracking test passed stays on replies to the end, so its two halves are always judged the same way
export const metricOf = (b, settings) => (isAngleStage(b) ? (settings && settings.opensReady && b.opensTracked !== false ? 'opens' : 'replies') : 'positive');
export const METRIC_NAME = { opens: 'opens (bots filtered by Warmerly)', replies: 'replies in %', positive: 'positive replies (yes, later, brief, paid)' };

// one half: how many leads were sent, and the "success" count the test is judged on
export function halfCounts(b, k, leads, settings, snap) {
  const m = (leads || []).filter((l) => l.batch === b.id && String(l.batchHalf) === String(k));
  const sent = m.filter((l) => rankOf(l) >= 1).length, positive = m.filter(isPositive).length, replied = m.filter((l) => rankOf(l) >= 2).length;
  const out = { k, sent, positive, replied, metric: metricOf(b, settings), n: sent, hits: positive };
  if (out.metric === 'replies') out.hits = replied;
  if (out.metric === 'opens') {
    const id = (b.wmCampaign || {})[k], st = id && snap && snap.campaigns && snap.campaigns[id] && snap.campaigns[id].stats;
    const e = st && st.emails;
    if (e && e.sent) { out.n = e.sent; out.hits = e.opened || 0; out.opened = e.opened || 0; out.emailsSent = e.sent; }
    else { out.metric = 'replies'; out.hits = replied; }   // no open numbers for this half yet → fall back to replies, and say so
  }
  out.rate = out.n ? out.hits / out.n : 0;
  return out;
}
