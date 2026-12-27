// Improver draft step (Rihards 7–8 Dec 2026): the hole on the workflow board – nobody wrote a batch half's email.
// The Improver (a scheduled Claude task) asks the panel which halves need an email, gets everything it needs to write
// it in one answer (rules, structure, the lane's follow-ups, real leads of that half, lessons and Rihards' notes),
// saves it with tplSave, reads the self-check back, fixes it until it is clean, then pushes "emails ready for Go".
// The server never writes text itself and never presses Go.
import { FRAMEWORKS, lineOn, angleOf } from './frameworks.mjs';
import { MOVES, FORBIDDEN_PAIRS, codesOf, halfLocked } from './selfcheck.mjs';
import { laneOfHalf, LANES, laneFollowups, FU1_ROWS, fu1RowKey, emotionsOf } from './lanes.mjs';
import { INTRO, INTRO_SHORT } from './wording.mjs';
import { batchName } from './batches.mjs';
import { NICHE_INFO } from './niches.mjs';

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
  return (items || []).filter((x) => !x.retired).map((x) => ({ x, s: score(x) })).filter((y) => y.s > 0).sort((a, b) => b.s - a.s).map((y) => y.x).slice(0, 12);
}

// Diagnosis memory (Rihards 8 Dec 17:18): when this exact setup (niche + new/running + language + angle + framework + lane)
// was sent before and its diagnosis found a message problem, the Improver must fix that part first and say so in its note.
const FIX_PART = {
  2: 'the subject line (few opens) – write a new subject, different idea, max 30 characters',
  3: 'the email 1 body (opened but no reply) – change the opening and the offer sentence, keep the framework moves',
  4: 'the personal lines (too many generic / wrong) – the line slot must use a real, specific fact',
  5: 'nothing in the email – the replies said wrong leads (targeting); write normally and say so in the note',
  6: null   // filled with the weakest email
};
export function fixFirst(lessons, h) {
  return (lessons || []).filter((x) => x.diagStop != null && FIX_PART.hasOwnProperty(x.diagStop) && !/^NOT VALID/.test(x.verdict || '') &&
      String(x.angle) === String(h.angle) && x.framework === h.framework && String(x.lane) === String(h.lane) &&
      x.niche === h.niche && x.cohort === h.cohort && (x.lang || 'en') === h.lang)
    .sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 3)
    .map((x) => ({ at: String(x.at).slice(0, 10), check: x.diagStop, diagnosis: x.diagnosis,
      fix: x.diagStop === 6 ? (x.diagEmail || 'the weakest email') + ' – the email where people stopped answering; change that one first' : FIX_PART[x.diagStop],
      line: 'Last time this setup failed at check ' + x.diagStop + ' (' + String(x.at).slice(0, 10) + ') – fix this part first' }));
}

// how the lead sells (from proven facts only): retail shelf (a chain or a named physical store), online store / DTC, or not selling yet
export function sellsOf(l) {
  const facts = [].concat(l.facts || [], l.factsAuto || []).filter((f) => f && !f.none);
  if (l.stage === 'new') return 'not selling yet (new brand) – no shelf, no customers, no reviews';
  if (facts.some((f) => f.kind === 'chains' || (f.kind === 'other-place' && /store|shop|market|retail|grocery|whole foods|target|walmart|costco|boutique/i.test(f.text || '') && !/amazon|etsy|online/i.test(f.text || '')))) return 'retail shelf (proven: a chain or physical store) – shelf wording allowed';
  return 'online store / DTC – no shelf wording, talk about the product page, the unboxing, the customer\'s hands';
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
      // 13 Dec: lead-level fails (an email too long for one lead's line) and Rihards' "Send back" also bring the half back
      const fails = [...((sc && sc.tplFails) || []), ...Object.entries((sc && sc.leadFails) || {}).map(([c, f]) => c + ': ' + f.join(', '))];
      // 27 Dec 2026 (CTA system): an English half whose saved follow-ups are not the current approved texts comes back to copy them
      if (tpl && (b.lang || 'en') === 'en') {
        const given = laneFollowups(laneOfHalf(b, a), angleOf(a), (b.frameworks || {})[a], (b.angle4Pick || {})[a]);
        for (const g of given) { const s = (tpl.emails || []).find((e) => e.step === g.step); if (s && s.body !== g.body) fails.push(g.step + ': not the current approved text (follow-ups updated 27 Dec) – copy followups.given word for word'); }
      }
      const redo = tpl && tpl.redo;
      if (tpl && !fails.length && !redo) continue;                    // written and clean → waits for Rihards' Go
      const fw = (b.frameworks || {})[a], lane = laneOfHalf(b, a), lang = b.lang || 'en';
      const pick = (b.angle4Pick || {})[a];
      const h = { batchId: b.id, batch: batchName(b), half: a, angle: angleOf(a), angleName: ANGLE_NAMES[angleOf(a)], framework: fw, lane, laneName: lane ? LANES[lane].name : null,
        niche: b.niche, cohort: b.cohort, lang };
      const half = leads.filter((l) => l.batch === b.id && String(l.batchHalf) === String(a)).slice(0, 6);
      out.push({
        ...h,
        why: redo ? 'Rihards sent it back: ' + (redo.note || '') + (fails.length ? ' · and the self-check failed – fix it' : '') : tpl ? 'self-check failed – fix it' : 'no email yet',
        sentBack: redo ? redo.note || '' : null,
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
        // row 12 (pure Direct Question): one question under 45 words (Rihards 12 Dec 16:47); the Direct Question mixes keep 45–55
        words: { email1: fw === 'Social Proof / Direct Question' && pick === 'dq' ? [20, 44] : /Direct Question/.test(fw) ? [45, 55] : [50, 70], fu1: [30, 50], fu2: [25, 45] },
        // emotion layer (12 Dec spec update part 3): the target feeling of each part of THIS setup (one of the 14 rows)
        emotions: emotionsOf(angleOf(a), fw, pick),
        intro: { full: INTRO[lang], short: INTRO_SHORT[lang], rule: 'exact wording, the sentence right before the offer; with Direct Question only the short form or no intro; no intro in follow-ups' },
        fields: ['{{greeting}}', '{{personal_line}}', '{{companyName}}', '{{proof_name}}', '{{example_link}}'],
        subject: 'email 1 needs a subject of max 30 characters' + (fw === 'Social Proof / Direct Question' && pick === 'dq' ? ' and 3–4 simple words (row 12)' : '') + '; follow-ups 1 and 2 each need their OWN subject (max 30, tied to the offer of email 1 – Warmerly does not thread them, Rihards 13 Dec 23:37); batch subject mode: ' + (b.subjectMode || 'not chosen'),
        followups: lang === 'en'
          ? { given: laneFollowups(lane, angleOf(a), fw, pick), note: 'English follow-up texts are Rihards\' approved texts – send fu1 and fu2 with these bodies and parts word for word and add only a subject to each' }
          : { given: [], path: FU1_ROWS[fu1RowKey(angleOf(a), fw, pick)] || (LANES[lane] && LANES[lane].fu1.body), close: LANES[lane] && LANES[lane].fu2.body,
              note: 'Latvian: write follow-up 1 and 2 yourself, following email 1 and this lane path (same meaning, natural Latvian), no 5+ word phrase repeated from email 1' },
        // 12 Dec (Rihards 17:06): adapt the wording to the niche, to HOW the lead sells and to its real facts – never invent
        nicheNote: (NICHE_INFO[b.niche] || {}).what || b.niche,
        leads: half.map((l) => ({ company: l.company, niche: l.niche, stage: l.stage, sells: sellsOf(l), facts: factLine(l, angleOf(a)), line: (l.personalLines || {})[angleOf(a)] || l.personalLine || '' })),
        fixFirst: fixFirst(lessons, h),
        lessons: matchLessons(lessons, h),
        notes: matchLessons(notes, h)
      });
    }
  }
  return out;
}
