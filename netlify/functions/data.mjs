// Panel data API.
// GET  /api/data             (logged in)  -> everything the panel shows
// POST /api/data             (logged in)  -> panel actions (status change, reason tag, change log …)
// POST /api/data?src=task    (x-api-key)  -> the daily cloud task / brief script sends data in
import { applyAngles } from './lib/angles.mjs';
import { morningList } from './lib/panelpush.mjs';
import { runNicheSort } from './lib/nichesort.mjs';
import { bySlice } from './lib/slices.mjs';
import { suggestChallenger, winnerBatch } from './lib/winner.mjs';
import { clearlyBetter } from './lib/sig.mjs';
import { angleOf } from './lib/frameworks.mjs';
import { lineSlot as lineSlotOf } from './lib/lines.mjs';
import { lessonCards, editNote, scopeFor, invalidReason } from './lib/lessons.mjs';
import { improverQueue } from './lib/improver.mjs';
import { byNiche, nicheList } from './lib/niches.mjs';
import { snapshotLeads, saveLeads } from './lib/leadsave.mjs';
import { supplyBySource } from './lib/supply.mjs';
import { routeLeads, batchName, readyGroups } from './lib/batches.mjs';
import { runSelfCheck, halfLocked, goBlockers, testedLabel } from './lib/selfcheck.mjs';
import { laneOfHalf, laneFollowups, sameOfferPair, fu1RowKey, emotionsOf } from './lib/lanes.mjs';
import { nextTests } from './lib/nexttest.mjs';
import { reviewLine, lineExamples } from './lib/linereview.mjs';
import { mergeLines, syncLine, editLine, lineToSend } from './lib/lines.mjs';
import { FRAMEWORKS, DEFAULT_FRAMEWORK, lineAngles } from './lib/frameworks.mjs';
import { readJSON, writeJSON, json, isLoggedIn, hasApiKey, env, uid, today } from './lib/common.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { siteReader, cleanupPhotos, photos as sitePhotos } from './lib/sitereader.mjs';
import { stageCheck } from './lib/stagecheck.mjs';
import { pvdStatus, markTried, refreshPvd, savePvdZip, pvdSummary } from './lib/pvd.mjs';
import { allTexts, textSave, fillTexts, rulesWithTexts } from './lib/texts.mjs';
import { imageJob, imageDone } from './lib/imagejobs.mjs';
import { codeSyncSave, codeSyncRead } from './lib/codesync.mjs';
import { boardAct, boardFor, boardSummary, workerRun, WORKERS } from './lib/board.mjs';
import { claimReply, releaseReply, applyReply, markDone, imageNameOk, bodyFromText } from './lib/doorbell.mjs';
import { getStore } from '@netlify/blobs';
import { hourly, emergencyPause, emergencyResume, snapshot, problems, pipeline, wm as wmApi, CAMPAIGNS as WM_CAMPS, ntfy, handleBounce, holidays, addAlert } from './lib/warmerly.mjs';
import { runDiagnosis } from './lib/diagnosis.mjs';

// Encrypted inbox: the daily task commits panel-inbox/inbox.enc to GitHub (the repo is public, so it is
// encrypted with PANEL_API_KEY). Each deploy bundles it; new batches are applied once.
function readInbox() {
  const roots = [process.env.LAMBDA_TASK_ROOT, process.cwd(), '/var/task'].filter(Boolean);
  for (const r of roots) {
    const f = path.join(r, 'panel-inbox', 'inbox.enc');
    if (fs.existsSync(f)) {
      const box = JSON.parse(fs.readFileSync(f, 'utf8'));
      const key = crypto.createHash('sha256').update(env('PANEL_API_KEY') || '').digest();
      const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(box.iv, 'base64'));
      d.setAuthTag(Buffer.from(box.tag, 'base64'));
      return JSON.parse(Buffer.concat([d.update(Buffer.from(box.data, 'base64')), d.final()]).toString('utf8'));
    }
  }
  return null;
}
async function applyInbox() {
  try {
    const inbox = readInbox();
    if (!inbox) return;
    const done = await readJSON('inbox-applied', []);
    const fresh = (inbox.batches || []).filter((b) => !done.includes(b.id));
    for (const b of fresh) { await applyActions(b.actions || [], 'task'); done.push(b.id); }
    if (fresh.length) await writeJSON('inbox-applied', done.slice(-500));
  } catch (e) { console.log('inbox error', e.message); }
}

const CF_ACCOUNT = 'b57aea6be2989a950e1e734a301e8a46'; // Cloudflare account id (not secret); env CF_ACCOUNT_ID also works
const HOST = 'swiftprimedesign.com';

export const STATUSES = [
  'found', 'approved', 'contacted', 'followup1', 'followup2', 'replied', 'interested', 'brief_sent', 'qualified',
  'concept_sent', 'revision', 'won', 'delivered',
  'lost_no', 'lost_silent', 'lost_brief', 'lost_ghost', 'lost_price', 'lost_concept', 'bad_lead', 'recontact', 'rejected', 'dnc', 'on_hold', 'queued'
];

async function cached(key, maxAgeMs, fn) {
  const c = await readJSON(key, null);
  if (c && Date.now() - c.at < maxAgeMs) return c.data;
  try {
    const data = await fn();
    await writeJSON(key, { at: Date.now(), data });
    return data;
  } catch (e) {
    return c ? { ...c.data, stale: true, error: String(e.message || e) } : { error: String(e.message || e) };
  }
}

async function cloudflare() {
  const token = env('CF_API_TOKEN');
  if (!token) return { error: 'CF_API_TOKEN missing' };
  let acc = env('CF_ACCOUNT_ID') || CF_ACCOUNT;
  if (!acc) {
    const r = await fetch('https://api.cloudflare.com/client/v4/accounts', { headers: { Authorization: 'Bearer ' + token } });
    const j = await r.json();
    acc = j.result && j.result[0] && j.result[0].id;
    if (!acc) throw new Error('Cloudflare account not readable with this token');
  }
  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const query = `query($acc:String!,$since:Date!,$until:Date!){viewer{accounts(filter:{accountTag:$acc}){
    rumPageloadEventsAdaptiveGroups(limit:5000,filter:{date_geq:$since,date_leq:$until,requestHost:"${HOST}"},orderBy:[date_ASC]){
      count sum{visits} dimensions{date requestPath refererHost}}}}}`;
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { acc, since, until: today() } })
  });
  const j = await r.json();
  if (j.errors && j.errors.length) throw new Error(j.errors[0].message);
  const rows = j.data.viewer.accounts[0].rumPageloadEventsAdaptiveGroups.map((g) => ({
    date: g.dimensions.date, path: g.dimensions.requestPath, ref: g.dimensions.refererHost, views: g.count, visits: g.sum.visits
  }));
  return { rows };
}

async function clarity() {
  const token = env('CLARITY_API_TOKEN');
  if (!token) return { error: 'CLARITY_API_TOKEN missing' };
  const r = await fetch('https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=3&dimension1=URL', {
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
  });
  if (!r.ok) throw new Error('Clarity ' + r.status);
  return { metrics: await r.json() };
}


// ---- Warmerly: campaign stats only (READ-ONLY, 3 Dec 2026) ----
// Lead statuses are written ONLY by the 12:37 sync worker and the 17:53 reply check.
// This function never reads or writes leads.
const WM = 'https://app.warmerly.com/api/v1';
const WM_PROJECT = 'a8d219bc-3780-4854-b993-eeac1258eb57';
const CAMPAIGNS = {
  'b61b6287-27e4-4292-9ee5-da52aaf7698f': 'US – labels',
  '6d27b0ae-2788-492b-8a2f-a00f36db76da': 'LV producers – labels',
  '11c0a815-203f-4390-bc7a-2a7742c1edc0': 'LV – bez vārda',
  'fa9cf352-f985-4dbd-bebc-b90e8b3b0882': 'EU – English'
};

// 14 Dec: each test half's follow-up row (angle | framework) and its target feelings, for the test card
function rowsOf(settings) {
  const out = {};
  for (const b of settings.batches || []) {
    if (b.status === 'closed') continue;
    out[b.id] = {};
    for (const a of b.angles || []) { const fw = (b.frameworks || {})[a], pick = (b.angle4Pick || {})[a]; out[b.id][a] = { row: fu1RowKey(angleOf(a), fw, pick), emotions: emotionsOf(angleOf(a), fw, pick) }; }
  }
  return out;
}
async function wm(path) {
  const r = await fetch(WM + path, { headers: { 'X-Api-Key': env('WARMERLY_API_KEY'), 'X-Project-Id': WM_PROJECT } });
  if (!r.ok) throw new Error('Warmerly ' + r.status + ' ' + path);
  return r.json();
}

async function warmerlyStats() {
  if (!env('WARMERLY_API_KEY')) return { error: 'WARMERLY_API_KEY missing' };
  const out = { campaigns: {}, sent: 0, replied: 0, bounced: 0 };
  for (const [id, name] of Object.entries(CAMPAIGNS)) {
    try {
      const st = await wm('/campaigns/' + id + '/stats');
      out.campaigns[name] = { leads: st.leads, emails: st.emails, rates: st.rates };
      out.sent += st.emails?.sent || 0; out.replied += st.emails?.replied || 0; out.bounced += st.emails?.bounced || 0;
    } catch (e) { out.campaigns[name] = { error: String(e.message || e) }; }
  }
  return out;
}

function setStatus(lead, status, extra = {}) {
  if (!STATUSES.includes(status)) throw new Error('bad status');
  lead.status = status;
  lead.history = lead.history || [];
  lead.history.push({ s: status, at: new Date().toISOString(), ...extra });
}

let pushResult = null;
let notifyQueue = [];
let boardCards = [];   // cards made/changed by this request – returned so a worker gets the card id
async function applyActions(actions, who) {
  const leads = await readJSON('leads', []);
  const leadsBefore = snapshotLeads(leads);          // 7 Dec: save only this request's changes (lost-update fix)
  const byId = Object.fromEntries(leads.map((l) => [l.id, l]));
  let pvdTried = null;
  let board = null, wruns = null; boardCards = [];
  let fi = null, changelog = null, settings = null, health = null, warmerly = null, ig = null, runs = null, links = null, dq = null; pushResult = null; notifyQueue = []; const doneClaims = [];
  for (const a of actions) {
    const l = a.id ? byId[a.id] : null;
    switch (a.type) {
      case 'upsertLead': {                       // task: add or update a lead (matched by id or email)
        const f = a.lead || {};
        let t = f.id ? byId[f.id] : leads.find((x) => f.email && x.email && x.email.toLowerCase() === f.email.toLowerCase());
        if (!t) { t = { id: f.id || uid(), createdAt: new Date().toISOString(), status: 'found', history: [{ s: 'found', at: new Date().toISOString() }] }; leads.push(t); byId[t.id] = t; }
        const { status, personalLines, ...rest } = f;
        if (t.personalLinesEdited && t.personalLinesEdited[lineSlotOf(t)]) delete rest.personalLine;   // C1: never overwrite Rihards' edit
        Object.assign(t, rest);
        mergeLines(t, personalLines); syncLine(t);
        if (rest.facts || rest.factsAuto) applyAngles(t);   // B2 angle points (6 Dec) – recounted whenever facts arrive
        if (status && status !== t.status) setStatus(t, status, { by: who });
        break;
      }
      case 'status': if (l) setStatus(l, a.status, { by: who, note: a.note }); if (l && a.reason) l.reason = a.reason; if (l && a.value != null) l.value = Number(a.value); break;
      case 'field': if (l) { if (a.field === 'personalLine') editLine(l, a.value); else l[a.field] = a.value; } break;   // C1: a line edit marks that angle's slot as Rihards' own
      case 'finderAdd': {                         // 12:37 sync: companies exported from Warmerly's lead finder wait here until the nightly run scores them
        fi = fi || await readJSON('finder-inbox', []);
        const known = new Set(), doms = new Set();
        const dom = (u) => String(u || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
        leads.forEach((x) => { if (x.email) known.add(x.email.toLowerCase()); if (x.website) doms.add(dom(x.website)); });
        fi.forEach((x) => { known.add(x.email); if (x.website) doms.add(dom(x.website)); });
        let added = 0, skipped = 0;
        for (const it of (Array.isArray(a.items) ? a.items : []).slice(0, 100)) {
          const email = String(it.email || '').trim().toLowerCase().slice(0, 200), website = String(it.website || '').trim().slice(0, 300);
          if (!email.includes('@') || known.has(email) || (website && doms.has(dom(website)))) { skipped++; continue; }
          fi.push({ email, company: String(it.company || '').slice(0, 160), website, city: String(it.city || '').slice(0, 80), country: String(it.country || 'US').slice(0, 40), search: String(it.search || '').slice(0, 200), ...(it.source ? { source: String(it.source).slice(0, 40) } : {}), ...(it.niche ? { nicheHint: String(it.niche).slice(0, 60) } : {}), at: new Date().toISOString() });   // 12 Dec: the store database feeds the same list (source + niche hint)
          known.add(email); if (website) doms.add(dom(website)); added++;
        }
        pushResult = { finderAdded: added, finderSkipped: skipped, finderWaiting: fi.length }; break;
      }
      case 'finderDone': {                        // nightly run: remove companies it turned into leads or dropped
        fi = fi || await readJSON('finder-inbox', []);
        const done = new Set((a.emails || []).map((e) => String(e).toLowerCase()));
        await cleanupPhotos(fi.filter((x) => done.has(x.email)), leads);   // dropped companies' photos go; added leads keep theirs
        fi = fi.filter((x) => !done.has(x.email));
        pushResult = { finderWaiting: fi.length }; break;
      }
      case 'pvdTried': {                          // 23 Dec (Rihards): nightly PVD source – mark searched producers so none is searched twice
        if (who !== 'task') throw new Error('pvdTried is for the nightly run');
        pvdTried = pvdTried || await readJSON('pvd-tried', {});
        pushResult = { pvdMarked: markTried(pvdTried, a.items), pvdTried: Object.keys(pvdTried).length }; break;
      }
      case 'pvdRefresh': {                        // download the PVD register again now (normally the 1st of the month)
        if (who !== 'task') throw new Error('pvdRefresh is for the scheduled tasks');
        pushResult = { pvd: await refreshPvd() }; break;
      }
      case 'pvdUpload': {                         // Rihards drops UR-CSV.ZIP into the panel (monthly; the PVD site blocks servers abroad)
        const zb = Buffer.from(String(a.zip || ''), 'base64');
        if (zb.length < 1000 || zb.length > 8e6) throw new Error('PVD file: choose the UR-CSV.ZIP file from the PVD page');
        pushResult = { pvd: await savePvdZip(zb) }; break;
      }
      case 'clearUnmatchedBriefs': await writeJSON('briefs-unmatched', []); break;
      case 'delete': if (l) { leads.splice(leads.indexOf(l), 1); delete byId[a.id]; } break;
      case 'change': changelog = changelog || await readJSON('changelog', []); changelog.unshift({ id: uid(), at: new Date().toISOString(), step: a.step || '', text: String(a.text || '').slice(0, 1500) }); break;
      case 'settings': settings = { ...(await readJSON('settings', {})), ...(a.settings || {}) }; break;
      case 'batchOpen': {                         // B1 (6 Dec): Rihards opens a batch = niche + cohort + two test angles
        settings = settings || await readJSON('settings', {});
        const niche = nicheList(settings).includes(a.niche) ? a.niche : null, cohort = ['new', 'running'].includes(a.cohort) ? a.cohort : null;
        const angles = [...new Set((a.angles || []).map(Number).filter((x) => [1, 2, 3, 4].includes(x)))].sort();
        const frameworks = {};                     // C2: framework per test angle; default (12 Dec) = the same-offer pair, or the angle's default when alone
        const so = angles.length === 2 ? sameOfferPair(angles[0], angles[1]) : null;
        for (const x of angles) {
          const f = (a.frameworks || {})[x] || (so ? so.frameworks[x] : null);
          // Guardrail 3 (Rihards 8 Dec 2026): a framework that is not one of the 14 rows of the follow-up table is refused, never swapped silently
          if (f && !FRAMEWORKS[x].includes(f)) throw new Error('angle ' + x + ': "' + f + '" is not in the follow-up table – pick one of: ' + FRAMEWORKS[x].join(', '));
          frameworks[x] = f || DEFAULT_FRAMEWORK[x];
        }
        if (!niche || !cohort || ![1, 2].includes(angles.length)) throw new Error('batch needs a niche (one of: ' + nicheList(settings).join(', ') + '), a cohort and one or two different angles');
        settings.batches = settings.batches || [];
        const lang = a.lang === 'lv' ? 'lv' : 'en';     // C9: one template = one language
        if (settings.batches.some((b) => b.status !== 'closed' && b.niche === niche && b.cohort === cohort && (b.lang || 'en') === lang)) throw new Error('a batch for this niche, cohort and language is already open – close it first');
        const angle4Pick = {};                      // pure angle 4 framework: Social Proof (lane 4) or Direct Question (lane 5) for the half
        for (const x of angles) if (frameworks[x] === 'Social Proof / Direct Question') angle4Pick[x] = a.angle4Pick === 'dq' ? 'dq' : 'sp';
        const offerNote = angles.length < 2 ? 'one angle only – not a test' : (laneOfHalf({ frameworks, angle4Pick }, angles[0]) === laneOfHalf({ frameworks, angle4Pick }, angles[1]) ? 'same offer in both halves (lane ' + laneOfHalf({ frameworks, angle4Pick }, angles[0]) + ')' : (so && !so.sameOffer ? 'angles ' + angles.join(' and ') + ' share no offer – the result is angle + offer' : 'offers differ (frameworks picked by hand) – the result is angle + offer'));
        settings.batches.push({ id: uid(), niche, cohort, lang, angle4Pick, angles, frameworks, offerNote, size: Math.max(10, Math.min(2000, Number(a.size) || 380)), status: 'open', openedAt: new Date().toISOString() });
        break;
      }
      case 'batchSet': {                          // open ↔ paused, or closed (closed batches take no leads; their unapproved leads go back to the Queue)
        settings = settings || await readJSON('settings', {});
        const b = (settings.batches || []).find((x) => x.id === a.id);
        if (b && ['open', 'paused', 'closed'].includes(a.status) && b.status !== 'closed') {
          b.status = a.status; b[a.status + 'At'] = new Date().toISOString();
          if (a.status === 'closed') { settings.lessons = settings.lessons || []; const cs = lessonCards(b, leads, settings, undefined, await readJSON('wm-snapshot', null)); settings.lessons.push(...cs); if (cs.length) notifyQueue.push(['info', '📝 ' + batchName(b) + ' closed – ' + cs.length + ' lesson card(s) ready. Add your own line in Batches → Lessons if you want.']); }   // Lesson memory (A)
        }
        break;
      }
      case 'winnerOpen': {                        // Winner lane: close the tested batch (lesson cards) and open champion vs one-part challenger
        settings = settings || await readJSON('settings', {});
        const from = (settings.batches || []).find((x) => x.id === a.fromId);
        if (!from) throw new Error('no such batch');
        const champ = Number(a.champion), ch = a.challenger || {};
        if (!(from.angles || []).map(String).includes(String(champ))) throw new Error('the champion must be one of the batch halves');
        const chA = angleOf(ch.angle);
        if (![1, 2, 3, 4].includes(chA) || !FRAMEWORKS[chA].includes(ch.framework)) throw new Error('challenger framework must be one of: ' + (FRAMEWORKS[chA] || []).join(', '));
        if (chA === angleOf(champ) && ch.framework === (from.frameworks || {})[champ] && !(ch.framework === 'Social Proof / Direct Question' && ch.pick)) throw new Error('the challenger must change one part');
        const snapW = await readJSON('wm-snapshot', null);
        const nt = nextTests(leads, { ...settings, batches: [from] }, snapW)[from.id];      // 12 Dec: remember "no setup won" when we move on to the next angle
        if (nt && nt.suggestion && nt.suggestion.noWinner && chA !== angleOf(champ)) { settings.noWinner = settings.noWinner || []; settings.noWinner.push({ ...nt.suggestion.noWinner, at: new Date().toISOString(), text: nt.noWinner || '' }); }
        if (from.status !== 'closed') { from.status = 'closed'; from.closedAt = new Date().toISOString(); settings.lessons = settings.lessons || []; settings.lessons.push(...lessonCards(from, leads, settings, undefined, snapW)); }
        const nb = winnerBatch(from, champ, ch, a.share ? Math.min(0.5, Math.max(0.05, Number(a.share))) : null, uid);
        if ((settings.batches || []).some((b) => b.status !== 'closed' && b.niche === nb.niche && b.cohort === nb.cohort && (b.lang || 'en') === nb.lang)) throw new Error('a batch for this niche, cohort and language is already open – close it first');
        settings.batches.push(nb);
        break;
      }
      case 'nicheSort': {                         // one-time niche sort of old leads from what they sell
        const r = runNicheSort(leads); pushResult = { ...(pushResult || {}), nicheSort: r }; break;
      }
      case 'releaseFromLive': {                   // deploy day: leads removed from the live Warmerly campaigns (0 sent) go back to the batch path
        const ids = new Set(a.ids || []); let n = 0;
        for (const l of leads) if (ids.has(l.id) && l.status === 'approved' && !((l.wm || {}).sent > 0)) {
          delete l.exportedAt; delete l.wm; delete l.wmAdded; l.campaign = String(l.campaign || '').replace(/ \(not in Warmerly yet\)$/, '') + ' (not in Warmerly yet)';
          l.status = 'found'; (l.history = l.history || []).push({ s: 'found', at: new Date().toISOString(), by: who === 'task' ? 'task' : 'Rihards', note: 'removed from the live campaign – goes through the batches' }); n++;
        }
        pushResult = { ...(pushResult || {}), released: n }; break;
      }
      case 'push': {                              // a scheduled task's push to the ntfy app (topic stays private in the settings)
        if (who !== 'task') throw new Error('push is for the scheduled tasks');
        notifyQueue.push([['stop', 'reply', 'warn', 'info'].includes(a.level) ? a.level : 'info', String(a.text || '').slice(0, 1000), a.title ? String(a.title).slice(0, 80) : undefined]);
        break;
      }
      case 'lessonEdit': {                        // Rihards adds his own line to a lesson card and / or changes its scope
        settings = settings || await readJSON('settings', {});
        const list = a.kind === 'note' ? (settings.tplNotes || []) : (settings.lessons || []);
        const x = list.find((y) => y.id === a.id);
        if (!x) throw new Error('no such ' + (a.kind === 'note' ? 'note' : 'lesson'));
        if (a.own != null) x.own = String(a.own).slice(0, 600);
        if (a.scopeKind) { x.scopeKind = a.scopeKind; x.scope = scopeFor(a.scopeKind, x); }
        break;
      }
      case 'diagnose': {                          // D7: the weekly diagnosis (Fridays) – the weekly task sends its data check per half
        settings = settings || await readJSON('settings', {});
        const snap = await readJSON('wm-snapshot', null);
        const pushes = runDiagnosis(leads, settings.batches, snap, settings, a.dataChecks || {});
        for (const t of pushes) await addAlert('info', t);
        break;
      }
      case 'lineReview': {                        // D5: Good / Generic / Wrong on a personal line (+ note)
        const l = leads.find((x) => x.id === a.id);
        if (!l) throw new Error('no such lead');
        reviewLine(l, a.angle || lineSlotOf(l), String(a.verdict || '').toLowerCase(), a.note, who === 'task' ? 'task' : 'Rihards');
        break;
      }
      case 'tplSave': {                           // C9: the Improver (or Rihards) saves the template of one half – email 1 + follow-ups 1–2
        settings = settings || await readJSON('settings', {});
        const b = (settings.batches || []).find((x) => x.id === a.id), ang = Number(a.angle);
        if (!b || b.status === 'closed' || !(b.angles || []).includes(ang)) throw new Error('no open batch with that angle');
        if (halfLocked(leads, b, ang)) throw new Error('angle ' + ang + ' half already sent its first email – template locked; a change needs a new batch');
        let emails = (a.template && a.template.emails) || [];
        if (!emails.length) throw new Error('template has no emails');
        // Rihards 19:42: follow-ups come from the half's offer lane – filled in when the writer sends only email 1
        const lane = laneOfHalf(b, ang);
        if (lane && !emails.some((e) => e.step === 'fu1' || e.step === 'fu2') && (b.lang || 'en') === 'en') emails = [...emails, ...laneFollowups(lane, angleOf(ang), (b.frameworks || {})[ang], (b.angle4Pick || {})[ang])];
        // Lesson memory (B): Rihards' "why I changed it" note, with the old and new email 1
        if (a.note && String(a.note).trim()) {
          const old1 = (((b.templates || {})[ang] || {}).emails || []).find((e) => e.step === 'email1'), new1 = emails.find((e) => e.step === 'email1');
          settings.tplNotes = settings.tplNotes || [];
          settings.tplNotes.push(editNote(b, ang, a.note, a.scopeKind, old1 && old1.body, new1 && new1.body));
        }
        b.templates = b.templates || {}; b.templates[ang] = { emails, savedAt: new Date().toISOString(), by: a.by || 'Improver' };
        if (a.subjectMode) b.subjectMode = a.subjectMode === 'shared' ? 'shared' : 'per-angle';
        delete b.goAt;                                // any change needs a new Go
        break;
      }
      case 'noteRetire': {                        // 14 Dec (Rihards): switch an edit note or lesson off (kept, can be switched back on)
        settings = settings || await readJSON('settings', {});
        const n = [...(settings.tplNotes || []), ...(settings.lessons || [])].find((x) => x.id === a.id);
        if (!n) throw new Error('no note or lesson with that id');
        if (a.retired === false) delete n.retired; else n.retired = { at: new Date().toISOString(), why: String(a.why || '').slice(0, 300) };
        break;
      }
      case 'tplRedo': {                           // 13 Dec: Rihards sends a written email back to the Improver with his reason
        settings = settings || await readJSON('settings', {});
        const b = (settings.batches || []).find((x) => x.id === a.id), ang = Number(a.angle);
        const tpl = b && (b.templates || {})[ang];
        if (!b || b.status === 'closed' || !tpl) throw new Error('no written email for that half');
        if (halfLocked(leads, b, ang)) throw new Error('angle ' + ang + ' half already sent its first email – locked');
        const note = String(a.note || '').trim();
        if (!note) throw new Error('write what the Improver should change');
        tpl.redo = { at: new Date().toISOString(), note: note.slice(0, 600) };
        settings.tplNotes = settings.tplNotes || [];
        const e1 = (tpl.emails || []).find((e) => e.step === 'email1');
        settings.tplNotes.push(editNote(b, ang, note, a.scopeKind, e1 && e1.body, e1 && e1.body));
        delete b.goAt;
        break;
      }
      case 'tplGo': {                             // C9: Rihards presses Go – only when every check passes for both halves
        settings = settings || await readJSON('settings', {});
        const b = (settings.batches || []).find((x) => x.id === a.id);
        if (!b) throw new Error('no such batch');
        if (a.subjectMode) b.subjectMode = a.subjectMode === 'shared' ? 'shared' : 'per-angle';
        runSelfCheck(leads, settings.batches);
        const block = goBlockers(b);
        if (block.length) throw new Error('Go blocked: ' + block.join(' · '));
        b.goAt = new Date().toISOString(); b.tested = testedLabel(b);
        b.opensTracked = !!settings.opensReady;   // 12 Dec: opens judge an angle test only when tracking was on from its first email
        const noLink = (b.angles || []).filter((x) => !(b.wmCampaign || {})[x]);
        if (noLink.length) notifyQueue.push(['info', '🔗 ' + batchName(b) + ': Go pressed – create the Warmerly campaign(s) and paste the link for angle ' + noLink.join(' and ') + '.']);
        break;
      }
      case 'batchCampaign': {                     // C9: the Warmerly campaign (draft) of one half – its id, set once
        settings = settings || await readJSON('settings', {});
        const b = (settings.batches || []).find((x) => x.id === a.id), ang = Number(a.angle);
        const m = String(a.campaignId || '').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);   // id or a pasted link that contains it
        if (!b || !(b.angles || []).includes(ang) || !m) throw new Error('need batch, angle and a Warmerly campaign link or id');
        if (Object.values(b.wmCampaign || {}).includes(m[0].toLowerCase())) throw new Error('that campaign is already used by the other half');
        if (WM_CAMPS[m[0].toLowerCase()]) throw new Error('that is one of the live campaigns – a batch half needs its own new campaign');
        if ((settings.batches || []).some((x) => x.id !== b.id && Object.values(x.wmCampaign || {}).includes(m[0].toLowerCase()))) throw new Error('that campaign belongs to another batch');
        b.wmCampaign = { ...(b.wmCampaign || {}), [ang]: m[0].toLowerCase() };
        break;
      }
      case 'health': health = { ...(await readJSON('health', {})), ...(a.health || {}), updatedAt: new Date().toISOString() }; break;
      case 'warmerly': warmerly = { at: new Date().toISOString(), ...(a.data || {}) }; break;
      case 'pushWarmerly': {                      // add approved leads to a Warmerly campaign (stays draft until you press Start)
        const camp = Object.entries(CAMPAIGNS).find(([, n]) => n === a.campaign);
        if (!camp) throw new Error('unknown campaign ' + a.campaign);
        const todo = leads.filter((x) => x.status === 'approved' && x.email && !x.wmAdded && (x.campaign || '').startsWith(a.campaign.split(' –')[0]));
        if (!todo.length) break;
        const body = { leads: todo.map((x) => ({ email: x.email, firstName: x.firstName || '', lastName: '', companyName: x.company || '', customVars: { personal_line: lineToSend(x) } })) };
        const r = await fetch(WM + '/campaigns/' + camp[0] + '/leads', { method: 'POST', headers: { 'X-Api-Key': env('WARMERLY_API_KEY'), 'X-Project-Id': WM_PROJECT, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const txt = await r.text();
        if (!r.ok) throw new Error('Warmerly ' + r.status + ' ' + txt.slice(0, 300));
        todo.forEach((x) => { x.wmAdded = new Date().toISOString(); });
        pushResult = { added: todo.length, response: txt.slice(0, 500) };
        break;
      }
      case 'run': {                               // lead-search run log (nightly task or Start-now)
        runs = runs || await readJSON('runs', []);
        runs.unshift({ id: uid(), at: new Date().toISOString(), ...(a.run || {}) });
        runs = runs.slice(0, 400);   // 12 Dec: keep 6+ months of nightly runs (was 90 entries ≈ 3 months)
        break;
      }
      case 'conceptLink': {                       // tracked link to the concept page (any https URL)
        if (!l) break;
        const url = String(a.url || '').trim();
        if (!/^https:\/\/[^\s]{4,500}$/.test(url)) { pushResult = { error: 'Link must start with https://' }; break; }
        links = links || await readJSON('brief-links', {});
        const code = crypto.randomBytes(4).toString('base64url').replace(/[-_]/g, 'x').slice(0, 6);
        links[code] = { id: l.id, kind: 'concept', url, at: new Date().toISOString() };
        l.conceptLinks = l.conceptLinks || [];
        l.conceptLinks.push({ code, url, at: links[code].at });
        if (['qualified', 'brief_sent', 'interested', 'replied'].includes(l.status)) setStatus(l, 'concept_sent', { by: who, note: 'concept link made' });
        pushResult = { code }; break;
      }
      case 'exampleLink': {                       // personal tracked link to the example in follow-up 1 (one per lead, reused)
        if (!l) break;
        const url = String(a.url || 'https://swiftprimedesign.com/mill').trim();
        if (!/^https:\/\/[^\s]{4,500}$/.test(url)) { pushResult = { error: 'Link must start with https://' }; break; }
        links = links || await readJSON('brief-links', {});
        if (l.exampleCode && links[l.exampleCode]) { links[l.exampleCode].url = url; }
        else {
          const code = crypto.randomBytes(4).toString('base64url').replace(/[-_]/g, 'x').slice(0, 6);
          links[code] = { id: l.id, kind: 'example', url, at: new Date().toISOString() };
          l.exampleCode = code;
        }
        l.exampleUrl = url;
        pushResult = pushResult && pushResult.examples ? pushResult : { examples: {} };
        pushResult.examples[l.id] = 'https://swiftprimedesign.com/b/' + l.exampleCode; break;
      }
      case 'briefLink': {                         // make a personal, tracked brief link for a lead
        if (!l) break;
        links = links || await readJSON('brief-links', {});
        const code = crypto.randomBytes(4).toString('base64url').replace(/[-_]/g, 'x').slice(0, 6);
        links[code] = { id: l.id, form: String(a.form || 'labels-en'), at: new Date().toISOString() };
        l.briefLinks = l.briefLinks || [];
        l.briefLinks.push({ code, form: links[code].form, at: links[code].at });
        if (['interested', 'replied', 'contacted', 'followup1', 'followup2', 'lost_silent'].includes(l.status)) setStatus(l, 'brief_sent', { by: who, note: 'brief link made' });
        pushResult = { code };
        break;
      }
      case 'queueDraft': {                        // task: a draft for the Gmail script to write (keeps links clean)
        dq = dq || await readJSON('draft-queue', []);
        const d = a.draft || {};
        if (!d.to || !d.body) { pushResult = { error: 'draft needs to + body' }; break; }
        const kindD = d.kind || '';
        const dup = d.leadId && kindD && dq.some((x) => x.leadId === d.leadId && x.kind === kindD && (x.status === 'pending' || (kindD === 'noq' && x.status !== 'failed')));
        if (dup) { pushResult = { skipped: 'duplicate draft (' + kindD + ') for this lead' }; break; }
        const qid = uid();
        let body = String(d.body);
        if (d.kind === 'audit') {                // 30 Dec: mini-audit delivery – text ends with "Rihards"; approved sign-off + stop footer added here
          const stA = await readJSON('settings', {}); const rrA = rulesWithTexts(stA.replyRules || {}, stA);   // 2 Jan 2027: one copy
          const la = byId[d.leadId] || { campaign: '', country: '' };
          if (!/\nRihards\s*$/.test(body) || !rrA.signoff || !rrA.footer) { pushResult = { error: 'audit draft must end with "Rihards"' }; break; }
          body = bodyFromText(rrA, la, body);
        }
        dq.push({ qid, leadId: d.leadId || '', to: String(d.to).toLowerCase(), threadId: d.threadId || '', subject: d.subject || '', body, kind: d.kind || '', status: 'pending', at: new Date().toISOString() });
        pushResult = { qid }; break;
      }
      case 'draftDone': {                         // gmail script: draft written (or failed)
        dq = dq || await readJSON('draft-queue', []);
        const q = dq.find((x) => x.qid === a.qid);
        if (q) { q.status = a.error ? 'failed' : 'done'; q.doneAt = new Date().toISOString(); if (a.error) q.error = String(a.error).slice(0, 300); if (a.draftId) q.draftId = a.draftId;
          /* 4 Dec 2026: the Gmail draft writer pushes "draft ready" / "draft failed" itself */ }
        break;
      }
      case 'replyApply': {                        // reply doorbell: Claude sorted a new reply – check it and save it
        if (!l) { pushResult = { error: 'lead not found' }; break; }
        dq = dq || await readJSON('draft-queue', []);
        const stR = await readJSON('settings', {});      // read only – never write settings back from here
        const addLead = (f) => {                   // 30 Dec: a referred colleague becomes a new lead (never a duplicate)
          const ex = leads.find((x) => x.email && x.email.toLowerCase() === f.email);
          if (ex) return { id: ex.id, created: false };
          const nl = { id: uid(), createdAt: new Date().toISOString(), status: 'found', history: [{ s: 'found', at: new Date().toISOString(), by: 'doorbell', note: 'referred' }], ...f };
          leads.push(nl); byId[nl.id] = nl; return { id: nl.id, created: true };
        };
        const r = applyReply(l, a, { setStatus, dq, settings: stR, addLead });
        if (r.notify) notifyQueue.push(r.notify);
        if (a.usage) { wruns = wruns || await readJSON('worker-runs', []); workerRun(wruns, { name: 'Reply worker', usage: a.usage, ok: !r.error, note: 'doorbell reply' }); }   // 2 Jan 2027: real token counts → cost
        if (!r.skipped) doneClaims.push([a.reply.messageId, l.id]);
        pushResult = r; break;
      }
      case 'emergencyPause': { pushResult = await emergencyPause(String(a.reason || 'stopped by ' + who).slice(0, 300), who); break; }
      case 'emergencyResume': { pushResult = await emergencyResume(who); break; }
      case 'wmRefresh': { pushResult = await hourly(); break; }
      case 'wmBalanceNow': { const snap = await readJSON('wm-snapshot', null); pushResult = snap ? await pipeline(snap, { forceBalance: true }) : { error: 'no snapshot yet' }; break; }
      case 'wmSetLimit': {                        // set one campaign's daily limit (manual / test)
        if (!WM_CAMPS[a.campaignId] || !(Number(a.limit) >= 1 && Number(a.limit) <= 50)) { pushResult = { error: 'bad campaign or limit' }; break; }
        await wmApi('/campaigns/' + a.campaignId, { method: 'PATCH', body: { dailyLimit: Number(a.limit) } });
        const c = await wmApi('/campaigns/' + a.campaignId);
        pushResult = { dailyLimit: (c.campaign || c).dailyLimit }; break;
      }
      case 'alertsPushed': {                      // a Claude worker pushed these alerts to Rihards' phone
        const al = await readJSON('alerts', []);
        const ids = new Set(a.ids || []);
        al.forEach((x) => { if (ids.has(x.id)) x.pushed = true; });
        await writeJSON('alerts', al); break;
      }
      case 'boardAsk': case 'boardTask': case 'boardAnswer': case 'boardClose': {   // 2 Jan 2027: request board (workers ask the owner, never guess)
        board = board || await readJSON('board', []);
        const r = boardAct(board, a, who, undefined, uid);
        boardCards.push(r.card);
        if (r.push) notifyQueue.push(r.push);
        break;
      }
      case 'textSave': {                            // 2 Jan 2027: Rihards edits a text or price line (the one copy; workers propose changes on the board)
        if (who !== 'you') throw new Error('only Rihards saves texts – workers ask on the board');
        settings = settings || await readJSON('settings', {});
        settings.texts = textSave(settings.texts, a);
        changelog = changelog || await readJSON('changelog', []);
        changelog.unshift({ id: uid(), at: new Date().toISOString(), step: 'Texts', text: 'Text "' + a.key + '" changed by Rihards' });
        break;
      }
      case 'imageJob': case 'imageDone': {          // 2 Jan 2027: Gemini jobs – queued by the Image worker, run by the image maker script
        if (who !== 'task') throw new Error('image jobs are for the workers');
        const ij = await readJSON('image-jobs', []);
        const j = a.type === 'imageJob' ? imageJob(ij, a, uid) : imageDone(ij, a);
        await writeJSON('image-jobs', ij);
        pushResult = { job: j };
        if (a.type === 'imageDone') { wruns = wruns || await readJSON('worker-runs', []); workerRun(wruns, { name: 'Image worker', ok: !a.error, costUsd: a.usd, note: (j.project || '') + ' ' + (j.shot || '') + (a.error ? ' failed' : '') }); }
        break;
      }
      case 'codeSync': {                            // 2 Jan 2027: the live Apps Script code (tools/code-sync.gs)
        if (who !== 'task') throw new Error('codeSync is for the code sync script');
        await writeJSON('code-sync', codeSyncSave(await readJSON('code-sync', null), a.projects));
        break;
      }
      case 'workerRun': {                           // 2 Jan 2027: a worker logs its run (ok, time, cost) → Workers tab
        if (who !== 'task') throw new Error('workerRun is for the workers');
        wruns = wruns || await readJSON('worker-runs', []);
        workerRun(wruns, a);
        break;
      }
      case 'workerSwitch': {                        // 2 Jan 2027: Rihards switches a worker on/off (it stops at the start of its next run)
        if (who !== 'you') throw new Error('only Rihards switches workers');
        if (!WORKERS.some((w) => w.name === a.name)) throw new Error('unknown worker');
        settings = settings || await readJSON('settings', {});
        settings.workersOff = { ...(settings.workersOff || {}) };
        if (a.on) delete settings.workersOff[a.name]; else settings.workersOff[a.name] = new Date().toISOString();
        if (a.name === 'Reply worker') settings.replyRules = { ...(settings.replyRules || {}), enabled: !!a.on };   // the doorbell already obeys this
        changelog = changelog || await readJSON('changelog', []);
        changelog.unshift({ id: uid(), at: new Date().toISOString(), step: 'Workers', text: a.name + ' switched ' + (a.on ? 'ON' : 'OFF') + ' by Rihards' });
        break;
      }
      case 'ig': ig = ig || await readJSON('ig', {}); ig[today()] = { ...(ig[today()] || {}), ...(a.counts || {}) }; break;
    }
  }
  {                                               // B1/B3: sort new leads into open batches or the Queue (does nothing until a batch is opened)
    const st = settings || await readJSON('settings', {});
    routeLeads(leads, st.batches);
    runSelfCheck(leads, st.batches);              // C8: rendered batch emails checked per lead
    if (settings) settings.lineAngles = lineAngles(settings.batches);   // C2: which angles the nightly run writes personal lines for
  }
  await saveLeads(leads, leadsBefore);
  for (const [m, i] of doneClaims) await markDone(m, i);
  if (changelog) await writeJSON('changelog', changelog);
  if (settings) await writeJSON('settings', settings);
  if (health) await writeJSON('health', health);
  if (warmerly) await writeJSON('warmerly', warmerly);
  if (ig) await writeJSON('ig', ig);
  if (board) await writeJSON('board', board);
  if (wruns) await writeJSON('worker-runs', wruns);
  if (runs) await writeJSON('runs', runs);
  if (links) await writeJSON('brief-links', links);
  if (fi) await writeJSON('finder-inbox', fi);
  if (pvdTried) await writeJSON('pvd-tried', pvdTried);
  if (dq) await writeJSON('draft-queue', dq.filter((x) => x.status === 'pending' || Date.now() - new Date(x.doneAt || x.at).getTime() < 14 * 864e5));
  return leads.length;
}

// ---- live tests (3 Dec 2026): prove stop / automatic stop / holidays / bounce / ntfy work ----
async function campStatuses() {
  const out = {};
  for (const [id, c] of Object.entries(WM_CAMPS)) { try { const r = await wmApi('/campaigns/' + id); out[c.name] = (r.campaign || r).status; } catch (e) { out[c.name] = 'error'; } }
  return out;
}
async function runTest(kind) {
  const res = { kind, steps: [] };
  const step = (name, data) => res.steps.push({ name, ...data });
  if (kind === 'ntfy') { step('push', { ok: await ntfy('info', '✅ Test: ntfy works – Swiftprime alerts will arrive here.', 'Swiftprime test') }); return res; }
  if (kind === 'bounce') {
    for (const l of [{ company: 'TEST address that does not exist', email: 'info@no-such-domain-zq7731.lv', status: 'contacted' }, { company: 'TEST catch-all domain', email: 'no-such-person-7731@swiftprimedesign.com', status: 'contacted' }]) {
      const log = [], alerts = [];
      const outcome = await handleBounce(l, log, alerts);   // test leads only – nothing is saved
      step(l.company, { outcome, verify: l.bounceCheck, statusAfter: l.status, alert: alerts.map((a) => a[1]) });
    }
    return res;
  }
  const before = await campStatuses(); step('before', { campaigns: before });
  if (kind === 'stop') {
    step('pause', await emergencyPause('TEST – manual stop (not a real problem)', 'test'));
    step('while stopped', { campaigns: await campStatuses() });
    step('resume', await emergencyResume('test'));
  } else if (kind === 'autostop') {
    const r = await hourly({ inject: { level: 'stop', code: 'test', text: 'TEST – automatic stop drill (not a real problem)' }, skipPipeline: true });
    step('hourly check', { problems: r.problems.map((p) => p.code), stopped: r.stopped });
    step('while stopped', { campaigns: await campStatuses() });
    step('resume', await emergencyResume('test'));
  } else if (kind === 'holiday') {
    let st = await readJSON('settings', {}); const log = [], al = [];
    await holidays(st, log, al, { force: true, entry: ['TEST', 'pause', ['all'], 'TEST holiday drill'] }); await writeJSON('settings', st);
    step('holiday pause', { log, holidayPaused: st.holidayPaused });
    step('while paused', { campaigns: await campStatuses() });
    st = await readJSON('settings', {}); const log2 = [];
    await holidays(st, log2, al, { force: true, entry: ['TEST', 'resume', ['all'], 'TEST holiday drill'] }); st.holidayDone = null; await writeJSON('settings', st);
    step('holiday resume', { log: log2, holidayPaused: st.holidayPaused });
  } else return { error: 'unknown test' };
  const after = await campStatuses(); step('after', { campaigns: after });
  res.passed = Object.keys(before).every((k) => before[k] === after[k]);
  return res;
}

// Winner lane suggestion per batch: the half with the higher reply rate is the champion (Rihards picks in the panel)
const challengeFor = (leads, settings, snap) => nextTests(leads, settings || {}, snap);   // 12 Dec: lib/nexttest.mjs

export default async (req) => {
  const url = new URL(req.url);
  const task = url.searchParams.get('src') === 'task';
  if (task ? !hasApiKey(req) : !isLoggedIn(req)) return json({ error: 'unauthorized' }, 401);

  if (req.method === 'POST') {
    let body = {};
    try { body = await req.json(); } catch {}
    const acts = Array.isArray(body.actions) ? body.actions : [];
    if (acts.length === 1 && ['claimReply', 'releaseReply'].includes(acts[0].type)) {   // reply doorbell claims (own store)
      try {
        const x = acts[0];
        if (x.type === 'claimReply') return json({ ok: true, push: await claimReply(await readJSON('leads', []), { messageId: x.messageId, leadId: x.leadId, by: x.by || (task ? 'task' : 'you') }) });
        const out = await releaseReply(x);
        if (out.notify) await ntfy(...out.notify);
        return json({ ok: true, push: out });
      } catch (e) { return json({ error: String(e.message || e) }, 400); }
    }
    if (task && acts.length === 1 && acts[0].type === 'exampleImgSave') {   // 30 Dec: store an approved before/after image (key only)
      const x = acts[0];
      if (!imageNameOk(x.name)) return json({ error: 'not an approved image name' }, 400);
      const buf = Buffer.from(String(x.b64 || ''), 'base64');
      if (buf.length < 1000 || buf.length > 400000 || buf[0] !== 0xff || buf[1] !== 0xd8) return json({ error: 'needs a JPG under 400 KB' }, 400);
      await getStore({ name: 'example-images', consistency: 'strong' }).set(x.name, buf);
      return json({ ok: true, push: { saved: x.name, bytes: buf.length } });
    }
    if (acts.length === 1 && acts[0].type === 'siteReadNow') {   // read the next waiting websites now (manual / test)
      try { return json({ ok: true, push: await siteReader({ force: true }) }); } catch (e) { return json({ error: String(e.message || e) }, 400); }
    }
    if (acts.length === 1 && acts[0].type === 'stageCheckNow') {   // new/running proof check now (manual / test); ids = only these leads
      try { return json({ ok: true, push: await stageCheck({ force: true, ids: Array.isArray(acts[0].ids) ? acts[0].ids.slice(0, 6) : null }) }); } catch (e) { return json({ error: String(e.message || e) }, 400); }
    }
    const WM_ONLY = ['wmTest', 'wmRefresh', 'wmFinderNow', 'wmBalanceNow', 'emergencyPause', 'emergencyResume', 'wmSetLimit'];
    if (acts.length && acts.every((x) => WM_ONLY.includes(x.type))) {   // these save their own data – never wrap them in the leads write
      try {
        let out = null;
        for (const x of acts) {
          if (x.type === 'wmTest') out = await runTest(x.kind);
          else if (x.type === 'wmRefresh') out = await hourly();
          else if (x.type === 'wmFinderNow') { const snap = await readJSON('wm-snapshot', null); out = snap ? await pipeline(snap, { forceFinder: true }) : { error: 'no snapshot yet' }; }
          else if (x.type === 'wmBalanceNow') { const snap = await readJSON('wm-snapshot', null); out = snap ? await pipeline(snap, { forceBalance: true }) : { error: 'no snapshot yet' }; }
          else if (x.type === 'emergencyPause') out = await emergencyPause(String(x.reason || 'stopped by ' + (task ? 'task' : 'you')).slice(0, 300), task ? 'task' : 'you');
          else if (x.type === 'emergencyResume') out = await emergencyResume(task ? 'task' : 'you');
          else if (x.type === 'wmSetLimit') {
            if (!WM_CAMPS[x.campaignId] || !(Number(x.limit) >= 1 && Number(x.limit) <= 50)) { out = { error: 'bad campaign or limit' }; continue; }
            await wmApi('/campaigns/' + x.campaignId, { method: 'PATCH', body: { dailyLimit: Number(x.limit) } });
            const c = await wmApi('/campaigns/' + x.campaignId); out = { dailyLimit: (c.campaign || c).dailyLimit };
          }
        }
        return json({ ok: true, push: out });
      } catch (e) { return json({ error: String(e.message || e) }, 400); }
    }
    try {
      const n = await applyActions(Array.isArray(body.actions) ? body.actions : [], task ? 'task' : 'you');
      for (const x of notifyQueue) await ntfy(...x);
      return json({ ok: true, leads: n, push: pushResult, ...(boardCards.length ? { board: boardCards } : {}) });
    } catch (e) { return json({ error: String(e.message || e) }, 400); }
  }

  if (task && url.searchParams.get('drafts') === '1') {   // fast path for the Gmail draft script
    const dqAll = await readJSON('draft-queue', []);
    const recentFail = (x) => x.status === 'failed' && Date.now() - new Date(x.doneAt || x.at).getTime() < 3 * 864e5;
    return json({ draftQueue: dqAll.filter((x) => x.status === 'pending'), draftFailed: dqAll.filter(recentFail) });
  }

  if (task && url.searchParams.get('improver') === '1') {  // Improver draft step: which batch halves need an email, with everything needed to write it
    const lds = await readJSON('leads', []), st = await readJSON('settings', {});
    runSelfCheck(lds, st.batches);
    return json({ needs: improverQueue(lds, st) });
  }

  if (task && url.searchParams.get('pvd')) {              // 23 Dec: next untried PVD producers for the nightly run (+ pool / tried counts)
    return json(await pvdStatus(await readJSON('leads', []), Number(url.searchParams.get('pvd')) || 15));
  }

  if (task && url.searchParams.get('comp') === '1') {      // A6: comparison pool for the nightly run – other brands per search word with their photo keys
    return json({ pool: await readJSON('comp-pool', {}) });
  }

  if (task && url.searchParams.get('photo')) {             // a stored website photo for the nightly run (key-protected)
    const key = url.searchParams.get('photo');
    const r = await sitePhotos().getWithMetadata(key, { type: 'arrayBuffer' });
    if (!r || !r.data) return json({ error: 'no such photo' }, 404);
    return new Response(r.data, { headers: { 'Content-Type': (r.metadata && r.metadata.type) || 'image/jpeg', 'Cache-Control': 'no-store' } });
  }

  if (task && url.searchParams.get('exampleImg')) {         // 30 Dec: before/after images for yes-reply drafts – private, key only
    const name = String(url.searchParams.get('exampleImg'));
    if (!imageNameOk(name)) return json({ error: 'unknown image' }, 404);
    const r = await getStore({ name: 'example-images', consistency: 'strong' }).get(name, { type: 'arrayBuffer' });
    if (!r) return json({ error: 'image not uploaded yet' }, 404);
    return new Response(r, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' } });
  }

  if (task && url.searchParams.get('texts')) {              // 2 Jan 2027: every worker reads texts & prices from here (?texts=1 all, ?texts=<key> one)
    const all = allTexts(await readJSON('settings', {})); const q = String(url.searchParams.get('texts'));
    return json(q === '1' ? all : (all[q] || { error: 'no text ' + q, keys: Object.keys(all) }));
  }
  if (task && url.searchParams.get('images')) {             // 2 Jan 2027: ?images=pending (image maker) or ?images=all (Image worker)
    const ij = await readJSON('image-jobs', []);
    return json({ jobs: url.searchParams.get('images') === 'pending' ? ij.filter((j) => j.status === 'pending').slice(0, 5) : ij.slice(0, 100) });
  }
  if (task && url.searchParams.get('code')) {               // 2 Jan 2027: a worker reads the live Apps Script code (?code=1 list, ?code=<project name> files)
    return json(codeSyncRead(await readJSON('code-sync', null), String(url.searchParams.get('code'))));
  }
  if (task && url.searchParams.get('board')) {              // 2 Jan 2027: a worker reads its open cards (?board=<worker name>)
    const st0 = await readJSON('settings', {});
    return json(boardFor(await readJSON('board', []), String(url.searchParams.get('board')), st0.workersOff || {}));
  }
  if (task && url.searchParams.get('doorbell') === '1') {   // fast path for the Gmail reply doorbell
    const [lds, st] = await Promise.all([readJSON('leads', []), readJSON('settings', {})]);
    const keep = ['id', 'email', 'company', 'firstName', 'campaign', 'country', 'status', 'reason', 'lastReplyId', 'repliedAfter', 'noQuestionAt', 'briefLinks', 'conceptLinks', 'lane', 'niche'];
    const rr = st.replyRules || {};
    // 31 Dec: the angle the lead's emails used (same rule as the panel: batch angle, else the batch half's angle, else the top angle)
    // 31 Dec: what the lead told us earlier (brief answers by email or form), short, so drafts speak about THEIR business
    const factsOf = (x) => { const b = x.briefAnswers && typeof x.briefAnswers === 'object' ? x.briefAnswers : null; if (!b) return null; const t = Object.entries(b).filter(([, v]) => v).map(([k, v]) => k + ': ' + String(v).slice(0, 300)).join(' | '); return t ? t.slice(0, 1200) : null; };
    const angOf = (k) => { const n = +k; return n > 4 ? n % 10 : n; };
    const angleOf = (x) => { const a = Number(x.batchAngle) || angOf(x.batchHalf) || Number(x.angle) || 0; return a >= 1 && a <= 4 ? a : null; };
    return json({ today: today(), leads: lds.filter((x) => x.email).map((x) => { const o = Object.fromEntries(keep.filter((k) => x[k] != null).map((k) => [k, Array.isArray(x[k]) ? x[k].length : x[k]])); const a = angleOf(x); if (a) o.angle = a; const f = factsOf(x); if (f) o.facts = f; return o; }),
      rules: { model: rr.model || 'claude-sonnet-5-5', classifier: fillTexts(rr.classifier || '', allTexts(st)), enabled: rr.enabled !== false } });
  }

  if (task && url.searchParams.get('health') === '1') {   // morning check: fresh look at mailbox / DNS / website / bounces
    const prev = await readJSON('wm-snapshot', null);
    const s = await snapshot();
    const probs = problems(s, prev);
    const settings = await readJSON('settings', {});
    return json({ at: s.at, problems: probs, mailbox: s.mailbox, dns: s.dns, site: s.site, errors: s.errors, emergencyPaused: settings.emergencyPaused || null, backupUrl: env('SITE_NAME') ? 'https://' + env('SITE_NAME') + '.netlify.app' : null });
  }

  await applyInbox();
  const month = today().slice(0, 7);
  const prev = new Date(Date.now() - 31 * 864e5).toISOString().slice(0, 7);
  const [leads, changelog, settings, health, warmerly, ig, c1, c2, cf, cl, runs, briefsUnmatched, finderInbox] = await Promise.all([
    readJSON('leads', []), readJSON('changelog', []), readJSON('settings', {}), readJSON('health', {}),
    readJSON('warmerly', null), readJSON('ig', {}), readJSON('clicks-' + prev, {}), readJSON('clicks-' + month, {}),
    cached('cache-cf2', 3 * 3600e3, cloudflare), cached('cache-clarity', 3 * 3600e3, clarity), readJSON('runs', []), readJSON('briefs-unmatched', []), readJSON('finder-inbox', [])
  ]);
  const [wmSnapshot, alerts] = await Promise.all([readJSON('wm-snapshot', null), readJSON('alerts', [])]);
  const wmData = await cached('cache-warmerly-stats', 3600e3, warmerlyStats);
  const leadsNow = leads;
  return json({ now: new Date().toISOString(), leads: leadsNow, lineExamples: lineExamples(leadsNow), supply: supplyBySource(leadsNow, runs), pvd: await pvdSummary(leadsNow).catch(() => null), niches: byNiche(leadsNow), morning: morningList(leadsNow, settings || {}), ready: readyGroups(leadsNow, settings || {}), rows: rowsOf(settings || {}), slices: bySlice(leadsNow, (url.searchParams.get('dims') || 'niche,cohort,angle,framework').split(',')), challenge: challengeFor(leadsNow, settings, wmSnapshot), changelog, settings, health, warmerly: wmData || warmerly, ig, clicks: { ...c1, ...c2 }, cloudflare: cf, clarity: cl, statuses: STATUSES, runs, briefsUnmatched, finderInbox, wmSnapshot, alerts: alerts.slice(0, 30), texts: allTexts(settings || {}), board: boardSummary(await readJSON('board', []), await readJSON('worker-runs', []), (settings || {}).workersOff || {}), backupUrl: env('SITE_NAME') ? 'https://' + env('SITE_NAME') + '.netlify.app' : null, canStartRun: !!(env('ROUTINE_FIRE_URL') && env('ROUTINE_TOKEN')) });
};

export const config = { path: '/api/data' };
