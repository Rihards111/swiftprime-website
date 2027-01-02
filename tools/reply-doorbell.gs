/**
 * Swiftprime reply doorbell  (3 Dec 2026; 18 Dec: reads only new mail since the last run – fixes the daily Gmail limit)
 * Runs every 10 minutes in Rihards' work Google account. It never sends, labels, archives or deletes email.
 *
 * 1. Finds the newest message from each panel lead in the last 2 days (bounces skipped).
 * 2. Skips it if the panel has already handled it (lastReplyId) or someone else has claimed it.
 * 3. Asks Claude (model from the panel rules, default Sonnet 5.5) to sort it with Rihards' rulebook.
 * 4. Sends the result to the panel. The panel checks it, saves it, queues the "why no?" draft when needed
 *    and pushes the ntfy notification.
 * 5. If anything fails, it releases the reply (you get one ntfy warning) and the evening check sorts it.
 *
 * Script properties (Project Settings → Script properties), set by Rihards:
 *   PANEL_KEY       – the panel API key
 *   CLAUDE_API_KEY  – key from platform.claude.com
 * Optional: MODEL  – overrides the model set in the panel
 */

var PANELS = ['https://swiftprimedesign.com/api/data?src=task', 'https://swiftprime-design.netlify.app/api/data?src=task'];
var MAX_PER_RUN = 6;

function checkReplies() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    if (!key_('PANEL_KEY') || !key_('CLAUDE_API_KEY')) throw new Error('PANEL_KEY or CLAUDE_API_KEY missing in Script properties');
    var data = panelGet_('&doorbell=1');
    if (!data.rules || data.rules.enabled === false || !data.rules.classifier) return;   // switched off in the panel

    var byEmail = {};
    data.leads.forEach(function (l) { byEmail[String(l.email).toLowerCase()] = l; });

    // 18 Dec 2026: only mail that arrived since the last run (+30 min overlap), not the whole last 2 days.
    // The old 2-day re-read used up Google's daily Gmail allowance by ~16:00, so every run after that failed.
    var props = PropertiesService.getScriptProperties(), startedAt = Math.floor(Date.now() / 1000);
    var since = Number(props.getProperty('LAST_CHECK') || 0) || (startedAt - 2 * 86400);
    since = Math.max(since - 1800, startedAt - 2 * 86400);
    var threads = GmailApp.search('after:' + since + ' -in:sent -in:chats -in:spam -in:trash -from:mailer-daemon -from:postmaster', 0, 50);
    var newest = {};
    var all = threads.length ? GmailApp.getMessagesForThreads(threads) : [];   // one call for all threads
    all.forEach(function (msgs, i) {
      msgs.forEach(function (m) {
        if (m.getDate().getTime() / 1000 < since) return;                     // older message in an active thread
        var from = addr_(m.getFrom());
        if (!byEmail[from]) return;                                            // not a lead: no more calls on it
        if (m.isInTrash() || /delivery status notification|undeliverable|mail delivery (failed|subsystem)/i.test(m.getSubject())) return;
        if (!newest[from] || m.getDate() > newest[from].msg.getDate()) newest[from] = { msg: m, thread: threads[i] };
      });
    });

    var done = 0;
    for (var email in newest) {
      if (done >= MAX_PER_RUN) break;
      var lead = byEmail[email], msg = newest[email].msg, thread = newest[email].thread;
      var mid = msg.getId();
      if (mid === lead.lastReplyId) continue;

      var claim = panelPost_([{ type: 'claimReply', messageId: mid, leadId: lead.id, by: 'doorbell' }]).push || {};
      if (claim.claim !== 'yours') continue;
      done++;

      try {
        var reply = {
          messageId: mid, threadId: thread.getId(), subject: msg.getSubject(),
          at: msg.getDate().toISOString(),
          coldIndex: lead.repliedAfter ? 0 : coldIndex_(email, thread.getId())
        };
        USAGE_ = { input_tokens: 0, output_tokens: 0 };   // 2 Jan 2027: real token counts → cost per worker in the panel
        var result = classify_(data, lead, msg);
        var res = panelPost_([{ type: 'replyApply', id: lead.id, reply: reply, result: result, usage: USAGE_ }]);
        if (res.error || (res.push && res.push.error)) throw new Error('panel: ' + (res.error || res.push.error));
      } catch (e) {
        try { panelPost_([{ type: 'releaseReply', messageId: mid, error: String(e.message || e), company: lead.company || email }]); } catch (e2) {}
        try { if (USAGE_ && USAGE_.input_tokens) panelPost_([{ type: 'workerRun', name: 'Reply worker', ok: false, usage: USAGE_, note: 'failed: ' + String(e.message || e).slice(0, 120) }]); } catch (e3) {}
        console.error('Reply from ' + email + ' failed: ' + (e.message || e));
      }
    }
    // only move the window forward when every new reply was handled (more than MAX_PER_RUN → next run picks up the rest)
    if (done < MAX_PER_RUN) props.setProperty('LAST_CHECK', String(startedAt));
  } finally {
    lock.releaseLock();
  }
}

// Which cold email did they answer? Counts the threads Rihards STARTED to this address, oldest first.
function coldIndex_(email, replyThreadId) {
  var sent = GmailApp.search('in:sent to:' + email, 0, 50);
  var starts = [];
  sent.forEach(function (t) {
    var first = t.getMessages()[0];
    if (/swiftprimedesign\.com/i.test(first.getFrom())) starts.push({ id: t.getId(), at: first.getDate().getTime() });
  });
  starts.sort(function (a, b) { return a.at - b.at; });
  for (var i = 0; i < starts.length; i++) if (starts[i].id === replyThreadId) return i + 1;
  return 0;   // unknown → the panel uses the lead's status
}

var USAGE_ = null;   // tokens used for the reply being handled (input + output, all tries)
function classify_(data, lead, msg) {   // updated 1 Jan 2027: offer, angle, facts; room to think (4000); one retry on a broken answer
  var model = key_('MODEL') || data.rules.model || 'claude-sonnet-5-5';
  var input = {
    today: data.today,
    lead: { company: lead.company || '', firstName: lead.firstName || '', campaign: lead.campaign || '', country: lead.country || '',
            status: lead.status, reason: lead.reason || null, noQuestionAt: !!lead.noQuestionAt,
            briefLinks: lead.briefLinks || 0, conceptLinks: lead.conceptLinks || 0,
            lane: lead.lane || null, angle: lead.angle || null, niche: lead.niche || null, facts: lead.facts || null },
    subject: msg.getSubject(),
    reply: String(msg.getPlainBody() || '').slice(0, 6000)
  };
  var body = { model: model, max_tokens: 4000, system: data.rules.classifier,
               messages: [{ role: 'user', content: JSON.stringify(input) }] };
  var lastErr = '';
  for (var round = 0; round < 2; round++) {   // a second try if Claude's answer is cut off or not valid JSON
    var r, code;
    for (var attempt = 0; attempt < 3; attempt++) {
      r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-api-key': key_('CLAUDE_API_KEY'), 'anthropic-version': '2023-06-01' },
        payload: JSON.stringify(body)
      });
      code = r.getResponseCode();
      if (code === 200) break;
      if (code !== 429 && code !== 529 && code < 500) break;
      Utilities.sleep(4000 * (attempt + 1));
    }
    if (code !== 200) throw new Error('Claude API ' + code + ': ' + r.getContentText().slice(0, 150));
    var resp = JSON.parse(r.getContentText());
    if (USAGE_ && resp.usage) { USAGE_.input_tokens += resp.usage.input_tokens || 0; USAGE_.output_tokens += resp.usage.output_tokens || 0; }
    var text = (resp.content || []).map(function (c) { return c.text || ''; }).join('');
    var a = text.indexOf('{'), b = text.lastIndexOf('}');
    try {
      if (a < 0 || b < a) throw new Error('Claude gave no JSON');
      var out = JSON.parse(text.slice(a, b + 1));
      if (!out.kind) throw new Error('Claude JSON without kind');
      return out;
    } catch (e) { lastErr = e.message; Utilities.sleep(2000); }
  }
  throw new Error(lastErr || 'Claude gave no JSON');
}

// The main address first; if Google can't reach it, the backup Netlify address (same panel).
function panelFetch_(q, opts) {
  opts.muteHttpExceptions = true;
  opts.headers = { 'x-api-key': key_('PANEL_KEY') };
  for (var i = 0; i < PANELS.length; i++) {
    try { return UrlFetchApp.fetch(PANELS[i] + q, opts); }
    catch (e) { if (i === PANELS.length - 1 || !/Address unavailable|DNS|resolve/i.test(e.message)) throw e; }
  }
}

function panelGet_(q) {
  var r = panelFetch_(q, {});
  if (r.getResponseCode() === 401) throw new Error('panel GET 401 – PANEL_KEY in Script properties is not the panel key');
  if (r.getResponseCode() !== 200) throw new Error('panel GET ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}

function panelPost_(actions) {
  var r = panelFetch_('', { method: 'post', contentType: 'application/json', payload: JSON.stringify({ actions: actions }) });
  var j = {};
  try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (r.getResponseCode() !== 200) throw new Error('panel POST ' + r.getResponseCode() + ' ' + (j.error || ''));
  return j;
}

// Reads a key from Script properties and strips spaces, line breaks and invisible characters.
function key_(name) {
  return String(PropertiesService.getScriptProperties().getProperty(name) || '').replace(/[^\x21-\x7E]/g, '');
}

function addr_(from) {
  var m = String(from).match(/<([^>]+)>/);
  return (m ? m[1] : String(from)).trim().toLowerCase();
}

/** Run once: installs the 10-minute timer (removes an old one first). */
function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'checkReplies') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('checkReplies').timeBased().everyMinutes(10).create();
  console.log('Doorbell installed: checkReplies every 10 minutes.');
}

/** Optional check: talks to the panel and Claude without touching any lead. */
function testConnections() {
  var data = panelGet_('&doorbell=1');
  console.log('Panel OK – ' + data.leads.length + ' leads, model ' + data.rules.model + ', rules ' + (data.rules.classifier ? 'loaded' : 'MISSING'));
  var fake = { getSubject: function () { return 'Re: test'; }, getPlainBody: function () { return 'Thanks, not interested.'; } };
  var out = classify_(data, { company: 'TEST', status: 'contacted' }, fake);
  console.log('Claude OK – a plain "not interested" was sorted as: ' + JSON.stringify(out));
}

/** Read-only connection check: shows which addresses Google can reach. */
function diag() {
  PANELS.concat(['https://api.anthropic.com/v1/models']).forEach(function (u) {
    try {
      var r = UrlFetchApp.fetch(u + (u.indexOf('api/data') > 0 ? '&doorbell=1' : ''), { muteHttpExceptions: true, headers: { 'x-api-key': key_('PANEL_KEY') } });
      console.log(u + '  →  ' + r.getResponseCode());
    } catch (e) { console.log(u + '  →  FAILED: ' + e.message); }
  });
  var k = key_('PANEL_KEY');
  console.log('PANEL_KEY length: ' + k.length + ' (the panel key is 40)');
}
