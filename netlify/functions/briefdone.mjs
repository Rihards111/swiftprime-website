// Called by a small Google Apps Script on each brief form when someone submits it.
// Body: {email, form, answers?}. answers = {question: answer} from the form (version 2 script). Only marks a lead that matches the email; never creates or deletes anything.
import { readJSON, writeJSON, json } from './lib/common.mjs';
import { queueApproved } from './lib/doorbell.mjs';
import { ntfy } from './lib/warmerly.mjs';

const OPEN = ['found', 'approved', 'contacted', 'followup1', 'followup2', 'replied', 'interested', 'brief_sent', 'lost_brief', 'recontact'];

function cleanAnswers(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return undefined;
  const out = {};
  Object.keys(a).slice(0, 40).forEach((q) => { out[String(q).slice(0, 160)] = String(a[q] ?? '').slice(0, 1500); });
  return out;
}

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false }, 405);
  let b = {};
  try { b = JSON.parse(await req.text()); } catch {}
  const email = String(b.email || '').trim().toLowerCase().slice(0, 200);
  const form = String(b.form || '').replace(/[^\w-]/g, '').slice(0, 30);
  if (!email.includes('@')) return json({ ok: false, error: 'no email' }, 400);
  const leads = await readJSON('leads', []);
  const l = leads.find((x) => String(x.email || '').trim().toLowerCase() === email);
  const at = new Date().toISOString();
  if (!l) {
    const inbox = await readJSON('briefs-unmatched', []);
    inbox.unshift({ email, form, at, answers: cleanAnswers(b.answers) }); await writeJSON('briefs-unmatched', inbox.slice(0, 100));
    return json({ ok: true, matched: false });
  }
  l.briefFilledAt = at; l.briefForm = form || l.briefForm;
  const ans = cleanAnswers(b.answers);   // all form answers: question -> answer
  if (ans) l.briefAnswers = ans;
  l.history = l.history || [];
  if (OPEN.includes(l.status)) { l.status = 'qualified'; l.history.push({ s: 'qualified', at, note: 'filled the brief (' + (form || 'form') + ')', by: 'brief form' }); }
  else l.history.push({ s: l.status, at, note: 'filled the brief again (' + (form || 'form') + ')', by: 'brief form' });
  // 4 Dec 2026: "brief received" draft (once per lead) + push to Rihards
  let queued = false;
  try {
    if (!l.briefAckAt && l.status !== 'dnc') {
      const [dq, st] = await Promise.all([readJSON('draft-queue', []), readJSON('settings', {})]);
      if (queueApproved(dq, st.replyRules || {}, l, 'brief_ack', null)) { l.briefAckAt = at; queued = true; await writeJSON('draft-queue', dq); }
    }
  } catch (e) { console.log('brief_ack failed', e.message || e); }
  await writeJSON('leads', leads);
  try { await ntfy('reply', '📋 ' + (l.company || email) + ' filled the brief – make 2 concepts within 48 h' + (queued ? ' · "brief received" draft coming to Gmail Drafts' : ''), '🔥 Swiftprime – brief in'); } catch (e) {}
  return json({ ok: true, matched: true });
};

export const config = { path: '/api/brief-done' };
