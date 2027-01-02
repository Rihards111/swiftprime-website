// Accuracy check for rules v2 test runs (2 Jan 2027). Usage: node tools/tests/check_v2.mjs run.json [more.json …] > report.json
// For every case: the server safety check + automatic checks that compare the draft with what the model "heard".
import fs from 'fs';
const m = await import('../../netlify/functions/lib/doorbell.mjs');
const TEMPLATE_KINDS = new Set(['pick']);
const FREE = /\bfree\b|costs nothing|\b0\s*€|bez ?maksas|bezmaksas|nekas nemaks/i;
const stem = (w) => String(w || '').toLowerCase().normalize('NFC').replace(/[^\p{L}]/gu, '').slice(0, 4);
const out = [];
for (const f of process.argv.slice(2)) {
  for (const c of JSON.parse(fs.readFileSync(f, 'utf8'))) {
    const r = c.result || {}, h = r.heard || {}, d = String(r.yesDraft || '');
    const checks = {};
    if (r.error) { out.push({ name: c.name, error: r.error }); continue; }
    // server safety check (prices, discounts, free words, links, sign-off)
    for (const k of ['yesDraft', 'deciderDraft']) if (r[k]) {
      const t = String(r[k]).replace('[[concept-link]]', 'https://swiftprimedesign.com/b/abc');
      const s = m.checkYesDraft(t, c.input.lead, { firstYes: r.kind === 'yes' });
      checks['server_' + k] = s.ok ? true : s.why;
    }
    if (d) {
      checks.noFreeWords = !FREE.test(d.replace(/\[Rihards:[^\]]*\]/g, ''));
      // their time: recontactAt must equal one of the dates they named
      if ((h.times || []).length) checks.timeMatches = !r.recontactAt ? 'no recontactAt' : (h.times.some((t) => t.date === r.recontactAt) || 'recontactAt ' + r.recontactAt + ' ≠ ' + h.times.map((t) => t.date).join('/'));
      // people: each person they mentioned must appear in the draft (first 4 letters of the word)
      if ((h.people || []).length) checks.peopleAddressed = h.people.every((p) => String(p.who || '').split(/\s+/).some((w) => w.length > 2 && d.toLowerCase().includes(stem(w)))) || 'not named: ' + h.people.map((p) => p.who).join(', ');
      // one ask: at most one question mark after the greeting (templates and lists excluded)
      if (!TEMPLATE_KINDS.has(r.kind) && ['objection'].includes(r.kind)) {
        const body = d.split('\n').slice(1).join('\n').replace(/\[Rihards:[^\]]*\]/g, '');
        const q = (body.match(/\?/g) || []).length;
        checks.oneAsk = q <= 1 || q + ' questions';
      }
    }
    const sc = r.selfCheck || {};
    const failed = Object.entries(checks).filter(([, v]) => v !== true).map(([k, v]) => k + ': ' + v);
    out.push({ name: c.name, status: c.input.lead.status, kind: r.kind, objection: r.objection, newStatus: r.status, recontactAt: r.recontactAt,
      heard: h, selfCheck: sc, checks, failed, reply: c.input.reply, draft: r.yesDraft || null, deciderDraft: r.deciderDraft || null, needsRihards: r.needsRihards || [] });
  }
}
console.log(JSON.stringify(out, null, 1));
