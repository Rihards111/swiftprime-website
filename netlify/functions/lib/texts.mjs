// Texts & prices – the ONE copy (Rihards 2 Jan 2027, option A). Owner: Rules keeper. Stored in settings.texts.
// texts-seed.json = the first version (copied once from the approved texts); after a save in the panel the panel version wins.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
let SEED = {};
try { SEED = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'texts-seed.json'), 'utf8')); } catch (e) { SEED = {}; }
export const seedTexts = () => SEED;

export function allTexts(settings) {
  const saved = (settings && settings.texts) || {};
  const out = {};
  for (const k of new Set([...Object.keys(SEED), ...Object.keys(saved)])) out[k] = { ...(SEED[k] || {}), ...(saved[k] || {}), source: saved[k] ? 'panel' : 'first version' };
  return out;
}

// Rihards saves one text in the panel (en / lv / note). Returns the new settings.texts.
export function textSave(texts, a, now = new Date().toISOString()) {
  const k = String(a.key || '').trim();
  if (!/^[a-z0-9_]{2,40}$/.test(k)) throw new Error('text key must be a-z, 0-9, _');
  const base = { ...(SEED[k] || {}), ...((texts || {})[k] || {}) };
  const t = { label: String(a.label != null ? a.label : base.label || k).slice(0, 120), en: String(a.en != null ? a.en : base.en || '').slice(0, 5000), lv: String(a.lv != null ? a.lv : base.lv || '').slice(0, 5000), note: String(a.note != null ? a.note : base.note || '').slice(0, 500), updatedAt: now, by: 'Rihards' };
  if (!t.en.trim() && !t.lv.trim()) throw new Error('text is empty');
  return { ...(texts || {}), [k]: t };
}

// Fills {{text:<key>_en}} / {{text:<key>_lv}} in a rule text (e.g. the doorbell classifier) from the one copy.
export function fillTexts(str, texts) {
  return String(str || '').replace(/\{\{text:([a-z0-9_]+)_(en|lv)\}\}/g, (m, k, lang) => (texts[k] && texts[k][lang]) || m);
}

// The doorbell's rules with texts, sign-off and footer taken from the one copy (its own old copies are ignored).
// buildDraft expects each text to end with "Rihards" (replaced by the sign-off), so it is added here.
export function rulesWithTexts(rr, settings) {
  const T = allTexts(settings);
  const lines = (k, lang) => String((T[k] && T[k][lang]) || '').split('\n');
  const out = { ...(rr || {}) };
  if (T.signoff) out.signoff = { en: lines('signoff', 'en'), lv: lines('signoff', 'lv') };
  if (T.footer) out.footer = { en: lines('footer', 'en'), lv: lines('footer', 'lv') };
  const texts = { ...((rr && rr.texts) || {}) };
  for (const k of Object.keys(texts)) if (T[k]) texts[k] = { en: T[k].en + '\n\nRihards', lv: T[k].lv + '\n\nRihards' };
  out.texts = texts;
  return out;
}
