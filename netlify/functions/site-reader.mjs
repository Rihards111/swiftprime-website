// Reads the websites of the lead-finder waiting list (text + product photos) – see lib/sitereader.mjs.
import { siteReader } from './lib/sitereader.mjs';
export default async () => {
  try { const r = await siteReader(); console.log('site-reader', JSON.stringify(r)); }
  catch (e) { console.log('site-reader failed', e.message || e); }
};
export const config = { schedule: '10,30,50 * * * *' };
