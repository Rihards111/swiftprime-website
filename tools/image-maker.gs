/**
 * Swiftprime image maker  (2 Jan 2027 – workers plan, Image worker)
 * Every 10 minutes: takes the waiting Gemini jobs from the panel (queued by the Image worker), asks Gemini for the
 * picture (a scene with a BLANK label – the real label is placed later by code), saves it in your Drive folder
 * "Swiftprime images/raw" and tells the panel. It never sends email and never publishes anything.
 *
 * Script properties (Project Settings → Script properties), set by Rihards – Claude never sees them:
 *   PANEL_KEY   – the panel API key (same as the doorbell)
 *   GEMINI_KEY  – your Gemini API key from Google AI Studio (billing on + a monthly limit there)
 * Optional:
 *   GEMINI_MODEL          – the image model; if empty, setup picks one from Google's own model list and shows it
 *   GEMINI_USD_PER_M_OUT  – Google's price per 1 million IMAGE OUTPUT tokens for that model (from ai.google.dev/pricing),
 *                           so the Workers tab shows the real cost. Empty = cost shown as unknown.
 */

var PANELS = ['https://swiftprimedesign.com/api/data?src=task', 'https://swiftprime-design.netlify.app/api/data?src=task'];
var API = 'https://generativelanguage.googleapis.com/v1beta/';

function makeImages() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    if (!key_('PANEL_KEY') || !key_('GEMINI_KEY')) throw new Error('PANEL_KEY or GEMINI_KEY missing in Script properties');
    var model = key_('GEMINI_MODEL');
    if (!model) throw new Error('GEMINI_MODEL is empty – run setup first');
    var jobs = panelGet_('&images=pending').jobs || [];
    var folder = folder_();
    jobs.forEach(function (j) {
      try {
        var parts = [{ text: j.prompt }];
        (j.refs || []).forEach(function (id) {
          var b = DriveApp.getFileById(id).getBlob();
          parts.push({ inline_data: { mime_type: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) } });
        });
        var r = UrlFetchApp.fetch(API + 'models/' + model + ':generateContent', {
          method: 'post', contentType: 'application/json', muteHttpExceptions: true,
          headers: { 'x-goog-api-key': key_('GEMINI_KEY') },
          payload: JSON.stringify({ contents: [{ parts: parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } })
        });
        if (r.getResponseCode() !== 200) throw new Error('Gemini ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
        var res = JSON.parse(r.getContentText());
        var img = null;
        ((res.candidates && res.candidates[0] && res.candidates[0].content && res.candidates[0].content.parts) || []).forEach(function (p) {
          var d = p.inlineData || p.inline_data; if (d && d.data && !img) img = d;
        });
        if (!img) throw new Error('Gemini gave no image');
        var name = (j.project || 'img') + '-' + (j.shot || 'shot') + '-' + j.id + '.png';
        var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(img.data), img.mimeType || img.mime_type || 'image/png', name));
        var price = Number(key_('GEMINI_USD_PER_M_OUT'));
        var out = (res.usageMetadata && res.usageMetadata.candidatesTokenCount) || 0;
        panelPost_([{ type: 'imageDone', jobId: j.id, fileId: file.getId(), usd: price ? Math.round(out * price / 1e6 * 1e4) / 1e4 : null }]);
      } catch (e) {
        panelPost_([{ type: 'imageDone', jobId: j.id, error: String(e.message || e) }]);
      }
    });
  } finally { lock.releaseLock(); }
}

/** Run once after pasting: checks the keys, picks / shows the model, installs the 10-minute timer. */
function setup() {
  if (!key_('PANEL_KEY') || !key_('GEMINI_KEY')) throw new Error('Add PANEL_KEY and GEMINI_KEY in Script properties first');
  var r = UrlFetchApp.fetch(API + 'models?pageSize=200', { headers: { 'x-goog-api-key': key_('GEMINI_KEY') }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Gemini key not accepted: ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 150));
  var image = (JSON.parse(r.getContentText()).models || []).filter(function (m) {
    return /image/i.test(m.name) && (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0;
  }).map(function (m) { return m.name.replace('models/', ''); });
  console.log('Image models your key can use: ' + image.join(', '));
  if (!key_('GEMINI_MODEL')) {
    if (!image.length) throw new Error('No image model available for this key');
    PropertiesService.getScriptProperties().setProperty('GEMINI_MODEL', image[0]);
    console.log('GEMINI_MODEL set to ' + image[0] + ' (change it in Script properties if you want another one)');
  }
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'makeImages') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('makeImages').timeBased().everyMinutes(10).create();
  console.log('Drive folder: ' + folder_().getUrl());
}

function folder_() {
  var top = DriveApp.getFoldersByName('Swiftprime images');
  var t = top.hasNext() ? top.next() : DriveApp.createFolder('Swiftprime images');
  var raw = t.getFoldersByName('raw');
  return raw.hasNext() ? raw.next() : t.createFolder('raw');
}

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
  if (r.getResponseCode() !== 200) throw new Error('panel GET ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}
function panelPost_(actions) {
  var r = panelFetch_('', { method: 'post', contentType: 'application/json', payload: JSON.stringify({ actions: actions }) });
  var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (r.getResponseCode() !== 200) throw new Error('panel POST ' + r.getResponseCode() + ' ' + (j.error || ''));
  return j;
}
function key_(name) {
  return String(PropertiesService.getScriptProperties().getProperty(name) || '').replace(/[^\x21-\x7E]/g, '');
}
