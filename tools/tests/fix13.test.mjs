// 13 Dec 2026 fixes: failed checks keep the mark · selling shops without dates = running (unproven) · wording level · brand in brackets
import assert from 'node:assert/strict';
import { stageOutcome } from '../../netlify/functions/lib/stagecheck.mjs';
import { levelOf, checkLine } from '../../netlify/functions/lib/wording.mjs';

// 1. a check that could not run keeps what the lead had
let o = stageOutcome({ stage: 'new', stageProof: 'TSDR intent to use', source: 'USPTO' }, { result: null, notes: ['USPTO record 1 not reachable (HTTP 403)'], tsdrBlocked: true });
assert.equal(o.stage, 'new'); assert.match(o.stageNote, /could not run.*kept new/);
o = stageOutcome({ stage: 'running', source: 'Warmerly finder' }, { result: null, notes: ['website not reachable (fetch failed)'] });
assert.equal(o.stage, 'running');
// 2. a lead-finder / store-database shop without product dates = running, unproven
o = stageOutcome({ stage: null, source: 'Warmerly finder' }, { result: null, notes: ['shop type without public product dates'] });
assert.equal(o.stage, 'running'); assert.equal(o.stageUnproven, true); assert.match(o.stageProof, /age not proven/);
o = stageOutcome({ stage: null, source: 'Store database' }, { result: null, notes: ['shop product dates not public'] });
assert.equal(o.stage, 'running');
// …but not for other sources, and not when it says it isn't selling yet
o = stageOutcome({ stage: null, source: 'Novada Garša' }, { result: null, notes: ['Novada Garša page has no date'] });
assert.equal(o.stage, null);
o = stageOutcome({ stage: null, source: 'Warmerly finder' }, { result: null, notSelling: { what: 'coming soon' }, notes: [] });
assert.equal(o.stage, null);
// a real proof still wins
o = stageOutcome({ stage: null, source: 'Warmerly finder' }, { result: { stage: 'new', proof: 'all proof under 12 months' }, notes: [] });
assert.equal(o.stage, 'new'); assert.equal(o.stageUnproven, false);
// 3. unproven running brands get the "selling under 12 months" wording level
assert.equal(levelOf({ stage: 'running', stageUnproven: true }), 'new-selling');
assert.equal(levelOf({ stage: 'running' }), 'running');
const unproven = { stage: 'running', stageUnproven: true, company: 'Glow', nicheGroup: 'cosmetics & personal care', niche: 'face cream', facts: [] };
assert.ok(checkLine('I read the story behind Glow – a family recipe, and a label that tells that story at first glance would let face cream look as established as it is.', 2, unproven).some((h) => /established/.test(h)));
// 4. brand with the owner in brackets: the line uses the brand as the email shows it
const br = { company: 'Oolo (Yahaha LLC)', stage: 'new', niche: 'oolong tea', facts: [{ letter: 'C', kind: 'filing', date: '2026-11-01', text: 'filed for oolong tea' }] };
assert.ok(!checkLine('Oolo is a name that sticks – and with labels ready before the first oolong tea ships, it can launch looking finished from day one.', 3, br).some((h) => /brand name/.test(h)));
console.log('fix13 ok');
