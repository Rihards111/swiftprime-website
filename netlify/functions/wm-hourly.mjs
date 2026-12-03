// Runs every hour on Netlify (no laptop, no Claude): reads everything from Warmerly into the panel,
// checks mailbox / DNS / website / bounces and stops all campaigns on a hard problem.
import { hourly } from './lib/warmerly.mjs';

export default async () => {
  try {
    const r = await hourly();
    console.log('wm-hourly', JSON.stringify({ problems: r.problems.map((p) => p.code), stopped: r.stopped, errors: r.errors }));
  } catch (e) {
    console.log('wm-hourly failed', e.message || e);
  }
};

export const config = { schedule: '@hourly' };
