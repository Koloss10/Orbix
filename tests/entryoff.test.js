// Вхід з відступом (g.eo, g.ew): лімітний перший ордер нижче (Long) / вище (Short) ціни сигналу; не виконався за ew свічок — знімається.
// Очікувані ціни пораховані вручну.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H1 = 36e5, T0 = Date.UTC(2026, 0, 5);
const near = (a, b, eps = 1e-6, m = '') => assert.ok(Math.abs(a - b) <= eps, `${m} очікувалось ${b}, отримано ${a}`);
const C = (i, o, h, l, c) => ({ t: T0 + i * H1, o, h, l, c, v: 1 });
const G = o => ({ ...E.DEF, pair: 'BTC/USDT', fee: 0.001, slip: 0, base: 100, lev: 1, orders: 1, mult: 1, smul: 1, step: 0.02, tp: 0.01, sl: 0.05, trail: 0, s1: 0, be: 0, cd: 0, d: 1, ...o });

test('За замовчуванням (eo = 0) вхід ринком за закриттям свічки сигналу', () => {
  const b = new E.Bot(G()); b.step(0, C(0, 100, 100, 100, 100), true);
  assert.ok(b.pos); near(b.pos.first, 100); assert.equal(b.po, undefined);
});

test('Long: ліміт на 1 % нижче закриття, виконується, коли мінімум свічки дійшов, за ціною ліміту', () => {
  const b = new E.Bot(G({ eo: 0.01, ew: 3 }));
  b.step(0, C(0, 100, 100, 100, 100), true);
  assert.equal(b.pos, null, 'одразу не входить'); near(b.po.px, 99); assert.equal(b.po.exp, 3);
  b.step(1, C(1, 100, 100.5, 99.5, 100), false); assert.equal(b.pos, null, '99.5 > 99 — не виконано');
  b.step(2, C(2, 100, 100, 98.7, 99.2), false);
  assert.ok(b.pos, 'виконано'); near(b.pos.first, 99); near(b.pos.cost, 100);
  near(b.pos.real, -0.001 * 100, 1e-9, 'комісія мейкера від суми'); assert.equal(b.pos.f[0].lo, T0, 'час створення ліміту');
  assert.equal(b.po, null);
  // TP від ціни ліміту: 99 × 1.01 = 99.99
  b.step(3, C(3, 99.5, 99.95, 99.4, 99.9), false); assert.ok(b.pos, 'ще не 99.99');
  b.step(4, C(4, 99.9, 100.1, 99.8, 100), false); assert.equal(b.pos, null, 'TP узято'); near(b.tr[0].f[1].p, 99.99, 1e-6);
});

test('Short: ліміт вище закриття', () => {
  const b = new E.Bot(G({ d: -1, eo: 0.02, ew: 2 }));
  b.step(0, C(0, 100, 100, 100, 100), true); near(b.po.px, 102);
  b.step(1, C(1, 100, 102.1, 99, 101), false); assert.ok(b.pos); near(b.pos.first, 102);
});

test('Не виконався за ew свічок — знімається (pox), новий ліміт лише з новим сигналом', () => {
  const b = new E.Bot(G({ eo: 0.01, ew: 2 }));
  b.step(0, C(0, 100, 100, 100, 100), true);
  b.step(1, C(1, 100, 101, 99.5, 100), false); b.step(2, C(2, 100, 101, 99.5, 100), false);
  assert.ok(b.po, 'ще чекає (свічки 1–2)');
  b.step(3, C(3, 100, 101, 98, 100), false);
  assert.equal(b.po, null); assert.equal(b.pos, null, 'на 3-й свічці вже знято — не входить'); assert.equal(b.pox, T0);
  b.step(4, C(4, 100, 100, 100, 100), true); near(b.po.px, 99, 1e-9, 'новий сигнал — новий ліміт');
});

test('Поки ліміт чекає, повторний сигнал не переставляє його', () => {
  const b = new E.Bot(G({ eo: 0.01, ew: 3 }));
  b.step(0, C(0, 100, 100, 100, 100), true);
  b.step(1, C(1, 105, 105, 104, 105), true); near(b.po.px, 99); assert.equal(b.po.t, T0);
});
