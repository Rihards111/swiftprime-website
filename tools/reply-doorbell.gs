/**
 * Swiftprime reply doorbell  (3 Dec 2026)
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

var PANEL = 'https://swiftprimedesign.com/api/data?src=task';
var MAX_PER_RUN = 6;

function checkReplies() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var p = PropertiesService.getScriptProperties();
    if (!key_('PANEL_KEY') || !key_('CLAUDE_API_KEY')) throw new Error('PANEL_KEY or CLAUDE_API_KEY missing in Script properties');
    var data = panelGet_('&doorbell=1');
    if (!data.rules || data.rules.enabled === false || !data.rules.classifier) return;   // switched off in the panel

    var byEmail = {};
    data.leads.forEach(function (l) { byEmail[String(l.email).toLowerCase()] = l; });

    var threads = GmailApp.search('newer_than:2d -in:sent -in:chats -in:spam -in:trash -from:mailer-daemon -from:postmaster', 0, 100);
    var newest = {};
    threads.forEach(function (t) {
      t.getMessages().forEach(function (m) {
        var from = addr_(m.getFrom());
        if (!byEmail[from] || m.isInTrash()) return;
        if (/delivery status notification|undeliverable|mail delivery (failed|subsystem)/i.test(m.getSubject())) return;
        if (!newest[from] || m.getDate() > newest[from].msg.getDate()) newest[from] = { msg: m, thread: t };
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
        var result = classify_(data, lead, msg);
        var res = panelPost_([{ type: 'replyApply', id: lead.id, reply: reply, result: result }]);
        if (res.error || (res.push && res.push.error)) throw new Error('panel: ' + (res.error || res.push.error));
      } catch (e) {
        try { panelPost_([{ type: 'releaseReply', messageId: mid, error: String(e.message || e), company: lead.company || email }]); } catch (e2) {}
        console.error('Reply from ' + email + ' failed: ' + (e.message || e));
      }
    }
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

function classify_(data, lead, msg) {
  var p = PropertiesService.getScriptProperties();
  var model = p.getProperty('MODEL') || data.rules.model || 'claude-sonnet-5-5';
  var input = {
    today: data.today,
    lead: { company: lead.company || '', firstName: lead.firstName || '', campaign: lead.campaign || '', country: lead.country || '',
            status: lead.status, reason: lead.reason || null, noQuestionAt: !!lead.noQuestionAt,
            briefLinks: lead.briefLinks || 0, conceptLinks: lead.conceptLinks || 0 },
    subject: msg.getSubject(),
    reply: String(msg.getPlainBody() || '').slice(0, 6000)
  };
  var body = { model: model, max_tokens: 1000, system: data.rules.classifier,
               messages: [{ role: 'user', content: JSON.stringify(input) }] };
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
  var text = (JSON.parse(r.getContentText()).content || []).map(function (c) { return c.text || ''; }).join('');
  var a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Claude gave no JSON');
  var out = JSON.parse(text.slice(a, b + 1));
  if (!out.kind) throw new Error('Claude JSON without kind');
  return out;
}

function panelGet_(q) {
  var r = UrlFetchApp.fetch(PANEL + q, { headers: { 'x-api-key': key_('PANEL_KEY') }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('panel GET ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}

function panelPost_(actions) {
  var r = UrlFetchApp.fetch(PANEL, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': key_('PANEL_KEY') },
    payload: JSON.stringify({ actions: actions })
  });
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
