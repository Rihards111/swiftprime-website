// C2 (Rihards, 6 Dec 2026, 17:40) – System part one, step 3 + step 5:
// which frameworks an angle may use, and whether the email carries a personal line.
// Personal line ON only when the framework or mix contains BAB or Value-First; every other framework = OFF.
// OFF means the line is simply not sent – stored lines are never deleted.

export const FRAMEWORKS = {
  1: ['PAS', 'Mix 1 (PAS + Value-First)', 'Mix 2 (PAS + Social Proof)', 'Mix 3 (PAS + Direct Question)'],
  2: ['BAB', 'Mix 7 (BAB + Value-First)', 'Mix 8 (BAB + Social Proof)', 'Mix 9 (BAB + Direct Question)'],
  3: ['Value-First', 'Mix 4 (AIDA + Value-First)'],
  4: ['Social Proof / Direct Question', 'Mix 5 (AIDA + Social Proof)', 'Mix 6 (AIDA + Direct Question)']
};
// Winner lane (8 Dec 2026): a framework round has two halves with the SAME angle. The challenger half then gets the key
// angle + 10 (e.g. 11 = angle 1, second framework). angleOf() turns any half key back into its angle 1–4.
export const angleOf = (k) => { const n = Number(k); return n > 4 ? n % 10 : n; };
export const DEFAULT_FRAMEWORK = { 1: 'PAS', 2: 'BAB', 3: 'Value-First', 4: 'Social Proof / Direct Question' };

// Rihards 6 Dec 2026, 19:55: ON only when the email STARTS with BAB or Value-First – pure BAB, Mix 7 / 8 / 9 (BAB + …)
// and pure Value-First. OFF whenever it starts with PAS or AIDA (Mix 1 PAS + Value-First, Mix 4 AIDA + Value-First too).
// Follow-ups never carry the line (threaded replies).
export const lineOn = (fw) => /^(BAB|Value-First)$|^Mix \d+ \(BAB\b/.test(String(fw || ''));

// angles the nightly run must write a personal line for: 2 and 3 always (BAB / Value-First),
// 1 or 4 only while a non-closed batch uses a framework for them that has the line ON
export function lineAngles(batches) {
  const s = new Set([2, 3]);
  for (const b of batches || []) if (b.status !== 'closed') for (const a of b.angles || []) if (lineOn((b.frameworks || {})[a] || DEFAULT_FRAMEWORK[angleOf(a)])) s.add(angleOf(a));
  return [...s].sort();
}
