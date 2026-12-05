// New vs running from recorded proof (lib/stagecheck.mjs). A few leads per run; skips the nightly hour.
import { stageCheck } from './lib/stagecheck.mjs';
import { readJSON, writeJSON } from './lib/common.mjs';
import { ntfy } from './lib/warmerly.mjs';
export default async () => {
  try {
    const r = await stageCheck();
    console.log('stage-check', JSON.stringify(r));
    if (r.tsdrBlocked) {   // tell Rihards once a day if the US trademark records can't be read from the server
      const s = await readJSON('settings', {}); const day = new Date().toISOString().slice(0, 10);
      if (s.tsdrBlockedDay !== day) {
        await ntfy('warn', 'New/running check: the US trademark records (USPTO) can\'t be read from the server – USPTO leads stay without a stage. Ask Claude about the free USPTO key.');
        const f = await readJSON('settings', {}); f.tsdrBlockedDay = day; await writeJSON('settings', f);
      }
    }
  } catch (e) { console.log('stage-check failed', e.message || e); }
};
export const config = { schedule: '20,40 * * * *' };
