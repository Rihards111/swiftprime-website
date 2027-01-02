import test from 'node:test';
import assert from 'node:assert/strict';
import { boardAct, boardFor, boardSummary, OWNERS } from '../../netlify/functions/lib/board.mjs';
let n = 0; const uid = () => 'c' + (++n);

test('worker asks by topic → goes to the owner', () => {
  const b = [];
  const r = boardAct(b, { type: 'boardAsk', from: 'Concept coordinator', about: 'price', what: 'Price for 30 products?' }, 'task', 't', uid);
  assert.equal(r.card.to, OWNERS.price); assert.equal(r.card.kind, 'ask'); assert.equal(r.push, null);
});
test('no owner known → goes to Rihards with a note + push', () => {
  const b = [];
  const r = boardAct(b, { type: 'boardAsk', from: 'Image worker', what: 'Where is the Medus flat label?' }, 'task', 't', uid);
  assert.equal(r.card.to, 'Rihards'); assert.equal(r.card.kind, 'decide'); assert.ok(r.card.note); assert.ok(r.push);
});
test('Rihards task → Dispatcher; workers cannot make tasks', () => {
  const b = [];
  assert.equal(boardAct(b, { type: 'boardTask', what: 'Redo portfolio images' }, 'you', 't', uid).card.to, 'Dispatcher');
  assert.throws(() => boardAct(b, { type: 'boardTask', what: 'x' }, 'task', 't', uid));
  assert.throws(() => boardAct(b, { type: 'boardAsk', from: 'Lead worker', to: 'Nobody', what: 'x' }, 'task', 't', uid));
});
test('only the owner answers; asker sees answer; close', () => {
  const b = [];
  const c = boardAct(b, { type: 'boardAsk', from: 'Reply worker', to: 'Rules keeper', what: 'Brief reminder 1 text?' }, 'task', 't', uid).card;
  assert.throws(() => boardAct(b, { type: 'boardAnswer', cardId: c.id, by: 'Lead worker', answer: 'x' }, 'task', 't', uid));
  boardAct(b, { type: 'boardAnswer', cardId: c.id, by: 'Rules keeper', answer: 'Hi ...' }, 'task', 't', uid);
  assert.equal(boardFor(b, 'Reply worker').answered.length, 1);
  assert.equal(boardFor(b, 'Rules keeper').toAnswer.length, 0);
  boardAct(b, { type: 'boardClose', cardId: c.id }, 'task', 't', uid);
  assert.equal(boardFor(b, 'Reply worker').answered.length, 0);
});
test('Rihards approves / rejects his cards; summary lists waiting', () => {
  const b = [];
  const c = boardAct(b, { type: 'boardAsk', from: 'Website worker', to: 'Rihards', what: 'Deploy the new images?' }, 'task', 't', uid).card;
  assert.equal(boardSummary(b).waiting.length, 1);
  boardAct(b, { type: 'boardAnswer', cardId: c.id, answer: 'no, later', reject: true }, 'you', 't', uid);
  assert.equal(c.status, 'rejected'); assert.equal(boardSummary(b).waiting.length, 0);
  assert.ok(boardSummary(b).workers.find((w) => w.name === 'Website worker').lastActivity);
});
