/**
 * Swiftprime code sync  (2 Jan 2027 – workers plan, Step 2)
 * Reads the LIVE code of Rihards' Swiftprime Apps Script projects and saves a copy in the panel,
 * so no worker ever works from an old copy or guesses. Read only: it never changes any script.
 *
 * Runs once a day by itself (after setup) and whenever you press Run on syncNow.
 * It finds every Apps Script project in your Drive whose name starts with "Swiftprime"
 * (e.g. "Swiftprime Doorbell", "Swiftprime draft writer") – nothing else.
 *
 * Script properties (Project Settings → Script properties), set by Rihards:
 *   PANEL_KEY – the panel API key (the same one the doorbell uses)
 *
 * One-time Google setting: https://script.google.com/home/usersettings → "Google Apps Script API" → On.
 */

var PANELS = ['https://swiftprimedesign.com/api/data?src=task', 'https://swiftprime-design.netlify.app/api/data?src=task'];

/** Press Run on this one: reads all Swiftprime scripts now and saves them in the panel. */
function syncNow() {
  if (!key_('PANEL_KEY')) throw new Error('PANEL_KEY missing in Script properties');
  var started = Date.now();
  var projects = [], it = DriveApp.getFilesByType(MimeType.GOOGLE_APPS_SCRIPT);
  while (it.hasNext()) {
    var f = it.next();
    if (!/^swiftprime/i.test(f.getName())) continue;
    var r = UrlFetchApp.fetch('https://script.googleapis.com/v1/projects/' + f.getId() + '/content', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    if (r.getResponseCode() !== 200) {
      var msg = r.getContentText().slice(0, 200);
      if (/has not been used|is disabled|SERVICE_DISABLED|User has not enabled/i.test(msg)) throw new Error('Turn on "Google Apps Script API" at https://script.google.com/home/usersettings, wait 2 minutes, then Run again.');
      projects.push({ name: f.getName(), id: f.getId(), error: r.getResponseCode() + ' ' + msg });
      continue;
    }
    var files = (JSON.parse(r.getContentText()).files || []).map(function (x) {
      return { name: x.name, type: x.type, source: String(x.source || '').slice(0, 200000) };
    });
    projects.push({ name: f.getName(), id: f.getId(), updated: f.getLastUpdated().toISOString(), files: files });
  }
  var res = panelPost_([
    { type: 'codeSync', projects: projects },
    { type: 'workerRun', name: 'Code sync', ok: !projects.some(function (p) { return p.error; }), ms: Date.now() - started, note: projects.length + ' project(s)' }
  ]);
  console.log('Saved in the panel: ' + projects.map(function (p) { return p.name + (p.error ? ' (ERROR ' + p.error + ')' : ' – ' + p.files.length + ' files'); }).join(', '));
  return res;
}

/** Run once after pasting: installs the daily run (about 05:00). */
function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'syncNow') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('syncNow').timeBased().everyDays(1).atHour(5).create();
  syncNow();
}

function panelPost_(actions) {
  var opts = { method: 'post', contentType: 'application/json', payload: JSON.stringify({ actions: actions }), muteHttpExceptions: true, headers: { 'x-api-key': key_('PANEL_KEY') } };
  var r;
  for (var i = 0; i < PANELS.length; i++) {
    try { r = UrlFetchApp.fetch(PANELS[i], opts); break; }
    catch (e) { if (i === PANELS.length - 1 || !/Address unavailable|DNS|resolve/i.test(e.message)) throw e; }
  }
  var j = {};
  try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (r.getResponseCode() !== 200) throw new Error('panel POST ' + r.getResponseCode() + ' ' + (j.error || ''));
  return j;
}

function key_(name) {
  return String(PropertiesService.getScriptProperties().getProperty(name) || '').replace(/[^\x21-\x7E]/g, '');
}
