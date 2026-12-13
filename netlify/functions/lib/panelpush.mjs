// "You're needed" pushes (Rihards 7 Dec 2026, 23:32–23:36): everything goes to the ntfy app, each push says what to do.
// Run by the hourly cloud sync. Flags in settings.panelPush stop a push from repeating.
// - one morning list (~08:00 Stockholm, only if something waits): leads to approve, lines to rate, emails waiting for Go,
//   campaign links missing, a Queue piling up with no open batch
// - a half reached 100 sent → first real result + the next-test suggestion is ready
// - the lead finder finds fewer than 3 leads of the focus niche a night, 2 nights in a row
// - "no setup won – what to fix" (12 Dec): once per batch + champion angle
// - "getting weaker" (8 Dec 16:50): a champion package (niche + new/running + angle + framework + lane) with 200+ sends
//   that had a week to answer, whose last 100 get under half the reply rate of the sends before → one push per package
import { rankOf } from './diagnosis.mjs';
import { nextTests } from './nexttest.mjs';
import { batchName, halfName, readyGroups } from './batches.mjs';

const stockholm = (d) => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(d);
  const g = (t) => (p.find((x) => x.type === t) || {}).value; return { day: g('year') + '-' + g('month') + '-' + g('day'), hour: Number(g('hour')) }; };

export function lineRated(l) {
  const hk = Number(l.batchHalf), slot = String(l.batchAngle || (hk ? (hk > 4 ? hk % 10 : hk) : 0) || l.angle || 1), r = (l.lineReviews || {})[slot];
  const cur = String(((l.personalLines || {})[slot]) || l.personalLine || '').trim();
  return !!(r && r.verdict && String(r.line || '').trim() === cur);
}
export function morningList(leads, settings) {
  const B = (settings.batches || []).filter((b) => b.status !== 'closed');
  const items = [];
  // 14 Dec (Rihards): one line per test, so each push says which test needs him; a line counts as rated only when the
  // line that will be sent has a verdict (lineReviews is an object per angle – the old ".length" test never went down)
  for (const b of B) {
    const mine = leads.filter((l) => l.batch === b.id);
    const toApprove = mine.filter((l) => l.status === 'found').length;
    const toRate = mine.filter((l) => ['found', 'approved'].includes(l.status) && l.personalLineOn && !lineRated(l)).length;
    const bits = [toApprove ? toApprove + ' to approve' : '', toRate ? toRate + ' line(s) to rate' : ''].filter(Boolean);
    if (bits.length) items.push(batchName(b) + ': ' + bits.join(', '));
  }
  for (const b of B) {
    if (b.status !== 'open') continue;
    const ready = (b.angles || []).filter((a) => (b.templates || {})[a] && !(((b.selfCheck || {})[a] || {}).tplFails || []).length);
    if (!b.goAt && ready.length === (b.angles || []).length) items.push(batchName(b) + ': emails waiting for Go');
    if (b.goAt) for (const a of b.angles || []) if (!(b.wmCampaign || {})[a]) items.push(batchName(b) + ', angle ' + halfName(b, a) + ': paste the Warmerly campaign link');
  }
  const q = {};
  for (const l of leads) if (l.status === 'queued' && /no open batch/.test(l.queueReason || '')) { const k = (l.nicheGroup || '?') + ' · ' + (l.stage || '?'); q[k] = (q[k] || 0) + 1; }
  for (const [k, n] of Object.entries(q)) if (n >= 20) items.push(n + ' leads waiting – no open batch for ' + k);
  return items;
}

export function panelPushes(leads, settings, runs, now = new Date(), snap = null) {
  const out = [], pp = (settings.panelPush = settings.panelPush || {}), t = stockholm(now);
  // morning list
  if (t.hour >= 8 && t.hour < 11 && pp.morning !== t.day) {
    const items = morningList(leads, settings);
    if (items.length) out.push(['info', '📋 Panel today: ' + items.join(' · ')]);
    pp.morning = t.day;
  }
  // 13 Dec (Rihards): a group became ready to open → one push per group; it can push again after it was opened / dropped below 10
  pp.ready = pp.ready || {};
  const rg = readyGroups(leads, settings), now_ = now.toISOString(), seen = new Set();
  for (const g of rg) { seen.add(g.key); if (!pp.ready[g.key]) { pp.ready[g.key] = now_; out.push(['info', '🟢 Ready to open: ' + g.label + '. Panel → Batches & Queue → "Ready to open" → press Open. The Improver writes the email at its next run (09:41 / 13:41 / 16:41).']); } }
  for (const k of Object.keys(pp.ready)) if (!seen.has(k)) delete pp.ready[k];
  // a half reached 100 sent
  for (const b of settings.batches || []) {
    if (b.status === 'closed') continue;
    for (const a of b.angles || []) {
      const k = b.id + '|' + a, sent = leads.filter((l) => l.batch === b.id && String(l.batchHalf) === String(a) && rankOf(l) >= 1).length;
      if (sent >= 100 && !pp[k]) { pp[k] = now.toISOString(); out.push(['info', '📊 ' + batchName(b) + ', angle ' + halfName(b, a) + ': 100 sent – first real result ready. Open Batches → Compare; the next-test suggestion is there when both halves have 100.']); }
    }
  }
  // finder: < 3 leads of the focus niche a night, 2 nights in a row
  const focus = settings.finderFocus;
  if (focus) {
    const nightly = (runs || []).filter((r) => r.trigger === 'nightly' && r.niches).sort((x, y) => String(y.at).localeCompare(String(x.at))).slice(0, 2);
    if (nightly.length === 2 && nightly.every((r) => (r.niches[focus] || 0) < 3) && pp.finderLow !== nightly[0].at) {
      pp.finderLow = nightly[0].at;
      out.push(['warn', '🔎 Lead finder: under 3 ' + focus + ' leads a night, 2 nights in a row (' + nightly.map((r) => r.niches[focus] || 0).join(', ') + '). Check the search words or switch the niche in Lead runs.']);
    }
  }
  // "no setup won" (12 Dec spec update): every setup of the champion angle tried and none works → one push per batch + angle
  try {
    const nt = nextTests(leads, settings, snap);
    for (const [id, x] of Object.entries(nt)) {
      if (!x.noWinner) continue;
      const key = 'nowin|' + id + '|' + x.champion;
      if (pp[key]) continue;
      pp[key] = now.toISOString();
      out.push(['info', '🧭 ' + x.noWinner + ' Open Batches → Next test.']);
    }
  } catch (e) { /* never block the other pushes */ }
  // a champion is getting weaker
  for (const w of weakerPackages(leads, settings, now)) {
    if (pp['weak|' + w.key]) continue;
    pp['weak|' + w.key] = now.toISOString();
    out.push(['info', '📉 Champion getting weaker: ' + w.label + ' – last 100 sends ' + w.last + '% replies vs ' + w.before + '% before. Time to test a new challenger: open Batches → Next test.']);
  }
  return out;
}

export function weakerPackages(leads, settings, now = new Date(), wait = 7) {
  const champs = new Set();
  for (const b of settings.batches || []) if (b.status !== 'closed' && b.kind === 'winner' && b.champion != null) champs.add(b.id + '|' + b.champion);
  const cut = now.getTime() - wait * 864e5, groups = {};
  for (const l of leads) {
    if (!champs.has(l.batch + '|' + l.batchHalf) || rankOf(l) < 1 || !l.exportedAt || Date.parse(l.exportedAt) > cut) continue;
    const key = [l.nicheGroup, l.stage, l.batchAngle, l.framework, l.lane].join('|');
    (groups[key] = groups[key] || []).push(l);
  }
  // the same package sent before it became champion counts too (earlier batches)
  for (const l of leads) {
    if (rankOf(l) < 1 || !l.exportedAt || Date.parse(l.exportedAt) > cut || champs.has(l.batch + '|' + l.batchHalf)) continue;
    const key = [l.nicheGroup, l.stage, l.batchAngle, l.framework, l.lane].join('|');
    if (groups[key]) groups[key].push(l);
  }
  const out = [], rate = (a) => a.filter((l) => (l.replies || []).length).length / a.length;
  for (const [key, arr] of Object.entries(groups)) {
    if (arr.length < 200) continue;
    arr.sort((x, y) => String(x.exportedAt).localeCompare(String(y.exportedAt)));
    const last = arr.slice(-100), before = arr.slice(0, -100), rb = rate(before), rl = rate(last);
    if (rb > 0 && rl < rb / 2) {
      const [niche, stage, angle, fw] = key.split('|');
      out.push({ key, label: niche + ' · ' + stage + ' · angle ' + angle + ' · ' + fw, last: Math.round(rl * 1000) / 10, before: Math.round(rb * 1000) / 10 });
    }
  }
  return out;
}
