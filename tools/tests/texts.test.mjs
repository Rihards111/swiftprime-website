import test from 'node:test';
import assert from 'node:assert/strict';
import { allTexts, textSave, fillTexts, seedTexts } from '../../netlify/functions/lib/texts.mjs';
test('seed has the approved texts; panel save wins; fill placeholders', () => {
  const seed = seedTexts();
  assert.ok(seed.price_line.en.startsWith('A finished label starts from €300'));
  assert.ok(seed.footer.lv.includes('stop'));
  let t = allTexts({});
  assert.equal(t.signoff.source, 'first version');
  const saved = textSave({}, { key: 'price_line', en: 'A finished label starts from €350' }, 'now');
  t = allTexts({ texts: saved });
  assert.equal(t.price_line.en, 'A finished label starts from €350'); assert.equal(t.price_line.source, 'panel');
  assert.ok(t.price_line.lv.includes('300'));                       // untouched language keeps the first version
  assert.equal(fillTexts('Say: {{text:price_line_en}} | {{text:nope_en}}', t), 'Say: A finished label starts from €350 | {{text:nope_en}}');
  assert.throws(() => textSave({}, { key: 'Bad Key!', en: 'x' }));
});
