import { proofFor } from './proof.mjs';
import { nicheLabel, nicheList } from './niches.mjs';
import { lineOn, DEFAULT_FRAMEWORK, angleOf } from './frameworks.mjs';
import { syncLine, hasLine } from './lines.mjs';
import { laneOfHalf, sameOfferPair } from './lanes.mjs';
// B1 batches + B3 Queue (Rihards, 6 Dec 2026).
// A batch = niche + cohort (new / running) + two test angles; Rihards opens it in the panel.
// A NEW lead (status "found" or "queued") goes to "Leads to approve" only if it fits an open batch:
// same niche group, same proven cohort, and 2+ points in BOTH test angles (B2). It is put in the half with fewer leads.
// Otherwise it waits in the Queue with the reason; re-check after 21 days (30 days for NO_FACTS); after 90 days → "Re-contact later".
// While no batch has ever been opened, nothing is routed – everything works as before.

const DAY = 864e5;
export const QUEUE_MAX_DAYS = 90;
const ROUTABLE = new Set(['found', 'queued']);
const iso = (t) => new Date(t).toISOString();

// a half's name: its angle, plus the framework when both halves have the same angle (framework round)
export const halfName = (b, k) => String(angleOf(k)) + ((b.angles || []).filter((x) => angleOf(x) === angleOf(k)).length > 1 ? ' (' + ((b.frameworks || {})[k] || '') + ')' : '');
export function batchName(b) {
  const niche = nicheLabel(b.niche);
  return (b.lang === 'lv' ? 'LV · ' : '') + niche + ' · ' + b.cohort + (b.kind === 'winner' ? ' · winner lane' : '') + ' · angle ' + halfName(b, b.angles[0]) + (b.angles.length > 1 ? ' vs ' + halfName(b, b.angles[1]) : ' only (no second valid angle)');
}

function setStatus(lead, status, note, now) {
  if (lead.status === status) return;
  lead.status = status;
  (lead.history = lead.history || []).push({ s: status, at: iso(now), by: 'batches', ...(note ? { note } : {}) });
}

function queue(lead, reason, days, now) {
  if (lead.status !== 'queued') lead.queuedAt = lead.queuedAt || iso(now);
  const changed = lead.queueReason !== reason;
  lead.queueReason = reason;
  if (changed || !lead.recheckAt || Date.parse(lead.recheckAt) < now) lead.recheckAt = iso(now + days * DAY);
  delete lead.batch; delete lead.batchHalf; delete lead.framework; delete lead.personalLineOn; delete lead.batchAngle; delete lead.lane;
  setStatus(lead, 'queued', reason, now);
}

// big producer (proven): may not get the Lane 1 offer (2 concepts in 48h)
export const noLane1 = (l) => l.size === 'big' || [].concat(l.facts || [], l.factsAuto || []).some((f) => f && f.kind === 'big');

export function routeLeads(leads, batches, now = Date.now()) {
  batches = Array.isArray(batches) ? batches : [];
  if (!batches.length) return { routed: 0 };                     // nothing opened yet → as before
  const open = batches.filter((b) => b.status === 'open');
  const live = new Set(batches.filter((b) => b.status !== 'closed').map((b) => b.id));
  const half = {};                                                // leads per batch half (all statuses) for the 50/50 split
  for (const l of leads) if (l.batch) { const k = l.batch + '|' + l.batchHalf; half[k] = (half[k] || 0) + 1; }
  let moved = 0;
  for (const l of leads) {
    // approved leads that never reached Warmerly also go to the batches (Rihards 7 Dec 2026, "one route"); they are approved
    // again there, because the batch gives them a new angle and personal line
    const approvedWaiting = l.status === 'approved' && !l.batch && !l.exportedAt && !l.wm && !l.wmAdded;
    if (approvedWaiting) setStatus(l, 'found', 'approved before the batches – sorted into a batch, approve it again', now);
    if (!ROUTABLE.has(l.status)) continue;
    if (l.status === 'found' && l.batch && live.has(l.batch)) continue;     // already sorted into an open / paused batch
    if (l.status === 'queued' && l.queuedAt && now - Date.parse(l.queuedAt) > QUEUE_MAX_DAYS * DAY) {
      setStatus(l, 'recontact', 'waited ' + QUEUE_MAX_DAYS + ' days in the Queue without a fitting batch', now);
      l.recontactAt = iso(now + 30 * DAY); delete l.recheckAt; moved++; continue;
    }
    // US only per English test batch (Rihards 7 Dec 2026, 16:45): non-US English leads (e.g. UK / EU trademark filers)
    // never enter a test batch – they stay as they are and go to the "EU – English" campaign as before.
    if (l.country && l.country !== 'US' && l.country !== 'LV') { if (l.status === 'queued') { setStatus(l, 'found', 'not US – stays out of the test batches', now); delete l.queueReason; delete l.recheckAt; delete l.queuedAt; moved++; } continue; }
    const before = l.status + '|' + (l.queueReason || '') + '|' + (l.batch || '');
    if (!l.angleScores) { queue(l, 'angle points not counted yet', 1, now); }
    else if (l.angleNoFacts) queue(l, 'NO_FACTS – no fact for any angle', 30, now);
    else if (!l.nicheGroup) queue(l, 'niche group missing', 21, now);
    else if (!l.stage) queue(l, 'new / running not proven yet', 21, now);
    else {
      syncLine(l);                                                 // C1: older leads get their line in slot 1
      const fwOf = (b, a) => (b.frameworks || {})[a] || DEFAULT_FRAMEWORK[angleOf(a)];
      // C2: a test angle needs a personal line only if its framework sends one
      // Guardrail 1 (Rihards 8 Dec 2026, 12:27): a lead that may not get the 48h concept offer (big producer) never goes
      // into a Lane 1 half; it can take the batch's other half if that one is not Lane 1, otherwise it waits in the Queue.
      const allowed = (b) => b.angles.filter((a) => !(noLane1(l) && laneOfHalf(b, a) === 1));
      const fit = open.find((b) => b.niche === l.nicheGroup && b.cohort === l.stage && (b.lang || 'en') === (l.country === 'LV' ? 'lv' : 'en') && b.angles.every((a) => (l.angleScores[angleOf(a)] || 0) >= 2 && (!lineOn(fwOf(b, a)) || hasLine(l, angleOf(a)))) && allowed(b).length);
      if (fit) {
        const ok = allowed(fit), [a, b] = fit.angles, na = half[fit.id + '|' + a] || 0, nb = half[fit.id + '|' + b] || 0;
        l.batch = fit.id; l.batchHalf = ok.length === 1 ? ok[0] : (na <= nb ? a : b); half[fit.id + '|' + l.batchHalf] = (half[fit.id + '|' + l.batchHalf] || 0) + 1;
        delete l.queueReason; delete l.recheckAt; delete l.queuedAt;
        syncLine(l);                                               // C1: the half's angle decides which personal line is sent
        l.framework = fwOf(fit, l.batchHalf); l.personalLineOn = lineOn(l.framework); l.batchAngle = angleOf(l.batchHalf); l.lane = laneOfHalf(fit, l.batchHalf);   // slice data: lane saved on the lead (8 Dec)
        l.proof = proofFor(l.nicheGroup);                           // C3: niche-matched sample; the tracked example link points to it
        if (!l.exampleCode) l.exampleUrl = l.proof.url;   // C2: OFF = the line is not sent (it stays stored)
        setStatus(l, 'found', 'batch ' + batchName(fit) + ' – angle ' + halfName(fit, l.batchHalf) + ' half', now);
      } else {
        const same = open.filter((b) => b.niche === l.nicheGroup && b.cohort === l.stage);
        const lane1Only = same.some((b) => b.angles.every((a) => (l.angleScores[angleOf(a)] || 0) >= 2) && !allowed(b).length);
        if (lane1Only) queue(l, 'big producer – no 48-hour concept offer, and every open half for it is Lane 1', 21, now);
        else queue(l, same.length ? 'waiting for a batch with angle ' + (l.angle || '?') + ' (needs 2+ points in both test angles, and a personal line where the framework uses one)' : 'no open batch for ' + l.nicheGroup + ' · ' + l.stage, 21, now);
      }
    }
    if (before !== l.status + '|' + (l.queueReason || '') + '|' + (l.batch || '')) moved++;
  }
  return { routed: moved };
}

// Panel help (12 Dec 2026): the top 2 VALID angles (1–4 only) of a niche + cohort + language = the angles most waiting leads
// have 2+ points for (at least minLeads). Only 1 valid → that angle alone, no forced second angle. The pair gets the
// same-offer frameworks where the lanes allow it, so the test is judged on the angle (until opens work).
export function suggestAngles(leads, niche, cohort, lang = 'en', minLeads = 10) {
  const n = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const l of leads) if (l.nicheGroup === niche && l.stage === cohort && l.angleScores && ROUTABLE.has(l.status) && ((l.country === 'LV' ? 'lv' : 'en') === lang))
    for (const a of [1, 2, 3, 4]) if ((l.angleScores[a] || 0) >= 2) n[a]++;
  const valid = [1, 2, 3, 4].filter((a) => n[a] >= minLeads).sort((a, b) => n[b] - n[a] || a - b).slice(0, 2).sort();
  const so = valid.length === 2 ? sameOfferPair(valid[0], valid[1]) : null;
  return { counts: n, pick: valid, frameworks: so ? so.frameworks : valid.length ? { [valid[0]]: DEFAULT_FRAMEWORK[valid[0]] } : {}, angle4Pick: so ? so.angle4Pick : {},
    sameOffer: so ? so.sameOffer : null, note: valid.length === 2 ? (so.sameOffer ? 'same offer in both halves (lane ' + so.lane + ')' : 'angles 3 and 4 share no offer – each keeps its default') : valid.length === 1 ? 'only angle ' + valid[0] + ' has enough leads with facts – it runs alone' : 'no angle has ' + minLeads + '+ leads with facts yet' };
}

// 13 Dec 2026 (Rihards): "Ready to open" – every niche × new/running × language whose leads already make a test
// (an angle with 10+ leads with 2+ points) and that has no open test yet. Same rule as the "Open a batch" form.
export function readyGroups(leads, settings, minLeads = 10) {
  const open = new Set(((settings && settings.batches) || []).filter((b) => b.status !== 'closed').map((b) => b.niche + '|' + b.cohort + '|' + (b.lang || 'en')));
  const out = [];
  // 23 Dec 2026 (Rihards): running businesses only – settings.cohorts limits which cohorts are offered (missing = both)
  const cohorts = Array.isArray(settings && settings.cohorts) && settings.cohorts.length ? settings.cohorts : ['running', 'new'];
  for (const niche of nicheList(settings)) for (const cohort of cohorts) for (const lang of ['en', 'lv']) {
    const key = niche + '|' + cohort + '|' + lang;
    if (open.has(key)) continue;
    const s = suggestAngles(leads, niche, cohort, lang, minLeads);
    if (!s.pick.length) continue;
    const a4 = Object.values(s.angle4Pick || {})[0] || 'sp';
    out.push({ key, niche, cohort, lang, angles: s.pick, frameworks: s.frameworks, angle4Pick: a4, counts: s.counts, note: s.note,
      label: (lang === 'lv' ? 'Latvian' : 'English') + ' · ' + nicheLabel(niche) + ' · ' + cohort + ' · angle ' + s.pick.join(' vs ') + ' (' + s.pick.map((x) => s.counts[x]).join(' / ') + ' leads)' });
  }
  return out.sort((x, y) => Math.max(...y.angles.map((a) => y.counts[a])) - Math.max(...x.angles.map((a) => x.counts[a])));
}
