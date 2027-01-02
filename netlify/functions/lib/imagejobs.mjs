// Image jobs (2 Jan 2027): the Image worker (scheduled task) queues Gemini jobs; the "Swiftprime image maker"
// Apps Script (it holds the Gemini key) runs them and saves the pictures in Drive. Stored under 'image-jobs'.
const s = (v, n) => String(v == null ? '' : v).slice(0, n);
export function imageJob(jobs, a, uid, now = new Date().toISOString()) {
  const prompt = s(a.prompt, 4000).trim();
  if (!prompt) throw new Error('imageJob: prompt missing');
  if (/\b(coca.?cola|nike|apple|starbucks|nutella|heinz)\b/i.test(prompt)) throw new Error('imageJob: no real brands in scenes');
  const j = { id: uid(), at: now, project: s(a.project, 60), shot: s(a.shot, 30), prompt, refs: (Array.isArray(a.refs) ? a.refs : []).slice(0, 4).map((x) => s(x, 100)), status: 'pending' };
  jobs.unshift(j);
  if (jobs.length > 400) jobs.length = 400;
  return j;
}
export function imageDone(jobs, a, now = new Date().toISOString()) {
  const j = jobs.find((x) => x.id === a.jobId);
  if (!j) throw new Error('imageDone: no job ' + a.jobId);
  j.status = a.error ? 'failed' : 'done'; j.doneAt = now;
  if (a.error) j.error = s(a.error, 300); else j.fileId = s(a.fileId, 100);
  if (a.usd != null) j.usd = Number(a.usd) || 0;
  return j;
}
