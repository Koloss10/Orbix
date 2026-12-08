// Orbix Pilot: систематичний підбір (однакові стартові сітки → повний перебір параметрів) і налаштування підбору:
// кількість ордерів (c.on), стоп/тейк (c.rr), характер (c.ch), вхід з відступом (c.eo), мінімум угод на тиждень (c.mt).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const fresh = () => { const E = loadEngine(); E.MD.mode = 'demo'; return E; };
const base = { pair: 'BTC/USDT', ex: 'Binance', amt: 1000, per: 2400, tf: 1, dr: 0, fut: 1, lev: 0, nf: 0, trend: 0 };
const depth = (E, g) => { let x = 1; for (let k = 1; k < g.orders; k++) x *= 1 - (g.step * (g.smul || 1) ** (k - 1)); return 1 - x; };

test('Звіт «що перевірено»: кожна стратегія × напрям оцінена, лічильник розрахунків', () => {
  const E = fresh(), r = E.auto({ ...base }, 0);
  assert.ok(r.length >= 1);
  assert.equal(r.scr.length, E.STR.length * 2, 'усі готові стратегії для Long і Short');
  assert.ok(r.scr.some((x) => x.ok)); assert.ok(r.nev > r.scr.length, `розрахунків ${r.nev}`);
});

test('Детермінованість: той самий запит — той самий результат', () => {
  const a = fresh().auto({ ...base }, 0), b = fresh().auto({ ...base }, 0);
  assert.equal(JSON.stringify(a.map((x) => x.g)), JSON.stringify(b.map((x) => x.g)));
});

test('Рівно N ордерів', () => {
  const r = fresh().auto({ ...base, on: 6 }, 0);
  assert.ok(r.length); assert.ok(r.every((x) => x.g.orders === 6), r.map((x) => x.g.orders).join());
});

test('Стоп / тейк 1:4: тейк ≥ 4 × стоп, уся сітка до стопу, стоп є', () => {
  const E = fresh(), r = E.auto({ ...base, rr: 4, sm: 1 }, 0);
  for (const x of r) {
    const g = x.g;
    assert.ok(g.sl < E.NOSL, 'є стоп');
    assert.ok(g.tp >= 4 * g.sl - 1e-9, `tp ${g.tp} sl ${g.sl}`);
    assert.ok(depth(E, g) < g.sl, `глибина ${depth(E, g)} sl ${g.sl}`);
  }
});

test('Обережний характер: мартингейл до 1,3, плече до 2×, без варіанта «без стопу»', () => {
  const E = fresh(), r = E.auto({ ...base, ch: 1, sm: 0 }, 0);
  assert.ok(r.length);
  for (const x of r) { assert.ok(x.g.mult <= 1.3); assert.ok(x.g.lev <= 2); assert.ok(x.g.sl < E.NOSL); }
});

test('Вхід з відступом: «ні» — завжди ринком', () => {
  const r = fresh().auto({ ...base, eo: 0 }, 0);
  assert.ok(r.every((x) => !(x.g.eo > 0)));
});

test('Мінімум угод на тиждень відсіює рідкісних ботів', () => {
  const E = fresh(), mt = 3, r = E.auto({ ...base, mt }, 0);
  for (const x of r) {
    const k = Math.floor(base.per / x.g.tf), t1 = Math.floor(k * 0.5), A = E.aggC(E.DT['BTC/USDT'], x.g.tf).slice(-k);
    const s = E.summ(E.run(A.slice(0, t1), x.e.slice(0, t1), x.g, 0, 0, 1000), 1000);
    assert.ok(s.n / (t1 * x.g.tf / 168) >= mt * 0.9, `угод на тиждень ${s.n / (t1 * x.g.tf / 168)}`);
  }
});

test('Умови стоп/тейк: тейк менший за rr × стоп, сітка за стопом, кілька тейків, без стопу — відхиляються', () => {
  const E = fresh(), c = { rr: 4 }, g = { ...E.DEF, orders: 2, step: 0.003, smul: 1, tp: 0.04, sl: 0.01 };
  assert.ok(E.amFits(c, g)); near(E.amDepth(g), 0.003);
  assert.equal(E.amFits(c, { ...g, tp: 0.039 }), false);
  assert.equal(E.amFits(c, { ...g, orders: 4, step: 0.004 }), false, 'глибина 1,2 % > 0,9 × стоп');
  assert.equal(E.amFits(c, { ...g, sl: E.NOSL, tp: 4 }), false);
  assert.equal(E.amFits(c, { ...g, tps: [[0.02, 0.5], [0.05, 0.5]] }), false);
  assert.ok(E.amFits({}, { ...g, tp: 0.005, sl: 0.08 }), 'авто — класичний DCA дозволено');
});
function near(a, b, eps = 1e-9) { assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`); }
