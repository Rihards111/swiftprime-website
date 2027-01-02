import test from 'node:test';
import assert from 'node:assert/strict';
import { imageJob, imageDone } from '../../netlify/functions/lib/imagejobs.mjs';
test('queue, finish, refuse brands', () => {
  const jobs = []; let n = 0; const uid = () => 'j' + (++n);
  const j = imageJob(jobs, { project: 'dabas', shot: 'cover', prompt: 'jar with a blank label', refs: ['f1'] }, uid, 't');
  assert.equal(j.status, 'pending');
  assert.throws(() => imageJob(jobs, { prompt: 'jar next to Nutella' }, uid));
  imageDone(jobs, { jobId: j.id, fileId: 'drive1', usd: 0.04 }, 't2');
  assert.equal(j.status, 'done'); assert.equal(j.fileId, 'drive1');
});
