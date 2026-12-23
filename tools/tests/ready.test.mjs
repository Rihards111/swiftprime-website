// 13 Dec: "Ready to open" groups + the push
import assert from 'node:assert/strict';
import { readyGroups } from '../../netlify/functions/lib/batches.mjs';
import { panelPushes } from '../../netlify/functions/lib/panelpush.mjs';
const L = (n, niche, stage, a, extra = {}) => Array.from({ length: n }, (_, i) => ({ id: niche + stage + a + i, status: 'found', nicheGroup: niche, stage, country: 'US', angleScores: { 1: 0, 2: 0, 3: 0, 4: 0, [a]: 2 }, ...extra }));
const leads = [...L(12, 'beverages', 'new', 3), ...L(9, 'beverages', 'running', 2), ...L(11, 'cosmetics & personal care', 'new', 3)];
let s = { batches: [{ id: 'x', niche: 'cosmetics & personal care', cohort: 'new', lang: 'en', status: 'open', angles: [3] }] };
let g = readyGroups(leads, s);
assert.equal(g.length, 1, 'only beverages new (cosmetics new already open, beverages running has 9)');
assert.deepEqual(g[0].angles, [3]); assert.equal(g[0].cohort, 'new'); assert.match(g[0].label, /Beverages · new · angle 3 \(12 leads\)/);
// push once, not again, and again after it dropped out
let out = panelPushes(leads, s, [], new Date('2026-12-13T13:00:00Z'));
assert.equal(out.filter((x) => /Ready to open/.test(x[1])).length, 1);
out = panelPushes(leads, s, [], new Date('2026-12-13T14:00:00Z'));
assert.equal(out.filter((x) => /Ready to open/.test(x[1])).length, 0);
s.batches.push({ id: 'y', niche: 'beverages', cohort: 'new', lang: 'en', status: 'open', angles: [3] });
panelPushes(leads, s, [], new Date('2026-12-13T15:00:00Z'));
assert.ok(!s.panelPush.ready['beverages|new|en'], 'flag cleared once opened');
// 23 Dec: settings.cohorts = ['running'] → no new-brand groups are offered or pushed
const s2 = { cohorts: ['running'], batches: [] };
const g2 = readyGroups([...leads, ...L(12, 'specialty food & snacks', 'running', 2)], s2);
assert.ok(g2.length >= 1 && g2.every((x) => x.cohort === 'running'), 'only running groups');
assert.equal(readyGroups(leads, { cohorts: ['running'], batches: [] }).length, 0, 'beverages running has 9 → nothing');
console.log('ready ok');
