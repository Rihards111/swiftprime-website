// Improver draft step (Rihards 7–8 Dec 2026): the hole on the workflow board – nobody wrote a batch half's email.
// The Improver (a scheduled Claude task) asks the panel which halves need an email, gets everything it needs to write
// it in one answer (rules, structure, the lane's follow-ups, real leads of that half, lessons and Rihards' notes),
// saves it with tplSave, reads the self-check back, fixes it until it is clean, then pushes "emails ready for Go".
// The server never writes text itself and never presses Go.
import { FRAMEWORKS, lineOn, angleOf } from './frameworks.mjs';
import { MOVES, FORBIDDEN_PAIRS, codesOf, halfLocked } from './selfcheck.mjs';
import { laneOfHalf, LANES, laneFollowups, FU1_ROWS, fu1RowKey } from './lanes.mjs';
import { INTRO, INTRO_SHORT } from './wording.mjs';
import { batchName } from './batches.mjs';

export const ANGLE_NAMES = { 1: 'Money / shelf appeal', 2: 'Status / brand credibility', 3: 'Time / speed to launch', 4: 'Risk / avoid mistakes' };
const LETTER = { 1: 'A', 2: 'B', 3: 'C', 4: 'D' };

// matching lessons and notes: same angle + framework first, then same angle, same niche, general
export function matchLessons(items, h) {
  const score = (x) => {
    if (x.scope === 'general') return 1;
    const sc = x.scope || {};
    let s = 0, miss = false;
    for (const [k, v] of Object.entries({ angle: h.angle, framework: h.framework, lane: h.lane, niche: h.niche, cohort: h.cohort, lang: h.lang })) {
      if (sc[k] == null) continue;
      if (String(sc[k]) === String(v)) s += 2; else miss = true;
    }
    return miss ? 0 : s;
  };
  return (items || []).map((x) => ({ x, s: score(x) })).filter((y) => y.s > 0).sort((a, b) => b.s - a.s).map((y) => y.x).slice(0, 12);
}

const factLine = (l, angle) => [].concat(l.facts || [], l.factsAuto || [])
  .filter((f) => f && !f.none && f.letter === LETTER[angle]).slice(0, 2).map((f) => (f.kind ? f.kind + ': ' : '') + f.text).join(' · ');

export function improverQueue(leads, settings) {
  const out = [], lessons = settings.lessons || [], notes = settings.tplNotes || [];
  for (const b of settings.batches || []) {
    if (b.status !== 'open') continue;
    for (const a of b.angles || []) {
      const tpl = (b.templates || {})[a], sc = (b.selfCheck || {})[a];
      if (halfLocked(leads, b, a)) continue;                          // already sending – never rewritten
      const fails = (sc && sc.tplFails) || [];
      if (tpl && !fails.length) continue;                             // written and clean → waits for Rihards' Go
      const fw = (b.frameworks || {})[a], lane = laneOfHalf(b, a), lang = b.lang || 'en';
      const pick = (b.angle4Pick || {})[a];
      const h = { batchId: b.id, batch: batchName(b), half: a, angle: angleOf(a), angleName: ANGLE_NAMES[angleOf(a)], framework: fw, lane, laneName: lane ? LANES[lane].name : null,
        niche: b.niche, cohort: b.cohort, lang };
      const half = leads.filter((l) => l.batch === b.id && String(l.batchHalf) === String(a)).slice(0, 6);
      out.push({
        ...h,
        why: tpl ? 'self-check failed – fix it' : 'no email yet',
        selfCheckFails: fails,
        current: tpl || null,
        personalLine: lineOn(fw) ? 'ON – email 1 must contain {{personal_line}} as its own sentence' : 'OFF – no {{personal_line}} anywhere',
        structure: {
          codes: codesOf(fw),
          moves: Object.fromEntries(codesOf(fw).map((c) => [c, MOVES[c]])),
          pureAngle4: fw === 'Social Proof / Direct Question' ? (pick === 'dq' ? 'Direct Question only' : 'Social Proof only') : null,
          forbiddenPairs: FORBIDDEN_PAIRS.map((p) => p.join(' + ')),
          neutralLabels: ['greeting', 'personal', 'intro', 'cta', 'signoff', 'sample', 'detail'],
          howToLabel: 'parts = one label per sentence of body, e.g. "PAS:problem"; {{greeting}} and {{personal_line}} each count as one sentence'
        },
        words: { email1: /Direct Question/.test(fw) || pick === 'dq' ? [45, 55] : [50, 70], fu1: [30, 50], fu2: [25, 45] },
        intro: { full: INTRO[lang], short: INTRO_SHORT[lang], rule: 'exact wording, the sentence right before the offer; with Direct Question only the short form or no intro; no intro in follow-ups' },
        fields: ['{{greeting}}', '{{personal_line}}', '{{companyName}}', '{{proof_name}}', '{{example_link}}'],
        subject: 'email 1 needs a subject of max 30 characters; follow-ups are threaded replies (empty subject); batch subject mode: ' + (b.subjectMode || 'not chosen'),
        followups: lang === 'en'
          ? { given: laneFollowups(lane, angleOf(a), fw, pick), note: 'English follow-ups are Rihards\' approved texts – send only email 1, the server adds them' }
          : { given: [], path: FU1_ROWS[fu1RowKey(angleOf(a), fw, pick)] || (LANES[lane] && LANES[lane].fu1.body), close: LANES[lane] && LANES[lane].fu2.body,
              note: 'Latvian: write follow-up 1 and 2 yourself, following email 1 and this lane path (same meaning, natural Latvian), no 5+ word phrase repeated from email 1' },
        leads: half.map((l) => ({ company: l.company, niche: l.niche, stage: l.stage, facts: factLine(l, angleOf(a)), line: (l.personalLines || {})[angleOf(a)] || l.personalLine || '' })),
        lessons: matchLessons(lessons, h),
        notes: matchLessons(notes, h)
      });
    }
  }
  return out;
}
