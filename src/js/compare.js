/* D1 (Rihards, 6 Dec 2026, 20:55): batch Compare view – half A vs half B per email, and the tiered verdict.
   Pure functions, used by panel.js in the browser and by the tests in node. Nothing is guessed: every number is a
   count of recorded events on the leads (status history, replies tagged with the email they came after, bounces). */
(function (root) {
  var STEPS = ['email1', 'fu1', 'fu2'];
  var POS = { yes: 1, go: 1, brief: 1, changes: 1, reason: 1 };

  // the cold-email replies of a lead, tagged with the email they came after
  function coldAnswers(l) {
    var out = (l.replies || []).filter(function (r) { return STEPS.indexOf(r.after) >= 0; }).map(function (r) { return { after: r.after, kind: r.kind }; });
    if (!(l.replies || []).length && STEPS.indexOf(l.repliedAfter) >= 0) out.push({ after: l.repliedAfter, kind: 'unclear' });
    return out;
  }
  function kindOf(k) { return POS[k] ? 'yes' : k === 'stop' ? 'stop' : k === 'later' ? 'later' : k === 'unclear' ? null : 'no'; }
  // which email bounced: the number of emails Warmerly had sent to the lead when it bounced (1 → email 1 …)
  function bounceStep(l) {
    if (!l.wmBouncedAt) return null;
    var n = Math.max(1, Number(l.wm && l.wm.sent) || 1);
    return STEPS[Math.min(n, 3) - 1];
  }
  // proven cohort only – never guessed
  function cohortOf(l) { return l.stageCheckedAt && (l.stage === 'new' || l.stage === 'running') ? l.stage : 'unknown'; }

  // matrix for one set of leads: rows email1 / fu1 / fu2 / total, each cell = list of lead ids (click-through)
  function matrix(leads, sentFn) {
    var cols = ['sent', 'answered', 'yes', 'no', 'later', 'stop', 'bounced'], m = {};
    STEPS.concat('total').forEach(function (s) { m[s] = {}; cols.forEach(function (c) { m[s][c] = []; }); });
    var add = function (s, c, id) { if (m[s][c].indexOf(id) < 0) m[s][c].push(id); };
    leads.forEach(function (l) {
      STEPS.forEach(function (s) { if (sentFn(l, s)) { add(s, 'sent', l.id); add('total', 'sent', l.id); } });
      coldAnswers(l).forEach(function (a) {
        add(a.after, 'answered', l.id); add('total', 'answered', l.id);
        var k = kindOf(a.kind); if (k) { add(a.after, k, l.id); add('total', k, l.id); }
      });
      var b = bounceStep(l); if (b) { add(b, 'bounced', l.id); add('total', 'bounced', l.id); }
    });
    return m;   // total row counts LEADS (each lead once); email rows count the leads who got / answered that email
  }

  // tiered verdict – sends per half = leads who got email 1 in that half
  function verdict(mA, mB, nameA, nameB) {
    var nA = mA.email1.sent.length, nB = mB.email1.sent.length, n = Math.min(nA, nB);
    var rate = function (m, c) { var d = m.email1.sent.length; return d ? m.total[c].length / d : 0; };
    var p = function (x) { return (Math.round(x * 1000) / 10) + '%'; };
    var lead = function (c, label) {
      var a = rate(mA, c), b = rate(mB, c);
      return label + ' ' + p(a) + ' vs ' + p(b) + (a === b ? ' – equal' : ' – ' + (a > b ? nameA : nameB) + ' higher');
    };
    if (n < 30) return { tier: 'too-early', text: 'Too early – ' + nameA + ' ' + nA + '/30 sent, ' + nameB + ' ' + nB + '/30 sent toward the early read.' };
    var label = n < 100 ? 'Early directional read' : n < 380 ? 'Moderate sample (~380/half for high confidence)' : 'High-confidence sample';
    return { tier: n < 100 ? 'early' : n < 380 ? 'moderate' : 'high', text: label + ' (' + nA + ' / ' + nB + ' sent): ' +
      [lead('answered', 'replies'), lead('yes', 'positive'), lead('stop', 'stops')].join(' · ') };
  }

  var api = { STEPS: STEPS, matrix: matrix, verdict: verdict, cohortOf: cohortOf, coldAnswers: coldAnswers, bounceStep: bounceStep };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SPCompare = api;
})(typeof window !== 'undefined' ? window : globalThis);
