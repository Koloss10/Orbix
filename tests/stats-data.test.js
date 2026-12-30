// «Статистика» не повинна сама вантажити зайву історію й перемальовувати сторінку на кожну відповідь біржі.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const { modText } = require('../tools/modules.js');

test('Ризик портфеля бере ціну за ключем даних самого бота (ф’ючерси), а не спот', () => {
  const asked = [], bots = [{ g: { pair: 'XRP/USDT', fut: 1, d: -1, base: 10, lev: 3 }, b: { pos: { q: 5, d: -1 } } }];
  const ctx = { bots, dk: (g) => g.pair + '@F', lastC: (k) => { asked.push(k); return { c: 2 }; }, gridOn: () => false, ladder: () => 1, Math };
  vm.runInNewContext(modText('16-portfolio-risk.js') + '\nthis.pfItems=pfItems;', ctx);
  assert.equal(JSON.stringify(ctx.pfItems(0)), '[{"pair":"XRP/USDT","v":-10}]');
  assert.deepEqual(asked, ['XRP/USDT@F']);
  asked.length = 0; ctx.pfItems(1); assert.deepEqual(asked, [], 'для повних драбин ціна не потрібна');
});

test('Скільки б відповідей не прийшло разом, екран перемальовується один раз', () => {
  const src = modText('20-boot.js'), code = src.slice(src.indexOf('let ODT'));
  assert.ok(src.includes('let ODT'), 'onData має таймер');
  let n = 0; const q = [];
  const ctx = { upd: () => n++, CUR: 'st', pv() {}, mkt() {}, setTimeout: (f) => (q.push(f), q.length) };
  vm.runInNewContext(code + '\nthis.onData=onData;', ctx);
  for (let i = 0; i < 160; i++) ctx.onData('P' + i);
  assert.equal(n, 0); q.splice(0).forEach((f) => f()); assert.equal(n, 1);
  ctx.onData('X'); q.splice(0).forEach((f) => f()); assert.equal(n, 2, 'наступна відповідь знову оновлює');
});
