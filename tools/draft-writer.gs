// Swiftprime – Gmail draft writer (1 Jan 2027, v3 – pictures inside the email) – official copy; live copy runs in rihards@swiftprimedesign.com
// Writes the queued follow-up drafts straight in Gmail (clean links). Never sends anything – drafts only.
// Script properties: PANEL_API_KEY (required), NTFY_TOPIC (optional – "draft ready" push). Run setup() once.
// v2: pushes "draft ready" to the ntfy app itself, right after the draft exists in Gmail.
//     Backup address first, never writes the same draft twice, retries the "done" report.

var PANELS = ['https://swiftprime-design.netlify.app/api/data?src=task', 'https://swiftprimedesign.com/api/data?src=task'];
var KIND = { noq: '"Why no?" question', brief_r1: 'Brief reminder 1', brief_r2: 'Brief reminder 2', concept_fu1: 'Concept follow-up (day 2)',
             concept_fu2: 'Concept follow-up (day 5)', concept_fu3: 'Concept follow-up (day 10)', later: '"Later" check-in',
             thanks: 'Thank-you', later_ack: '"Talk later" reply', brief_ack: '"Brief received" reply',
             yes_reply: 'Reply to their yes', dq_reply: 'Reply to their answer', referral: 'Email to the referred colleague', decider: 'Summary to the one who decides', decider_thanks: 'Thanks – summary on its way', step4: 'Step 4 – price and 4 questions',
             ask_email: '"Could you share her email?"', audit: '3-point mini-audit',
             objection_reply: 'Answer to their objection' };

function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'writeDrafts') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('writeDrafts').timeBased().everyMinutes(10).create();
  writeDrafts();
}

function writeDrafts() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    if (!key_('PANEL_API_KEY')) throw new Error('Add PANEL_API_KEY in Project Settings → Script Properties');
    var props = PropertiesService.getScriptProperties();

    var pending = JSON.parse(props.getProperty('UNREPORTED') || '[]');
    if (pending.length && report_(pending)) { pending = []; props.setProperty('UNREPORTED', '[]'); }

    var res = panel_('&drafts=1', null);
    if (res.getResponseCode() !== 200) throw new Error('Panel answered ' + res.getResponseCode());
    var queue = JSON.parse(res.getContentText()).draftQueue || [];
    if (!queue.length) return;

    var written = JSON.parse(props.getProperty('WRITTEN') || '{}');
    var done = [];
    queue.forEach(function (q) {
      if (written[q.qid]) { done.push({ type: 'draftDone', qid: q.qid, draftId: written[q.qid].d }); return; }
      try {
        var msg = (q.kind === 'referral' || q.kind === 'test' || q.kind === 'decider') ? null : findLastFrom(q);   // a referral is always a new email
        var imgs = examples_(q.body);   // 30 Dec: [[img:name]] lines become pictures inside the email
        var plain = q.body.replace(/\[\[img:[a-z0-9-]+\]\]\n?/g, '');
        var opts = { htmlBody: toHtml(q.body) };
        if (Object.keys(imgs).length) opts.inlineImages = imgs;
        var d = msg ? msg.createDraftReply(plain, opts)
                    : GmailApp.createDraft(q.to, q.subject || 'Re:', plain, opts);
        written[q.qid] = { d: d.getId(), t: Date.now() };
        props.setProperty('WRITTEN', JSON.stringify(written));   // saved at once: never written twice
        done.push({ type: 'draftDone', qid: q.qid, draftId: d.getId() });
        push_('✍️ Draft ready in Gmail: ' + (KIND[q.kind] || q.kind || 'reply') + ' to ' + q.to + ' – check it and press Send.', '✍️ Swiftprime – draft ready', 3);
      } catch (e) {
        done.push({ type: 'draftDone', qid: q.qid, error: String(e) });
        push_('⚠️ Draft for ' + q.to + ' could not be written: ' + String(e).slice(0, 120), '⚠️ Swiftprime – draft failed', 4);
      }
    });

    Object.keys(written).forEach(function (k) { if (Date.now() - written[k].t > 30 * 864e5) delete written[k]; });
    props.setProperty('WRITTEN', JSON.stringify(written));

    if (!report_(done)) props.setProperty('UNREPORTED', JSON.stringify(pending.concat(done)));
  } finally {
    lock.releaseLock();
  }
}

// push to the ntfy app (3 tries) – only if NTFY_TOPIC is set in Script properties
function push_(text, title, priority) {
  var topic = key_('NTFY_TOPIC');
  if (!topic) return false;
  for (var i = 0; i < 3; i++) {
    try {
      var r = UrlFetchApp.fetch('https://ntfy.sh/', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        payload: JSON.stringify({ topic: topic, title: title, message: text, priority: priority || 3 }) });
      if (r.getResponseCode() === 200) return true;
    } catch (e) {}
    Utilities.sleep(2000);
  }
  return false;
}

function report_(actions) {
  if (!actions.length) return true;
  for (var i = 0; i < 3; i++) {
    try {
      var r = panel_('', JSON.stringify({ actions: actions }));
      if (r.getResponseCode() === 200) return true;
    } catch (e) {}
    Utilities.sleep(3000);
  }
  return false;
}

function panel_(q, payload) {
  var opts = { headers: { 'x-api-key': key_('PANEL_API_KEY') }, muteHttpExceptions: true };
  if (payload) { opts.method = 'post'; opts.contentType = 'application/json'; opts.payload = payload; }
  var last;
  for (var i = 0; i < PANELS.length; i++) {
    try { return UrlFetchApp.fetch(PANELS[i] + q, opts); } catch (e) { last = e; }
  }
  throw last;
}

function key_(name) {
  return String(PropertiesService.getScriptProperties().getProperty(name) || '').replace(/[^\x21-\x7E]/g, '');
}

function findLastFrom(q) {
  var best = null;
  function scan(thread) {
    thread.getMessages().forEach(function (m) {
      if (m.getFrom().toLowerCase().indexOf(q.to) >= 0 && (!best || m.getDate() > best.getDate())) best = m;
    });
  }
  if (q.threadId) { try { scan(GmailApp.getThreadById(q.threadId)); } catch (e) {} }
  if (!best) GmailApp.search('from:' + q.to, 0, 10).forEach(scan);
  return best;
}

function toHtml(text) {
  var esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  esc = esc.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>');
  esc = esc.replace(/\[\[img:([a-z0-9-]+)\]\]\n?/g, '<img src="cid:$1" alt="" style="display:block;max-width:100%;width:600px;margin:8px 0 14px">');
  return '<div dir="auto">' + esc.replace(/\n/g, '<br>') + '</div>';
}

// 30 Dec: the approved before/after images, fetched from the panel with the key (they are not public)
function examples_(body) {
  var out = {};
  String(body).replace(/\[\[img:([a-z0-9-]+)\]\]/g, function (m, name) {
    var r = panel_('&exampleImg=' + encodeURIComponent(name), null);
    if (r.getResponseCode() !== 200) throw new Error('example image ' + name + ' missing in the panel');
    out[name] = r.getBlob().setName(name + '.jpg');
    return m;
  });
  return out;
}
