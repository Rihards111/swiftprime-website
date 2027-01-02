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
import { rulesWithTexts } from '../../netlify/functions/lib/texts.mjs';
import { buildDraft } from '../../netlify/functions/lib/doorbell.mjs';
test('doorbell drafts use the one copy (text, sign-off, footer)', () => {
  const rr = { texts: { noq: { en: 'OLD COPY\n\nRihards', lv: 'VECA\n\nRihards' } }, signoff: { en: ['old'], lv: ['old'] }, footer: { en: ['old'], lv: ['old'] } };
  const r = rulesWithTexts(rr, { texts: textSave({}, { key: 'noq', en: 'New no question' }, 'n') });
  const body = buildDraft(r, { firstName: 'Ann', campaign: 'US', country: 'US' }, 'noq');
  assert.ok(body.startsWith('New no question')); assert.ok(body.includes('Best regards,')); assert.ok(body.includes('Reply "stop"')); assert.ok(!body.includes('OLD'));
});
