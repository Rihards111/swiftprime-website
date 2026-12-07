process.env.WARMERLY_API_KEY = 'test';
const { verifyAndImport } = await import('../../netlify/functions/lib/warmerly.mjs');
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const lead = (i) => ({ id: 'l' + i, status: 'approved', email: 'a' + i + '@x.com', company: 'C' + i, campaign: 'US – labels (not in Warmerly yet)', score: 2, personalLine: 'x' });
const H = { get: () => null };
// 1) Warmerly answers 429 on every call → no throw, nothing changed, streak counted, alert only at the 3rd hour
let n = 0;
globalThis.fetch = async () => { n++; return { ok: false, status: 429, headers: H, text: async () => '{"error":"rate_limit_exceeded"}' }; };
const st = {}, leads = [lead(1), lead(2)];
for (let h = 1; h <= 4; h++) {
  const log = [], alerts = [];
  await verifyAndImport(leads, {}, log, alerts, st);
  t(st.wm429Streak === h && log.some((x) => /rate limit/.test(x)) && alerts.length === (h === 3 ? 1 : 0), 'hour ' + h + ': quiet stop, streak ' + st.wm429Streak + ', alerts ' + alerts.length);
}
t(leads.every((l) => l.status === 'approved' && !l.exportedAt && !l.verify), 'leads untouched – they wait for the next hour');
// 2) Warmerly fine → streak back to 0, calls spaced out
n = 0; const times = [];
globalThis.fetch = async (u) => { times.push(Date.now()); n++; return { ok: true, status: 200, headers: H, text: async () => JSON.stringify(/verify/.test(u) ? { result: { status: 'valid', confidence: 95 } } : { added: 1 }) }; };
const log = [];
await verifyAndImport([lead(3)], {}, log, [], st);
t(st.wm429Streak === 0, 'a clean hour resets the streak');
t(times.length >= 2 ? times[1] - times[0] >= 650 : true, 'calls are spaced (~0.7 s)', times.length + ' calls');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
