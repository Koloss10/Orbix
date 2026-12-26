// Робочі обсяги в монетах («лоти», 07-ob-lots.js)
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const E = require('./load-engine').loadEngine();
const J = v => JSON.parse(JSON.stringify(v));
const BTC = { step: 0.001, minQty: 0.001, minN: 5 }, DOGE = { step: 1, minQty: 1, minN: 5 };

test('Кількість — вниз до кроку біржі, без похибки дробів', () => {
  assert.equal(E.lotFloor(0.0129, 0.001), 0.012);
  assert.equal(E.lotFloor(0.003, 0.001), 0.003);
  assert.equal(E.lotFloor(0.3, 0.1), 0.3);
  assert.equal(E.lotFloor(17.9, 1), 17);
  assert.equal(E.lotFloor(1234, 10), 1230);
});

test('Мінімум: більше з мінімуму біржі та 5 USDT, вгору до кроку', () => {
  assert.equal(E.lotMin(60000, BTC), 0.001);
  assert.equal(E.lotMin(0.3, DOGE), 17);
  assert.equal(E.lotMin(1, { step: 0.1, minQty: 20, minN: 5 }), 20);
});

test('Перевірка обсягу: сума, замало, забагато, немає правил чи ціни', () => {
  assert.deepEqual(J(E.lotCheck(0.0109, 60000, BTC)), { qty: 0.01, usd: 600 });
  assert.match(E.lotCheck(16, 0.3, DOGE).error, /мінімум 17 .*5,1 USDT/);
  assert.match(E.lotCheck(0.1, 60000, BTC).error, /Забагато/);
  assert.equal(E.lotCheck(0.083, 60000, BTC).usd, 4980);
  assert.match(E.lotCheck(0.01, 60000, null).error, /Правила біржі/);
  assert.match(E.lotCheck(0.01, 0, BTC).error, /ціни/);
  assert.match(E.lotCheck(0, 60000, BTC).error, /не задано/);
});

test('Перше ввімкнення: обсяги USDT стають монетами, не менше мінімуму', () => {
  const v = J(E.lotFrom([50, 100, 250, 500, 1000], 60000, BTC));
  assert.deepEqual(v, [0.001, 0.001, 0.004, 0.008, 0.016]);
  for (const q of v) assert.ok(!E.lotCheck(q, 60000, BTC).error);
});

test('Збережене: зіпсовані дані не ламають, чужі ключі відкидаються', () => {
  assert.deepEqual(J(E.lotStore('не json')), {});
  assert.deepEqual(J(E.lotStore('[1]')), {});
  assert.deepEqual(J(E.lotStore({ 'BTC/USDT': { on: 1, v: [0.01, -1, 'x'] }, '<b>': { on: 1 } })), { 'BTC/USDT': { on: 1, v: [0.01, 0, 0, 0, 0] } });
});
