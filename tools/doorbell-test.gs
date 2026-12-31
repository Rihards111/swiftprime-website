/**
 * Swiftprime – doorbell TEST v4 (31 Dec 2026). A separate file; it never touches the panel or a lead.
 * It reads the NEW rules AND the fake prospects from the `waiting` branch, asks Claude about each one,
 * and puts all results in ONE Gmail draft to you ("DOORBELL TEST"). Nothing is sent.
 * You never need to paste this again: new test cases come from GitHub. Just press Run on runTest.
 * Delete this file when the testing is done.
 */
var GH = 'https://raw.githubusercontent.com/Rihards111/swiftprime-website/waiting/tools/';

function runTest() {
  var rules = ghJson_('reply-rules.json'), tests = ghJson_('prompts/doorbell-tests.json');
  var model = rules.model || 'claude-sonnet-5-5';
  var today = Utilities.formatDate(new Date(), 'Europe/Riga', 'yyyy-MM-dd');
  var out = [];
  tests.forEach(function (t) {
    var l = t.lead || {};
    var input = { today: today,
      lead: { company: l.company || '', firstName: l.firstName || '', campaign: l.campaign || '', country: l.country || '',
              status: l.status || 'contacted', reason: l.reason || null, noQuestionAt: !!l.noQuestionAt,
              briefLinks: l.briefLinks || 0, conceptLinks: l.conceptLinks || 0, lane: l.lane || null, angle: l.angle || null, niche: l.niche || null, facts: l.facts || null },
      subject: t.subject || 'Re:', reply: String(t.reply || '') };
    var res = null, raw = '', tries = 0, stop = '', outTok = 0;
    while (!res && tries < 2) {   // like the live doorbell will: one retry if the answer is not valid JSON
      tries++;
      try {
        var a = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
          method: 'post', contentType: 'application/json', muteHttpExceptions: true,
          headers: { 'x-api-key': key_('CLAUDE_API_KEY'), 'anthropic-version': '2023-06-01' },
          payload: JSON.stringify({ model: model, max_tokens: 4000, system: rules.classifier, messages: [{ role: 'user', content: JSON.stringify(input) }] }) });
        if (a.getResponseCode() !== 200) { raw = 'API ' + a.getResponseCode() + ': ' + a.getContentText().slice(0, 200); continue; }
        var api = JSON.parse(a.getContentText()); stop = api.stop_reason || ''; outTok = (api.usage || {}).output_tokens || 0;
        raw = (api.content || []).map(function (c) { return c.text || ''; }).join('');
        var i = raw.indexOf('{'), j = raw.lastIndexOf('}');
        res = JSON.parse(raw.slice(i, j + 1));
      } catch (e) { res = null; }
      Utilities.sleep(1500);
    }
    out.push({ name: t.name, input: input, tries: tries, stop: stop, outputTokens: outTok, result: res || { error: 'no valid JSON', rawLength: raw.length, raw: raw.slice(0, 4000) } });
  });
  GmailApp.createDraft(Session.getActiveUser().getEmail(), 'DOORBELL TEST ' + today + ' (' + out.length + ' cases)', JSON.stringify(out, null, 1));
  console.log('Done: ' + out.length + ' cases – see the Gmail draft "DOORBELL TEST".');
}

function ghJson_(path) {
  var r = UrlFetchApp.fetch(GH + path + '?t=' + Date.now(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Could not read ' + path + ': ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}
