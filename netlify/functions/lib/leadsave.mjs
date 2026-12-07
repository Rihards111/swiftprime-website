// 7 Dec 2026: lost-update fix. The hourly cloud sync imported leads into Warmerly at 13:01 UTC, but another save
// at the same moment wrote back an older copy of the leads list, so the panel lost "exportedAt" for them.
// Every panel/API request now saves only what IT changed, on top of a fresh copy (the cloud sync already did this).
import { readJSON, writeJSON } from './common.mjs';

export const snapshotLeads = (leads) => Object.fromEntries(leads.map((l) => [l.id, JSON.stringify(l)]));

export function mergeLeads(fresh, leads, before) {
  const mine = new Set(leads.map((l) => l.id));
  const removed = new Set(Object.keys(before).filter((id) => !mine.has(id)));          // deleted by this request
  const out = fresh.filter((f) => !removed.has(f.id));
  const byId = Object.fromEntries(out.map((f) => [f.id, f]));
  for (const l of leads) {
    const b = before[l.id];
    if (b === undefined) { if (!byId[l.id]) { out.push(l); byId[l.id] = l; } continue; }   // added by this request
    if (b === JSON.stringify(l)) continue;                                                // not touched
    const f = byId[l.id]; if (!f) continue;                                               // someone else deleted it meanwhile
    const old = JSON.parse(b);
    for (const k of new Set([...Object.keys(old), ...Object.keys(l)])) {
      if (JSON.stringify(l[k]) === JSON.stringify(old[k])) continue;                      // this request did not change it
      if (k === 'history') f.history = [...(f.history || []), ...(l.history || []).slice((old.history || []).length)];
      else if (!(k in l)) delete f[k];
      else f[k] = l[k];
    }
  }
  return out;
}

export async function saveLeads(leads, before) {
  const fresh = await readJSON('leads', []);
  const out = mergeLeads(fresh, leads, before);
  await writeJSON('leads', out);
  return out;
}
