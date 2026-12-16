import assert from 'node:assert';
import { runSelfCheck, goBlockers } from '../../netlify/functions/lib/selfcheck.mjs';
import { improverQueue } from '../../netlify/functions/lib/improver.mjs';
import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync('/tmp/p2.json', 'utf8'));
// 14 Dec: retired notes never reach the Improver
import { matchLessons } from '../../netlify/functions/lib/improver.mjs';
assert.strictEqual(matchLessons([{ id: 'a', scope: 'general' }, { id: 'b', scope: 'general', retired: { at: 'x' } }], {}).map((x) => x.id).join(), 'a');
const leads = d.leads, st = d.settings;
const b = st.batches.find((x) => x.id === '319cb7830d29');
// 1) the live email: clean → not in the queue, no blockers from leads
runSelfCheck(leads, st.batches);
// live data 14 Dec: the cosmetics email was rewritten by the Improver – every live lead passes, so it is not in the queue
assert.deepStrictEqual(b.selfCheck[3].leadFails, {}, 'live cosmetics email passes for every live lead');
assert.ok(!improverQueue(leads, st).some((h) => h.batchId === b.id));
// 16 Dec: cosmetics is now SENDING on the live data – a sending half is locked and never goes back to the Improver
import { halfLocked } from '../../netlify/functions/lib/selfcheck.mjs';
if (halfLocked(leads, b, 3)) {
  const old0 = st.tplNotes.find((n) => n.id === 'mxlu2puuf922').after, keep0 = JSON.parse(JSON.stringify(b.templates[3]));
  b.templates[3].emails[0].body = old0; runSelfCheck(leads, st.batches);
  assert.ok(!improverQueue(leads, st).some((h) => h.batchId === b.id), 'a sending half is never rewritten');
  b.templates[3] = keep0;
}
// steps 2–3 run on a copy where this test has not started sending yet (as on 14 Dec)
const unsent = leads.map((l) => l.batch === b.id ? { ...l, status: ['found', 'approved', 'bad_lead', 'on_hold', 'rejected'].includes(l.status) ? l.status : 'approved', exportedAt: undefined, wmAdded: undefined } : l);
leads.splice(0, leads.length, ...unsent);
// 2) the old 94–99-word email: must now fail at half level, show lead fails, block Go and go back to the Improver
const old = st.tplNotes.find((n) => n.id === 'mxlu2puuf922').after;
const keep = JSON.parse(JSON.stringify(b.templates[3]));
b.templates[3].emails[0].body = old;
runSelfCheck(leads, st.batches);
console.log('tplFails:', b.selfCheck[3].tplFails);
console.log('leadFails:', Object.keys(b.selfCheck[3].leadFails).length);
assert.ok(b.selfCheck[3].tplFails.some((f) => /every lead/.test(f)));
assert.ok(Object.keys(b.selfCheck[3].leadFails).length >= 5);
assert.ok(goBlockers(b).length > 0);
assert.ok(improverQueue(leads, st).some((h) => h.batchId === b.id));
// 3) send back on the clean email → queued with Rihards' reason
b.templates[3] = { ...keep, redo: { at: 'x', note: 'subject says launch' } };
runSelfCheck(leads, st.batches);
const q = improverQueue(leads, st).filter((h) => h.batchId === b.id);
assert.strictEqual(q.length, 1); assert.match(q[0].why, /sent it back: subject says launch/); assert.strictEqual(q[0].sentBack, 'subject says launch');
console.log('OK', q[0].why);
