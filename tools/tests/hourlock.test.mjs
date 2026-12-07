const { takeHourLock } = await import('../../netlify/functions/wm-hourly.mjs');
let bad = 0; const t = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const mem = new Map();
const st = { setJSON: async (k, v, o) => { if (o && o.onlyIfNew && mem.has(k)) return { modified: false }; mem.set(k, v); return { modified: true }; }, delete: async (k) => mem.delete(k) };
const now = new Date('2026-12-07T13:01:02Z');
t(await takeHourLock(st, now), 'first run of the hour gets the lock');
t(!(await takeHourLock(st, new Date('2026-12-07T13:01:03Z'))), 'second run in the same hour is skipped');
t(await takeHourLock(st, new Date('2026-12-07T14:01:00Z')) && !mem.has('sync-lock/2026-12-07T13'), 'next hour runs again and the old lock is removed');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
