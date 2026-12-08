import { flagLines } from './wording.mjs';
// C1 (Rihards, approved 6 Dec 2026, 17:26): one personal line per angle.
// The nightly run writes personalLines {"1": …, "3": …} – one for every angle the lead has a qualifying fact for.
// The server copies the right one into personalLine (what Warmerly sends): the batch half's angle, otherwise the top angle.
// A line Rihards edited in the panel is marked in personalLinesEdited and is never overwritten by a re-run or recount.

export function lineSlot(lead) { const k = Number(lead.batchHalf); return String((k > 4 ? k % 10 : k) || lead.angle || 1); }

export function syncLine(lead) {
  if (!lead.personalLines && lead.personalLine) lead.personalLines = { 1: lead.personalLine };   // older leads: their line is angle-1 wording
  const lines = lead.personalLines || {}, slot = lineSlot(lead);
  if (lines[slot]) lead.personalLine = lines[slot];
  flagLines(lead);                                                 // C5: a line that breaks the brand's stage is flagged
  return lead;
}

// D5: a line Rihards marked Generic / Wrong is blocked while its text is unchanged (same rule as lib/linereview.mjs)
export const reviewBlockedLine = (lead, angle) => { const r = (lead.lineReviews || {})[String(angle)]; return !!(r && r.verdict !== 'good' && r.line === String((lead.personalLines || {})[String(angle)] || '').trim()); };
export const hasLine = (lead, angle) => !!(lead.personalLines && String(lead.personalLines[angle] || '').trim()) && !(lead.lineFlags && lead.lineFlags[angle]) && !reviewBlockedLine(lead, angle);   // C5 flagged / D5 reviewed bad = not usable until fixed

// merge lines from the nightly run without touching slots Rihards edited
export function mergeLines(lead, incoming) {
  if (!incoming || typeof incoming !== 'object') return;
  const edited = lead.personalLinesEdited || {};
  lead.personalLines = lead.personalLines || {};
  for (const [k, v] of Object.entries(incoming)) if (['1', '2', '3', '4'].includes(String(k)) && v && !edited[k]) lead.personalLines[k] = String(v).slice(0, 600);
}

// Rihards edits the line shown in the panel (the lead's current slot)
export function editLine(lead, text, angle) {
  const slot = String(angle || lineSlot(lead)), t = String(text || '').trim().slice(0, 600);
  lead.personalLines = lead.personalLines || {};
  if ((lead.personalLines[slot] || '') === t) return false;
  lead.personalLines[slot] = t;
  lead.personalLinesEdited = { ...(lead.personalLinesEdited || {}), [slot]: new Date().toISOString() };
  lead.personalLine = t;
  flagLines(lead);
  return true;
}

// what Warmerly gets as personal_line: nothing when the batch's framework has the line OFF (C2)
export const lineToSend = (lead) => (lead.personalLineOn === false ? '' : (lead.personalLine || ''));
