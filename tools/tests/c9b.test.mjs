import { allCampaigns } from '../../netlify/functions/lib/warmerly.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const L = allCampaigns({ batches: [{ id: 'b', niche: 'food & drink', cohort: 'new', lang: 'lv', angles: [2, 3], wmCampaign: { 2: 'id-2', 3: 'id-3' } }] });
t(L['id-2'] && L['id-2'].side === 'LV' && L['id-3'].angle === 3 && Object.keys(L).length === 7, 'batch campaigns join the campaign list (numbers, split, stops, holidays)');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
