require('../../src/js/compare.js'); const C = globalThis.SPCompare;
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
// sent rule for the test: email1 = contacted+, fu1 = sentFu >= 1, fu2 = sentFu >= 2
const sent = (l, s) => s === 'email1' ? l.n >= 1 : s === 'fu1' ? l.n >= 2 : l.n >= 3;
const L = (id, n, o = {}) => ({ id, n, ...o });
const A = [L('a1', 3, { replies: [{ after: 'fu1', kind: 'yes' }] }), L('a2', 1, { replies: [{ after: 'email1', kind: 'stop' }] }), L('a3', 3),
  L('a4', 2, { wmBouncedAt: 'x', wm: { sent: 2 } }), L('a5', 3, { replies: [{ after: 'email1', kind: 'no' }, { after: 'fu2', kind: 'later' }] })];
const m = C.matrix(A, sent);
t(m.email1.sent.length === 5 && m.fu1.sent.length === 4 && m.fu2.sent.length === 3, 'sent per email', [m.email1.sent.length, m.fu1.sent.length, m.fu2.sent.length]);
t(m.fu1.yes.join() === 'a1' && m.email1.stop.join() === 'a2' && m.email1.no.join() === 'a5' && m.fu2.later.join() === 'a5', 'answers land on the email they came after');
t(m.fu1.bounced.join() === 'a4', 'bounce on the email Warmerly had reached');
t(m.total.answered.length === 3 && m.total.sent.length === 5, 'total row counts each lead once');
t(C.cohortOf({ stage: 'new' }) === 'unknown' && C.cohortOf({ stage: 'new', stageCheckedAt: 'x' }) === 'new', 'stage only when proven – otherwise "unknown"');
const mk = (n, rep) => C.matrix(Array.from({ length: n }, (_, i) => L('x' + i, 1, i < rep ? { replies: [{ after: 'email1', kind: 'yes' }] } : {})), sent);
t(C.verdict(mk(29, 1), mk(40, 2), 'A', 'B').tier === 'too-early' && /29\/30/.test(C.verdict(mk(29, 1), mk(40, 2), 'A', 'B').text), 'under 30 per half → too early with counts');
const v1 = C.verdict(mk(50, 5), mk(50, 2), 'A', 'B');
t(v1.tier === 'early' && /Early directional read/.test(v1.text) && /replies 10% vs 4% – A higher/.test(v1.text), '30–99 → early directional read', v1.text);
t(C.verdict(mk(150, 1), mk(120, 1), 'A', 'B').tier === 'moderate' && /~380\/half/.test(C.verdict(mk(150, 1), mk(120, 1), 'A', 'B').text), '100–379 → moderate sample');
t(C.verdict(mk(400, 1), mk(380, 1), 'A', 'B').tier === 'high', '380+ → high-confidence sample');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
