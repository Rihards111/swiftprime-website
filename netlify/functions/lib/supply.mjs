// E2 C (Rihards 7 Dec 2026): where each source's companies get lost.
// Per source over the last N days: checked by the nightly run (added + dropped), added, the top drop reasons,
// how many of the added were dropped later by the address check, and how many are still usable.
// Drops per source come from the run entry's droppedBySource (nightly runs from 8 Dec on); older runs only have totals.

const DAY = 864e5;
const LATER_BAD = new Set(['bad_lead', 'rejected']);

export function supplyBySource(leads, runs, days = 14, now = Date.now()) {
  const since = now - days * DAY, out = {};
  const row = (s) => (out[s] = out[s] || { source: s, checked: 0, added: 0, dropped: 0, reasons: {}, droppedLater: 0, usable: 0, splitKnown: true });
  let oldRuns = 0;
  for (const r of runs || []) {
    if (Date.parse(r.at) < since) continue;
    for (const [s, n] of Object.entries(r.sources || {})) row(s).added += n || 0;
    if (r.droppedBySource) {
      for (const [s, reasons] of Object.entries(r.droppedBySource)) {
        const x = row(s);
        for (const [k, n] of Object.entries(reasons || {})) { x.reasons[k] = (x.reasons[k] || 0) + (n || 0); x.dropped += n || 0; }
      }
    } else if (r.dropped) { oldRuns++; for (const s of Object.keys(r.sources || {})) row(s).splitKnown = false; }
  }
  for (const l of leads || []) {
    if (!l.source || Date.parse(l.createdAt) < since || String(l.id || '').startsWith('test-')) continue;
    const x = row(l.source);
    if (LATER_BAD.has(l.status)) x.droppedLater++; else x.usable++;
  }
  const rows = Object.values(out).filter((x) => x.added || x.dropped || x.usable || x.droppedLater).map((x) => {
    x.checked = x.added + x.dropped;
    x.top = Object.entries(x.reasons).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => k + ' ' + n);
    return x;
  }).sort((a, b) => b.checked - a.checked || b.added - a.added);
  return { days, rows, oldRuns };
}
