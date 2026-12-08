// Results by slice (Rihards 8 Dec 2026, 12:42): across ALL batches, group the sent leads by any mix of
// niche · new/running · angle · framework · lane · language → sent, replied, interested, brief in, paid, € quoted / paid,
// with the 30 / 100 / 380 strength label. Leads sent before the batches (old live campaigns) are one separate row,
// "before batches", and never mixed into a slice.
import { rankOf } from './diagnosis.mjs';
import { angleOf } from './frameworks.mjs';

export const DIMS = {
  niche: (l) => l.nicheGroup || 'niche not set',
  cohort: (l) => l.stage || 'not proven',
  angle: (l) => String(l.batchAngle || angleOf(l.batchHalf)),
  framework: (l) => l.framework || '?',
  lane: (l) => (l.lane != null ? 'lane ' + l.lane : '?'),
  lang: (l) => (l.country === 'LV' || /^LV/.test(l.campaign || '') ? 'LV' : 'EN')
};
const isTest = (l) => /^test-/.test(l.id || '') || l.source === 'Test' || /^TEST/.test(l.company || '');
export const strength = (n) => (n < 30 ? 'too early (' + n + '/30)' : n < 100 ? 'early signal' : n < 380 ? 'moderate' : 'high');

export function bySlice(leads, dims = ['niche', 'cohort', 'angle', 'framework']) {
  dims = dims.filter((d) => DIMS[d]);
  const rows = {}, before = { key: 'before batches', sent: 0, replied: 0, interested: 0, brief: 0, paid: 0, quoted: 0, paidEur: 0 };
  const add = (x, l, r) => { x.sent++; if (r >= 2) x.replied++; if (r >= 3) x.interested++; if (r >= 4) x.brief++; if (r >= 6) x.paid++;
    if (Number(l.priceQuoted) > 0) x.quoted += Number(l.priceQuoted); if (Number(l.value) > 0) x.paidEur += Number(l.value); };
  for (const l of leads || []) {
    if (isTest(l)) continue;
    const r = rankOf(l); if (r < 1) continue;
    if (!l.batch) { add(before, l, r); continue; }
    const key = dims.map((d) => DIMS[d](l)).join(' · ');
    const x = (rows[key] = rows[key] || { key, parts: dims.map((d) => DIMS[d](l)), sent: 0, replied: 0, interested: 0, brief: 0, paid: 0, quoted: 0, paidEur: 0 });
    add(x, l, r);
  }
  const fin = (x) => ({ ...x, replyRate: x.sent ? Math.round(x.replied / x.sent * 1000) / 10 : 0, eurPer100: x.sent ? Math.round(x.paidEur / x.sent * 100) : 0, strength: strength(x.sent) });
  const out = Object.values(rows).map(fin).sort((a, b) => b.eurPer100 - a.eurPer100 || b.replyRate - a.replyRate || b.sent - a.sent);
  return { dims, rows: out, before: fin(before) };
}
