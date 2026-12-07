// Runs every hour on Netlify (no laptop, no Claude): reads everything from Warmerly into the panel,
// checks mailbox / DNS / website / bounces and stops all campaigns on a hard problem.
import { hourly } from './lib/warmerly.mjs';
import { store } from './lib/common.mjs';

// 7 Dec 2026: the sync was running TWICE at the same minute (two log lines at 12:01 and 14:01 UTC, the second one longer).
// Two runs double the Warmerly calls (→ 429 rate limit) and can overwrite each other's saves (13:01: imports lost in the panel).
// One lock per hour: only the first run of the hour does the work; a second one stops right away.
export async function takeHourLock(st = store(), now = new Date()) {
  const key = 'sync-lock/' + now.toISOString().slice(0, 13);
  const r = await st.setJSON(key, { at: now.toISOString() }, { onlyIfNew: true });
  if (r && r.modified === false) return false;
  try { await st.delete('sync-lock/' + new Date(now.getTime() - 3600e3).toISOString().slice(0, 13)); } catch {}
  return true;
}

export default async () => {
  try {
    if (!(await takeHourLock())) { console.log('wm-hourly: another run already has this hour – skipped'); return; }
    const r = await hourly();
    console.log('wm-hourly', JSON.stringify({ problems: r.problems.map((p) => p.code), stopped: r.stopped, errors: r.errors }));
  } catch (e) {
    console.log('wm-hourly failed', e.message || e);
  }
};

export const config = { schedule: '@hourly' };
