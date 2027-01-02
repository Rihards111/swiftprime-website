import { rulesWithTexts } from './texts.mjs';
// Reply doorbell (3 Dec 2026): the Gmail script finds a new lead reply every 10 min, asks Claude to sort it,
// and sends the result here. The panel checks it against Rihards' rules, saves it, queues the "no" question
// draft when needed and pushes ntfy. Claims make sure the doorbell and the evening check never both handle one reply.
import { readJSON, writeJSON, uid } from './common.mjs';

const CLAIM_TTL = 15 * 60e3;
const ADVANCED = ['interested', 'brief_sent', 'qualified', 'concept_sent', 'revision', 'won', 'delivered'];
const FROM_AI = ['interested', 'lost_no', 'recontact', 'dnc', 'replied', 'qualified', 'revision', 'lost_price', 'lost_concept'];
const REASONS = ['designer', 'happy', 'timing', 'budget', 'trust', 'redesigned', 'notdecider', 'closing', 'other', 'design'];
const LABEL = { interested: 'Interested', lost_no: 'Lost – no', recontact: 'Later', dnc: 'Do not contact', replied: 'Replied (unclear)', qualified: 'Brief in', revision: 'Revision', lost_price: 'Lost – price', lost_concept: 'Lost – concept' };

// ---------- claims ----------
export async function claimReply(leads, { messageId, leadId, by }) {
  if (!messageId) return { claim: 'error', error: 'messageId missing' };
  const lead = leads.find((l) => l.id === leadId);
  if (lead && lead.lastReplyId === messageId) return { claim: 'done' };
  const claims = await readJSON('reply-claims', {});
  const now = Date.now();
  for (const k of Object.keys(claims)) if (now - new Date(claims[k].at).getTime() > 7 * 864e5) delete claims[k];
  const c = claims[messageId];
  let ans = 'yours';
  if (c) {
    if (c.state === 'done') ans = 'done';
    else if (c.state === 'claimed' && c.by !== by && now - new Date(c.at).getTime() < CLAIM_TTL) ans = 'taken';
    else if (c.state === 'failed' && by !== 'evening' && (c.fails || 0) >= 3) ans = 'gaveup';   // leave it to the evening check
  }
  if (ans === 'yours') claims[messageId] = { ...(c || {}), leadId, by, at: new Date().toISOString(), state: 'claimed' };
  await writeJSON('reply-claims', claims);
  return { claim: ans, fails: (c && c.fails) || 0 };
}

export async function releaseReply({ messageId, error, company }) {
  const claims = await readJSON('reply-claims', {});
  const c = claims[messageId] || {};
  const fails = (c.fails || 0) + (error ? 1 : 0);
  claims[messageId] = { ...c, state: error ? 'failed' : 'released', fails, error: error ? String(error).slice(0, 300) : undefined, at: new Date().toISOString() };
  await writeJSON('reply-claims', claims);
  const notify = error && fails === 1
    ? ['warn', '📩 New reply from ' + (company || 'a lead') + ' – automatic sorting failed (' + String(error).slice(0, 120) + '). Open Gmail; the evening check will sort it.']
    : null;
  return { released: true, fails, notify };
}

async function markDone(messageId, leadId) {
  const claims = await readJSON('reply-claims', {});
  claims[messageId] = { ...(claims[messageId] || {}), leadId, state: 'done', at: new Date().toISOString() };
  await writeJSON('reply-claims', claims);
}

// ---------- helpers ----------
const isLV = (l) => /^LV/i.test(l.campaign || '') || String(l.country || '').toUpperCase() === 'LV';
const ymd = (d) => d.toISOString().slice(0, 10);

function afterStep(l, replyAt) {
  const t = new Date(replyAt).getTime();
  const last = (arr) => (Array.isArray(arr) && arr.length ? arr[arr.length - 1].at : null);
  const marks = [[l.noQuestionAt, 'noq'], [last(l.briefLinks), 'brief'], [l.briefReminderAt, 'brief_r1'], [l.briefReminder2At, 'brief_r2'],
    [last(l.conceptLinks), 'concept'], [l.conceptFU2At, 'concept_fu1'], [l.conceptFU5At, 'concept_fu2'], [l.conceptFU10At, 'concept_fu3'], [l.recontactDraftAt, 'later']];
  let best = null, bestT = -1;
  for (const [at, k] of marks) { const x = at ? new Date(at).getTime() : NaN; if (x < t && x > bestT) { best = k; bestT = x; } }
  return best || l.repliedAfter || 'email1';
}

function coldStep(l, idx) {
  if (idx === 1) return 'email1'; if (idx === 2) return 'fu1'; if (idx === 3) return 'fu2'; if (idx > 3) return 'after';
  return { contacted: 'email1', followup1: 'fu1', followup2: 'fu2', lost_silent: 'after' }[l.status] || 'email1';
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function fmtDate(ymd, lv) {
  const [y, m, d] = String(ymd || '').split('-').map(Number);
  if (!y || !m || !d) return ymd || '';
  return lv ? String(d).padStart(2, '0') + '.' + String(m).padStart(2, '0') + '.' + y : d + ' ' + MONTHS[m - 1] + ' ' + y;
}

// queue one approved draft (once per lead + kind), as a reply in the lead's thread
export function queueApproved(dq, rules, l, kind, rp, vars = {}) {
  if (l.status === 'dnc') return false;
  const lvT = rules && rules.texts && rules.texts[kind];
  if (!lvT || !lvT[isLV(l) ? 'lv' : 'en']) return false;   // 28 Dec: a polite text that is not live yet is skipped, never a crash
  if (dq.some((x) => x.leadId === l.id && x.kind === kind && x.status !== 'failed' && kind !== 'later_ack')) return false;
  const subj = String((rp && rp.subject) || '').replace(/^(re|atb|aw|sv):\s*/i, '');
  dq.push({ qid: uid(), leadId: l.id, to: String(l.email).toLowerCase(), threadId: (rp && rp.threadId) || '', subject: subj ? 'Re: ' + subj : '',
    body: buildDraft(rules, l, kind, vars), kind, status: 'pending', at: new Date().toISOString(), by: 'doorbell' });
  return true;
}

export function buildDraft(rules, l, kind, vars = {}) {
  const lv = isLV(l);
  const t = rules && rules.texts && rules.texts[kind] && rules.texts[kind][lv ? 'lv' : 'en'];
  if (!t) throw new Error('no approved text for ' + kind);
  const fn = String(l.firstName || '').trim();
  const real = fn && fn.toLowerCase() !== 'there';
  let body = t;
  for (const k of Object.keys(vars)) body = body.split('{{' + k + '}}').join(vars[k]);
  if (real) body = body.replace(/\{\{firstName\}\}/g, fn);
  else body = body.replace(/^Hi \{\{firstName\}\},/m, 'Hi,').replace(/^Labdien, \{\{firstName\}\}!/m, 'Labdien!');
  const lines = body.replace(/\s+$/, '').split('\n');
  if (lines[lines.length - 1].trim() !== 'Rihards') throw new Error('approved text does not end with "Rihards"');
  lines.pop();
  const so = rules.signoff[lv ? 'lv' : 'en'], ft = rules.footer[lv ? 'lv' : 'en'];
  return lines.join('\n').replace(/\s+$/, '') + '\n\n' + so.join('\n') + '\n\n' + ft.join('\n');
}

// ---------- yes reply draft (Rihards 28 Dec 2026) ----------
// Claude writes the answer to a first "yes"; the panel only accepts it when it keeps to the facts, then it becomes a Gmail draft.
const PRICES = new Set([300, 450, 750, 425, 570, 870, 550, 690, 990, 610, 765, 1090, 670, 840, 1190, 730, 915, 1290, 790, 1390,
  200, 400, 500, 600, 135, 60]);                       // price list 18 Dec + style book + LIAA example + new product after the line
const PCTS = new Set([50, 40, 30, 10, 70]);           // payment split, deadline guarantee, LIAA co-financing
// 30 Dec 2026: approved before/after images (stored privately in the panel; the draft writer puts them inside the email)
export const EXAMPLE_IMAGES = ['ba-dabas', 'ba-bbfactory'];
export const imageNameOk = (n) => EXAMPLE_IMAGES.includes(n) || /^audit-[a-z0-9]{4,40}$/.test(String(n));   // + one mini-audit picture per lead
const IMG = /\[\[img:([a-z0-9-]+)\]\]/g;
export function checkYesDraft(text, lead, opts = {}) {   // opts.firstYes: the answer to their first yes (31 Dec: only then are both before/after images required)
  const s = String(text || '').replace(/\r/g, '').trim();
  if (s.length < 40) return { ok: false, why: 'empty or too short' };
  if (s.length > 2200) return { ok: false, why: 'too long' };   // 31 Dec: the Step 4 template alone is ~1 450 characters in Latvian
  const lines = s.split('\n');
  if (lines[lines.length - 1].trim() !== 'Rihards') return { ok: false, why: 'does not end with "Rihards"' };
  const gapsText = s;   // the [Rihards: …] notes are questions for Rihards, not text for the lead – the word and price checks skip them
  const body = s.replace(/\[Rihards:[^\]]*\]/g, ' ');
  if (/best regards|ar cieņu|reply ["“„]?stop|atbildiet ["“„]?stop/i.test(body)) return { ok: false, why: 'wrote its own sign-off or footer' };
  // 31 Dec: a number is digits with optional thousand groups („1 090”) – „€300, 1 direction” is 300, not 3001
  const okPrice = (n) => PRICES.has(n) || [300, 450, 750].some((b) => n > b && (n - b) % 60 === 0 && (n - b) / 60 <= 40);   // + a smaller start's total: one label + later products at 60 €
  for (const m of body.matchAll(/(?:€|eur)\s*(\d{1,3}(?:[ \u00a0.]\d{3})+|\d+)|(\d{1,3}(?:[ \u00a0.]\d{3})+|\d+)\s*(?:€|eur)/gi)) {
    const n = Number(String(m[1] || m[2]).replace(/[\s.]/g, ''));
    if (!okPrice(n)) return { ok: false, why: 'price ' + n + ' € is not in the price list' };
  }
  for (const m of body.matchAll(/(\d+)\s*%/g)) if (!PCTS.has(Number(m[1]))) return { ok: false, why: m[1] + ' % is not an approved number' };
  for (const sent of body.split(/(?<=[.!?])\s+/)) if (/discount|atlaid/i.test(sent) && !/10\s*%/.test(sent)) return { ok: false, why: 'mentions a discount' };
  if (/\bfree\b|bez ?maksas/i.test(body)) return { ok: false, why: 'says "free"' };
  for (const m of body.matchAll(/https?:\/\/[^\s)]+/gi)) if (!/swiftprimedesign\.com/i.test(m[0])) return { ok: false, why: 'a link that is not ours' };
  const imgs = [...s.matchAll(IMG)].map((m) => m[1]);
  for (const n of imgs) if (!EXAMPLE_IMAGES.includes(n)) return { ok: false, why: 'image ' + n + ' is not approved' };
  if (new Set(imgs).size !== imgs.length) return { ok: false, why: 'the same image twice' };
  const ba = lead && Number(lead.lane) === 3;                  // the lead's first emails promised before/after examples
  if (ba && (opts.firstYes || imgs.length) && imgs.length !== EXAMPLE_IMAGES.length) return { ok: false, why: 'before/after lead: both example images must be in the draft' };
  if (!ba && lead && imgs.length && Number(lead.lane) !== 4) return { ok: false, why: 'images only for before/after or concept-piece leads' };
  const gaps = [...gapsText.matchAll(/\[Rihards:\s*([^\]]+)\]/g)].map((m) => m[1].trim());
  return { ok: true, gaps };
}

export function bodyFromText(rules, l, text) {
  text = String(text || '').replace(/\bTiklīz\b/g, 'Tiklīdz');   // 31 Dec: the model twice wrote „Tiklīz” in the fixed closing line
  const lv = isLV(l);
  const lines = String(text).replace(/\r/g, '').trim().split('\n');
  lines.pop();                                         // "Rihards" – replaced by the approved sign-off
  return lines.join('\n').replace(/\s+$/, '') + '\n\n' + rules.signoff[lv ? 'lv' : 'en'].join('\n') + '\n\n' + rules.footer[lv ? 'lv' : 'en'].join('\n');
}

// ---------- apply one sorted reply ----------
// a = { id, reply:{messageId, threadId, subject, at, coldIndex}, result:{kind, status, reason, recontactAt, briefAnswers, quote, summary} }
export function applyReply(l, a, ctx) {
  const { setStatus, dq, settings } = ctx;
  const r = a.result || {}, rp = a.reply || {};
  if (!rp.messageId) throw new Error('messageId missing');
  if (l.lastReplyId === rp.messageId) return { skipped: 'already handled' };
  const now = new Date().toISOString();
  const before = l.status;
  const kind = String(r.kind || 'unclear');
  const out = { company: l.company || l.email, kind, before, after: before, draft: null, notes: [] };

  l.lastReplyId = rp.messageId;
  l.lastReplyAt = rp.at || now;

  if (kind === 'auto') {                              // out of office: note only
    out.notes.push('auto-reply');
    out.notify = ['info', '🏖 ' + out.company + ' – auto-reply / out of office. Nothing changed.'];
    return out;
  }

  if (!l.repliedAfter) l.repliedAfter = coldStep(l, Number(rp.coldIndex) || 0);
  const step = afterStep(l, rp.at || now);
  l.replies = Array.isArray(l.replies) ? l.replies : [];
  l.replies.push({ at: rp.at || now, after: step, kind, quote: String(r.quote || '(no text)').slice(0, 601) });

  // ----- status, with Rihards' guards -----
  let ns = FROM_AI.includes(r.status) ? r.status : null;
  const go = (kind === 'go' || kind === 'yes') && ['concept_sent', 'revision'].includes(before);
  if (go) ns = null;
  if (ns && ADVANCED.includes(before)) {
    const ok = ns === 'dnc' || ns === 'recontact' || ns === 'revision'
      || (ns === 'qualified' && kind === 'brief' && (before === 'brief_sent' || (before === 'interested' && l.yesDraftAt)))
      || (['lost_price', 'lost_concept'].includes(ns) && ['concept_sent', 'revision'].includes(before))
      || (ns === 'lost_no' && kind === 'no' && ['interested', 'brief_sent', 'qualified'].includes(before));   // 31 Dec: a clear no after a yes stops the reminders
    if (!ok) { out.notes.push('kept ' + before + ' (never move backwards)'); ns = null; }
  }
  if (ns === 'qualified' && before !== 'brief_sent' && !(before === 'interested' && l.yesDraftAt)) ns = 'interested';
  if (ns && ns !== before) { setStatus(l, ns, { by: 'doorbell', note: String(r.summary || '').slice(0, 120) }); out.after = ns; }
  else if (ns === before && r.summary) { l.history = l.history || []; l.history.push({ s: before, at: now, by: 'doorbell', note: String(r.summary).slice(0, 120) }); }

  const reason = REASONS.includes(r.reason) ? r.reason : null;
  if (reason && ['lost_no', 'lost_price', 'lost_concept', 'recontact', 'dnc'].includes(l.status)) l.reason = reason;   // D6: a stop's reason counts too
  if (reason && l.replies.length) l.replies[l.replies.length - 1].reason = reason;   // D6: the reason stays with the reply it came in

  if (l.status === 'recontact' && (ns === 'recontact')) {
    const min = ymd(new Date(Date.now() + 864e5));
    let d = /^\d{4}-\d{2}-\d{2}$/.test(r.recontactAt || '') ? r.recontactAt : ymd(new Date(Date.now() + 30 * 864e5));
    if (d < min) d = ymd(new Date(Date.now() + 30 * 864e5));
    l.recontactAt = d; l.recontactDraftAt = null; out.recontactAt = d;
  }

  if (ns === 'qualified') {                            // brief answered by email
    l.briefFilledAt = now; l.briefForm = 'email'; l.briefNotifiedAt = now;
    if (r.briefAnswers && typeof r.briefAnswers === 'object') l.briefAnswers = r.briefAnswers;
  }

  // ----- polite drafts (approved 4 Dec 2026): thank-you after an answer to "why no?" or to the day-10 concept question,
  //       acknowledgment of a "later", confirmation of a brief sent by email. Each once per lead; never for dnc. -----
  const rules = rulesWithTexts(settings.replyRules || {}, settings);   // 2 Jan 2027: texts, sign-off, footer from the one copy (Texts & prices)
  const answeredQuestion = kind === 'reason' && (before === 'lost_no' || l.noQuestionAt || l.conceptFU10At);
  if (answeredQuestion && !l.thanksAt && l.status !== 'dnc' && queueApproved(dq, rules, l, 'thanks', rp)) { l.thanksAt = now; out.draft = 'thanks'; }
  else if (ns === 'recontact' && before !== 'recontact' && l.recontactAt && kind !== 'dq' && !(kind === 'objection' && r.yesDraft) && queueApproved(dq, rules, l, 'later_ack', rp, { date: fmtDate(l.recontactAt, isLV(l)) })) { l.laterAckAt = now; out.draft = 'later_ack'; }
  if (ns === 'qualified' && !l.briefAckAt && queueApproved(dq, rules, l, 'brief_ack', rp)) { l.briefAckAt = now; out.draft = 'brief_ack'; }

  // ----- the "no" question: once, only for a plain no without a reason, never for dnc -----
  if (l.status === 'lost_no' && !reason && !l.reason && !l.noQuestionAt && kind === 'no') {
    const already = dq.some((x) => x.leadId === l.id && x.kind === 'noq' && x.status !== 'failed');
    if (!already) {
      const subj = String(rp.subject || '').replace(/^(re|atb|aw):\s*/i, '');
      dq.push({ qid: uid(), leadId: l.id, to: String(l.email).toLowerCase(), threadId: rp.threadId || '', subject: 'Re: ' + subj,
        body: buildDraft(rules, l, 'noq'), kind: 'noq', status: 'pending', at: now, by: 'doorbell' });
      l.noQuestionAt = now; out.draft = 'noq';
    }
  }

  // ----- the answer to a first "yes" (28 Dec 2026): once per lead, never for an advanced lead -----
  let yesGaps = [];
  if (kind === 'yes' && out.after === 'interested' && !ADVANCED.includes(before) && before !== 'dnc' && !l.yesDraftAt) {
    const chk = r.yesDraft ? checkYesDraft(r.yesDraft, l, { firstYes: true }) : { ok: false, why: r.replyType === 'call' || r.replyType === 'unusual' ? r.replyType : 'no draft' };
    const already = dq.some((x) => x.leadId === l.id && x.kind === 'yes_reply' && x.status !== 'failed');
    if (chk.ok && !already && rules.signoff && rules.footer) {
      const subj = String(rp.subject || '').replace(/^(re|atb|aw|sv):\s*/i, '');
      dq.push({ qid: uid(), leadId: l.id, to: String(l.email).toLowerCase(), threadId: rp.threadId || '', subject: subj ? 'Re: ' + subj : '',
        body: bodyFromText(rules, l, r.yesDraft), kind: 'yes_reply', status: 'pending', at: now, by: 'doorbell' });
      l.yesDraftAt = now; out.draft = 'yes_reply'; yesGaps = chk.gaps;
      if (Number(l.lane) === 2) { l.auditRequestedAt = now; out.audit = true; }   // 30 Dec: their yes = make the 3-point mini-audit
    } else if (!chk.ok) out.notes.push('no yes draft: ' + chk.why);
  }

  // ----- objections after the yes / concepts / offer (30 Dec 2026): log every one, draft the short answer -----
  if (Array.isArray(l.objections) && l.objections.length && !l.objections[l.objections.length - 1].next && kind !== 'auto')
    l.objections[l.objections.length - 1].next = kind;            // what happened after the last objection = the result we learn from
  if (kind === 'objection' && before !== 'dnc') {
    const ob = r.objection && typeof r.objection === 'object' ? r.objection : {};
    const code = (x) => (x && /^(PRICE|CHEAPER|TASTE|THINK|TIMING|TRUST|HAVE_DESIGNER|KEEP_CURRENT|NOT_DECIDER|MORE_INFO|UNCLEAR|NEW:[^\n]{1,40})$/.test(String(x)) ? String(x) : null);
    const main = code(ob.main) || 'UNCLEAR', second = code(ob.second);
    if (!Array.isArray(l.objections)) l.objections = [];
    l.objections.push({ at: now, main, second, how: ob.how || '', step: before, quote: String(r.quote || '').slice(0, 300) });
    l.objections = l.objections.slice(-20);
    out.objection = main + (second ? ' + ' + second : '');
    if (main !== 'UNCLEAR' && r.yesDraft) {
      const c = checkYesDraft(r.yesDraft, l);
      if (!c.ok) out.notes.push('no objection draft: ' + c.why);
      else if (!dq.some((x) => x.replyId && x.replyId === rp.messageId)) {
        const subj = String(rp.subject || '').replace(/^(re|atb|aw|sv):\s*/i, '');
        dq.push({ qid: uid(), leadId: l.id, replyId: rp.messageId || '', to: String(l.email).toLowerCase(), threadId: rp.threadId || '', subject: subj ? 'Re: ' + subj : '',
          body: bodyFromText(rules, l, r.yesDraft), kind: 'objection_reply', status: 'pending', at: now, by: 'doorbell' });
        l.objections[l.objections.length - 1].drafted = true; out.draft = 'objection_reply'; yesGaps = yesGaps.concat(c.gaps);
      }
    }
  }

  // ----- pick (31 Dec 2026): they chose a concept → the Step 4 "before the offer" draft (Rihards' template) -----
  if (kind === 'pick' && ['concept_sent', 'revision'].includes(before) && r.yesDraft) {
    l.pickedAt = now; l.pickedDirection = String(r.direction || '').slice(0, 60); out.pick = l.pickedDirection || 'a direction';
    const c = checkYesDraft(r.yesDraft, l);
    if (!c.ok) out.notes.push('no step 4 draft: ' + c.why);
    else if (!dq.some((x) => x.replyId && x.replyId === rp.messageId)) {
      const subj = String(rp.subject || '').replace(/^(re|atb|aw|sv):\s*/i, '');
      dq.push({ qid: uid(), leadId: l.id, replyId: rp.messageId || '', to: String(l.email).toLowerCase(), threadId: rp.threadId || '', subject: subj ? 'Re: ' + subj : '',
        body: bodyFromText(rules, l, r.yesDraft), kind: 'step4', status: 'pending', at: now, by: 'doorbell' });
      out.draft = 'step4'; yesGaps = yesGaps.concat(c.gaps);
    }
  }

  // ----- decider email (31 Dec 2026): the lead gives the email of who decides → a summary draft to them + a short thanks to the lead -----
  const dec = r.decider && typeof r.decider === 'object' ? r.decider : null;
  const decEmail = dec && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(dec.email || '')) ? String(dec.email).trim().toLowerCase() : '';
  if (decEmail && decEmail !== String(l.email).toLowerCase() && ['interested', 'qualified', 'concept_sent', 'revision'].includes(before) && r.deciderDraft) {
    l.decider = { name: String(dec.name || '').slice(0, 80), email: decEmail, relation: String(dec.relation || '').slice(0, 40), at: now };
    const lastC = Array.isArray(l.conceptLinks) && l.conceptLinks.length ? l.conceptLinks[l.conceptLinks.length - 1] : null;
    const text = String(r.deciderDraft).replace(/\[\[concept-link\]\]/g, lastC && lastC.code ? 'https://swiftprimedesign.com/b/' + lastC.code : '[Rihards: link to the concepts]');
    const c = checkYesDraft(text, l);
    if (!c.ok) out.notes.push('no decider draft: ' + c.why);
    else if (!dq.some((x) => x.leadId === l.id && x.kind === 'decider' && x.to === decEmail && x.status !== 'failed')) {
      dq.push({ qid: uid(), leadId: l.id, to: decEmail, threadId: '', subject: String(r.deciderSubject || ('Labels for ' + (l.company || ''))).slice(0, 120),
        body: bodyFromText(rules, l, text), kind: 'decider', status: 'pending', at: now, by: 'doorbell' });
      out.draft = 'decider'; out.decider = decEmail; yesGaps = yesGaps.concat(c.gaps);
      if (r.yesDraft) {
        const c2 = checkYesDraft(r.yesDraft, l);
        const subj = String(rp.subject || '').replace(/^(re|atb|aw|sv):\s*/i, '');
        if (c2.ok) dq.push({ qid: uid(), leadId: l.id, replyId: rp.messageId || '', to: String(l.email).toLowerCase(), threadId: rp.threadId || '', subject: subj ? 'Re: ' + subj : '',
          body: bodyFromText(rules, l, r.yesDraft), kind: 'decider_thanks', status: 'pending', at: now, by: 'doorbell' });
      }
    }
  }

  // ----- direct question (lane 5, agreed 29 Dec 2026): who handles their labels today -----
  if (kind === 'dq' && before !== 'dnc') {
    const owner = ['owner', 'nobody', 'inhouse', 'agency', 'referral', 'unclear'].includes(r.labelOwner) ? r.labelOwner : 'unclear';
    l.labelOwner = owner; out.labelOwner = owner;
    const subj = String(rp.subject || '').replace(/^(re|atb|aw|sv):\s*/i, '');
    const queue = (to, threadId, subject, text, kindQ, leadId) => {
      const c = checkYesDraft(text, l);
      if (!c.ok) { out.notes.push('no ' + kindQ + ' draft: ' + c.why); return false; }
      if (dq.some((x) => x.leadId === leadId && x.kind === kindQ && x.status !== 'failed')) return false;
      dq.push({ qid: uid(), leadId, to: String(to).toLowerCase(), threadId: threadId || '', subject, body: bodyFromText(rules, l, text),
        kind: kindQ, status: 'pending', at: now, by: 'doorbell' });
      yesGaps = yesGaps.concat(c.gaps); return true;
    };
    const ref = r.referral && typeof r.referral === 'object' ? r.referral : null;
    const email = ref && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(ref.email || '')) ? String(ref.email).trim().toLowerCase() : '';
    if (owner === 'referral' && ref && ref.name) {
      l.referralName = String(ref.name).slice(0, 80);
      if (email && ctx.addLead) {
        const nl = ctx.addLead({ email, firstName: String(ref.name).split(' ')[0], company: l.company, website: l.website, country: l.country,
          campaign: l.campaign, lane: l.lane, niche: l.niche, source: 'referral', referredBy: l.id, referredByName: l.firstName || '' });
        if (nl && nl.created && r.referralDraft) {
          if (queue(email, '', String(r.referralSubject || ('Labels for ' + (l.company || ''))).slice(0, 120), r.referralDraft, 'referral', nl.id)) { out.draft = 'referral'; out.referral = email; }
        } else if (nl && !nl.created) out.notes.push(email + ' is already a lead – no new draft');
      } else if (!email && r.yesDraft && !l.referralAskAt) {     // a name without an email: ask for it (the leads worker also checks their website)
        if (queue(l.email, rp.threadId, subj ? 'Re: ' + subj : '', r.yesDraft, 'ask_email', l.id)) { l.referralAskAt = now; l.referralNeedsEmail = true; out.draft = 'ask_email'; }
      }
    } else if (owner !== 'unclear' && r.yesDraft && !l.dqDraftAt) {
      if (queue(l.email, rp.threadId, subj ? 'Re: ' + subj : '', r.yesDraft, 'dq_reply', l.id)) { l.dqDraftAt = now; out.draft = 'dq_reply'; }
    }
  }

  // ----- ntfy -----
  const head = { interested: '🔥', qualified: '📋', dnc: '✋', lost_no: '👎', recontact: '⏸', revision: '✏️', lost_price: '💸', lost_concept: '👎' }[out.after] || '📩';
  let msg = head + ' ' + out.company + ': ' + (r.summary || kind);
  if (go) msg = '🎉 ' + out.company + ' said GO – send next steps and mark Won when paid';
  else if (out.after !== before) msg += ' → ' + (LABEL[out.after] || out.after);
  if (out.recontactAt) msg += ' (check back ' + out.recontactAt + ')';
  if (reason) msg += ' · reason: ' + reason;
  if (out.draft) msg += ' · ' + ({ noq: '"why no?"', thanks: 'thank-you', later_ack: '"talk later"', brief_ack: '"brief received"', yes_reply: 'reply', dq_reply: 'reply', objection_reply: 'objection reply', referral: 'referral', ask_email: '"could you share her email?"', decider: 'summary to the decider', step4: 'step 4 (price + 4 questions)' }[out.draft] || '') + ' draft coming to Gmail Drafts';
  if (out.objection) msg += ' · 💬 objection: ' + out.objection + (out.draft === 'objection_reply' ? '' : ' – answer yourself (playbook)');
  if (out.audit) msg += ' · 🔍 make the 3-point mini-audit (job description 10)';
  if (out.pick) msg += ' · 🎯 picked ' + out.pick;
  if (out.decider) msg += ' · summary goes to ' + out.decider + ' (the one who decides)';
  if (out.referral) msg += ' · new lead ' + out.referral + ' (referred by ' + (l.firstName || l.company || 'them') + ')';
  if (['yes_reply', 'dq_reply', 'referral', 'ask_email', 'objection_reply', 'decider', 'step4'].includes(out.draft)) msg += yesGaps.length ? ' – ⚠️ needs ' + yesGaps.length + ' answer(s) from you: ' + yesGaps.join(' · ').slice(0, 160) : ' – check it and press Send';
  if (out.after === 'interested' && !go && out.draft !== 'yes_reply') msg += ' · answer yourself' + (Array.isArray(r.needsRihards) && r.needsRihards.length ? ' (' + String(r.needsRihards[0]).slice(0, 100) + ')' : '');
  if (out.after === 'qualified') msg += ' · make 2 concepts within 48 h';
  const hot = ['interested', 'qualified'].includes(out.after) || go;
  out.notify = ['reply', msg, hot ? '🔥 Swiftprime – hot reply' : '📩 Swiftprime – reply sorted'];
  return out;
}

export { markDone };
