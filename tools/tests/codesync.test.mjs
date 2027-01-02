import test from 'node:test';
import assert from 'node:assert/strict';
import { codeSyncSave, codeSyncRead } from '../../netlify/functions/lib/codesync.mjs';
test('save keeps previous version only when code changed; read by name', () => {
  const p1 = [{ name: 'Swiftprime Doorbell', id: 'a', updated: 'u', files: [{ name: 'Code', type: 'SERVER_JS', source: 'v1' }] }];
  const a = codeSyncSave(null, p1, 't1');
  const b = codeSyncSave(a, p1, 't2');
  assert.equal(b.changedAt, 't1'); assert.equal(b.previous, null);
  const c = codeSyncSave(b, [{ ...p1[0], files: [{ name: 'Code', type: 'SERVER_JS', source: 'v2' }] }], 't3');
  assert.equal(c.changedAt, 't3'); assert.equal(c.previous.projects[0].files[0].source, 'v1');
  assert.equal(codeSyncRead(c, 'swiftprime doorbell').files[0].source, 'v2');
  assert.deepEqual(codeSyncRead(c, '1').projects[0].files, ['Code']);
  assert.ok(codeSyncRead(null, '1').error);
});
