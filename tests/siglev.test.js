// Сигнальні рівні стакану (07-ob-siglev.js)
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const E = require('./load-engine').loadEngine();
const J = v => JSON.parse(JSON.stringify(v));

test('Поставити й зняти: напрям від поточної ціни, повторно в тому ж рядку — зняти', () => {
  const a = E.sgToggle([], 101, 100, 1); assert.deepEqual(J(a), { L: [{ p: 101, d: 1, h: 0 }], on: 1 });
  const b = E.sgToggle(a.L, 98, 100, 1); assert.equal(b.L[1].d, -1);
  const c = E.sgToggle(b.L, 101.4, 100, 1); assert.equal(c.off, 1); assert.deepEqual(J(c.L).map(x => x.p), [98]);
  assert.equal(E.sgToggle(a.L, 102, 100, 1).L.length, 2);
  assert.ok(E.sgToggle([], 100, 100, 1).error); assert.ok(E.sgToggle([], 100, 0, 1).error);
  assert.match(E.sgToggle(Array.from({ length: 20 }, (_, i) => ({ p: 200 + i * 5, d: 1, h: 0 })), 101, 100, 1).error, /20/);
});

test('Спрацювання: дотик рахується, один раз, лише з потрібного боку', () => {
  const L = [{ p: 101, d: 1, h: 0 }, { p: 99, d: -1, h: 0 }];
  assert.equal(E.sgCheck(L, 99.5, 100.9, 5).fired.length, 0);
  const r = E.sgCheck(L, 100, 101, 5); assert.deepEqual(J(r.fired).map(x => x.p), [101]); assert.deepEqual(J(r.L), [{ p: 101, d: 1, h: 5 }, { p: 99, d: -1, h: 0 }]);
  assert.equal(E.sgCheck(r.L, 100, 105, 6).fired.length, 0);
  assert.equal(E.sgCheck(L, 98, 102, 5).fired.length, 2);
  assert.equal(E.sgCheck(L, 0, 0, 5).fired.length, 0); assert.equal(L[0].h, 0);
});

test('Збережене: зіпсоване відкидається', () => {
  assert.deepEqual(J(E.sgStore('ой')), {});
  assert.deepEqual(J(E.sgStore({ 'BTC/USDT': [{ p: 1, d: 1 }, { p: -1, d: 1 }, { p: 2, d: 0 }, null], '<x>': [{ p: 1, d: 1 }], 'ETH/USDT': [] })), { 'BTC/USDT': [{ p: 1, d: 1, h: 0 }] });
});
