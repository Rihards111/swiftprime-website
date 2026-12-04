// Swiftprime – Gmail draft writer (fixed 4 Dec 2026)
// Official copy. The live copy runs in rihards@swiftprimedesign.com (script.google.com → the draft writer project).
// Writes the queued follow-up drafts straight in Gmail, so the links stay clean. It never sends anything – drafts only.
// Key goes in Project Settings → Script Properties as PANEL_API_KEY. Then run setup() once.
// 4 Dec fix: talks to the panel through the backup address first (Google often can't reach swiftprimedesign.com),
// remembers every draft it wrote (never writes the same one twice) and retries the "done" report.

var PANELS = ['https://swiftprime-design.netlify.app/api/data?src=task', 'https://swiftprimedesign.com/api/data?src=task'];

function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'writeDrafts') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('writeDrafts').timeBased().everyMinutes(10).create();
  writeDrafts(); // first run now (this is also when Google asks for permission)
}

function writeDrafts() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;            // a run is still busy – never two at once
  try {
    var key = key_();
    if (!key) throw new Error('Add PANEL_API_KEY in Project Settings → Script Properties');
    var props = PropertiesService.getScriptProperties();

    // 1) reports that failed last time: send them again first
    var pending = JSON.parse(props.getProperty('UNREPORTED') || '[]');
    if (pending.length && report_(pending)) { pending = []; props.setProperty('UNREPORTED', '[]'); }

    // 2) read the queue
    var res = panel_('&drafts=1', null);
    if (res.getResponseCode() !== 200) throw new Error('Panel answered ' + res.getResponseCode());
    var queue = JSON.parse(res.getContentText()).draftQueue || [];
    if (!queue.length) return;

    var written = JSON.parse(props.getProperty('WRITTEN') || '{}');   // qid → draftId of drafts already made
    var done = [];
    queue.forEach(function (q) {
      if (written[q.qid]) { done.push({ type: 'draftDone', qid: q.qid, draftId: written[q.qid].d }); return; }  // already written: only report it
      try {
        var msg = findLastFrom(q);
        var opts = { htmlBody: toHtml(q.body) };
        var d = msg ? msg.createDraftReply(q.body, opts)
                    : GmailApp.createDraft(q.to, q.subject || 'Re:', q.body, opts);
        written[q.qid] = { d: d.getId(), t: Date.now() };
        done.push({ type: 'draftDone', qid: q.qid, draftId: d.getId() });
      } catch (e) {
        done.push({ type: 'draftDone', qid: q.qid, error: String(e) });
      }
    });

    // forget remembered drafts older than 30 days
    Object.keys(written).forEach(function (k) { if (Date.now() - written[k].t > 30 * 864e5) delete written[k]; });
    props.setProperty('WRITTEN', JSON.stringify(written));

    // 3) report "done" (3 tries); if it still fails, keep it for the next run
    if (!report_(done)) props.setProperty('UNREPORTED', JSON.stringify(pending.concat(done)));
  } finally {
    lock.releaseLock();
  }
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

// backup address first, main address if the backup fails
function panel_(q, payload) {
  var opts = { headers: { 'x-api-key': key_() }, muteHttpExceptions: true };
  if (payload) { opts.method = 'post'; opts.contentType = 'application/json'; opts.payload = payload; }
  var last;
  for (var i = 0; i < PANELS.length; i++) {
    try { return UrlFetchApp.fetch(PANELS[i] + q, opts); } catch (e) { last = e; }
  }
  throw last;
}

function key_() {
  return String(PropertiesService.getScriptProperties().getProperty('PANEL_API_KEY') || '').replace(/[^\x21-\x7E]/g, '');
}

// newest message FROM the lead, in the given thread or anywhere in the mailbox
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

// plain text → simple HTML with real, clean links
function toHtml(text) {
  var esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  esc = esc.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>');
  return '<div dir="auto">' + esc.replace(/\n/g, '<br>') + '</div>';
}
