// Swiftprime panel. Reads /api/data, shows where the funnel leaks and what to fix.
(function () {
  'use strict';
  var D = null;
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pct = function (a, b) { return b ? Math.round((a / b) * 1000) / 10 : null; };
  var day = 864e5;
  var since = function (iso) { return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / day) : 0; };

  // ---------- labels ----------
  var STATUS = {
    found: 'Found', approved: 'Approved', contacted: 'Contacted', followup1: 'Follow-up 1', followup2: 'Follow-up 2', replied: 'Replied – read & tag',
    interested: 'Interested', brief_sent: 'Brief sent', qualified: 'Brief in (qualified)', concept_sent: 'Concept sent',
    revision: 'In revision', won: 'Won – paid', delivered: 'Delivered',
    lost_no: 'Lost – no', lost_silent: 'Lost – silent', lost_brief: 'Lost at brief', lost_ghost: 'Ghosted after concept',
    lost_price: 'Lost – price', lost_concept: 'Lost – concept', bad_lead: 'Bad lead / bounced', recontact: 'Re-contact later', rejected: 'Rejected by you', dnc: 'Do not contact', on_hold: 'On hold – risky email', queued: 'Queue – waiting for a batch'
  };
  var REASONS = [
    ['designer', 'Have a designer or agency', 'Targeting'], ['redesigned', 'Just redesigned', 'Targeting / timing'],
    ['happy', 'Happy with current design', 'Message'], ['timing', 'Not the right time', 'Timing'],
    ['budget', 'No budget / too expensive', 'Offer'], ['notdecider', 'Not the decision maker', 'Targeting'],
    ['trust', 'Not sure who you are / spam', 'Trust'], ['closing', 'Business closing / not selling', 'Bad lead'],
    ['design', 'Concept / style not right', 'Concept'], ['other', 'Other / no reason', '—']
  ];
  var RANK = { found: 0, approved: 0, rejected: -1, contacted: 1, followup1: 1, followup2: 1, lost_silent: 1, bad_lead: 0, recontact: 2,
    lost_no: 2, replied: 2, interested: 3, brief_sent: 3, lost_brief: 3, qualified: 4, concept_sent: 5, revision: 5, lost_ghost: 5,
    lost_price: 5, lost_concept: 5, won: 6, delivered: 6, dnc: 0, on_hold: 0, queued: 0 };

  // funnel steps: [key, label, test(maxRank, lead), target % of previous, fix guide]
  var STEPS = [
    { k: 'sent', label: 'Contacted', min: 1 },
    { k: 'replied', label: 'Replied', target: 4, fix: { title: 'Few replies', items: ['Run a Warmerly placement test – spam first.', 'Compare score-3 vs score-1 below: same low rate = message problem, big difference = targeting.', 'Rewrite the first line of the day 0 email. Change only that, wait 100 sends.'] } },
    { k: 'interested', label: 'Interested', target: 30, fix: { title: 'Replies are mostly “no”', items: ['Send the numbered question to every “no” and tag the reason.', 'Mostly “have a designer” = targeting. Mostly “current design works” = message: show the problem.', 'Mostly “budget” = price: check the budget answers in the briefs; if many say it, change prices overall.'] } },
    { k: 'qualified', label: 'Brief in', target: 50, fix: { title: 'Briefs not filled', items: ['Reminders go out on Day 2 and Day 5 (Day 5 offers 4 questions by email) – check they were sent.', 'Look at Follow-ups: many briefs only after reminder 2 or by email = the form is the obstacle → make it shorter.', 'Many opened the form but never filled it = the form is unclear or too long.'] } },
    { k: 'concept', label: 'Concept sent', target: 90, fix: { title: 'Concepts not delivered in time', items: ['This one is your speed – block 48h after each brief.', 'Pause new outreach while 3+ concepts are waiting.'] } },
    { k: 'won', label: 'Paid', target: 30, fix: { title: 'Concepts don’t turn into money', items: ['Send the concept as a page link – see if they opened it.', 'Check their budget answer vs your price. Many say price → change prices overall.', 'Day 10 “close your file?” message – ask why.'] } }
  ];

  function maxRank(l) {
    var m = RANK[l.status] != null ? RANK[l.status] : 0;
    (l.history || []).forEach(function (h) { if (RANK[h.s] > m) m = RANK[h.s]; });
    // bounced or unsubscribed after being emailed: they were contacted, an unsubscribe is also a reply
    if (m >= 1 && l.status === 'dnc') m = Math.max(m, 2);
    return m;
  }
  function reached(l, k) {
    var m = maxRank(l);
    if (k === 'sent') return m >= 1;
    if (k === 'replied') return m >= 2;
    if (k === 'interested') return m >= 3;
    if (k === 'qualified') return m >= 4;
    if (k === 'concept') return m >= 5;
    if (k === 'won') return m >= 6;
  }

  // ---------- api ----------
  function api(method, body) {
    return fetch('/api/data' + (method === 'GET' && window.__sliceDims ? '?dims=' + encodeURIComponent(window.__sliceDims) : ''), { method: method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { if (r.status === 401) { showLogin(); throw new Error('login'); } return r.json(); });
  }
  function act(actions, msg) {
    return api('POST', { actions: actions }).then(function () { toast(msg || 'Saved'); return load(); });
  }
  function toast(t) { var el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2200); }

  function showLogin() { $('#app').hidden = true; $('#login').hidden = false; }
  $('#login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var pw = e.target.password.value;
    fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }), credentials: 'same-origin' })
      .then(function (r) { if (r.ok) { $('#login').hidden = true; load(); } else { $('#login-msg').textContent = 'Wrong password.'; } });
  });
  $('#logout').addEventListener('click', function () { fetch('/api/login', { method: 'DELETE', credentials: 'same-origin' }).then(showLogin); });
  $('#refresh').addEventListener('click', function () { load().then(function () { toast('Updated'); }); });

  function load() {
    return api('GET').then(function (d) { D = d; $('#app').hidden = false; render(); }).catch(function () {});
  }

  // ---------- render ----------
  var selected = null;
  function render() {
    var now = new Date();
    $('#today-date').textContent = 'swiftprimedesign.com/panel · ' + now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    var h = now.getHours(); $('#daypart').textContent = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
    renderFunnel(); renderStages(); renderFollowups(); renderToday(); renderBatches(); renderApprove(); renderExport(); renderBriefs(); renderPipe(); renderRuns(); renderDays(); renderWeb(); renderMoney(); renderHealth(); renderChanges(); renderWorkers(); renderTexts();
  }

  function funnelFor(leads) {
    return STEPS.map(function (s) { return leads.filter(function (l) { return reached(l, s.k); }).length; });
  }

  function renderFunnel() {
    var leads = D.leads.filter(function (l) { return l.status !== 'rejected'; });
    var counts = funnelFor(leads);
    var firstBad = -1;
    var html = STEPS.map(function (s, i) {
      var rate = i ? pct(counts[i], counts[i - 1]) : null;
      var enough = i && counts[i - 1] >= (i === 1 ? 50 : 5);
      var bad = i && enough && rate != null && rate < s.target;
      if (bad && firstBad < 0) firstBad = i;
      var cls = 'step' + (bad && firstBad === i ? ' bad' : (i && enough && !bad ? ' ok' : '')) + (selected === i ? ' sel' : '');
      var rt = i ? (rate == null ? '–' : rate + '%') + ' · target ' + s.target + '%' + (enough ? '' : ' · too few yet') : 'emails + DMs';
      return '<button type="button" class="' + cls + '" data-step="' + i + '"><span class="mono muted">' + esc(s.label) + '</span><span class="n">' + counts[i] + '</span><span class="rate">' + rt + '</span></button>';
    }).join('');
    $('#funnel-steps').innerHTML = html;
    var show = selected != null ? selected : firstBad;
    $('#funnel-why').innerHTML = show > 0 ? why(show, leads) : '<p class="empty">No red step yet. A step turns red when it has enough data (50 contacted, then 5 at each step) and is below target. Click any step to see its details.</p>';
    $('#funnel-steps').querySelectorAll('.step').forEach(function (b) {
      b.addEventListener('click', function () { var i = +b.dataset.step; selected = (selected === i || i === 0) ? null : i; renderFunnel(); });
    });
  }

  // ---------- stage test: new brands vs small producers vs running businesses ----------
  var STAGE_OF_SOURCE = { 'USPTO': 'new', 'Kickstarter': 'new', 'Indiegogo': 'new', 'Novada Garša': 'producer', 'Email': 'producer', 'Warmerly finder': 'running' };
  var STAGES = [['new', 'New brands / startups'], ['producer', 'Small producers (DIY labels)'], ['running', 'Running businesses']];
  function stageOf(l) { return l.stage || STAGE_OF_SOURCE[l.source] || ''; }
  function renderStages() {
    var el = $('#stage-box'); if (!el) return;
    var leads = D.leads.filter(function (l) { return l.status !== 'rejected' && l.source !== 'Test' && !/^test-/.test(l.id); });
    var rows = STAGES.map(function (st) {
      var c = funnelFor(leads.filter(function (l) { return stageOf(l) === st[0]; }));
      return [st[1]].concat(c);
    }).filter(function (r) { return r[1] > 0; });
    if (!rows.length) { el.innerHTML = ''; return; }
    el.innerHTML = '<h3 style="font-size:13px;margin:14px 0 6px">By stage (who replies better)</h3><table><tr><th>Stage</th><th>Contacted</th><th>Replied</th><th>Interested</th><th>Brief in</th><th>Concept</th><th>Paid</th></tr>' +
      rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + r[1] + '</td>' + [2, 3, 4, 5, 6].map(function (i) { return '<td>' + r[i] + (r[1] ? ' <span class="muted">(' + pct(r[i], r[1]) + '%)</span>' : '') + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</table><p class="s muted">% = of contacted. Strength (the smaller stage decides): under 30 too early · 30–99 early signal · 100–379 moderate · 380+ high' + (rows.some(function (r) { return r[1] < 30; }) ? ' – too early for now' : '') + '.</p>' + proofLine(leads) + nicheBlock() + sliceBlock();
  }
  // Rihards 7 Dec 2026: which niche brings the most clients and money (server: lib/niches.mjs)
  function nicheBlock() {
    var n = D.niches; if (!n || !n.rows.length) return '';
    return '<h3 style="font-size:13px;margin:14px 0 6px">By niche (who brings clients and money)</h3><table><tr><th>Niche</th><th>Contacted</th><th>Interested</th><th>Brief in</th><th>Paid</th><th>€ quoted</th><th>€ paid</th><th>Clients / 100</th><th>€ / 100 contacted</th><th>Strength</th></tr>' +
      n.rows.map(function (x) { return '<tr><td>' + esc(x.niche) + '</td><td>' + x.contacted + '</td><td>' + x.interested + '</td><td>' + x.brief + '</td><td>' + x.paid + '</td><td>' + (x.quotes ? '€' + x.quoted : '–') + '</td><td>' + (x.paidEur ? '€' + x.paidEur : '–') + '</td><td>' + x.per100 + '</td><td>€' + x.eurPer100 + '</td><td>' + esc(x.strength) + '</td></tr>'; }).join('') +
      '</table><p class="s muted">' + esc(n.verdict) + '. Paying clients are rare – a fair niche-vs-niche answer needs about 300 contacted per niche, with the niches sending at the same time.</p>';
  }
  // Results by slice (8 Dec): all batches together, grouped by what you pick; leads from before the batches stay separate
  var SLICE_DIMS = [['niche', 'niche'], ['cohort', 'new/running'], ['angle', 'angle'], ['framework', 'framework'], ['lane', 'offer lane'], ['lang', 'language']];
  function sliceBlock() {
    var sl = D.slices; if (!sl) return '';
    var pick = '<span class="s">Group by: ' + SLICE_DIMS.map(function (d) { return '<label class="inline"><input type="checkbox" data-slice-dim="' + d[0] + '"' + (sl.dims.indexOf(d[0]) >= 0 ? ' checked' : '') + '> ' + d[1] + '</label>'; }).join(' ') + '</span>';
    var head = '<tr>' + sl.dims.map(function (d) { var x = SLICE_DIMS.filter(function (y) { return y[0] === d; })[0]; return '<th>' + esc(x ? x[1] : d) + '</th>'; }).join('') + '<th>Sent</th><th>Replied</th><th>Interested</th><th>Brief in</th><th>Paid</th><th>€ paid</th><th>€ / 100 sent</th><th>Strength</th></tr>';
    var row = function (x, cells) { return '<tr>' + cells + '<td>' + x.sent + '</td><td>' + x.replyRate + '%</td><td>' + x.interested + '</td><td>' + x.brief + '</td><td>' + x.paid + '</td><td>' + (x.paidEur ? '€' + x.paidEur : '–') + '</td><td>€' + x.eurPer100 + '</td><td>' + esc(x.strength) + '</td></tr>'; };
    var body = sl.rows.map(function (x) { return row(x, x.parts.map(function (p) { return '<td>' + esc(p) + '</td>'; }).join('')); }).join('');
    var bef = sl.before.sent ? row(sl.before, '<td colspan="' + sl.dims.length + '"><i>before batches</i> (old live campaigns – not part of any slice)</td>') : '';
    return '<h3 style="font-size:13px;margin:14px 0 6px">Results by slice (all batches together)</h3>' + pick + (body || bef ? '<table>' + head + body + bef + '</table>' : '<p class="s muted">No batch emails sent yet.</p>');
  }
  // 16 Dec: Today's "leads waiting" row → scroll to that group's Open button and flash it
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-ready-jump]') : null; if (!t) return;
    var el = document.getElementById('ready-' + t.dataset.readyJump); if (!el) { location.hash = '#batches'; return; }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.style.outline = '2px solid #e8833a'; setTimeout(function () { el.style.outline = ''; }, 2500);
  });
  document.addEventListener('click', function (e) {   // 13 Dec: open a ready group with one click (same as the form, with its suggested angle and framework)
    var t = e.target.closest ? e.target.closest('[data-ready-open]') : null; if (!t) return;
    var g = (D.ready || [])[+t.dataset.readyOpen]; if (!g) return;
    if (!confirm('Open the test ' + g.label + '?')) return;
    act([{ type: 'batchOpen', niche: g.niche, lang: g.lang, cohort: g.cohort, angles: g.angles, frameworks: g.frameworks, angle4Pick: g.angle4Pick, size: 380 }], 'Test opened – fitting leads move in within 30 minutes; the Improver writes the email at its next run');
  });
  document.addEventListener('change', function (e) {   // 13 Dec: preview for one lead
    var t = e.target; if (!t.dataset || !t.dataset.preview) return;
    var k = t.dataset.preview.split('|'), b = batches().find(function (x) { return x.id === k[0]; }), out = document.querySelector('[data-preview-out="' + t.dataset.preview + '"]');
    if (out) out.innerHTML = b && t.value ? previewHtml(b, k[1], t.value) : '';
  });
  document.addEventListener('change', function (e) {
    if (!e.target.dataset || !e.target.dataset.sliceDim) return;
    var dims = Array.prototype.slice.call(document.querySelectorAll('[data-slice-dim]')).filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.sliceDim; });
    window.__sliceDims = dims.join(','); load();
  });
  // A6 facts A–D (6 Dec): server-proven (factsAuto) + nightly run (facts); each letter shows a fact or "checked – nothing found"
  function factsLine(l) {
    var all = [].concat(l.factsAuto || [], l.facts || []);
    if (!all.length) return '';
    return '<b>Facts:</b> ' + all.map(function (f) {
      return '<b>' + esc(f.letter || '?') + '</b> ' + (f.none ? '<span class="muted">checked – nothing found' + (f.sources ? ' (' + esc(f.sources) + ')' : '') + '</span>' : esc(f.text || '') + ' <span class="muted">(' + esc(f.source || '') + (f.date ? ', ' + esc(f.date) : '') + ')</span>');
    }).join(' · ') + '<br>';
  }
  // B2 angle points (6 Dec): server counts the facts – angle 1 = A, 2 = B, 3 = C, 4 = D
  var ANGLE_NAME = { 1: 'Money / shelf', 2: 'Status / brand', 3: 'Time / speed', 4: 'Risk / mistakes' };
  function angleLine(l) {
    if (!l.angleScores) return '';
    var sc = l.angleScores, pts = [1, 2, 3, 4].map(function (a) { return a + ':' + (sc[a] || 0); }).join(' · ');
    return '<b>Angle:</b> ' + (l.angle ? '<b>' + l.angle + ' ' + ANGLE_NAME[l.angle] + '</b>' : '<b>' + (l.angleNoFacts ? 'NO_FACTS' : 'none') + '</b>') +
      ' <span class="muted">(points ' + pts + ' – ' + esc(l.angleWhy || '') + ')</span><br>';
  }
  // new / running from recorded proof (server check, 5 Dec rule) – the 100 new vs 100 running test counts these
  function proofLine(leads) {
    var live = leads.filter(function (l) { return ['bad_lead', 'dnc'].indexOf(l.status) < 0; });
    var n = live.filter(function (l) { return l.stageCheckedAt && l.stage === 'new'; }).length;
    var r = live.filter(function (l) { return l.stageCheckedAt && l.stage === 'running'; }).length;
    var x = live.filter(function (l) { return l.stageCheckedAt && !l.stage; }).length;
    var w = live.filter(function (l) { return !l.stageCheckedAt; }).length;
    return '<p class="s"><b>New / running (proof check):</b> 🌱 new ' + n + ' · 🏪 running ' + r + ' · ❔ no proof yet ' + x + (w ? ' · ⏳ still to check ' + w : '') + '</p>';
  }

  // ---------- follow-ups: every email after the first, what it brought ----------
  var FU_STEPS = [
    { stage: 'Cold emails (Warmerly)', k: 'email1', label: 'First email', cold: 1, sent: function (l) { return maxRank(l) >= 1; } },
    { k: 'fu1', label: 'Follow-up 1 (Day 3)', cold: 1, sent: function (l) { return hasSt(l, 'followup1') || hasSt(l, 'followup2') || l.repliedAfter === 'fu1' || l.repliedAfter === 'fu2'; } },
    { k: 'fu2', label: 'Follow-up 2 (Day 7)', cold: 1, sent: function (l) { return hasSt(l, 'followup2') || hasSt(l, 'lost_silent') || l.repliedAfter === 'fu2'; } },
    { stage: 'After a “no”', k: 'noq', label: '“Why no?” question', sent: function (l) { return !!l.noQuestionAt; } },
    { stage: 'Brief', k: 'brief', label: 'Brief link email', sent: function (l) { return (l.briefLinks || []).length > 0; } },
    { k: 'brief_r1', label: 'Brief reminder 1 (Day 2)', sent: function (l) { return !!l.briefReminderAt; } },
    { k: 'brief_r2', label: 'Brief reminder 2 (Day 5)', sent: function (l) { return !!l.briefReminder2At; } },
    { stage: 'Concepts', k: 'concept', label: 'Concept email', sent: function (l) { return (l.conceptLinks || []).length > 0; } },
    { k: 'concept_fu1', label: 'Concept follow-up 1 (Day 2)', sent: function (l) { return !!l.conceptFU2At; } },
    { k: 'concept_fu2', label: 'Concept follow-up 2 (Day 5)', sent: function (l) { return !!l.conceptFU5At; } },
    { k: 'concept_fu3', label: 'Concept follow-up 3 (Day 10)', sent: function (l) { return !!l.conceptFU10At; } },
    { stage: '“Later”', k: 'later', label: '“Later” check-in', sent: function (l) { return !!l.recontactDraftAt; } }
  ];
  var POS = { yes: 1, go: 1, brief: 1, changes: 1, reason: 1 };
  function hasSt(l, st) { return l.status === st || (l.history || []).some(function (h) { return h.s === st; }); }
  // every answer of a lead, tagged with the email it came after
  function answersOf(l) {
    var out = (l.replies || []).map(function (r) { return { after: r.after, kind: r.kind }; });
    // older leads without a reply log: their first reply to the cold emails
    if (!(l.replies || []).length && l.repliedAfter && ['email1', 'fu1', 'fu2'].indexOf(l.repliedAfter) >= 0) {
      out.push({ after: l.repliedAfter, kind: reached(l, 'interested') ? 'yes' : l.status === 'dnc' ? 'stop' : hasSt(l, 'recontact') ? 'later' : hasSt(l, 'lost_no') ? 'no' : 'unclear' });
    }
    // a brief filled in the form counts as an answer to the last brief email before it
    if (l.briefFilledAt && l.briefForm !== 'email') {
      var f = new Date(l.briefFilledAt), a = 'brief';
      if (l.briefReminder2At && f > new Date(l.briefReminder2At)) a = 'brief_r2';
      else if (l.briefReminderAt && f > new Date(l.briefReminderAt)) a = 'brief_r1';
      out.push({ after: a, kind: 'brief' });
    }
    return out;
  }
  var fuHalf = '', fuCohort = '';   // D1 filters: batch half ('batchId|angle') and cohort (new / running)
  function fuFilters() {
    var opts = '<option value="">All leads</option>' + batches().map(function (b) { return b.angles.map(function (a) { var v = b.id + '|' + a; return '<option value="' + esc(v) + '"' + (fuHalf === v ? ' selected' : '') + '>' + esc(batchLabel(b)) + ' – angle ' + a + ' half</option>'; }).join(''); }).join('');
    var unknown = D.leads.filter(function (l) { return SPCompare.cohortOf(l) === 'unknown' && reached(l, 'sent'); }).length;
    return '<div class="row wrap" style="margin-bottom:8px"><label>Batch half <select data-fu-filter="half">' + opts + '</select></label>' +
      '<label>Cohort <select data-fu-filter="cohort"><option value="">all</option><option value="new"' + (fuCohort === 'new' ? ' selected' : '') + '>new</option><option value="running"' + (fuCohort === 'running' ? ' selected' : '') + '>running</option></select></label>' +
      '<span class="s muted">' + unknown + ' contacted lead(s) with stage unknown (not proven – left out when a cohort is picked)</span></div>';
  }
  function sentStep(l, k) { var s = FU_STEPS.find(function (x) { return x.k === k; }); return !!(s && s.sent(l)); }
  function renderFollowups() {
    var leads = D.leads.filter(function (l) {
      if (fuHalf) { var h = fuHalf.split('|'); if (l.batch !== h[0] || String(l.batchHalf) !== h[1]) return false; }
      if (fuCohort && SPCompare.cohortOf(l) !== fuCohort) return false;
      return true;
    }), rows = {};
    FU_STEPS.forEach(function (s) { rows[s.k] = { sent: 0, ans: 0, pos: 0, no: 0, later: 0, stop: 0, clients: 0, leads: {} }; });
    leads.forEach(function (l) {
      FU_STEPS.forEach(function (s) { if (s.sent(l)) rows[s.k].sent++; });
      answersOf(l).forEach(function (a) {
        var r = rows[a.after]; if (!r) return;
        r.ans++;
        if (POS[a.kind]) r.pos++; else if (a.kind === 'stop') r.stop++; else if (a.kind === 'later') r.later++; else if (a.kind !== 'unclear') r.no++;
        if (!r.leads[l.id] && reached(l, 'won')) r.clients++;
        r.leads[l.id] = 1;
      });
    });
    var stagePos = {}, cur = '';
    FU_STEPS.forEach(function (s) { if (s.stage) cur = s.stage; s._stage = cur; stagePos[cur] = (stagePos[cur] || 0) + rows[s.k].pos; });
    function verdict(s, r) {
      if (r.sent < 20) return '<span class="v-wait">⏳ too early (' + r.sent + '/20 sent)</span>';
      if (r.ans >= 3 && r.stop / r.ans >= 0.5) return '<span class="v-bad">✏️ mostly “stop” – soften or remove it</span>';
      var rate = r.ans / r.sent;
      if (rate < (s.cold ? 0.02 : 0.1)) return '<span class="v-bad">✏️ few answers – rewrite or drop it</span>';
      var share = stagePos[s._stage] ? Math.round(r.pos / stagePos[s._stage] * 100) : 0;
      return '<span class="v-ok">✅ keep' + (share ? ' – brings ' + share + '% of the good answers here' : '') + '</span>';
    }
    var html = '<table><thead><tr><th>Email</th><th>Sent</th><th>Answered</th><th>👍 yes / go / brief</th><th>👎 no</th><th>⏸ later</th><th>✋ stop</th><th>💰 clients</th><th>Verdict</th></tr></thead><tbody>';
    FU_STEPS.forEach(function (s) {
      var r = rows[s.k];
      if (s.stage) html += '<tr class="stage"><td colspan="9">' + esc(s.stage) + '</td></tr>';
      html += '<tr><td>' + esc(s.label) + '</td><td>' + r.sent + '</td><td>' + r.ans + (r.sent ? ' (' + pct(r.ans, r.sent) + '%)' : '') + '</td><td>' + r.pos + '</td><td>' + r.no + '</td><td>' + r.later + '</td><td>' + r.stop + '</td><td>' + r.clients + '</td><td>' + verdict(s, r) + '</td></tr>';
    });
    html += '</tbody></table>';
    // brief: is the form the obstacle?
    var filled = leads.filter(function (l) { return l.briefFilledAt; }), byMail = filled.filter(function (l) { return l.briefForm === 'email'; }).length;
    var late = filled.filter(function (l) { return l.briefForm !== 'email' && l.briefReminder2At && new Date(l.briefFilledAt) > new Date(l.briefReminder2At); }).length;
    var openedNotFilled = leads.filter(function (l) { return l.briefClicks && !l.briefFilledAt; }).length;
    var hint = 'Briefs: ' + filled.length + ' in (' + byMail + ' by email, ' + late + ' only after reminder 2) · ' + openedNotFilled + ' opened the form but never filled it.';
    if (filled.length >= 10 && (byMail + late) / filled.length >= 0.5) hint += ' <b class="v-bad">Most briefs need reminder 2 or come by email – the form is likely the obstacle: make it shorter.</b>';
    html += '<p class="hint">' + hint + '</p><p class="hint">“Sent” counts the emails the system prepared (drafts you may not have sent yet). Opens per email come when open tracking is back.</p>';
    var exL = leads.filter(function (l) { return l.exampleCode; }), exO = exL.filter(function (l) { return l.exampleClicks; });
    if (exL.length) html += '<p class="s">Follow-up 1 example link: opened by <b>' + exO.length + ' of ' + exL.length + '</b> leads who have it' + (exO.length ? ' · ' + exO.filter(function (l) { return l.repliedAfter; }).length + ' of those replied' : '') + '</p>';
    $('#fu-box').innerHTML = fuFilters() + html;
  }

  function bars(rows) {
    if (!rows.length) return '<p class="empty">No data yet.</p>';
    var max = Math.max.apply(null, rows.map(function (r) { return r[1]; })) || 1;
    return '<div class="bars">' + rows.map(function (r) {
      return '<div class="bar"><span>' + esc(r[0]) + '</span><span class="track"><span class="fill" style="display:block;width:' + Math.round(r[1] / max * 100) + '%"></span></span><span class="mono">' + esc(r[2] || r[1]) + '</span></div>';
    }).join('') + '</div>';
  }

  function why(i, leads) {
    var s = STEPS[i], prev = STEPS[i - 1];
    var base = leads.filter(function (l) { return reached(l, prev.k); });
    function split(field, labelFn) {
      var g = {};
      base.forEach(function (l) { var k = l[field] == null || l[field] === '' ? '—' : l[field]; g[k] = g[k] || [0, 0]; g[k][1]++; if (reached(l, s.k)) g[k][0]++; });
      return Object.keys(g).map(function (k) { var p = pct(g[k][0], g[k][1]); return [labelFn ? labelFn(k) : k, p || 0, p + '% (' + g[k][0] + '/' + g[k][1] + ')']; });
    }
    var lost = base.filter(function (l) { return !reached(l, s.k) && l.reason; });
    var rc = {}; lost.forEach(function (l) { rc[l.reason] = (rc[l.reason] || 0) + 1; });
    var reasons = Object.keys(rc).map(function (k) { var r = REASONS.find(function (x) { return x[0] === k; }) || [k, k, '']; return [r[1] + ' → ' + r[2], rc[k], String(rc[k])]; });
    var extra = '', reasonsBlock = '<h3 style="margin-top:12px;font-size:13px" class="muted">Reasons they gave</h3>' + bars(reasons);
    if (s.k === 'replied') {
      var rep = base.filter(function (l) { return reached(l, 'replied'); });
      // what they answered
      var ans = {};
      rep.forEach(function (l) {
        var seen = function (st) { return l.status === st || (l.history || []).some(function (h) { return h.s === st; }); };
        var a = reached(l, 'interested') ? 'Yes' : l.status === 'dnc' ? 'Unsubscribe' : seen('lost_no') ? 'No' : seen('recontact') ? 'Later' : 'Unclear';
        ans[a] = (ans[a] || 0) + 1;
      });
      // why they said no (reasons of everyone who replied but never said yes)
      var nc = {}; rep.filter(function (l) { return !reached(l, 'interested') && l.reason; }).forEach(function (l) { nc[l.reason] = (nc[l.reason] || 0) + 1; });
      var noReasons = Object.keys(nc).map(function (k) { var r = REASONS.find(function (x) { return x[0] === k; }) || [k, k, '']; return [r[1] + ' → ' + r[2], nc[k], String(nc[k])]; });
      // which email they answered
      var NAMES = { email1: 'First email', fu1: 'Follow-up 1', fu2: 'Follow-up 2', after: 'After all 3 emails' };
      var st = {}; rep.forEach(function (l) { var k = NAMES[l.repliedAfter] || l.repliedAfter || 'Not recorded'; st[k] = (st[k] || 0) + 1; });
      reasonsBlock = '<h3 style="margin-top:12px;font-size:13px" class="muted">What they answered</h3>' + bars(['Yes', 'No', 'Later', 'Unsubscribe', 'Unclear'].filter(function (k) { return ans[k]; }).map(function (k) { return [k, ans[k], String(ans[k])]; })) +
        '<h3 style="margin-top:12px;font-size:13px" class="muted">Why they said no</h3>' + bars(noReasons);
      extra = '<h3 style="margin-top:12px">Which email got the reply</h3>' + bars(Object.keys(st).map(function (k) { return [k, st[k], String(st[k])]; }));
    } else if (s.k === 'interested') {
      reasonsBlock = '';   // the "no" reasons are shown under Replied
    }
    return '<div><h3>Why: ' + esc(s.label) + ' (from ' + esc(prev.label) + ')</h3>' +
      '<h3 style="margin-top:8px;font-size:13px" class="muted">By lead score</h3>' + bars(split('score', function (k) { return 'Score ' + k; })) +
      '<h3 style="margin-top:12px;font-size:13px" class="muted">By campaign</h3>' + bars(split('campaign')) +
      reasonsBlock + extra + '</div>' +
      (s.fix ? '<div class="fix"><h3>Fix guide: ' + esc(s.fix.title) + '</h3><ol>' + s.fix.items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol><p style="margin:0">Change one thing, add it to the change log, compare after 100 sends or 2 weeks.</p></div>' : '');
  }

  function lastAt(l, st) {
    var h = (l.history || []).filter(function (x) { return x.s === st; }).pop();
    return h ? h.at : null;
  }

  // ---------- #1 brief answers, #2 price, #5 speed ----------
  function answerOf(l, re) { var a = l.briefAnswers || {}; var k = Object.keys(a).find(function (q) { return re.test(q); }); return k ? a[k] : ''; }
  function budgetOf(l) { return answerOf(l, /budget|budžet/i); }
  function hoursBetween(a, b) { return a && b ? (new Date(b) - new Date(a)) / 36e5 : null; }
  function median(xs) { xs = xs.filter(function (x) { return x != null && x >= 0; }).sort(function (a, b) { return a - b; }); if (!xs.length) return null; var m = Math.floor(xs.length / 2); return xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2; }
  function firstAt(arr) { return (arr || []).map(function (x) { return x.at; }).filter(Boolean).sort()[0] || null; }
  function speedOf(l) {
    var yes = (l.history || []).filter(function (h) { return h.s === 'interested'; }).map(function (h) { return h.at; }).sort()[0] || null;
    return { yesToBrief: hoursBetween(yes, firstAt(l.briefLinks)), briefToConcept: hoursBetween(l.briefFilledAt, firstAt(l.conceptLinks)) };
  }
  function fmtH(h) { return h == null ? '–' : h < 48 ? Math.round(h) + ' h' : (h / 24).toFixed(1) + ' days'; }
  function speedLine() {
    var cut = Date.now() - 30 * 864e5, recent = D.leads.filter(function (l) { return (l.history || []).some(function (h) { return new Date(h.at) > cut; }); });
    var sp = recent.map(speedOf), a = median(sp.map(function (x) { return x.yesToBrief; })), b = median(sp.map(function (x) { return x.briefToConcept; }));
    var na = sp.filter(function (x) { return x.yesToBrief != null; }).length, nb = sp.filter(function (x) { return x.briefToConcept != null; }).length;
    if (!na && !nb) return '';
    return '<p class="s" style="margin:0 0 8px">Your speed (last 30 days, median): yes → brief link <b class="' + (a != null && a > 12 ? 'bad' : '') + '">' + fmtH(a) + '</b> (target: same day, ' + na + ' leads) · brief → concepts <b class="' + (b != null && b > 48 ? 'bad' : '') + '">' + fmtH(b) + '</b> (target: 48 h, ' + nb + ' leads)</p>';
  }

  function renderToday() {
    var t = [];
    D.leads.forEach(function (l) {
      var d;
      if (l.status === 'replied') t.push([0, l, 'Replied – read it in Gmail and set Interested or Lost + reason', l.repliedAfter || '']);
      if (l.status === 'interested') t.push([0, l, 'Said yes – answer yourself + make a brief link', 'Write the reply in Gmail; make the brief link in the lead']);
      if (l.status === 'recontact' && l.recontactAt && String(l.recontactAt).slice(0, 10) <= new Date().toISOString().slice(0, 10)) t.push([1, l, 'Said “later” – check back today', l.recontactDraftAt ? 'Check-in draft is in Gmail Drafts – press Send' : 'Check-in draft comes at 17:53']);
      if (l.status === 'qualified') t.push([1, l, 'Make the concepts', 'Brief in ' + since(lastAt(l, 'qualified')) + ' day(s) ago – 48h promise']);
    });
    // 8 Dec: Today shows only what needs Rihards – the same list as the morning push (automatic drafts and reminders are not listed)
    // 14 Dec (Rihards): one row per test, its Open button shows only that test's leads
    batches().filter(function (b) { return b.status !== 'closed'; }).forEach(function (b) {
      var mine = D.leads.filter(function (l) { return l.batch === b.id; });
      var ap = mine.filter(function (l) { return l.status === 'found'; }).length;
      var rt = mine.filter(function (l) { return (l.status === 'found' || l.status === 'approved') && l.personalLineOn && !lineRated(l); }).length;
      var bits = [ap ? ap + ' to approve' : '', rt ? rt + ' line(s) to rate' : ''].filter(Boolean);
      if (bits.length) t.push([1, { company: batchLabel(b) }, bits.join(' · '), 'Open shows only this test\'s leads – waiting ones and the ones already approved', b.id]);
    });
    // 16 Dec (Rihards): "leads waiting – no open batch for X" jumps straight to X's Open button in Ready to open
    (D.morning || []).filter(function (m) { return !/ to approve| to rate/.test(m); }).forEach(function (m) {
      var mm = /no open batch for (.+)$/.exec(m), ri = -1;
      if (mm) (D.ready || []).forEach(function (g, i) { if (ri < 0 && (g.niche + ' · ' + g.cohort) === mm[1]) ri = i; });
      t.push([1, { company: 'Panel' }, m, ri >= 0 ? 'Open takes you to this test in Ready to open – one more click opens it' : 'Batches & Queue', null, ri]);
    });
    t.sort(function (a, b) { return a[0] - b[0]; });
    $('#today-count').textContent = t.length + ' to do';
    $('#today-list').innerHTML = speedLine() + (t.length ? t.map(function (x) {
      return '<div class="item' + (x[0] === 0 ? ' hot' : '') + '"><div class="grow"><div class="t">' + esc(x[1].company || x[1].email) + ' · ' + esc(x[2]) + '</div><div class="s">' + esc(x[3]) + '</div></div>' + (x[1].id ? '<button type="button" class="btn small" data-open="' + esc(x[1].id) + '">Open</button>' : x[4] ? '<button type="button" class="btn small" data-batch-show="' + esc(x[4]) + '">Open</button>' : x[5] >= 0 ? '<button type="button" class="btn small" data-ready-jump="' + x[5] + '">Open</button>' : '<a class="btn small ghost" href="#batches">Go</a>') + '</div>';
    }).join('') : '<p class="empty">Nothing waiting. New tasks appear here as leads move.</p>');
  }

  function renderApprove() {
    var b = approveFilter && batchById(approveFilter);
    var f = D.leads.filter(function (l) { return l.status === 'found' && (!b || l.batch === b.id); }).sort(function (a, c) { return (c.score || 0) - (a.score || 0); });
    var head = b ? '<p class="s"><b>Showing only: ' + esc(batchLabel(b)) + '</b> (' + f.length + ') · <button type="button" class="btn small ghost" data-approve-all="1">Show all</button></p>' : '';
    $('#approve-list').innerHTML = head + (f.length ? f.map(function (l) {
      var bb = l.batch && batchById(l.batch);
      return '<div class="item"><span class="score s' + esc(l.score) + '">Score ' + esc(l.score || '?') + '</span><div class="grow"><div class="t">' + esc(l.company) + ' <span class="s">· ' + esc([l.niche, l.country, l.campaign].filter(Boolean).join(' · ')) + '</span>' + (bb ? ' <span class="s"><b>· Batch: ' + esc(batchLabel(bb)) + ' – angle ' + esc(l.batchHalf) + ' half</b></span>' : '') + '</div>' +
        '<div class="s">' + (l.stageCheckedAt ? (l.stage ? '<b>' + (l.stage === 'new' ? '🌱 New' : '🏪 Running') + '</b> – ' + esc(l.stageProof || '') : '<b>❔ No proof yet</b> – ' + esc(l.stageNote || '')) + (l.size ? ' · <b>' + (l.size === 'big' ? '🏭 Big' : 'Small') + '</b> – ' + esc(l.sizeProof || '') : '') + '<br>' : '') + factsLine(l) + angleLine(l) + (l.verify ? '<b>Email: ' + esc(l.verify) + '</b> · ' : '') + esc(l.scoreReasons || '') + (l.website ? ' · <a href="' + esc(l.website) + '" target="_blank" rel="noopener">site ↗</a>' : '') + (l.shop ? ' · <a href="' + esc(l.shop) + '" target="_blank" rel="noopener">products ↗</a>' : '') + (l.instagram ? ' · <a href="https://instagram.com/' + esc(String(l.instagram).replace('@', '')) + '" target="_blank" rel="noopener">IG ↗</a>' : '') + '</div>' +
        selfNote(l) + linesNote(l) + '<textarea data-line="' + esc(l.id) + '" aria-label="Personal line for ' + esc(l.company) + '">' + esc(l.personalLine || '') + '</textarea></div>' +
        '<div class="row" style="flex-direction:column"><button type="button" class="btn light small" data-approve="' + esc(l.id) + '">Approve</button><button type="button" class="btn small" data-reject="' + esc(l.id) + '">Reject</button></div></div>';
    }).join('') : '<p class="empty">' + (b ? 'No leads waiting in this test.' : 'No new leads waiting. The daily task adds them here with a score and a personal line.') + '</p>') + (b ? approvedHtml(b) : '');
  }
  // 14 Dec (Rihards): one place per test – its waiting leads above, the ones already approved below (line + rating stay here)
  function approvedHtml(b) {
    var a = D.leads.filter(function (l) { return l.batch === b.id && l.status === 'approved'; });
    if (!a.length) return '';
    return '<h3 class="s" style="margin:14px 0 4px">Already approved in this test (' + a.length + ') – sent by the hourly sync once Go, the campaign and the checks are done</h3>' + a.map(function (l) {
      var st = l.wmAdded ? 'in the Warmerly campaign' : (l.verify ? 'email ' + l.verify : 'address check pending');
      var hk = Number(l.batchHalf), slot = String(l.batchAngle || (hk > 4 ? hk % 10 : hk) || l.angle || 1), line = ((l.personalLines || {})[slot]) || l.personalLine || '';
      return '<div class="item"><div class="grow"><div class="t">' + esc(l.company) + ' <span class="s">· ' + esc(st) + '</span></div>' + selfNote(l) +
        (l.personalLineOn !== false && line ? '<div class="s" style="margin:4px 0">“' + esc(line) + '”</div>' : '') + linesNote(l) + '</div></div>';
    }).join('');
  }
  function lineRated(l) {
    var hk = Number(l.batchHalf), slot = String(l.batchAngle || (hk ? (hk > 4 ? hk % 10 : hk) : 0) || l.angle || 1), r = (l.lineReviews || {})[slot];
    var cur = String(((l.personalLines || {})[slot]) || l.personalLine || '').trim();
    return !!(r && r.verdict && String(r.line || '').trim() === cur);
  }

  // C1 (6 Dec): one personal line per angle; the box shows the line that will be sent (batch half's angle, else top angle)
  function selfNote(l) {          // C8: the batch email for this lead, rendered, failed the self-check
    var f = l.batch && l.selfCheck && l.selfCheck.fails;
    return f && f.length ? '<div class="s bad"><b>⚠ Email check failed – not imported until fixed:</b> ' + esc(f.join(' · ')) + '</div>' : '';
  }
  function linesNote(l) {
    var pl = l.personalLines || {}, ks = Object.keys(pl).filter(function (k) { return pl[k]; });
    if (!ks.length) return '';
    var slot = String((l.batchHalf ? angOf(l.batchHalf) : 0) || l.angle || 1), ed = l.personalLinesEdited || {};   // half key 11 → angle 1
    var fl = (l.lineFlags || {})[slot];
    var warn = fl ? '<div class="s bad"><b>⚠ Wording check (' + esc(l.wordLevel || '') + '):</b> ' + esc(fl.join(' · ')) + ' – this line is not used in a batch until you fix it.</div>' : '';
    if (l.personalLineOn === false) return warn + '<div class="s muted"><b>Personal line not sent</b> – this batch uses ' + esc(l.framework || '') + ' (personal line OFF). The line stays saved.</div>';
    return warn + '<div class="s muted">Personal line for angle ' + esc(slot) + (ed[slot] ? ' (your edit – kept)' : '') + (ks.length > 1 ? ' · lines written for angles ' + esc(ks.join(', ')) : '') + '</div>' + reviewRow(l, slot);
  }
  function reviewRow(l, slot) {     // D5: Good · Generic · Wrong on the line that will be sent
    if (!(l.personalLines || {})[slot]) return '';
    var r = (l.lineReviews || {})[slot], cur = String(l.personalLines[slot] || '').trim(), on = r && r.line === cur ? r.verdict : '';
    var b = function (v, label) { return '<button type="button" class="btn small ' + (on === v ? '' : 'ghost') + '" data-review="' + esc(l.id) + '" data-angle="' + esc(slot) + '" data-verdict="' + v + '">' + label + '</button>'; };
    return '<div class="row wrap s" style="gap:6px;margin:4px 0">Line: ' + b('good', '👍 Good') + b('generic', '😐 Generic') + b('wrong', '❌ Wrong') +
      ' <input data-review-note="' + esc(l.id) + '" placeholder="note (optional) – what is wrong" size="28">' +
      (on && on !== 'good' ? ' <b class="v-bad">not sent until rewritten – tonight\'s run redoes it, or edit it yourself</b>' : '') + '</div>';
  }
  // ---------- B1 batches + B3 Queue (6 Dec) ----------
  var approveFilter = null, queueOpen = null;
  // C2: frameworks per angle (System part one step 3); personal line ON only with BAB or Value-First
  var FW = { 1: ['PAS', 'Mix 1 (PAS + Value-First)', 'Mix 2 (PAS + Social Proof)', 'Mix 3 (PAS + Direct Question)'],
    2: ['BAB', 'Mix 7 (BAB + Value-First)', 'Mix 8 (BAB + Social Proof)', 'Mix 9 (BAB + Direct Question)'],
    3: ['Value-First', 'Mix 4 (AIDA + Value-First)'], 4: ['Social Proof / Direct Question', 'Mix 5 (AIDA + Social Proof)', 'Mix 6 (AIDA + Direct Question)'] };
  function lineOnFw(f) { return /^(BAB|Value-First)$|^Mix \d+ \(BAB\b/.test(String(f || '')); }   // same rule as lib/frameworks.mjs (19:55)
  function angOf(k) { var n = +k; return n > 4 ? n % 10 : n; }   // winner lane: a framework-round half key (e.g. 11) → its angle
  function hName(b, k) { var same = (b.angles || []).filter(function (x) { return angOf(x) === angOf(k); }).length > 1; return angOf(k) + (same ? ' (' + ((b.frameworks || {})[k] || '') + ')' : ''); }
  function fwOf(b, a) { return (b.frameworks || {})[a] || FW[angOf(a)][0]; }
  var NICHES = [['cosmetics & personal care', 'Cosmetics & personal care'], ['beverages', 'Beverages'], ['specialty food & snacks', 'Specialty food & snacks'], ['candles & home fragrance', 'Candles & home fragrance']];   // 12 Dec: four niches
  function nicheOpts() {   // 12 Dec: up to 4 niches from panel settings.niches
    var l = ((D.settings || {}).niches || []).filter(Boolean).slice(0, 4);
    return l.length ? l.map(function (n) { var m = NICHES.filter(function (x) { return x[0] === n; })[0]; return [n, m ? m[1] : n.charAt(0).toUpperCase() + n.slice(1)]; }) : NICHES;
  }
  // same-offer angle test (12 Dec): the setup of each angle that ends with the same offer as the other half
  var SAME_OFFER = { 1: { 1: 'Mix 1 (PAS + Value-First)', 2: 'Mix 7 (BAB + Value-First)', 3: 'Value-First' }, 4: { 1: 'Mix 2 (PAS + Social Proof)', 2: 'Mix 8 (BAB + Social Proof)', 4: 'Social Proof / Direct Question' } };
  function sameOffer(a, b) { for (var i = 0, ls = [1, 4]; i < ls.length; i++) { var t = SAME_OFFER[ls[i]]; if (t[a] && t[b]) return { lane: ls[i], f: t }; } return null; }
  function batches() { return ((D.settings || {}).batches || []); }
  function batchById(id) { return batches().filter(function (b) { return b.id === id; })[0]; }
  function batchLabel(b) { var nl = nicheOpts().concat(NICHES).filter(function (x) { return x[0] === b.niche; })[0]; return (b.lang === 'lv' ? 'LV · ' : '') + (nl ? nl[1] : b.niche) + ' · ' + b.cohort + (b.kind === 'winner' ? ' · winner lane' : '') + ' · angle ' + hName(b, b.angles[0]) + (b.angles.length > 1 ? ' vs ' + hName(b, b.angles[1]) : ' only'); }
  function isUnclear(l) { return l.status === 'on_hold' && /^(TYPE|NICHE) UNCLEAR/.test(l.scoreReasons || ''); }
  function angleCounts(niche, cohort) {
    var n = { 1: 0, 2: 0, 3: 0, 4: 0 };
    D.leads.forEach(function (l) { if (l.nicheGroup === niche && l.stage === cohort && l.angleScores && (l.status === 'found' || l.status === 'queued')) [1, 2, 3, 4].forEach(function (a) { if ((l.angleScores[a] || 0) >= 2) n[a]++; }); });
    return n;
  }
  var SENT_ST = ['contacted', 'followup1', 'followup2', 'replied', 'interested', 'brief_sent', 'qualified', 'won', 'lost', 'lost_brief', 'recontact', 'bad'];
  var LANE_NAME = { 1: '2 concepts in 48h', 2: '3-point mini-audit', 3: 'Before / after portfolio', 4: 'Concept piece + portfolio', 5: 'Direct question / no offer' };
  function laneP(b, a) {   // same rule as lib/lanes.mjs: a mix takes the offer of its second part
    var fw = (b.frameworks || {})[a] || '';
    if (fw === 'Social Proof / Direct Question') return (b.angle4Pick || {})[a] === 'dq' ? 5 : 4;
    if (/Direct Question/.test(fw)) return 5; if (/Value-First/.test(fw)) return 1; if (/Social Proof/.test(fw)) return 4; if (/\bBAB\b/.test(fw)) return 3; if (/\bPAS\b/.test(fw)) return 2; return null;
  }
  function halfLockedP(b, a) { return D.leads.some(function (l) { return l.batch === b.id && String(l.batchHalf) === String(a) && (SENT_ST.indexOf(l.status) >= 0 || l.wmAdded || l.exportedAt); }); }
  function tplFromInputs(b, a) {   // the edited template of one half, same shape as saved (options kept)
    var em = JSON.parse(JSON.stringify(((b.templates || {})[a] || {}).emails || []));
    document.querySelectorAll('[data-ed^="' + b.id + '|' + a + '|"]').forEach(function (inp) {
      var k = inp.dataset.ed.split('|'), ei = +k[2], oi = +k[3], f = k[4], e = em[ei], o = e.options && e.options.length ? e.options[oi] : e;
      o[f] = f === 'parts' ? inp.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean) : inp.value;
    });
    return { emails: em };
  }
  // 13 Dec (Rihards): "Preview for this lead" – the email exactly as one lead gets it, fields filled the same way the server fills them for Warmerly
  function previewFields(l) {
    var lv = /^LV/.test(String(l.campaign || '')) || l.country === 'LV', n = l.firstName && String(l.firstName).toLowerCase() !== 'there' ? l.firstName : '';
    return { greeting: lv ? (n ? 'Labdien, ' + n + '!' : 'Labdien!') : (n ? 'Hi ' + n + ',' : 'Hi,'),
      companyName: String(l.company || '').replace(/\s*\(.*?\)\s*/g, ' ').trim(), firstName: l.firstName || '',
      personal_line: l.personalLineOn === false ? '' : (l.personalLine || ''), proof_name: (l.proof && l.proof.name) || '',
      example_link: l.exampleCode ? 'https://swiftprimedesign.com/b/' + l.exampleCode : '(their own tracked link – made when they are imported)', website: l.website || '' };
  }
  function previewHtml(b, a, id) {
    var l = D.leads.find(function (x) { return x.id === id; }); if (!l) return '';
    var f = previewFields(l), em = tplFromInputs(b, a).emails || [];
    function fill(t) { return esc(String(t || '').replace(/\{\{\s*(\w+)\s*\}\}/g, function (m, k) { return '\u0000' + k + '\u0001'; })).replace(/\u0000(\w+)\u0001/g, function (m, k) {
      if (k === 'personal_line' && l.personalLineOn === false) return '';
      return f[k] ? '<mark title="{{' + k + '}}">' + esc(f[k]) + '</mark>' : '<b class="v-bad">{{' + k + '}} – empty for this lead!</b>'; }); }
    var out = em.map(function (e) {
      var o = e.options && e.options.length ? e.options[0] : e;
      return '<div style="margin:6px 0"><b>' + esc(e.step) + '</b>' + (o.subject ? ' – subject: ' + fill(o.subject) : '') + '<div style="white-space:pre-wrap;border-left:3px solid #ccc;padding-left:8px">' + fill(o.body).replace(/\n\n+/g, '\n\n') + '</div></div>';
    }).join('');
    return '<div class="s">' + out + '<span class="muted">Highlighted = filled in for ' + esc(l.company) + '. ' + (l.personalLineOn === false ? 'This framework sends no personal line. ' : '') + 'Your sign-off and footer come from the Warmerly campaign and are added below this text. Shows the text as it is in the boxes now (also unsaved edits).</span></div>';
  }
  // Lesson memory (7–8 Dec): notes and lesson cards that match this half, shown next to its email
  var SCOPES = ['general', 'angle', 'framework', 'offer', 'personal line', 'subject line', 'niche + new/running', 'not a message lesson'];
  function scopeSel(attr, cur) { return '<select ' + attr + '>' + SCOPES.map(function (k) { return '<option' + (k === cur ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select>'; }
  function rowLine(b, a) {        // 14 Dec: the follow-up row of this half and its target feelings (Rihards' 14-row table)
    var r = ((D.rows || {})[b.id] || {})[a], e = r && r.emotions;
    if (!e) return '';
    return '<div class="s muted">Row ' + esc(e.row) + ' (' + esc(r.row) + ') · feelings – subject: ' + esc(e.subject) + ' · email 1: ' + esc(e.body) + ' · follow-up 1: ' + esc(e.fu1) + ' · follow-up 2: ' + esc(e.fu2) + '</div>';
  }
  function retireBtn(x) {         // 14 Dec: switch a note / lesson off (kept) or back on
    return ' <button type="button" class="btn small ghost" data-note-retire="' + esc(x.id) + '" data-retired="' + (x.retired ? '1' : '') + '">' + (x.retired ? 'Switch on' : 'Switch off') + '</button>';
  }
  function lessonMatch(x, b, a) {
    var sc = x.scope; if (sc === 'general') return true; if (!sc || sc.none) return false;
    var fw = (b.frameworks || {})[a], want = { angle: a, framework: fw, lane: laneP(b, a), niche: b.niche, cohort: b.cohort, lang: b.lang || 'en' }, hit = false;
    for (var k in want) { if (sc[k] == null) continue; if (String(sc[k]) !== String(want[k])) return false; hit = true; }
    return hit;
  }
  function lessonsFor(b, a) {
    var st = D.settings || {}, all = [].concat(st.lessons || [], st.tplNotes || []).filter(function (x) { return x.batchId !== b.id && lessonMatch(x, b, a); });
    if (!all.length) return '';
    return '<details class="s" style="margin-top:6px"><summary>📝 ' + all.length + ' lesson(s) for this half</summary>' + all.slice(-20).reverse().map(function (x) {
      return '<div style="margin:4px 0">' + (x.result ? '<b>' + esc(x.batch + ' · angle ' + x.angle + ' · ' + (x.framework || '')) + '</b> – ' + esc(x.verdict) + '; ' + esc(x.diagnosis) + (x.notes && x.notes.length ? '<br>Your notes: ' + esc(x.notes.join(' · ')) : '') + (x.own ? '<br>Your lesson: ' + esc(x.own) : '')
        : 'Your note (' + esc(x.batch + ', angle ' + x.angle) + '): ' + esc(x.text)) + ' <span class="muted">[' + esc(x.scopeKind || '') + ']</span>' + (x.retired ? ' <b class="muted">– switched off, the Improver no longer sees it</b>' : '') + retireBtn(x) + '</div>';
    }).join('') + '</details>';
  }
  function lessonsList() {       // every lesson card, with your own line and the scope you can change
    var L = ((D.settings || {}).lessons || []).slice().reverse();
    if (!L.length) return '';
    return '<details style="margin-top:10px"><summary><b>Lessons</b> <span class="s muted">(' + L.length + ' – one card per closed batch half)</span></summary>' + L.map(function (x) {
      var r = x.result || {};
      return '<div class="s" style="border-top:1px solid #ddd;padding:6px 0"><b>' + esc(x.batch + ' · angle ' + x.angle + ' · ' + (x.framework || '') + ' · lane ' + (x.lane || '?') + ' · line ' + x.personalLine) + '</b><br>' +
        'Result: ' + r.sent + ' sent · ' + x.replyRate + '% replies · ' + r.interested + ' interested · ' + r.paid + ' paid' + (r.paidEur ? ' (€' + r.paidEur + ')' : '') + ' – <b>' + esc(x.verdict) + '</b><br>' +
        'Diagnosis: ' + esc(x.diagnosis) + (x.notes && x.notes.length ? '<br>Your edit notes: ' + esc(x.notes.join(' · ')) : '') +
        '<br>Applies to: ' + scopeSel('data-lesson-scope="' + esc(x.id) + '"', x.scopeKind) + ' <span class="muted">' + esc(x.scopeWhy || '') + '</span>' +
        '<br>Your lesson <input data-lesson-own="' + esc(x.id) + '" size="50" value="' + esc(x.own || '') + '" placeholder="what felt wrong · how it should feel · why"> <button type="button" class="btn small ghost" data-lesson-save="' + esc(x.id) + '">Save</button>' + (x.retired ? ' <b class="muted">switched off</b>' : '') + retireBtn(x) + '</div>';
    }).join('') + '</details>';
  }
  function renderBatches() {
    var bs = batches(), live = bs.filter(function (b) { return b.status !== 'closed'; });
    var html = live.length ? live.map(function (b) {
      function compareBlock(b) {  // D1: half A vs half B per email, every number clickable, tiered verdict
        if ((b.angles || []).length < 2) return '';   // 13 Dec: a one-angle test has no second half to compare (crashed the whole panel)
        var COLS = ['sent', 'answered', 'yes', 'no', 'later', 'stop', 'bounced'], ROWS = [['email1', 'Email 1'], ['fu1', 'Follow-up 1'], ['fu2', 'Follow-up 2'], ['total', 'Total (leads)']];
        var ms = b.angles.map(function (a) { return SPCompare.matrix(D.leads.filter(function (l) { return l.batch === b.id && String(l.batchHalf) === String(a); }), sentStep); });
        var tbl = b.angles.map(function (a, i) {
          return '<td style="vertical-align:top"><b>Angle ' + hName(b, a) + ' half</b><table><tr><th></th>' + COLS.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr>' +
            ROWS.map(function (r) { return '<tr><td>' + r[1] + '</td>' + COLS.map(function (c) { var n = ms[i][r[0]][c].length; return '<td>' + (n ? '<a href="#" data-cmp="' + esc(b.id) + '|' + a + '|' + r[0] + '|' + c + '">' + n + '</a>' : '0') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></td>';
        }).join('');
        var v = SPCompare.verdict(ms[0], ms[1], 'angle ' + b.angles[0], 'angle ' + b.angles[1]);
        return '<details style="margin-top:6px"><summary class="s">Compare the two halves</summary><table><tr>' + tbl + '</tr></table>' +
          '<p class="s ' + (v.tier === 'too-early' ? 'v-wait' : 'v-ok') + '"><b>' + esc(v.text) + '</b></p><p class="s muted">Replies, positive and stops = leads ÷ leads who got email 1. Total row counts each lead once.</p><div id="cmp-list-' + esc(b.id) + '"></div></details>';
      }
      function diagBlock(b) {      // D7: the weekly diagnosis per half – the Improver's input
        var d = b.diagnosis || {};
        var cols = b.angles.map(function (a) {
          var x = d[a]; if (!x) return '<td style="vertical-align:top"><b>Angle ' + hName(b, a) + ' half</b><p class="s muted">No diagnosis yet – it runs on Fridays.</p></td>';
          var em = x.emails ? '<table><tr><th>Email</th><th>sent</th><th>answered</th><th>yes</th><th>no</th><th>later</th><th>stop</th><th>reply %</th><th>yes %</th></tr>' + ['email1', 'fu1', 'fu2'].map(function (k) { var e = x.emails[k]; return '<tr' + (x.email === k ? ' style="font-weight:600"' : '') + '><td>' + k + '</td><td>' + e.sent + '</td><td>' + e.answered + '</td><td>' + e.yes + '</td><td>' + e.no + '</td><td>' + e.later + '</td><td>' + e.stop + '</td><td>' + (pct(e.answered, e.sent) || 0) + '%</td><td>' + (pct(e.yes, e.sent) || 0) + '%</td></tr>'; }).join('') + '</table>' : '';
          var ch = (x.checks || []).map(function (c) { var cls = c.status === 'fail' || (c.n === 1 && c.status === 'not-proven') ? 'v-bad' : c.status === 'pass' || c.status === 'pick' ? 'v-ok' : 'v-wait'; return '<li class="' + cls + '">' + c.n + ' ' + esc(c.name) + ': ' + esc(c.status) + (c.text ? ' – ' + esc(c.text) : '') + (x.stop === c.n ? ' ⟵ stop' : '') + '</li>'; }).join('');
          return '<td style="vertical-align:top"><b>Angle ' + hName(b, a) + ' half</b> <span class="s muted">' + esc(String(x.at).slice(0, 16).replace('T', ' ')) + (x.dataCheck ? ' · data check ' + (x.dataCheck.ok ? 'OK' : 'FAILED') : '') + '</span>' +
            (x.leak ? '<div class="s">Leak: ' + esc(x.leak.step) + ' ' + Math.round(x.leak.rate * 1000) / 10 + '% (target ' + Math.round(x.leak.target * 100) + '%)</div>' : '') +
            (ch ? '<ul class="s">' + ch + '</ul>' : '') + em + '<p class="s"><b>' + esc(x.conclusion) + '</b></p></td>';
        }).join('');
        return '<details style="margin-top:6px"><summary class="s">Weekly diagnosis (Improver input)</summary><table><tr>' + cols + '</tr></table></details>';
      }
      function tplBlock(b) {      // C9: both halves side by side – edit the text (until the half's first email is out), subject mode, campaign, Go
        var t = b.templates || {}, cols = b.angles.map(function (a) {
          var x = t[a], em = (x && x.emails) || [], locked = halfLockedP(b, a);
          var body = em.length ? em.map(function (e, ei) {
            var opts = e.options && e.options.length ? e.options : [e];
            return opts.map(function (o, oi) {
              var key = esc(b.id) + '|' + a + '|' + ei + '|' + oi, head = '<b>' + esc(e.step + (opts.length > 1 ? ' option ' + (oi + 1) : '')) + '</b>';
              if (locked) return '<div class="s">' + head + (o.subject ? ' – subject: ' + esc(o.subject) : '') + '<div style="white-space:pre-wrap">' + esc(o.body || '') + '</div></div>';
              return '<div class="s" style="margin-top:6px">' + head + (e.step === 'email1' || o.subject ? '<br>Subject <input data-ed="' + key + '|subject" value="' + esc(o.subject || '') + '" maxlength="60" size="28">' : '') +
                '<textarea data-ed="' + key + '|body" rows="5" style="width:100%">' + esc(o.body || '') + '</textarea>' +
                'Sentence labels <input data-ed="' + key + '|parts" value="' + esc((o.parts || []).join(', ')) + '" style="width:100%" title="one label per sentence, e.g. greeting, personal, BAB:before, intro, cta, sample">' + '</div>';
            }).join('');
          }).join('') : '<p class="s muted">Not written yet.</p>';
          var camp = (b.wmCampaign || {})[a];
          var ln = laneP(b, a);
          return '<td style="vertical-align:top;width:50%"><b>Angle ' + hName(b, a) + ' ' + ANGLE_NAME[angOf(a)] + '</b> <span class="s muted">· lane ' + (ln ? ln + ' ' + LANE_NAME[ln] : '?') + '</span>' + rowLine(b, a) + (locked ? ' <span class="s muted">🔒 sent – locked</span>' : '') + body +
            (em.length && !locked ? '<div class="s" style="margin-top:6px">Why I changed it (optional) <input data-note="' + esc(b.id) + '|' + a + '" size="34" placeholder="what felt wrong · how it should feel · why"> for ' + scopeSel('data-note-scope="' + esc(b.id) + '|' + a + '"', 'framework') + '</div><div><button type="button" class="btn small" data-tpl-save="' + esc(b.id) + '" data-angle="' + a + '">Save angle ' + a + ' text</button> <button type="button" class="btn small" data-tpl-redo="' + esc(b.id) + '" data-angle="' + a + '" title="the Improver rewrites it at its next run, following what you wrote in the box">↩ Send back to the Improver</button></div>' : '') +
            (em.length ? (function () { var hl = D.leads.filter(function (l) { return l.batch === b.id && String(l.batchHalf) === String(a); });
              return '<div class="s" style="margin-top:6px">Preview for this lead: <select data-preview="' + esc(b.id) + '|' + a + '"><option value="">choose a lead…</option>' + hl.map(function (l) { return '<option value="' + esc(l.id) + '">' + esc(l.company) + '</option>'; }).join('') + '</select>' + (hl.length ? '' : ' <span class="muted">(no leads in this half yet)</span>') + '<div data-preview-out="' + esc(b.id) + '|' + a + '"></div></div>'; })() : '') +
            lessonsFor(b, a) +
            '<div class="s">Warmerly campaign: ' + (camp ? esc(camp) : '<input data-camp-id="' + esc(b.id) + '" data-angle="' + a + '" placeholder="paste the campaign link" size="22"> <button type="button" class="btn small ghost" data-camp-save="' + esc(b.id) + '" data-angle="' + a + '">Save</button>') + '</div></td>';
        }).join('');
        var mode = (b.angles || []).length < 2 ? '' : '<select data-subject-mode="' + esc(b.id) + '"><option value="">subject mode…</option><option value="shared"' + (b.subjectMode === 'shared' ? ' selected' : '') + '>shared subject (tests the angle)</option><option value="per-angle"' + (b.subjectMode === 'per-angle' ? ' selected' : '') + '>subject per angle (tests angle + subject)</option></select>';
        var go = b.goAt ? '<span class="s">✓ Go ' + esc(String(b.goAt).slice(0, 16).replace('T', ' ')) + ' – testing ' + esc(b.tested || '') + '</span>' : '<button type="button" class="btn small" data-tpl-go="' + esc(b.id) + '">Go</button>';
        return '<details style="margin-top:6px"' + (b.goAt ? '' : ' open') + '><summary class="s">Emails of this batch (email 1 + follow-ups)</summary><table><tr>' + cols + '</tr></table><div class="row">' + mode + ' ' + go + '</div></details>';
      }
      function nextBlock(b) {        // Winner lane: champion keeps sending, the other half changes ONE part (suggestion + reason; you pick)
        var c = (D.challenge || {})[b.id]; if (!c) return '';
        if (c.invalid) return '<p class="s" style="margin-top:6px"><b>Next test: ' + esc(c.invalid) + '</b> (' + c.sent.join(' / ') + ' sent)</p>';
        if (!c.ready) return '<p class="s muted" style="margin-top:6px">Next test: suggested once ' + (c.sent.length > 1 ? 'both halves have' : 'the angle has') + ' 100 sent (' + c.sent.join(' / ') + ').</p>';
        var sg = c.suggestion || {}, key = esc(b.id);
        var chAng = sg.angle || angOf(c.champion), fwList = FW[chAng] || [];
        return '<details class="s" style="margin-top:6px" open><summary><b>Next test (winner lane)</b></summary>' +
          (c.note ? '<span class="muted">Result: ' + esc(c.note) + '</span><br>' : '') + (c.runnerUp != null ? '<span class="muted">Runner-up kept: angle ' + esc(angOf(c.runnerUp)) + ' (comes back if no setup of the winner works)</span><br>' : '') +
          (c.noWinner ? '<b class="v-bad">🧭 ' + esc(c.noWinner) + '</b><br>' : '') + 'Champion (keeps sending): <select data-win-champ="' + key + '">' + b.angles.map(function (a) { return '<option value="' + a + '"' + (String(a) === String(c.champion) ? ' selected' : '') + '>angle ' + hName(b, a) + ' · ' + esc(fwOf(b, a)) + '</option>'; }).join('') + '</select><br>' +
          (sg.type ? 'Suggested challenger (' + esc(sg.type) + ' round): <b>angle ' + sg.angle + ' · ' + esc(sg.framework || '') + (sg.pick ? ' (' + esc(sg.pick) + ')' : '') + '</b><br><span class="muted">Why: ' + esc(sg.reason) + '</span><br>'
            : '<span class="muted">' + esc(sg.reason || 'no suggestion') + '</span><br>') +
          'Challenger: angle <select data-win-angle="' + key + '">' + [1, 2, 3, 4].map(function (a) { return '<option' + (a === chAng ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select> ' +
          'framework <select data-win-fw="' + key + '">' + fwList.map(function (f) { return '<option' + (f === sg.framework ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select> ' +
          'angle-4 offer <select data-win-pick="' + key + '"><option value="sp"' + (sg.pick !== 'dq' ? ' selected' : '') + '>Social Proof</option><option value="dq"' + (sg.pick === 'dq' ? ' selected' : '') + '>Direct Question</option></select> ' +
          '<label class="inline"><input type="checkbox" data-win-share="' + key + '"> this is the losing new/running side – cap it at 20% of daily sends</label><br>' +
          '<button type="button" class="btn small" data-win-open="' + key + '">Close this batch and open the winner lane</button></details>';
      }
      function bounceNote(b, a) {   // D2: list bounces ÷ sends, check 0 (computed hourly by the server)
        var c = b.check0 && b.check0[a]; if (!c) return '<br><span class="s muted">Bounces: not counted yet (next hourly run)</span>';
        var pc = Math.round(c.rate * 1000) / 10, st = c.status === 'fail' ? '<b class="v-bad">check 0 FAILED – fix the list, not the email' + (c.worstSource ? ' (worst source: ' + esc(c.worstSource) + ')' : '') + '</b>' : c.status === 'pass' ? '<span class="v-ok">check 0 OK</span>' : '<span class="v-wait">check 0 from 30 sent (' + c.sends + '/30)</span>';
        var extra = [c.sending ? c.sending + ' bounce(s) with a VALID address – our sending, see check 1' : '', c.unchecked ? c.unchecked + ' not re-checked yet' : '',
          Object.keys(c.byVerify || {}).length ? 'by Verify label: ' + Object.keys(c.byVerify).map(function (k) { return k + ' ' + c.byVerify[k]; }).join(', ') : ''].filter(Boolean).join(' · ');
        return '<br><span class="s">Bounces: ' + c.list + ' list / ' + c.sends + ' sent (' + pc + '%) · ' + st + '</span>' + (extra ? '<br><span class="s muted">' + esc(extra) + '</span>' : '');
      }
      function delivNote(b, a) {   // D3: check 1 (deliverability), computed hourly by the server
        var c = b.check1 && b.check1[a]; if (!c) return '';
        var st = c.status === 'fail' ? '<b class="v-bad">check 1 FAILED – ' + esc(c.fails.join('; ')) + ' – fix the sending, not the email</b>' : c.status === 'pass' ? '<span class="v-ok">check 1 OK</span>' : '<span class="v-wait">check 1 not proven</span>';
        return '<br><span class="s">' + st + (c.note ? ' · ' + esc(c.note) : '') + '</span>' + (c.warns && c.warns.length ? '<br><span class="s muted">DNS warnings (no fail): ' + esc(c.warns.join(' · ')) + '</span>' : '');
      }
      function reviewNote(b, a) {   // D5: check 4 from Rihards' line reviews
        var c = b.check4 && b.check4[a]; if (!c || !c.reviewed) return '<br><span class="s muted">Line reviews: none yet</span>';
        var st = c.status === 'fail' ? '<b class="v-bad">check 4 FAILED – fix the line writing</b>' : c.status === 'pass' ? '<span class="v-ok">check 4 OK</span>' : '<span class="v-wait">check 4 from 10 reviews (' + c.reviewed + '/10)</span>';
        return '<br><span class="s">Line reviews: ' + c.good + ' good · ' + c.generic + ' generic · ' + c.wrong + ' wrong (' + Math.round(c.rate * 100) + '% bad) · ' + st + '</span>';
      }
      function reasonNote(b, a) {   // D6: check 5 – wrong leads or wrong email, from the reasons people gave
        var c = b.check5 && b.check5[a]; if (!c || !c.answered) return '<br><span class="s muted">Reply reasons: none yet</span>';
        var cls = c.status === 'fail' ? 'v-bad' : c.status === 'pass' ? 'v-ok' : 'v-wait';
        return '<br><span class="s">Reply reasons (' + ((c.byKind || {}).no || 0) + ' no · ' + ((c.byKind || {}).later || 0) + ' later · ' + ((c.byKind || {}).stop || 0) + ' stop): ' + c.wrongLeads + ' wrong lead · ' + c.wrongEmail + ' wrong email · ' + c.neutral + ' neutral · <span class="' + cls + '">check 5: ' + esc(c.text) + '</span></span>';
      }
      function tplNote(b, a) {   // C8: template-level fails block Go for this half
        var sc = b.selfCheck && b.selfCheck[a], t = (sc && sc.tplFails) || [], lf = (sc && sc.leadFails) || {};
        var lk = Object.keys(lf), tp = ((b.templates || {})[a] || {}).redo;
        return (t.length ? '<br><span class="s bad">⚠ Email check: ' + esc(t.join(' · ')) + ' – Go blocked</span>' : '') +
          (lk.length ? '<br><span class="s bad">⚠ ' + lk.length + ' lead(s) fail their own check: ' + esc(lk.map(function (c) { return c + ' – ' + lf[c].join(', '); }).join(' · ')) + ' – Go blocked</span>' : '') +
          (tp ? '<br><span class="s v-wait">↩ Sent back to the Improver: ' + esc(tp.note) + ' – it rewrites at its next run</span>' : '');
      }
      var rows = b.angles.map(function (a) {
        var mine = D.leads.filter(function (l) { return l.batch === b.id && String(l.batchHalf) === String(a); });
        var wait = mine.filter(function (l) { return l.status === 'found'; }).length, appr = mine.filter(function (l) { return l.status !== 'found' && l.status !== 'rejected'; }).length;
        var sent = mine.filter(function (l) { return reached(l, 'sent'); }).length, rep = mine.filter(function (l) { return reached(l, 'replied'); }).length;
        return '<tr><td>Angle ' + hName(b, a) + ' ' + ANGLE_NAME[angOf(a)] + '<br><span class="s muted">' + esc(fwOf(b, a)) + ' · personal line ' + (lineOnFw(fwOf(b, a)) ? 'ON' : 'OFF') + '</span>' + bounceNote(b, a) + delivNote(b, a) + reviewNote(b, a) + reasonNote(b, a) + tplNote(b, a) + '</td><td>' + wait + '</td><td>' + appr + '</td><td>' + sent + '</td><td>' + rep + (sent ? ' <span class="muted">(' + pct(rep, sent) + '%)</span>' : '') + '</td><td>' + appr + ' / ' + b.size + '</td></tr>';
      }).join('');
      var waiting = D.leads.filter(function (l) { return l.batch === b.id && l.status === 'found'; }).length;
      return '<div class="item" style="display:block"><div class="t"><button type="button" class="btn small light" data-batch-show="' + esc(b.id) + '">' + esc(batchLabel(b)) + ' – ' + waiting + ' to approve</button> <span class="s">' + (b.status === 'paused' ? '⏸ paused' : '▶ open') + ' since ' + esc(String(b.openedAt).slice(0, 10)) + (b.offerNote ? ' · ' + esc(b.offerNote) : '') + (b.goAt ? ' · judged on ' + (b.opensTracked && (D.settings || {}).opensReady && b.angles.length > 1 && angOf(b.angles[0]) !== angOf(b.angles[1]) ? 'opens' : (b.angles.length > 1 && angOf(b.angles[0]) !== angOf(b.angles[1]) ? 'replies in %' : 'positive replies')) : '') + '</span> ' +
        '<button type="button" class="btn small ghost" data-batch-set="' + esc(b.id) + '" data-to="' + (b.status === 'paused' ? 'open' : 'paused') + '">' + (b.status === 'paused' ? 'Resume' : 'Pause') + '</button> <button type="button" class="btn small ghost" data-batch-set="' + esc(b.id) + '" data-to="closed">Close</button></div>' +
        '<table><tr><th>Half</th><th>To approve</th><th>Approved</th><th>Sent</th><th>Replies</th><th>Progress</th></tr>' + rows + '</table>' + compareBlock(b) + diagBlock(b) + tplBlock(b) + nextBlock(b) + '</div>';
    }).join('') : '<p class="empty">No batch open – new leads go to “Leads to approve” as before. Open a batch when the Improver\'s email for it is ready.</p>';
    // Queue summary, grouped by reason; click to see the leads
    var q = D.leads.filter(function (l) { return l.status === 'queued' || isUnclear(l); }), by = {};
    q.forEach(function (l) { var r = isUnclear(l) ? 'Type / niche unclear – your decision' : (l.queueReason || 'waiting'); (by[r] = by[r] || []).push(l); });
    var qh = '<h3 style="font-size:13px;margin:12px 0 6px">Queue (' + q.length + ') <span class="s muted">– waits max 90 days, then “Re-contact later”</span></h3>' + (q.length ? Object.keys(by).map(function (r) {
      return '<div><button type="button" class="btn small ghost" data-queue-show="' + esc(r) + '">' + esc(r) + ' – ' + by[r].length + '</button>' + (queueOpen === r ? '<div class="list">' + by[r].map(function (l) {
        return '<div class="item"><div class="grow"><div class="t">' + esc(l.company || l.email) + ' <span class="s">· ' + esc([l.nicheGroup, l.stage, l.angle ? 'angle ' + l.angle : ''].filter(Boolean).join(' · ')) + '</span></div><div class="s">' + angleLine(l) + (l.queuedAt ? 'In Queue since ' + esc(String(l.queuedAt).slice(0, 10)) : '') + (l.recheckAt ? ' · re-check ' + esc(String(l.recheckAt).slice(0, 10)) : '') + '</div></div><button type="button" class="btn small" data-open="' + esc(l.id) + '">Open</button></div>';
      }).join('') + '</div>' : '') + '</div>';
    }).join('') : '<p class="empty">Queue is empty.</p>');
    // open a new batch: the two angles with the most leads are suggested
    var nf = nicheOpts()[0][0], cf = 'running', cnt = angleCounts(nf, cf);
    var form = '<h3 style="font-size:13px;margin:12px 0 6px">Open a batch</h3><form id="batch-form" class="row wrap">' +
      '<label>Niche <select name="niche">' + nicheOpts().map(function (n) { return '<option value="' + esc(n[0]) + '">' + n[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>Language <select name="lang"><option value="en">English</option><option value="lv">Latvian</option></select></label>' +
      '<label>Cohort <select name="cohort"><option value="running">running</option><option value="new">new</option></select></label>' +
      '<label>Angle <select name="a1">' + [1, 2, 3, 4].map(function (a) { return '<option value="' + a + '">' + a + ' ' + ANGLE_NAME[a] + '</option>'; }).join('') + '</select></label>' +
      '<label>vs angle <select name="a2"><option value="">– none (one angle only)</option>' + [1, 2, 3, 4].map(function (a) { return '<option value="' + a + '">' + a + ' ' + ANGLE_NAME[a] + '</option>'; }).join('') + '</select></label>' +
      '<label>Framework A <select name="f1"></select></label><label>Framework B <select name="f2"></select></label>' +
      '<label>Angle 4 move <select name="a4"><option value="sp">Social Proof (concept piece + portfolio)</option><option value="dq">Direct Question (no offer)</option></select></label>' +
      '<label>Leads per half <input name="size" type="number" min="10" max="2000" value="380" style="width:80px"></label>' +
      '<button type="submit" class="btn small">Open batch</button></form><p class="s muted" id="batch-suggest"></p>';
    var rd = D.ready || [];   // 13 Dec: groups whose leads already make a test – one click to open
    var readyHtml = '<h3 style="font-size:13px;margin:4px 0 6px">Ready to open</h3>' + (rd.length ? '<div class="list">' + rd.map(function (g, i) {
      return '<div class="item" id="ready-' + i + '"><div class="t">🟢 ' + esc(g.label) + '<br><span class="s muted">' + esc(g.note) + ' · framework ' + esc(g.angles.map(function (a) { return (g.frameworks || {})[a] || ''; }).join(' / ')) + '</span></div> <button type="button" class="btn small" data-ready-open="' + i + '">Open</button></div>';
    }).join('') + '</div>' : '<p class="s muted">No group has 10+ leads on an angle yet – you get a push when one does.</p>');
    $('#batches-box').innerHTML = readyHtml + html + qh + form + lessonsList();
    suggestInForm();
  }
  function suggestInForm() {
    var f = $('#batch-form'); if (!f) return;
    var n = angleCounts(f.niche.value, f.cohort.value);
    // 12 Dec: top 2 VALID angles (10+ leads with 2+ points); only 1 valid → it runs alone
    var pick = [1, 2, 3, 4].filter(function (a) { return n[a] >= 10; }).sort(function (a, b) { return n[b] - n[a] || a - b; }).slice(0, 2).sort();
    if (pick.length) { f.a1.value = pick[0]; f.a2.value = pick[1] || ''; }
    fillFw();
    var so = pick.length === 2 ? sameOffer(pick[0], pick[1]) : null;
    $('#batch-suggest').textContent = 'Leads with 2+ points per angle (' + f.cohort.value + '): ' + [1, 2, 3, 4].map(function (a) { return a + ' ' + ANGLE_NAME[a] + ': ' + n[a]; }).join(' · ') +
      (pick.length === 2 ? ' → suggested: angle ' + pick[0] + ' vs ' + pick[1] + (so ? ' with the same offer (' + LANE_NAME[so.lane] + ')' : ' (angles 3 and 4 share no offer)') : pick.length === 1 ? ' → only angle ' + pick[0] + ' has 10+ leads – it runs alone' : ' → no angle has 10+ leads with facts yet') + '. You can change it.';
  }
  function fillFw() {
    var f = $('#batch-form'); if (!f) return;
    var so = f.a2.value ? sameOffer(+f.a1.value, +f.a2.value) : null;
    [['a1', 'f1'], ['a2', 'f2']].forEach(function (p) { var a = +f[p[0]].value; if (!a) { f[p[1]].innerHTML = ''; return; } f[p[1]].innerHTML = FW[a].map(function (x) { return '<option' + (so && so.f[a] === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); });
  }
  document.addEventListener('change', function (e) {
    if (e.target.dataset && e.target.dataset.fuFilter) { if (e.target.dataset.fuFilter === 'half') fuHalf = e.target.value; else fuCohort = e.target.value; renderFollowups(); return; }
    if (!e.target.form || e.target.form.id !== 'batch-form') return;
    if (e.target.name === 'niche' || e.target.name === 'cohort') suggestInForm();
    if (e.target.name === 'a1' || e.target.name === 'a2') fillFw();
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'batch-form') return;
    e.preventDefault(); var f = e.target;
    if (f.a1.value === f.a2.value) { toast('Pick two different angles'); return; }
    var fws = {}; fws[f.a1.value] = f.f1.value; if (f.a2.value) fws[f.a2.value] = f.f2.value;
    act([{ type: 'batchOpen', niche: f.niche.value, lang: f.lang.value, angle4Pick: f.a4.value, cohort: f.cohort.value, angles: f.a2.value ? [+f.a1.value, +f.a2.value] : [+f.a1.value], frameworks: fws, size: +f.size.value }], 'Batch opened – fitting leads moved to “Leads to approve”');
  });
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.dataset.noteRetire) { var on = !!t.dataset.retired; act([{ type: 'noteRetire', id: t.dataset.noteRetire, retired: !on }], on ? 'Switched on – the Improver uses it again' : 'Switched off – the Improver no longer sees it'); }
    if (t.dataset.batchShow) { approveFilter = t.dataset.batchShow; renderApprove(); var s = $('#approve'); if (s) s.scrollIntoView({ behavior: 'smooth' }); }
    if (t.dataset.approveAll) { approveFilter = null; renderApprove(); }
    if (t.dataset.queueShow) { queueOpen = queueOpen === t.dataset.queueShow ? null : t.dataset.queueShow; renderBatches(); }
    if (t.dataset.cmp) {
      e.preventDefault();
      var c = t.dataset.cmp.split('|'), bc = batches().find(function (x) { return x.id === c[0]; });
      var mm = SPCompare.matrix(D.leads.filter(function (l) { return l.batch === c[0] && String(l.batchHalf) === c[1]; }), sentStep), ids = mm[c[2]][c[3]];
      var box = document.getElementById('cmp-list-' + c[0]);
      if (box && bc) box.innerHTML = '<p class="s"><b>Angle ' + esc(c[1]) + ' half · ' + esc(c[2]) + ' · ' + esc(c[3]) + ' (' + ids.length + ')</b></p><ul class="s">' +
        D.leads.filter(function (l) { return ids.indexOf(l.id) >= 0; }).map(function (l) { return '<li>' + esc(l.company || l.email) + ' – ' + esc(l.status) + ' · stage ' + esc(SPCompare.cohortOf(l)) + '</li>'; }).join('') + '</ul>';
    }
    if (t.dataset.review) { var nt = document.querySelector('[data-review-note="' + t.dataset.review + '"]'); act([{ type: 'lineReview', id: t.dataset.review, angle: +t.dataset.angle, verdict: t.dataset.verdict, note: nt ? nt.value.trim() : '' }], t.dataset.verdict === 'good' ? 'Marked good' : 'Marked ' + t.dataset.verdict + ' – blocked until rewritten'); }
    if (t.dataset.tplRedo) { var rk = t.dataset.tplRedo + '|' + t.dataset.angle, rIn = document.querySelector('[data-note="' + rk + '"]'), rSc = document.querySelector('[data-note-scope="' + rk + '"]');
      if (!rIn || !rIn.value.trim()) { rIn && rIn.focus(); toast('Write in the box what the Improver should change, then press Send back'); return; }
      act([{ type: 'tplRedo', id: t.dataset.tplRedo, angle: +t.dataset.angle, note: rIn.value, scopeKind: rSc ? rSc.value : '' }], 'Sent back – the Improver rewrites it at its next run (09:41 · 13:41 · 16:41)'); }
    if (t.dataset.tplSave) { var bb = batches().find(function (x) { return x.id === t.dataset.tplSave; }); if (bb) { var nk = bb.id + '|' + t.dataset.angle, nIn = document.querySelector('[data-note="' + nk + '"]'), nSc = document.querySelector('[data-note-scope="' + nk + '"]');
      act([{ type: 'tplSave', id: bb.id, angle: +t.dataset.angle, template: tplFromInputs(bb, +t.dataset.angle), by: 'Rihards', note: nIn ? nIn.value : '', scopeKind: nSc ? nSc.value : '' }], 'Saved – checked again; press Go when it is clean'); } }
    if (t.dataset.winOpen) { var wid = t.dataset.winOpen, q = function (n) { return document.querySelector('[data-' + n + '="' + wid + '"]'); };
      act([{ type: 'winnerOpen', fromId: wid, champion: +q('win-champ').value, challenger: { angle: +q('win-angle').value, framework: q('win-fw').value, pick: q('win-fw').value === 'Social Proof / Direct Question' ? q('win-pick').value : null }, share: q('win-share').checked ? 0.2 : null }], 'Batch closed (lesson cards made) – winner lane opened'); }
    if (t.dataset.lessonSave) { var li = t.dataset.lessonSave, own = document.querySelector('[data-lesson-own="' + li + '"]'), sc = document.querySelector('[data-lesson-scope="' + li + '"]');
      act([{ type: 'lessonEdit', id: li, own: own ? own.value : '', scopeKind: sc ? sc.value : '' }], 'Lesson saved'); }
    if (t.dataset.tplGo) { var m = document.querySelector('[data-subject-mode="' + t.dataset.tplGo + '"]'); act([{ type: 'tplGo', id: t.dataset.tplGo, subjectMode: m && m.value }], 'Go – the batch emails are locked in'); }
    if (t.dataset.campSave) { var inp = document.querySelector('[data-camp-id="' + t.dataset.campSave + '"][data-angle="' + t.dataset.angle + '"]'); if (inp && inp.value.trim()) act([{ type: 'batchCampaign', id: t.dataset.campSave, angle: +t.dataset.angle, campaignId: inp.value.trim() }], 'Campaign saved'); }
    if (t.dataset.batchSet) {
      if (t.dataset.to === 'closed' && !confirm('Close this batch? It takes no more leads; leads not yet approved go back to the Queue. Leads already sent finish their emails.')) return;
      act([{ type: 'batchSet', id: t.dataset.batchSet, status: t.dataset.to }], t.dataset.to === 'closed' ? 'Batch closed' : 'Saved');
    }
  });

  var COLS = [['found', 'approved'], ['contacted', 'followup1', 'followup2'], ['replied', 'interested', 'brief_sent'], ['qualified'], ['concept_sent', 'revision'], ['won', 'delivered'], ['lost_no', 'lost_silent', 'lost_brief', 'lost_ghost', 'lost_price', 'lost_concept', 'bad_lead', 'dnc'], ['recontact'], ['on_hold', 'queued']];
  var COLN = ['Found / approved', 'Contacted', 'Interested', 'Brief in', 'Concept', 'Won', 'Lost', 'Re-contact later', 'On hold – risky'];
  var showArchive = false;
  document.addEventListener('click', function (e) { if (e.target.id === 'toggle-archive') { showArchive = !showArchive; e.target.textContent = showArchive ? 'Hide Lost + Re-contact' : 'Show Lost + Re-contact'; renderPipe(); } });
  function renderPipe() {
    var ARCH = [6, 7];
    $('#pipe').style.gridTemplateColumns = 'repeat(' + (showArchive ? 9 : 7) + ',minmax(150px,1fr))';
    $('#pipe').innerHTML = COLS.map(function (c, i) {
      if (!showArchive && ARCH.indexOf(i) >= 0) return '';
      var ls = D.leads.filter(function (l) { return c.indexOf(l.status) >= 0; }).sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
      return '<div class="col"><h3><span>' + COLN[i] + '</span><span>' + ls.length + '</span></h3>' + ls.slice(0, 12).map(function (l) {
        return '<button type="button" class="lead' + (i === 6 ? ' lost' : '') + '" data-open="' + esc(l.id) + '">' + esc(l.company || l.email) + '<small>' + esc(STATUS[l.status] || l.status) + (l.score ? ' · score ' + esc(l.score) : '') + '</small></button>';
      }).join('') + (ls.length > 12 ? '<p class="empty">+' + (ls.length - 12) + ' more</p>' : '') + '</div>';
    }).join('');
  }

  function renderWeb() {
    var cf = D.cloudflare || {}, rows = cf.rows || [];
    var visits = rows.reduce(function (a, r) { return a + (r.visits || 0); }, 0);
    var pages = {}; rows.forEach(function (r) { pages[r.path] = (pages[r.path] || 0) + r.views; });
    var refs = {}; rows.forEach(function (r) { if (r.ref) refs[r.ref] = (refs[r.ref] || 0) + r.visits; });
    var clicks = {}; Object.keys(D.clicks || {}).forEach(function (d) { if (since(d) <= 30) Object.keys(D.clicks[d]).forEach(function (k) { var e = k.split('|')[0]; clicks[e] = (clicks[e] || 0) + D.clicks[d][k]; }); });
    var briefClicks = (clicks['brief-labels'] || 0) + (clicks['brief-logo'] || 0);
    var briefsIn = D.leads.filter(function (l) { return l.source === 'Website' && reached(l, 'qualified'); }).length;
    var top = function (o, n) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).slice(0, n).map(function (k) { return [k, o[k], String(o[k])]; }); };
    var c = D.clarity && D.clarity.metrics;
    $('#web').innerHTML = (cf.error ? '<p class="empty">Cloudflare: ' + esc(cf.error) + '</p>' : '') +
      '<div class="kpis"><div class="kpi"><b>' + visits + '</b><span>Visits</span></div><div class="kpi"><b>' + briefClicks + '</b><span>Brief button clicks</span></div><div class="kpi"><b>' + briefsIn + '</b><span>Briefs from website</span></div></div>' +
      '<h3 style="font-size:13px" class="muted">Pages (views)</h3>' + bars(top(pages, 6)) +
      '<h3 style="font-size:13px" class="muted">Coming from</h3>' + bars(top(refs, 5)) +
      '<h3 style="font-size:13px" class="muted">Button clicks</h3>' + bars(top(clicks, 8)) +
      (c ? '<p class="s muted">Clarity (last 3 days): ' + esc(clarityLine(c)) + '</p>' : (D.clarity && D.clarity.error ? '<p class="empty">Clarity: ' + esc(D.clarity.error) + '</p>' : ''));
  }
  function clarityLine(m) {
    try {
      var get = function (name) { var x = m.find(function (i) { return i.metricName === name; }); return x && x.information && x.information[0]; };
      var t = get('Traffic'), sd = get('ScrollDepth'), rc = get('RageClickCount');
      return [t ? (t.totalSessionCount || 0) + ' sessions' : '', sd ? 'avg scroll ' + Math.round(sd.averageScrollDepth || 0) + '%' : '', rc ? (rc.subTotal || 0) + ' rage clicks' : ''].filter(Boolean).join(' · ');
    } catch (e) { return 'data received'; }
  }

  function renderMoney() {
    var m = new Date().toISOString().slice(0, 7);
    var won = D.leads.filter(function (l) { return l.status === 'won' || l.status === 'delivered' || l.paidAt; });
    var paidMonth = won.filter(function (l) { return (l.paidAt || lastAt(l, 'won') || '').slice(0, 7) === m; }).reduce(function (a, l) { return a + (Number(l.value) || 0); }, 0);
    var open = D.leads.filter(function (l) { return ['qualified', 'concept_sent', 'revision'].indexOf(l.status) >= 0; });
    $('#money-box').innerHTML = '<div class="kpis"><div class="kpi"><b>€' + paidMonth + '</b><span>Paid this month</span></div><div class="kpi"><b>' + won.length + '</b><span>Clients all time</span></div><div class="kpi"><b>' + open.length + '</b><span>Open concepts</span></div></div>' +
      (won.length ? '<table><tr><th>Client</th><th>Status</th><th>Their budget</th><th>Quoted €</th><th>Paid €</th></tr>' + won.map(function (l) { return '<tr><td>' + esc(l.company) + '</td><td>' + esc(STATUS[l.status]) + '</td><td>' + esc(budgetOf(l) || '–') + '</td><td>' + esc(l.priceQuoted || '–') + '</td><td>' + esc(l.value || '') + '</td></tr>'; }).join('') + '</table>' : '<p class="empty">No paid projects yet. Mark a lead “Won – paid” and enter the € amount.</p>') +
      (function () { var q = D.leads.filter(function (l) { return l.priceQuoted && ['won', 'delivered'].indexOf(l.status) < 0; }); return q.length ? '<h3 style="font-size:13px;margin:12px 0 6px">Quoted, not won (yet)</h3><table><tr><th>Lead</th><th>Status</th><th>Their budget</th><th>Quoted €</th></tr>' + q.map(function (l) { return '<tr><td>' + esc(l.company || l.email) + '</td><td>' + esc(STATUS[l.status]) + '</td><td>' + esc(budgetOf(l) || '–') + '</td><td>' + esc(l.priceQuoted) + '</td></tr>'; }).join('') + '</table>' : ''; })();
  }

  function renderHealth() {
    var S = D.wmSnapshot, ep = (D.settings || {}).emergencyPaused, al = D.alerts || [];
    var ok = function (v) { return v === 'pass' || v === true ? '✅' : (v === 'warn' ? '⚠️' : (v == null ? '–' : '❌')); };
    var h = '';
    if (ep && (ep.ids || []).length) {
      h += '<div class="item" style="background:#fde8e8;border-radius:8px;padding:10px;margin-bottom:10px"><div class="grow"><div class="t">⛔ Campaigns stopped (' + esc(ep.by || '') + ', ' + esc((ep.at || '').slice(0, 16).replace('T', ' ')) + ')</div><div class="s">' + esc(ep.reason || '') + '</div></div><button class="btn small" id="wm-resume">Resume</button></div>';
    }
    var recent = al.filter(function (x) { return Date.now() - new Date(x.at).getTime() < 3 * 864e5; }).slice(0, 6);
    if (recent.length) h += '<div class="list" style="margin-bottom:10px">' + recent.map(function (x) { return '<div class="item"><span class="mono muted">' + esc(x.at.slice(5, 16).replace('T', ' ')) + '</span><div class="grow"><div class="t">' + (x.level === 'stop' ? '⛔ ' : '⚠️ ') + esc(x.text) + '</div></div></div>'; }).join('') + '</div>';
    if (!S) { $('#health').innerHTML = h + '<p class="empty">Warmerly data not loaded yet – first hourly check pending.</p>'; bindHealth(); return; }
    var m = S.mailbox || {}, d = S.dns || {}, pl = (S.placement && S.placement.summary) || {};
    h += '<table><tr><th>Check</th><th>Now</th></tr>' +
      '<tr><td>Website / domain</td><td>' + (S.site && S.site.ok ? '✅ answering' : '❌ not answering') + '</td></tr>' +
      '<tr><td>Mailbox ' + esc(m.email || '') + '</td><td>' + (m.needsReconnect ? '❌ needs reconnect' : '✅ connected') + ' · ' + esc(m.status || '?') + ' · health ' + esc(m.lastHealthScore != null ? m.lastHealthScore : '–') + '/100 · failed sends ' + esc(m.consecutiveFailures || 0) + '</td></tr>' +
      '<tr><td>SPF · DKIM · DMARC · MX</td><td>' + ok(d.spf) + ' ' + ok(d.dkim) + ' ' + ok(d.dmarc) + ' ' + ok(d.mx) + '</td></tr>' +
      '<tr><td>Inbox placement (spam test)</td><td>' + (pl.latestScore != null ? esc(pl.latestScore) + ' · ' + esc(pl.latestStatus || '') + (pl.latestDegraded ? ' (limited test – few test inboxes)' : '') + (pl.latestScore != null && pl.latestScore < 80 ? ' ⚠️ low' : '') : 'no test yet') + '</td></tr>' +
      '<tr><td>Checked</td><td>' + esc((S.at || '').slice(0, 16).replace('T', ' ')) + ' UTC' + ((S.errors || []).length ? ' · ⚠️ ' + esc(S.errors.length) + ' read error(s)' : '') + '</td></tr></table>';
    h += '<table style="margin-top:10px"><tr><th>Campaign</th><th>Status</th><th>Limit/day</th><th>Queued</th><th>In progress</th><th>Sent</th><th>Replied</th><th>Bounced</th></tr>' +
      Object.keys(S.campaigns || {}).map(function (id) { var c = S.campaigns[id], st = c.stats || {}, L = st.leads || {}, E = st.emails || {}, se = c.settings || {};
        return '<tr><td>' + esc(c.name) + '</td><td>' + esc(se.status || '?') + '</td><td>' + esc(se.dailyLimit != null ? se.dailyLimit : '–') + '</td><td>' + (L.queued || 0) + '</td><td>' + (L.active || 0) + '</td><td>' + (E.sent || 0) + '</td><td>' + (E.replied || 0) + '</td><td>' + (E.bounced || 0) + '</td></tr>'; }).join('') + '</table>';
    h += '<div class="row" style="margin-top:10px;gap:8px"><button class="btn small" id="wm-refresh">Check now</button>' + (ep && (ep.ids || []).length ? '' : '<button class="btn small" id="wm-stop">⛔ Stop all campaigns</button>') + '</div>';
    $('#health').innerHTML = h;
    bindHealth();
  }
  function bindHealth() {
    var r = $('#wm-resume'), s = $('#wm-stop'), f = $('#wm-refresh');
    if (r) r.onclick = function () { if (confirm('Resume the campaigns the emergency stop paused?')) act([{ type: 'emergencyResume' }], 'Campaigns resumed'); };
    if (s) s.onclick = function () { var why = prompt('Why stop all campaigns?'); if (why) act([{ type: 'emergencyPause', reason: why }], 'All campaigns stopped'); };
    if (f) f.onclick = function () { f.disabled = true; act([{ type: 'wmRefresh' }], 'Checked'); };
  }

  function renderChanges() {
    var sel = document.querySelector('#change-form select');   // the manual form was removed 8 Dec – history only
    if (sel && !sel.options.length) sel.innerHTML = STEPS.slice(1).map(function (s) { return '<option>' + esc(s.label) + '</option>'; }).join('') + '<option>Targeting</option><option>Other</option>';
    $('#change-list').innerHTML = D.changelog.length ? D.changelog.slice(0, 20).map(function (c) {
      return '<div class="item"><span class="mono muted">' + esc(c.at.slice(0, 10)) + '</span><div class="grow"><div class="t">' + esc(c.text) + '</div><div class="s">' + esc(c.step) + '</div></div></div>';
    }).join('') : '<p class="empty">No changes logged yet.</p>';
  }




  // ---------- workers + request board (2 Jan 2027) ----------
  function renderWorkers() {
    var B = D.board || { waiting: [], open: [], workers: [] };
    var lbl = { running: 'running', exists: 'exists', 'new': 'not built yet' };
    $('#workers-count').textContent = B.waiting.length ? B.waiting.length + ' waiting for you' : 'nothing waiting';
    $('#workers-waiting').innerHTML = B.waiting.length ? B.waiting.map(function (c) {
      return '<div class="item"><span class="mono muted">' + esc(c.at.slice(5, 16).replace('T', ' ')) + '</span><div class="grow"><div class="t">' + esc(c.what) + '</div>' +
        '<div class="s">from ' + esc(c.from) + (c.note ? ' · ' + esc(c.note) : '') + (c.by ? ' · needed by ' + esc(c.by) : '') + '</div>' +
        '<div class="row" style="margin-top:6px"><input class="grow" data-board-answer="' + esc(c.id) + '" maxlength="2000" placeholder="Your answer (optional)" aria-label="Your answer">' +
        '<button type="button" class="btn small" data-board-ok="' + esc(c.id) + '">Approve</button><button type="button" class="btn ghost small" data-board-no="' + esc(c.id) + '">Reject</button></div></div></div>';
    }).join('') : '<p class="empty">Nothing waiting for you.</p>';
    var R = (B.recent || []).filter(function (c) { return c.answer; });
    $('#workers-recent').innerHTML = R.length ? R.map(function (c) {
      return '<div class="item"><span class="mono muted">' + esc((c.answeredAt || c.at).slice(5, 16).replace('T', ' ')) + '</span><div class="grow"><div class="s">' + esc(c.from) + ' asked ' + esc(c.to) + ': ' + esc(c.what.slice(0, 160)) + '</div><div class="t">' + esc(c.answeredBy || c.to) + ': ' + esc(c.answer) + '</div></div>' + (c.status === 'rejected' ? '<span class="mono v-bad">rejected</span>' : '') + '</div>';
    }).join('') : '<p class="empty">No answers yet.</p>';
    $('#workers-open').innerHTML = B.open.length ? B.open.map(function (c) {
      return '<div class="item"><span class="mono muted">' + esc(c.kind) + '</span><div class="grow"><div class="t">' + esc(c.what) + '</div><div class="s">' + esc(c.from) + ' → ' + esc(c.to) + ' · ' + esc(c.at.slice(0, 16).replace('T', ' ')) + '</div></div></div>';
    }).join('') : '<p class="empty">No open requests.</p>';
    var money = function (v) { return '$' + (Math.round((v || 0) * 100) / 100).toFixed(2); };
    var sel = document.querySelector('#task-form select[name="to"]');   // 2 Jan 2027: send a task straight to one worker
    if (sel && sel.options.length < 2) B.workers.forEach(function (w) { if (w.name !== 'Dispatcher') { var o = document.createElement('option'); o.value = w.name; o.textContent = w.name; sel.appendChild(o); } });
    $('#workers-list').innerHTML = B.workers.map(function (w) {
      var use = [];
      if (w.runs30) use.push(w.runs30 + ' runs in 30 days');
      if (w.usdMonth || w.usd30) use.push(money(w.usdMonth) + ' this month');
      if (w.lastRun) use.push('last run ' + w.lastRun.slice(0, 16).replace('T', ' ') + (w.lastOk === false ? ' (failed)' : ''));
      var sw = w.status === 'exists' ? '' : '<button type="button" class="btn ' + (w.off ? '' : 'ghost ') + 'small" data-worker-switch="' + esc(w.name) + '" data-on="' + (w.off ? '1' : '') + '" aria-pressed="' + (!w.off) + '">' + (w.off ? 'Switch on' : 'Switch off') + '</button>';
      return '<div class="item"><span class="mono ' + (w.off ? 'v-bad' : 'muted') + '">' + (w.off ? 'OFF' : esc(lbl[w.status] || w.status)) + '</span><div class="grow"><div class="t">' + esc(w.name) + ' – ' + esc(w.job) + '</div><div class="s">' + esc(w.runs) + (use.length ? ' · ' + esc(use.join(' · ')) : '') + (w.lastActivity ? ' · last on the board ' + esc(w.lastActivity.slice(0, 16).replace('T', ' ')) : '') + '</div></div>' + sw + '</div>';
    }).join('');
    var cost = B.workers.reduce(function (t, w) { return t + (w.usdMonth || 0); }, 0);
    $('#workers-cost').textContent = 'API spend this month (doorbell + images): ' + money(cost) + '. Scheduled workers run on your Claude plan – their runs are counted, they have no separate bill.';
  }
  document.addEventListener('click', function (e) {
    var t = e.target, id = t.dataset && (t.dataset.boardOk || t.dataset.boardNo);
    if (!id) return;
    var inp = document.querySelector('[data-board-answer="' + id + '"]');
    var ans = inp ? inp.value.trim() : '';
    var no = !!t.dataset.boardNo;
    act([{ type: 'boardAnswer', cardId: id, answer: ans || (no ? 'Rejected' : 'Approved'), reject: no }], no ? 'Rejected – the worker will not go ahead' : 'Approved – the worker continues');
  });
  document.addEventListener('click', function (e) {
    var t = e.target, n = t.dataset && t.dataset.workerSwitch;
    if (!n) return;
    var on = !!t.dataset.on;
    act([{ type: 'workerSwitch', name: n, on: on }], n + (on ? ' switched on' : ' switched off – it stops at the start of its next run'));
  });
  $('#task-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, what = f.what.value.trim();
    if (!what) return;
    var to = f.to ? f.to.value : '';
    act([to ? { type: 'boardTask', what: what, to: to } : { type: 'boardTask', what: what }], to ? 'Task sent straight to ' + to + ' – it picks it up on its next run' : 'Task sent – the Dispatcher picks it up');
    f.reset();
  });

  // ---------- texts & prices: the one copy (2 Jan 2027) ----------
  function renderTexts() {
    var T = D.texts || {};
    $('#texts-list').innerHTML = Object.keys(T).map(function (k) {
      var t = T[k];
      var ta = function (lang) { return '<label class="s" style="display:block;margin-top:6px">' + lang.toUpperCase() + '<textarea rows="4" style="width:100%" data-text-' + lang + '="' + esc(k) + '">' + esc(t[lang] || '') + '</textarea></label>'; };
      return '<details class="item" style="display:block"><summary><b>' + esc(t.label || k) + '</b> <span class="s muted">' + esc(k) + ' · ' + esc(t.source || '') + (t.updatedAt ? ' · changed ' + esc(t.updatedAt.slice(0, 10)) : '') + '</span></summary>' +
        (t.note ? '<p class="s muted">' + esc(t.note) + '</p>' : '') + ta('en') + ta('lv') +
        '<button type="button" class="btn small" style="margin-top:8px" data-text-save="' + esc(k) + '">Save</button></details>';
    }).join('') || '<p class="empty">No texts yet.</p>';
  }
  document.addEventListener('click', function (e) {
    var k = e.target.dataset && e.target.dataset.textSave;
    if (!k) return;
    var en = document.querySelector('[data-text-en="' + k + '"]'), lv = document.querySelector('[data-text-lv="' + k + '"]');
    act([{ type: 'textSave', key: k, en: en ? en.value : undefined, lv: lv ? lv.value : undefined }], 'Saved – every worker uses it from its next run');
  });

  $('#text-add').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    if (!f.en.value.trim() && !f.lv.value.trim()) { toast('Write the EN or LV text first'); return; }
    act([{ type: 'textSave', key: f.key.value.trim(), label: f.label.value.trim(), en: f.en.value, lv: f.lv.value, note: f.note.value }], 'Added – every worker can read it now');
    f.reset();
  });

  // ---------- export to Warmerly ----------
  function exportGroup(l) {
    var c = String(l.campaign || 'Other').replace(/\s*\(not in Warmerly yet\)\s*/i, '').trim();
    if (/^LV/i.test(c) && !l.firstName) return 'LV – bez vārda';
    return c;
  }
  function renderExport() {
    var g = {};
    D.leads.filter(function (l) { return l.status === 'approved' && l.email; }).forEach(function (l) {
      var k = exportGroup(l); g[k] = g[k] || { n: 0, all: 0 }; g[k].all++; if (!l.exportedAt) g[k].n++;
    });
    var keys = Object.keys(g).sort(function (a, b) { return g[b].n - g[a].n; });
    $('#export-list').innerHTML = keys.length ? keys.map(function (k) {
      var q = encodeURIComponent(k);
      return '<div class="item"><div class="grow"><div class="t">' + esc(k) + '</div><div class="s">' + g[k].n + ' new approved · ' + g[k].all + ' approved in total · best score first</div></div>' +
        (g[k].n ? '<a class="btn light small" href="/api/export?campaign=' + q + '" data-export>Download new (' + g[k].n + ')</a>' : '<span class="s muted">nothing new</span>') +
        '<a class="btn small" href="/api/export?campaign=' + q + '&all=1" data-export>All again</a></div>';
    }).join('') : '<p class="empty">No approved leads yet.</p>';
  }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-export]')) setTimeout(load, 2500); });

  // ---------- lead runs ----------
  function renderRuns() {
    var r = D.runs || [];
    var fiN = (D.finderInbox || []).length;
    var fiAll = D.finderInbox || [], cnt = function (st) { return fiAll.filter(function (x) { return x.site && x.site.status === st; }).length; };
    var fiRead = cnt('ok') + cnt('nophotos'), fiBad = cnt('unreachable'), fiTodo = fiN - fiRead - fiBad;
    var fiLine = '<p class="s" style="margin:0 0 8px">Warmerly lead finder: <b>' + fiN + '</b> waiting · <b>' + fiRead + '</b> websites read' + (cnt('nophotos') ? ' (' + cnt('nophotos') + ' without product photos)' : '') + ' · ' + fiBad + ' not reachable · ' + fiTodo + ' still to read. The server reads each website (text + up to 4 product photos); the 04:37 nightly run looks at them, scores the labels and writes the personal line (or drops it).</p>';
    var pv = D.pvd, pvR = (pv && pv.results) || {}, pvOther = pv ? pv.tried - (pvR['no-email'] || 0) - (pvR.added || 0) - (pvR['waiting-list'] || 0) : 0;
    var pvdLine = pv ? '<p class="s" style="margin:0 0 8px"><b>PVD (Latvian producers):</b> ' + (pv.poolSize ? pv.poolSize + ' producers (file from ' + String(pv.poolAt).slice(0, 10) + ')' : '<b>no PVD file yet</b> – press “PVD file” at the top') + ' · ' + pv.tried + ' searched · ' + pv.leads + ' became leads · ' + ((pvR['waiting-list'] || 0)) + ' waiting for their website to be read · ' + (pvR['no-email'] || 0) + ' no email · ' + Math.max(0, pvOther) + ' other</p>' : '';
    var sp = D.supply || { rows: [] };
    var spLine = sp.rows.length ? '<p class="s" style="margin:8px 0 4px"><b>Where leads get lost – last ' + sp.days + ' days</b> (checked = added + dropped by the nightly run; later = dropped afterwards by the address check)</p><table><tr><th>Source</th><th>Checked</th><th>Added</th><th>Dropped by the run (top reasons)</th><th>Dropped later</th><th>Usable</th></tr>' + sp.rows.map(function (x) {
      var pct = x.checked ? ' (' + Math.round(x.usable / x.checked * 100) + '%)' : '';
      return '<tr><td>' + esc(x.source) + '</td><td>' + (x.splitKnown ? x.checked : x.added + ' + ?') + '</td><td>' + x.added + '</td><td>' + esc(x.dropped + (x.top.length ? ' – ' + x.top.join(', ') : '') + (x.splitKnown ? '' : ' (older runs have no split per source)')) + '</td><td>' + x.droppedLater + '</td><td>' + x.usable + (x.splitKnown ? pct : '') + '</td></tr>';
    }).join('') + '</table>' : '';
    var fq = (D.settings && D.settings.finderFocus) || '';
    var focusLine = '<p class="s" style="margin:4px 0 8px">Lead finder looks for: <select id="finder-focus"><option value=""' + (fq ? '' : ' selected') + '>all niches (alternating)</option>' + nicheOpts().map(function (x) { return '<option value="' + esc(x[0]) + '"' + (fq === x[0] ? ' selected' : '') + '>' + esc(x[1]) + ' only</option>'; }).join('') + '</select></p>';
    $('#runs-list').innerHTML = pvdLine + fiLine + focusLine + spLine + (r.length ? '<table><tr><th>When</th><th>New</th><th>By source</th><th>Dropped</th><th>Apify</th><th>Problems</th></tr>' + r.slice(0, 20).map(function (x) {
      var src = x.sources ? Object.keys(x.sources).map(function (k) { return k + ' ' + x.sources[k]; }).join(', ') : '';
      var dr = x.dropped != null ? x.dropped + (x.droppedReasons ? ' (' + Object.keys(x.droppedReasons).map(function (k) { return k + ' ' + x.droppedReasons[k]; }).join(', ') + ')' : '') : '';
      return '<tr><td>' + esc(x.at.slice(0, 16).replace('T', ' ')) + (x.trigger ? ' · ' + esc(x.trigger) : '') + '</td><td>' + esc(x.added != null ? x.added : '') + '</td><td>' + esc(src) + '</td><td>' + esc(dr) + '</td><td>' + esc(x.apifyUsd != null ? '$' + x.apifyUsd : '') + '</td><td>' + esc((x.errors || []).join('; ')) + '</td></tr>';
    }).join('') + '</table>' : '<p class="empty">No runs logged yet. Each nightly run (04:37) and each “Start lead search now” adds a line here.</p>');
    var b = $('#start-run'); if (b) b.title = D.canStartRun ? 'Starts a lead search in the cloud (10–30 min)' : 'Opens the lead search in Claude – click Run now there';
  }
  document.addEventListener('change', function (e) {
    if (!e.target.dataset || !e.target.dataset.winAngle) return;
    var f = document.querySelector('[data-win-fw="' + e.target.dataset.winAngle + '"]'); if (f) f.innerHTML = (FW[+e.target.value] || []).map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('');
  });
  document.addEventListener('change', function (e) {
    if (e.target.id !== 'finder-focus') return;
    api('POST', { actions: [{ type: 'settings', settings: { finderFocus: e.target.value } }] }).then(load).then(function () { toast('Lead finder: ' + (e.target.value || 'both niches')); });
  });
  var RUN_PAGE = 'https://claude.ai/scheduled-task/trig_018koRbeRqAwB8RWuD2jXqKG';
  // 23 Dec: monthly PVD file upload (UR-CSV.ZIP from the PVD page)
  $('#pvd-file').addEventListener('click', function () { $('#pvd-input').click(); });
  $('#pvd-input').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    toast('Reading the PVD file…');
    f.arrayBuffer().then(function (buf) {
      var bytes = new Uint8Array(buf), bin = '';
      for (var i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
      return api('POST', { actions: [{ type: 'pvdUpload', zip: btoa(bin) }] });
    }).then(function (r) {
      var p = r && r.push && r.push.pvd;
      toast(p ? 'PVD file saved – ' + p.producers + ' producers' : 'PVD file not saved: ' + ((r && r.error) || 'unknown error'));
      e.target.value = '';
    }).catch(function (err) { toast('PVD file not saved: ' + err.message); e.target.value = ''; });
  });
  $('#start-run').addEventListener('click', function () {
    if (!D.canStartRun) { window.open(RUN_PAGE, '_blank'); toast('Click “Run now” on the page that opened'); return; }
    if (!confirm('Start a lead search now? It runs in the cloud and takes 10–30 minutes. New leads appear in “Leads to approve”.')) return;
    fetch('/api/run', { method: 'POST', credentials: 'same-origin' }).then(function (r) { return r.json(); })
      .then(function (j) { toast(j.ok ? 'Lead search started – check back in 10–30 min' : (j.error || 'Could not start')); });
  });


  // ---------- briefs funnel ----------
  function renderBriefs() {
    var sent = D.leads.filter(function (l) { return (l.briefLinks || []).length; });
    var opened = sent.filter(function (l) { return l.briefClicks; });
    var filled = D.leads.filter(function (l) { return l.briefFilledAt; });
    var rows = sent.concat(filled.filter(function (l) { return sent.indexOf(l) < 0; })).sort(function (a, b) {
      return String(b.briefFilledAt || b.briefClickedAt || '').localeCompare(String(a.briefFilledAt || a.briefClickedAt || ''));
    });
    var un = D.briefsUnmatched || [];
    $('#briefs-box').innerHTML = '<div class="kpis"><div class="kpi"><b>' + sent.length + '</b><span>Links sent</span></div><div class="kpi"><b>' + opened.length + '</b><span>Opened</span></div><div class="kpi"><b>' + filled.length + '</b><span>Filled ✓</span></div></div>' +
      (rows.length ? '<div class="list">' + rows.slice(0, 30).map(function (l) {
        var st = l.briefFilledAt ? 'Filled ✓ ' + String(l.briefFilledAt).slice(0, 10) : l.briefClicks ? 'Opened ' + l.briefClicks + '× · not filled' : 'Not opened';
        return '<div class="item" data-open="' + esc(l.id) + '"><div class="grow"><div class="t">' + esc(l.company || l.email) + '</div><div class="s">' + esc(st) + '</div></div></div>';
      }).join('') + '</div>' : '<p class="empty">No brief links sent yet. Open a lead → Brief link → copy it into your reply.</p>') +
      (un.length ? '<p class="s">Briefs from emails not in the panel: ' + un.slice(0, 10).map(function (x) { return esc(x.email) + ' (' + esc(String(x.at).slice(0, 10)) + ')'; }).join(', ') + '</p>' : '');
  }

  // ---------- run days ----------
  var DAYN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function renderDays() {
    var on = (D.settings && D.settings.runDays) || [0, 1, 2, 3, 4, 5, 6];
    $('#run-days').innerHTML = '<span class="s">Nightly search (04:37) on:</span>' + [1, 2, 3, 4, 5, 6, 0].map(function (d) {
      return '<label class="s" style="margin-left:8px"><input type="checkbox" data-day="' + d + '"' + (on.indexOf(d) >= 0 ? ' checked' : '') + '> ' + DAYN[d] + '</label>';
    }).join('') + '<button type="button" class="btn small light" id="save-days" style="margin-left:10px">Save days</button>';
  }
  document.addEventListener('click', function (e) {
    if (e.target.id === 'save-days') {
      var days = Array.prototype.map.call(document.querySelectorAll('[data-day]:checked'), function (x) { return Number(x.dataset.day); });
      api('POST', { actions: [{ type: 'settings', settings: { runDays: days } }] }).then(load).then(function () { toast(days.length ? 'Run days saved' : 'Saved – nightly search is OFF'); });
    }
  });

  // ---------- brief links ----------
  var FORMS = [['labels-en', 'Labels EN'], ['labels-lv', 'Labels LV'], ['logo-en', 'Logo EN'], ['logo-lv', 'Logo LV']];
  function briefBox(l) {
    var links = (l.briefLinks || []).slice().reverse();
    return '<div class="brief"><h3 style="font-size:13px;margin:12px 0 6px">Brief link (tracked)</h3>' +
      '<div class="row wrap">' + FORMS.map(function (f) { return '<button type="button" class="btn small" data-mklink="' + esc(l.id) + '" data-form="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      (links.length ? links.map(function (x) { var u = location.origin + '/b/' + x.code; return '<div class="row" style="margin-top:6px"><input readonly value="' + esc(u) + '" style="flex:1"><button type="button" class="btn small light" data-copy="' + esc(u) + '">Copy</button></div>'; }).join('') : '<p class="s muted">Make a link, copy it into your reply. Clicks show here.</p>') +
      '<p class="s">' + (l.briefFilledAt ? '<b>Brief filled ✓ ' + esc(String(l.briefFilledAt).slice(0, 16).replace('T', ' ')) + '</b> · ' : '') + (l.briefClicks ? 'Opened ' + l.briefClicks + '× · last ' + esc(String(l.briefClickedAt || '').slice(0, 16).replace('T', ' ')) : 'Not opened yet') + '</p></div>';
  }
  var KIND = { yes: '👍 yes', go: '🎉 go', brief: '📋 brief', changes: '✏️ changes', reason: 'reason', no: '👎 no', later: '⏸ later', stop: '✋ stop', unclear: 'unclear' };
  var AFTER = { email1: 'First email', fu1: 'Follow-up 1', fu2: 'Follow-up 2', after: 'After all 3', noq: '"Why no?" question', brief: 'Brief link email', brief_r1: 'Brief reminder 1', brief_r2: 'Brief reminder 2', concept: 'Concept email', concept_fu1: 'Concept follow-up 1', concept_fu2: 'Concept follow-up 2', concept_fu3: 'Concept follow-up 3', later: '"Later" check-in', other: 'Other email' };
  function repliesBox(l) {
    var r = (l.replies || []).slice().reverse();
    if (!r.length) return '';
    return '<div class="brief"><h3 style="font-size:13px;margin:12px 0 6px">What they wrote</h3>' + r.map(function (x) {
      return '<div style="margin:6px 0"><div class="s muted">' + esc(String(x.at || '').slice(0, 10)) + ' · ' + esc(KIND[x.kind] || x.kind || '') + ' · after ' + esc(AFTER[x.after] || x.after || '?') + '</div>' +
        (x.quote ? '<div style="white-space:pre-wrap;border-left:2px solid #555;padding-left:8px">' + esc(x.quote) + '</div>' : '<div class="s muted">(no words saved – reply came before 29 Nov)</div>') + '</div>';
    }).join('') + '</div>';
  }
  function answersBox(l) {
    var a = l.briefAnswers || {}, ks = Object.keys(a);
    if (!ks.length) return l.briefFilledAt ? '<p class="s muted">Brief filled – answers not saved (filled before 28 Nov or by email).</p>' : '';
    var sp = speedOf(l);
    return '<div class="brief"><h3 style="font-size:13px;margin:12px 0 6px">Brief answers</h3><table>' + ks.map(function (q) { return '<tr><td class="s muted" style="width:40%">' + esc(q) + '</td><td>' + esc(a[q] || '–') + '</td></tr>'; }).join('') + '</table>' +
      '<p class="s muted">Speed: yes → brief link ' + fmtH(sp.yesToBrief) + ' · brief → concepts ' + fmtH(sp.briefToConcept) + '</p></div>';
  }
  function exampleLine(l) {
    return l.exampleCode ? '<p class="s">Example link (follow-up 1): ' + (l.exampleClicks ? '<b>opened ' + l.exampleClicks + '×</b> · first ' + esc(String(l.exampleClickedAt || '').slice(0, 10)) : 'not opened') + '</p>' : '';
  }
  function conceptBox(l) {
    var links = (l.conceptLinks || []).slice().reverse();
    return '<div class="brief"><h3 style="font-size:13px;margin:12px 0 6px">Concept link (tracked)</h3>' +
      '<div class="row"><input id="concept-url" placeholder="Paste your concept link (https://…)" style="flex:1"><button type="button" class="btn small" data-mkconcept="' + esc(l.id) + '">Make link</button></div>' +
      links.map(function (x) { var u = location.origin + '/b/' + x.code; return '<div class="row" style="margin-top:6px"><input readonly value="' + esc(u) + '" style="flex:1"><button type="button" class="btn small light" data-copy="' + esc(u) + '">Copy</button></div>'; }).join('') +
      '<p class="s">' + (l.conceptClicks ? 'Concept opened ' + l.conceptClicks + '× · last ' + esc(String(l.conceptClickedAt || '').slice(0, 16).replace('T', ' ')) : (links.length ? 'Concept not opened yet' : 'Paste the concept page / Drive / Canva link, then copy the short link into your email.')) + '</p></div>';
  }
  document.addEventListener('click', function (e) {
    var k = e.target.closest('[data-mkconcept]');
    if (k) {
      var cid = k.dataset.mkconcept, url = ($('#concept-url').value || '').trim();
      if (!/^https:\/\//.test(url)) { toast('Paste a link that starts with https://'); return; }
      api('POST', { actions: [{ type: 'conceptLink', id: cid, url: url }] }).then(function () { return load(); }).then(function () { $('#lead-dialog').close(); openLead(cid); toast('Concept link made'); });
      return;
    }
    var c = e.target.closest('[data-copy]');
    if (c) { navigator.clipboard.writeText(c.dataset.copy).then(function () { toast('Link copied'); }); return; }
    var m = e.target.closest('[data-mklink]');
    if (m) {
      var id = m.dataset.mklink;
      api('POST', { actions: [{ type: 'briefLink', id: id, form: m.dataset.form }] }).then(function () { return load(); }).then(function () { $('#lead-dialog').close(); openLead(id); toast('Brief link made'); });
    }
  });

  // ---------- lead dialog ----------
  function openLead(id) {
    var l = D.leads.find(function (x) { return x.id === id; }); if (!l) return;
    var dlg = $('#lead-dialog');
    dlg.innerHTML = '<form method="dialog" id="lead-form"><h2>' + esc(l.company || l.email) + '</h2>' +
      '<p class="s muted">' + esc([l.firstName, l.email, l.country, l.niche, l.campaign].filter(Boolean).join(' · ')) + '</p>' +
      '<label>Status<select name="status">' + Object.keys(STATUS).map(function (k) { return '<option value="' + k + '"' + (k === l.status ? ' selected' : '') + '>' + STATUS[k] + '</option>'; }).join('') + '</select></label>' +
      '<label>Reason (for lost)<select name="reason"><option value="">–</option>' + REASONS.map(function (r) { return '<option value="' + r[0] + '"' + (r[0] === l.reason ? ' selected' : '') + '>' + r[1] + ' → ' + r[2] + '</option>'; }).join('') + '</select></label>' +
      '<div class="row"><label style="flex:1">Lead score<select name="score">' + ['', 1, 2, 3].map(function (s) { return '<option' + (String(s) === String(l.score || '') ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
      '<label style="flex:1">Price quoted €<input name="priceQuoted" inputmode="numeric" value="' + esc(l.priceQuoted || '') + '"></label>' +
      '<label style="flex:1">Paid € (when won)<input name="value" inputmode="numeric" value="' + esc(l.value || '') + '"></label></div>' +
      '<label>Notes<textarea name="notes">' + esc(l.notes || '') + '</textarea></label>' +
      repliesBox(l) + answersBox(l) + briefBox(l) + conceptBox(l) + exampleLine(l) + '<div class="hist">' + (l.history || []).slice().reverse().map(function (h) { return esc(h.at.slice(0, 16).replace('T', ' ')) + ' · ' + esc(STATUS[h.s] || h.s) + (h.note ? ' – ' + esc(h.note) : '') + (h.by ? ' (' + esc(h.by) + ')' : ''); }).join('<br>') + '</div>' +
      '<div class="row"><button class="btn primary" value="save">Save</button><button class="btn" value="cancel">Close</button></div></form>';
    dlg.showModal();
    dlg.querySelector('#lead-form').addEventListener('submit', function (e) {
      if (e.submitter && e.submitter.value !== 'save') return;
      var f = e.target, a = [];
      if (f.status.value !== l.status || f.reason.value !== (l.reason || '')) a.push({ type: 'status', id: l.id, status: f.status.value, reason: f.reason.value || undefined, value: f.value.value || undefined });
      if (f.reason.value !== (l.reason || '')) a.push({ type: 'field', id: l.id, field: 'reason', value: f.reason.value });
      if (String(f.score.value) !== String(l.score || '')) a.push({ type: 'field', id: l.id, field: 'score', value: f.score.value ? Number(f.score.value) : null });
      if (f.value.value !== String(l.value || '')) a.push({ type: 'field', id: l.id, field: 'value', value: f.value.value ? Number(f.value.value) : null });
      if (f.priceQuoted.value !== String(l.priceQuoted || '')) a.push({ type: 'field', id: l.id, field: 'priceQuoted', value: f.priceQuoted.value ? Number(f.priceQuoted.value) : null });
      if (f.notes.value !== (l.notes || '')) a.push({ type: 'field', id: l.id, field: 'notes', value: f.notes.value });
      if (f.status.value === 'won' && !l.paidAt) a.push({ type: 'field', id: l.id, field: 'paidAt', value: new Date().toISOString() });
      if (a.length) act(a);
    });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-open],[data-approve],[data-reject]'); if (!b) return;
    if (b.dataset.open) return openLead(b.dataset.open);
    var id = b.dataset.approve || b.dataset.reject;
    var line = document.querySelector('[data-line="' + id + '"]');
    var a = [];
    var cur = (D.leads.filter(function (x) { return x.id === id; })[0] || {}).personalLine || '';
    if (line && line.value.trim() !== cur.trim()) a.push({ type: 'field', id: id, field: 'personalLine', value: line.value });   // only a real edit is saved (and kept)
    a.push({ type: 'status', id: id, status: b.dataset.approve ? 'approved' : 'rejected' });
    act(a, b.dataset.approve ? 'Approved' : 'Rejected');
  });

  $('#add-lead').addEventListener('click', function () {
    var company = prompt('Company name'); if (!company) return;
    var email = prompt('Email (optional)') || '';
    act([{ type: 'upsertLead', lead: { company: company, email: email, source: 'Manual', status: 'approved' } }], 'Lead added');
  });

  load();
})();
