// Мова інтерфейсу: основна українська, англійська — за вибором у «Налаштуваннях» (i18n/).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const I = require('../i18n/i18n-core.js');

test('Переклад: найдовший фрагмент, межі слів, числа й назви лишаються', () => {
  const T = I.create({ 'угод': 'trades', 'Відкрита угода': 'Open trade', 'немає даних': 'no data' });
  assert.equal(T.translate('BTC: 5 угод'), 'BTC: 5 trades'); assert.equal(T.translate('угодами'), 'угодами');
  assert.equal(T.translate('Відкрита угода · немає\n даних'), 'Open trade · no data');
});
test('Словник: повний, без кирилиці й порожніх перекладів, без нового HTML', () => {
  const d = JSON.parse(read('i18n/en.json')), k = Object.keys(d);
  assert.ok(k.length > 3000);
  for (const x of k) { assert.ok(d[x].trim(), x); assert.ok(!I.CYR.test(d[x]), x); assert.ok(!/[<>]/.test(d[x]) || /[<>]/.test(x), x); }
});
test('Без вибору користувача мова українська: словник не завантажується, сторінка не чіпається', () => {
  const run = (saved) => { const calls = [], html = { lang: 'uk', classList: { add: (c) => calls.push(c), remove() {} } };
    const ctx = { localStorage: { getItem: () => saved }, document: { documentElement: html, readyState: 'loading', addEventListener() {} }, setTimeout() {}, console, fetch: (u) => { calls.push(u); return new Promise(() => {}); } };
    ctx.window = ctx; vm.runInNewContext(read('i18n/i18n.js'), ctx); return { calls, lang: ctx.okavoLang.get(), html: html.lang }; };
  for (const v of [null, 'uk', 'щось']) assert.deepEqual(run(v), { calls: [], lang: 'uk', html: 'uk' });
  assert.deepEqual(run('en'), { calls: ['i18n-wait', 'i18n/en.json'], lang: 'en', html: 'en' });
});
