/**
 * Swiftprime – doorbell TEST (31 Dec 2026). A separate file; it never touches the panel or a lead.
 * It reads the NEW rules from the `waiting` branch, asks Claude about each fake reply below,
 * and puts all results in ONE Gmail draft to you ("DOORBELL TEST"). Nothing is sent.
 * Run: choose runTest in the menu at the top, press Run. Delete this file when the testing is done.
 */
var RULES_URL = 'https://raw.githubusercontent.com/Rihards111/swiftprime-website/waiting/tools/reply-rules.json';

// Fake prospects. Replace this list with the one from the worker (same shape).
var TESTS = [
  { name: 'pipe check 1 – yes, before/after', lead: { company: 'Test Honey', firstName: 'Anna', campaign: 'Specialty food', country: 'US', status: 'contacted', lane: 3, angle: 1 }, subject: 'Re: labels', reply: 'Sure, show me!' },
  { name: 'pipe check 2 – price worry after concepts', lead: { company: 'Test Ziepes', firstName: 'Ilze', campaign: 'LV Cosmetics', country: 'LV', status: 'concept_sent', conceptLinks: 1, lane: 1, angle: 2 }, subject: 'Re: koncepcijas', reply: 'Paldies, ļoti skaisti, bet mums šobrīd daudz izdevumu. Vai var kaut kā lētāk?' },
  { name: 'pipe check 3 – vague', lead: { company: 'Test Tea', firstName: 'Mark', campaign: 'Specialty food', country: 'UK', status: 'concept_sent', conceptLinks: 1, lane: 3, angle: 3 }, subject: 'Re: concepts', reply: 'Hmm, we will see.' }
];

function runTest() {
  var r = UrlFetchApp.fetch(RULES_URL, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Could not read the new rules: ' + r.getResponseCode());
  var rules = JSON.parse(r.getContentText());
  var model = rules.model || 'claude-sonnet-5-5';
  var today = Utilities.formatDate(new Date(), 'Europe/Riga', 'yyyy-MM-dd');
  var out = [];
  TESTS.forEach(function (t) {
    var l = t.lead || {};
    var input = { today: today,
      lead: { company: l.company || '', firstName: l.firstName || '', campaign: l.campaign || '', country: l.country || '',
              status: l.status || 'contacted', reason: l.reason || null, noQuestionAt: !!l.noQuestionAt,
              briefLinks: l.briefLinks || 0, conceptLinks: l.conceptLinks || 0, lane: l.lane || null, angle: l.angle || null },
      subject: t.subject || 'Re:', reply: String(t.reply || '') };
    var res;
    try {
      var a = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-api-key': key_('CLAUDE_API_KEY'), 'anthropic-version': '2023-06-01' },
        payload: JSON.stringify({ model: model, max_tokens: 1000, system: rules.classifier, messages: [{ role: 'user', content: JSON.stringify(input) }] }) });
      var txt = (JSON.parse(a.getContentText()).content || []).map(function (c) { return c.text || ''; }).join('');
      var i = txt.indexOf('{'), j = txt.lastIndexOf('}');
      res = a.getResponseCode() === 200 && i >= 0 ? JSON.parse(txt.slice(i, j + 1)) : { error: 'API ' + a.getResponseCode() + ': ' + txt.slice(0, 200) };
    } catch (e) { res = { error: String(e.message || e) }; }
    out.push({ name: t.name, input: input, result: res });
    Utilities.sleep(1500);
  });
  var me = Session.getActiveUser().getEmail();
  GmailApp.createDraft(me, 'DOORBELL TEST ' + today + ' (' + out.length + ' cases)', JSON.stringify(out, null, 1));
  console.log('Done: ' + out.length + ' cases – see the Gmail draft "DOORBELL TEST".');
}
