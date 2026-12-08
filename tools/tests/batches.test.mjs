import { routeLeads } from '../../netlify/functions/lib/batches.mjs';
const now = Date.parse('2026-12-10T10:00:00Z'), DAY = 864e5;
let fails = 0; const ok = (name, cond, extra = '') => { console.log(cond ? 'PASS' : 'FAIL', name, extra); if (!cond) fails++; };
const L = (id, o) => ({ id, status: 'found', nicheGroup: 'food & drink', stage: 'running', angleScores: { 1: 2, 2: 0, 3: 2, 4: 0 }, angle: 1, company: 'Acme', niche: 'sauce', personalLines: { 1: "I came across Acme's sauce – a fine name, and with a label family it could stand out even more on the shelf.", 3: "I saw Acme added sauce in November – a great pick, and with a label ready as fast as the product it could be in your customers' hands right away." }, ...o });

// 1 no batch ever opened → nothing changes
let leads = [L('a')]; routeLeads(leads, [], now); ok('no batch → untouched', leads[0].status === 'found' && !leads[0].batch);

// 2 one open batch food · running · 1 vs 3
const B = [{ id: 'b1', niche: 'food & drink', cohort: 'running', angles: [1, 3], size: 380, status: 'open' }];
leads = [L('a'), L('b'), L('c', { angleScores: { 1: 2, 2: 2, 3: 0, 4: 0 } }), L('d', { angleScores: { 1: 0, 2: 0, 3: 0, 4: 0 }, angle: null, angleNoFacts: true }),
  L('e', { nicheGroup: 'cosmetics & personal care' }), L('f', { stage: null }), L('g', { status: 'approved', exportedAt: '2026-12-01' }), L('h', { angleScores: undefined })];
routeLeads(leads, B, now);
const by = Object.fromEntries(leads.map((l) => [l.id, l]));
ok('fits both test angles → to approve, half 1', by.a.status === 'found' && by.a.batch === 'b1' && by.a.batchHalf === 1);
ok('second fitting lead → other half (50/50)', by.b.batch === 'b1' && by.b.batchHalf === 3);
ok('only one test angle → Queue', by.c.status === 'queued' && /waiting for a batch/.test(by.c.queueReason), by.c.queueReason);
ok('NO_FACTS → Queue, re-check in 30 days', by.d.status === 'queued' && /NO_FACTS/.test(by.d.queueReason) && Date.parse(by.d.recheckAt) - now === 30 * DAY);
ok('other niche → Queue "no open batch"', by.e.status === 'queued' && /no open batch for cosmetics/.test(by.e.queueReason), by.e.queueReason);
ok('cohort not proven → Queue', by.f.status === 'queued' && /not proven/.test(by.f.queueReason));
ok('approved lead already in Warmerly untouched (7 Dec: approved leads NOT in Warmerly go to the batches)', by.g.status === 'approved' && !by.g.batch);
ok('points not counted yet → Queue (1 day)', by.h.status === 'queued' && Date.parse(by.h.recheckAt) - now === DAY);
ok('waiting angle lead re-check in 21 days', Date.parse(by.c.recheckAt) - now === 21 * DAY);

// 3 a cosmetics batch opens later → the queued cosmetics lead moves to approve
const B2 = B.concat([{ id: 'b2', niche: 'cosmetics & personal care', cohort: 'running', angles: [1, 3], size: 380, status: 'open' }]);
routeLeads(leads, B2, now + DAY);
ok('queued lead moves when a fitting batch opens', by.e.status === 'found' && by.e.batch === 'b2' && !by.e.queueReason);

// 4 closing a batch sends its unapproved leads back to the Queue
B2[0].status = 'closed'; routeLeads(leads, B2, now + 2 * DAY);
ok('closed batch → its unapproved leads go back to the Queue', by.a.status === 'queued' && !by.a.batch);

// 5 paused batch keeps its leads but takes no new ones
B2[1].status = 'paused'; const n = L('n', { nicheGroup: 'cosmetics & personal care' }); leads.push(n); routeLeads(leads, B2, now + 3 * DAY);
ok('paused batch keeps its lead', by.e.status === 'found' && by.e.batch === 'b2');
ok('paused batch takes no new lead', n.status === 'queued');

// 6 90 days in the Queue → Re-contact later
const old = L('o', { status: 'queued', queuedAt: new Date(now - 91 * DAY).toISOString(), queueReason: 'x' }); leads.push(old); routeLeads(leads, B2, now);
ok('91 days in the Queue → Re-contact later', old.status === 'recontact' && old.recontactAt);
console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exitCode = fails ? 1 : 0;
