import { mergeLeads, snapshotLeads } from '../../netlify/functions/lib/leadsave.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const clone = (x) => JSON.parse(JSON.stringify(x));
const start = [{ id: 'a', status: 'approved', history: [{ s: 'approved' }] }, { id: 'b', status: 'approved', history: [] }, { id: 'c', status: 'found' }];
// this request reads the list …
const mine = clone(start), before = snapshotLeads(mine);
// … meanwhile the cloud sync imports a and b and saves
const fresh = clone(start); fresh[0].exportedAt = 'T1'; fresh[0].campaign = 'US – labels'; fresh[1].exportedAt = 'T1';
// … this request (e.g. alertsPushed + a note on c, a status change on b, delete of nothing) saves
mine[2].note = 'hi'; mine[1].status = 'on_hold'; mine[1].history.push({ s: 'on_hold' }); mine.push({ id: 'd', status: 'found' });
const out = mergeLeads(fresh, mine, before), by = Object.fromEntries(out.map((l) => [l.id, l]));
t(by.a.exportedAt === 'T1' && by.a.campaign === 'US – labels', "the sync's import is kept (the 13:01 bug)");
t(by.b.exportedAt === 'T1' && by.b.status === 'on_hold' && by.b.history.length === 1, 'both saves kept on the same lead (sync field + panel status)');
t(by.c.note === 'hi' && by.d && out.length === 4, 'new fields and new leads from this request are saved');
// delete
const m2 = clone(start), b2 = snapshotLeads(m2); m2.splice(2, 1);
t(!mergeLeads(clone(start), m2, b2).find((l) => l.id === 'c'), 'a lead deleted by this request stays deleted');
// key removed by this request (e.g. batch cleared)
const m3 = clone(start); m3[0].batch = 'B1'; const b3 = snapshotLeads(m3); delete m3[0].batch;
const f3 = clone(start); f3[0].batch = 'B1';
t(!('batch' in mergeLeads(f3, m3, b3)[0]), 'a field removed by this request is removed');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
