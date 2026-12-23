// PVD register (Rihards 23 Dec 2026) – see lib/pvd.mjs. Daily at 03:17: when the list is missing or older than 31 days,
// try to download it; the PVD site does not answer servers abroad, so if that fails Rihards gets ONE ntfy reminder a week
// to upload the file in the panel (30 seconds).
import { refreshPvd, PVD_REMIND, poolAgeDays } from './lib/pvd.mjs';
import { readJSON, writeJSON } from './lib/common.mjs';
import { ntfy } from './lib/warmerly.mjs';
export default async () => {
  try {
    const pool = await readJSON('pvd-pool', null);
    if (poolAgeDays(pool) < 31) return;
    try { console.log('pvd-refresh', JSON.stringify(await refreshPvd())); return; }
    catch (e) { console.log('pvd-refresh download failed', e.message || e); }
    const st = await readJSON('settings', {});
    if (st.pvdRemindedAt && Date.now() - Date.parse(st.pvdRemindedAt) < 7 * 864e5) return;
    if (await ntfy('info', PVD_REMIND, 'PVD file')) await writeJSON('settings', { ...(await readJSON('settings', {})), pvdRemindedAt: new Date().toISOString() });
  } catch (e) { console.log('pvd-refresh failed', e.message || e); }
};
export const config = { schedule: '17 3 * * *' };
