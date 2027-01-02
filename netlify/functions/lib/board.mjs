// Request board (2 Jan 2027, workers plan Step 2): workers ask the owner of a fact instead of guessing.
// One card = one question or one task. Stored under the 'board' key as a list (newest first).
// Card: { id, at, from, to, kind: 'ask'|'task'|'decide', what, leadId?, by?, status: 'open'|'answered'|'done'|'rejected',
//         answer?, answeredBy?, answeredAt?, note? }
// 'Rihards' is an owner like any other: cards to him are the "Waiting for you" list.

// The owner map (Job descriptions doc, Part 2). Keys are what workers ask about.
export const OWNERS = {
  lead: 'Panel', status: 'Panel', brief: 'Panel', batch: 'Panel', reply: 'Panel',
  text: 'Rules keeper', price: 'Rules keeper', replyRules: 'Panel',
  code: 'Code sync', gmail: 'Gmail', warmerly: 'Warmerly',
  concept: 'Rihards', image: 'Image worker', website: 'Website worker',
  roadmap: 'Status worker', decision: 'Rihards'
};

// The workers (List B). status: running | exists | new. runs = when it runs.
export const WORKERS = [
  { name: 'Dispatcher', job: 'Sends your tasks to the right worker', runs: 'when a task arrives', status: 'new' },
  { name: 'Lead worker', job: 'Finds and checks new leads', runs: '04:37 daily + panel button', status: 'running' },
  { name: 'Email worker', job: 'Writes the batch cold emails (Improver)', runs: '09:41 · 13:41 · 16:41', status: 'running' },
  { name: 'Sending watcher', job: 'Warmerly slots, ramp, tracking, sync alerts', runs: 'weekdays + hourly', status: 'running' },
  { name: 'Reply worker', job: 'Sorts replies, queues drafts and follow-ups', runs: 'every 10 min + 17:53', status: 'running' },
  { name: 'Draft writer', job: 'Writes queued drafts into Gmail', runs: 'every 10 min', status: 'running' },
  { name: 'Design workers', job: 'Brief, research, design, feedback, checker', runs: 'when you work on a concept', status: 'exists' },
  { name: 'Concept coordinator', job: 'Brief for the design workers, 48 h, concept link + email', runs: 'when a lead is qualified', status: 'new' },
  { name: 'Client worker', job: 'Offer, Step 4, payment check, print files, dates', runs: 'when a lead says go', status: 'new' },
  { name: 'Stats worker', job: 'Milestones, monthly report, Friday check', runs: '14:23 daily · Fri 17:00', status: 'running' },
  { name: 'Rules keeper', job: 'One copy of texts and prices', runs: 'when a rule changes', status: 'new' },
  { name: 'Image worker', job: 'Mockups + flat labels in the house look', runs: 'on request', status: 'new' },
  { name: 'Website worker', job: 'Site pages + portfolio, preview before deploy', runs: 'on request', status: 'new' },
  { name: 'Status worker', job: 'Keeps the roadmap and status doc current', runs: 'daily', status: 'new' },
  { name: 'Tester', job: 'Tests every change before it goes live', runs: 'before every change', status: 'new' },
  { name: 'Code sync', job: 'Reads the live Apps Script code', runs: 'on request', status: 'new' },
  { name: 'Reminder worker', job: 'Dated reminders', runs: 'on its dates', status: 'running' }
];
const NAMES = new Set(WORKERS.map((w) => w.name).concat(['Rihards', 'Panel', 'Gmail', 'Warmerly']));

const s = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const MAX = 500;

// Apply one board action. Returns { card, push? } or throws on a bad action.
// who = 'task' (a worker, key) or 'you' (Rihards, logged in).
export function boardAct(board, a, who, now = new Date().toISOString(), uid = () => Math.random().toString(36).slice(2, 10)) {
  const byId = (id) => board.find((c) => c.id === id);
  if (a.type === 'boardAsk' || a.type === 'boardTask') {
    const task = a.type === 'boardTask';
    const from = task ? 'Rihards' : s(a.from, 40);
    let to = s(a.to, 40);
    if (!to && a.about && OWNERS[a.about]) to = OWNERS[a.about];
    if (task && !to) to = 'Dispatcher';
    const what = s(a.what, 1000);
    if (!what) throw new Error('board: what is empty');
    if (!task && who !== 'task') throw new Error('board: boardAsk is for workers');
    if (task && who !== 'you') throw new Error('board: tasks come from Rihards');
    if (!NAMES.has(from)) throw new Error('board: unknown asker ' + from);
    if (!to) { to = 'Rihards'; }                                   // rule 2: nobody owns it → Rihards picks an owner
    else if (!NAMES.has(to)) throw new Error('board: unknown owner ' + to);
    const kind = task ? 'task' : (to === 'Rihards' ? 'decide' : 'ask');
    const card = { id: uid(), at: now, from, to, kind, what, status: 'open' };
    if (a.leadId) card.leadId = s(a.leadId, 40);
    if (a.by) card.by = s(a.by, 30);                               // needed by (date or time)
    if (!a.to && !(a.about && OWNERS[a.about]) && !task) card.note = 'no owner for this yet – who should own it?';
    board.unshift(card);
    if (board.length > MAX) board.length = MAX;
    const push = card.to === 'Rihards' ? ['info', 'Waiting for you – ' + card.from + ': ' + card.what.slice(0, 160), 'Workers'] : null;
    return { card, push };
  }
  if (a.type === 'boardAnswer') {
    const c = byId(a.cardId);
    if (!c) throw new Error('board: no card ' + a.cardId);
    if (c.status !== 'open') throw new Error('board: card already ' + c.status);
    const by = who === 'you' ? 'Rihards' : s(a.by, 40);
    if (who === 'task' && by !== c.to) throw new Error('board: only ' + c.to + ' answers this card');
    c.answer = s(a.answer, 2000); c.answeredBy = by; c.answeredAt = now;
    c.status = a.reject ? 'rejected' : (c.kind === 'ask' ? 'answered' : 'done');
    return { card: c };
  }
  if (a.type === 'boardClose') {                                   // the asker closes it after using the answer
    const c = byId(a.cardId);
    if (!c) throw new Error('board: no card ' + a.cardId);
    c.status = 'done'; c.closedAt = now;
    return { card: c };
  }
  throw new Error('board: unknown action ' + a.type);
}

// Open cards for one owner (what a worker reads when it runs), and answers waiting for an asker.
export function boardFor(board, name, off = {}) {
  return {
    off: !!off[name],   // switched off in the panel → the worker stops at the start of its run
    toAnswer: board.filter((c) => c.to === name && c.status === 'open'),
    answered: board.filter((c) => c.from === name && (c.status === 'answered' || c.status === 'rejected') && !c.closedAt)
  };
}

// ---- on/off + what each worker uses (2 Jan 2027) ----
// Reply worker: cost from the Claude API token counts the doorbell sends (Sonnet 5.5: $2 in / $10 out per million).
export const PRICE = { in: 2 / 1e6, out: 10 / 1e6 };
export const costOf = (u) => u ? Math.round(((Number(u.input_tokens) || 0) * PRICE.in + (Number(u.output_tokens) || 0) * PRICE.out) * 1e5) / 1e5 : 0;
export function workerRun(runs, a, now = new Date().toISOString()) {
  const name = s(a.name, 40);
  if (!WORKERS.some((w) => w.name === name)) throw new Error('workerRun: unknown worker ' + name);
  const r = { at: now, name, ok: a.ok !== false };
  if (a.ms != null) r.ms = Math.max(0, Math.round(Number(a.ms) || 0));
  const c = a.usage ? costOf(a.usage) : Number(a.costUsd) || 0;
  if (c) r.usd = c;
  if (a.note) r.note = s(a.note, 300);
  runs.unshift(r);
  if (runs.length > 3000) runs.length = 3000;
  return r;
}
export function workerStats(runs, nowMs = Date.now()) {
  const out = {};
  for (const r of runs) {
    const o = out[r.name] = out[r.name] || { runs30: 0, usd30: 0, usdMonth: 0, lastRun: null, lastOk: null };
    const t = new Date(r.at).getTime();
    if (!o.lastRun) { o.lastRun = r.at; o.lastOk = r.ok; }
    if (nowMs - t < 30 * 864e5) { o.runs30++; o.usd30 += r.usd || 0; }
    if (r.at.slice(0, 7) === new Date(nowMs).toISOString().slice(0, 7)) o.usdMonth += r.usd || 0;
  }
  for (const o of Object.values(out)) { o.usd30 = Math.round(o.usd30 * 100) / 100; o.usdMonth = Math.round(o.usdMonth * 100) / 100; }
  return out;
}

// Panel view: waiting for Rihards, open between workers, last activity per worker.
export function boardSummary(board, runs = [], off = {}) {
  const st = workerStats(runs);
  const last = {};
  for (const c of board) for (const n of [c.from, c.to, c.answeredBy]) if (n && !last[n]) last[n] = c.answeredAt || c.at;
  return {
    waiting: board.filter((c) => c.to === 'Rihards' && c.status === 'open'),
    open: board.filter((c) => c.to !== 'Rihards' && c.status === 'open'),
    recent: board.filter((c) => c.status !== 'open').slice(0, 20),
    workers: WORKERS.map((w) => ({ ...w, lastActivity: last[w.name] || null, off: !!off[w.name], ...(st[w.name] || { runs30: 0, usd30: 0, usdMonth: 0, lastRun: null, lastOk: null }) }))
  };
}
