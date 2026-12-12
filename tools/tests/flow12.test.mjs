// Rihards' spec update, 12 Dec 2026: no two-loss cut-off, every setup of the winning angle, "no setup won" → runner-up,
// top 2 valid angles (1 alone when only 1), same-offer angle test, opens for the angle stage, positive replies, emotions, row 12
import { suggestChallenger, setupsOf, runnerUpOf } from '../../netlify/functions/lib/winner.mjs';
import { suggestAngles } from '../../netlify/functions/lib/batches.mjs';
import { sameOfferPair, EMOTIONS, emotionsOf } from '../../netlify/functions/lib/lanes.mjs';
import { halfCounts, isPositive } from '../../netlify/functions/lib/score.mjs';
import { nextTests } from '../../netlify/functions/lib/nexttest.mjs';
import { lessonCards } from '../../netlify/functions/lib/lessons.mjs';
import { nicheList } from '../../netlify/functions/lib/niches.mjs';
let bad = 0; const t = (c, m, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m, x); if (!c) bad++; };
const base = { niche: 'cosmetics & personal care', cohort: 'new', lang: 'en' };
const mk = (n, sc) => Array.from({ length: n }, (_, i) => ({ id: 'x' + i + Math.random(), status: 'found', nicheGroup: base.niche, stage: 'new', country: 'US', angleScores: sc }));
const card = (o) => ({ ...base, at: '2026-12-10', verdict: 'TIE – not clearly different (moderate, 100 each, on positive)', role: 'challenger', ...o });

// every setup of the winning angle, no cut-off after 2 failed challengers
t(setupsOf(1).length === 4 && setupsOf(4).length === 4 && setupsOf(3).length === 2, '14 setups: angle 1 = 4, angle 3 = 2, angle 4 = 4 (pure angle 4 has two offers)');
let leads = mk(40, { 1: 3, 2: 3, 3: 0, 4: 0 });
let s = suggestChallenger({ ...base, leads, lessons: [card({ angle: 1, framework: 'Mix 1 (PAS + Value-First)' }), card({ angle: 1, framework: 'Mix 2 (PAS + Social Proof)' })], champion: { angle: 1, framework: 'PAS' } });
t(s.type === 'framework' && s.framework === 'Mix 3 (PAS + Direct Question)', 'after 2 failed challengers the 3rd setup is still tried (no cut-off)', s.reason);
// all tried, champion works → keep
const all1 = [card({ angle: 1, framework: 'Mix 1 (PAS + Value-First)' }), card({ angle: 1, framework: 'Mix 2 (PAS + Social Proof)' }), card({ angle: 1, framework: 'Mix 3 (PAS + Direct Question)' })];
s = suggestChallenger({ ...base, leads, lessons: [...all1.slice(0, 2), card({ angle: 1, framework: 'PAS', role: 'champion', verdict: 'LOST (moderate, 100 each, on positive)' }), card({ angle: 1, framework: 'Mix 3 (PAS + Direct Question)', verdict: 'WON (moderate, 100 each, on positive)' })], champion: { angle: 1, framework: 'Mix 3 (PAS + Direct Question)' }, champStats: { sent: 150, positive: 6 } });
t(s.type === null && s.done && /Keep it/.test(s.reason), 'every setup tried and one challenger won (the angle improved) → keep it', s.reason);
// all tried, champion does not work → NO SETUP WON → runner-up from the angle test
const test = [{ ...base, at: '2026-12-01', role: 'test', angle: 1, framework: 'Mix 1 (PAS + Value-First)', verdict: 'WON (moderate, 100 each, on positive)' }, { ...base, at: '2026-12-01', role: 'test', angle: 2, framework: 'Mix 7 (BAB + Value-First)', verdict: 'LOST (moderate, 100 each, on positive)' }];
t(runnerUpOf(test, base.niche, 'new', 'en', 1) === 2, 'runner-up = the other angle of the angle test');
leads = [...mk(40, { 1: 3, 2: 2, 3: 0, 4: 3 }), ...mk(30, { 4: 3 })];
s = suggestChallenger({ ...base, leads, lessons: [...test, ...all1], champion: { angle: 1, framework: 'PAS' }, champStats: { sent: 200, positive: 2 } });
t(s.type === 'angle' && s.angle === 2 && s.noWinner && /NO SETUP WON/.test(s.reason) && /runner-up/.test(s.reason), 'no challenger of angle 1 beat the first setup → NO SETUP WON → angle 2 (runner-up) even though angle 4 has more leads', s.reason);
t(s.framework === 'Mix 7 (BAB + Value-First)' || s.framework === 'BAB', 'the runner-up gets a setup that matches the champion offer where it can', s.framework);
s = suggestChallenger({ ...base, leads, lessons: [...test, ...all1], champion: { angle: 1, framework: 'PAS' }, champStats: { sent: 200, positive: 2 }, noWinner: [{ ...base, angle: 2 }] });
t(s.type === 'angle' && s.angle === 4, 'runner-up already failed → next angle by lead points', s.reason);

// top 2 valid angles, 1 alone, same offer
let sa = suggestAngles([...mk(15, { 1: 2, 3: 2 }), ...mk(5, { 2: 2 })], base.niche, 'new');
t(sa.pick.join() === '1,3' && sa.frameworks[1] === 'Mix 1 (PAS + Value-First)' && sa.frameworks[3] === 'Value-First' && sa.sameOffer, 'top 2 valid = 1 and 3, same offer (48 h)', JSON.stringify(sa.frameworks));
sa = suggestAngles([...mk(15, { 4: 3 }), ...mk(4, { 2: 2 })], base.niche, 'new');
t(sa.pick.join() === '4' && /runs alone/.test(sa.note), 'only 1 valid angle → it runs alone', sa.note);
t(sameOfferPair(2, 4).lane === 4 && sameOfferPair(3, 4).sameOffer === false, '2 vs 4 share lane 4; 3 vs 4 share nothing');

// positive replies, opens for the angle stage
t(isPositive({ status: 'interested' }) && isPositive({ status: 'recontact' }) && !isPositive({ status: 'lost_no', history: [{ s: 'replied' }] }) && isPositive({ status: 'replied', replies: [{ kind: 'later' }] }), 'positive = yes / later / brief / paid; a plain no is not');
const b = { id: 'b1', ...base, angles: [1, 3], frameworks: { 1: 'Mix 1 (PAS + Value-First)', 3: 'Value-First' }, wmCampaign: { 1: 'c1', 3: 'c3' } };
const L = [];
for (let i = 0; i < 120; i++) L.push({ id: 'p' + i, batch: 'b1', batchHalf: 1, status: i < 3 ? 'interested' : 'contacted', history: [] });
for (let i = 0; i < 120; i++) L.push({ id: 'q' + i, batch: 'b1', batchHalf: 3, status: i < 4 ? 'interested' : 'contacted', history: [] });
const snap = { campaigns: { c1: { stats: { emails: { sent: 300, opened: 60 } } }, c3: { stats: { emails: { sent: 300, opened: 100 } } } } };
t(halfCounts(b, 1, L, {}, snap).metric === 'replies' && halfCounts(b, 1, L, { opensReady: true }, snap).metric === 'opens', 'angle test: replies in % until settings.opensReady, then opens');
let nt = nextTests(L, { batches: [b], lessons: [], opensReady: true }, snap).b1;
t(nt.ready && String(nt.champion) === '3' && nt.clear && /opens/.test(nt.note) && nt.runnerUp === 1, 'angle test on opens: 3 wins clearly (100 vs 60 of 300), runner-up 1', nt.note);
nt = nextTests(L, { batches: [b], lessons: [] }, snap).b1;
t(nt.ready && !nt.clear && /replies in %/.test(nt.note), 'before opens: replies in %, 4 vs 3 = not clear', nt.note);
const cards = lessonCards({ ...b, status: 'closed' }, L, { tplNotes: [], lessons: [], opensReady: true }, '2026-12-12', snap);
t(cards.find((c) => c.angle === 3).verdict.startsWith('WON') && /on opens/.test(cards[0].verdict) && cards[0].metric === 'opens', 'lesson cards say what they were judged on', cards[0].verdict);
// one-angle batch: not a test, framework rounds start at 100 sent
const b1 = { id: 'b2', ...base, angles: [4], frameworks: { 4: 'Social Proof / Direct Question' }, angle4Pick: { 4: 'sp' } };
const L1 = Array.from({ length: 110 }, (_, i) => ({ id: 'z' + i, batch: 'b2', batchHalf: 4, status: i < 5 ? 'interested' : 'contacted', history: [] }));
nt = nextTests(L1, { batches: [b1], lessons: [] }, null).b2;
t(nt.ready && /one angle only/.test(nt.note) && nt.suggestion.type === 'offer' && nt.suggestion.pick === 'dq', 'one-angle batch at 100 sent → its next setup (the other angle-4 offer)', nt.suggestion.reason);

// emotions + row 12
t(Object.keys(EMOTIONS).length === 14 && emotionsOf(4, 'Social Proof / Direct Question', 'dq').row === 12 && /under 45 words/.test(emotionsOf(4, 'Social Proof / Direct Question', 'dq').body) && emotionsOf(2, 'BAB').row === 5, '14 emotion rows, keyed by setup');
// niches
t(nicheList({}).length === 4 && nicheList({}).includes('beverages') && nicheList({ niches: ['Food & drink', 'cosmetics & personal care', 'candles', 'pet treats', 'extra'] }).length === 4, 'up to 4 niches from settings');
if (bad) { console.log(bad + ' failed'); process.exit(1); }
