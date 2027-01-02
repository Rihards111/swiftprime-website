// Code sync (2 Jan 2027): the live Apps Script code, saved by tools/code-sync.gs. Owner of "live code" in the owner map.
// Stored under 'code-sync': { at, projects: [{ name, id, updated, files: [{name, type, source}] | error }] }, plus the previous one.
const s = (v, n) => String(v == null ? '' : v).slice(0, n);
export function codeSyncSave(prev, projects, now = new Date().toISOString()) {
  if (!Array.isArray(projects)) throw new Error('codeSync: projects missing');
  const clean = projects.slice(0, 20).map((p) => p.error ? { name: s(p.name, 100), id: s(p.id, 100), error: s(p.error, 300) } : {
    name: s(p.name, 100), id: s(p.id, 100), updated: s(p.updated, 40),
    files: (Array.isArray(p.files) ? p.files : []).slice(0, 40).map((f) => ({ name: s(f.name, 100), type: s(f.type, 20), source: s(f.source, 200000) }))
  });
  const changed = !prev || JSON.stringify(prev.projects) !== JSON.stringify(clean);
  return { at: now, changedAt: changed ? now : (prev.changedAt || prev.at), projects: clean, previous: changed && prev ? { at: prev.at, projects: prev.projects } : (prev && prev.previous) || null };
}
// What a worker reads: ?code=1 → names + dates; ?code=<project name> → its files (the live source).
export function codeSyncRead(cs, q) {
  if (!cs) return { error: 'no code synced yet – Rihards runs syncNow in the "Swiftprime code sync" script' };
  if (q === '1') return { at: cs.at, changedAt: cs.changedAt, projects: cs.projects.map((p) => ({ name: p.name, updated: p.updated, files: p.files ? p.files.map((f) => f.name) : [], error: p.error })) };
  const p = cs.projects.find((x) => x.name.toLowerCase() === String(q).toLowerCase());
  return p ? { at: cs.at, ...p } : { error: 'no project named ' + q, projects: cs.projects.map((x) => x.name) };
}
