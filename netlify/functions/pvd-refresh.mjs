// Monthly PVD register download (Rihards 23 Dec 2026) – see lib/pvd.mjs.
import { refreshPvd } from './lib/pvd.mjs';
export default async () => {
  try { console.log('pvd-refresh', JSON.stringify(await refreshPvd())); }
  catch (e) { console.log('pvd-refresh failed', e.message || e); }
};
export const config = { schedule: '17 3 1 * *' };
