// 27 Dec 2026 (Rihards): angle-2 lines – story pattern OR the honest slogan pattern; both pass the start check.
import assert from 'node:assert';
import { checkLine } from '../../netlify/functions/lib/wording.mjs';
const lead = { company: 'Daisy Glows', niche: 'skincare', stage: 'running', angleScores: { 2: 2 }, facts: [{ letter: 'B', kind: 'story', text: 'This is where you get bright, even, and glowing-looking skin', source: 'homepage' }], products: ['Super Glow Brightening Serum'] };
const slogan = 'I read how Daisy Glows describes itself – bright, even, glowing-looking skin, and a label that says it at first glance would let Super Glow Brightening Serum look as finished as it is.';
const hits = checkLine(slogan, 2, lead);
assert.ok(!hits.some((h) => /approved angle-2 pattern/.test(h)), 'slogan pattern start refused: ' + hits.join('; '));
const bad = 'Hey Daisy Glows – bright skin, and a label that says it would let Super Glow Brightening Serum look as finished as it is.';
assert.ok(checkLine(bad, 2, lead).some((h) => /approved angle-2 pattern/.test(h)), 'a wrong start must still be refused');
console.log('storyline ok');
