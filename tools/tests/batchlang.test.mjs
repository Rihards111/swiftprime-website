import { routeLeads } from '../../netlify/functions/lib/batches.mjs';
const LINE2 = "I read the story behind Acme – a label that tells it on the shelf would let Acme sauce look as established as it is.";
const mk = (id, country) => ({ id, status: 'found', company: 'Acme', niche: 'sauce', country, facts: [{ kind: 'chains', text: 'Sold at Kroger' }], nicheGroup: 'food & drink', stage: 'running', angleScores: { 1: 0, 2: 3, 3: 3, 4: 0 }, angle: 2,
  personalLines: { 2: LINE2, 3: "I saw Acme added sauce in June – a label built for it before the first sauce ships online would make it stand out." } });
const leads = [mk('en', 'US'), mk('lv', 'LV')];
routeLeads(leads, [{ id: 'b', status: 'open', niche: 'food & drink', cohort: 'running', lang: 'en', angles: [2, 3], frameworks: { 2: 'BAB', 3: 'Value-First' }, size: 380 }]);
const ok = leads[0].batch === 'b' && !leads[1].batch;
console.log((ok ? 'PASS' : 'FAIL') + ' EN batch takes the US lead, not the LV lead', leads.map((l) => l.id + ':' + (l.batch || l.queueReason)).join(' | '));
process.exit(ok ? 0 : 1);
