// Виконання ордерів у бектесті (src/js/engine/04-engine.js, run → Bot.bt): прослизання на ринкових виконаннях
// і лімітні ордери, що виконуються лише після проходу рівня на тік. Живий і паперовий бот (Bot без run) рахують за фактом.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H1 = 36e5, T0 = Date.UTC(2026, 0, 5);
const G = o => ({ ...E.DEF, pair: 'BTC/USDT', base: 100, lev: 1, orders: 1, mult: 1, smul: 1, step: 0.02, tp: 0.01, sl: 0.05, trail: 0, s1: 0, be: 0, cd: 0, d: 1, ftk: 0.0005, fmk: 0.0002, slip: 0.001, ...o });
const C = (i, o, h, l, c) => ({ t: T0 + i * H1, o, h, l, c, v: 1 });
const near = (a, b, eps, m) => assert.ok(Math.abs(a - b) <= eps, `${m}: ${a} ≠ ${b}`);

test('бектест: ринковий вхід за закриттям із прослизанням, живий бот — за закриттям', () => {
  const A = [C(0, 100, 100, 100, 100), C(1, 100, 100.2, 99.9, 100)], g = G({ tp: 0.5 });
  const R = E.run(A, [true, false], g, 0, 0, 0);
  near(R.b.pos.f[0].p, 100 * 1.001, 1e-9, 'Long купує дорожче на slip');
  const S = E.run(A, [true, false], G({ d: -1, tp: 0.5 }), 0, 0, 0);
  near(S.b.pos.f[0].p, 100 * 0.999, 1e-9, 'Short продає дешевше на slip');
  const b = new E.Bot(G({ tp: 0.5 }), null, null); b.step(0, A[0], true);
  assert.equal(b.pos.f[0].p, 100, 'живий бот: фактична ціна');
});

test('бектест: TP не виконується від самого торкання, лише після проходу рівня', () => {
  const g = G({ slip: 0 }), tp = 100 * 1.01;
  const touch = [C(0, 100, 100, 100, 100), C(1, 100, tp, 99.9, 100)];
  assert.equal(E.run(touch, [true, false], g, 0, 0, 0).b.tr.length, 0, 'торкання — без виконання');
  const live = new E.Bot(g, null, null); live.step(0, touch[0], true); live.step(1, touch[1], false);
  assert.equal(live.tr.length, 1, 'живий бот: торкання — виконання');
  const through = [touch[0], C(1, 100, tp * (1 + 2e-4), 99.9, 100)];
  const t = E.run(through, [true, false], g, 0, 0, 0).b.tr[0];
  assert.ok(t && !t.sl, 'пройшов рівень — TP'); near(t.f.at(-1).p, tp, 1e-9, 'виконання за ціною ордера, без прослизання');
});

test('бектест: прохід на тік із правил біржі', () => {
  const g = G({ slip: 0 }), F = { tick: 0.5, step: 0.001, minQty: 0, minN: 0 }, tp = 101;
  const mk = h => { const b = new E.Bot(g, null, F); b.bt = 1; b.step(0, C(0, 100, 100, 100, 100), true); b.step(1, C(1, 100, h, 99.9, 100), false); return b.tr.length; };
  assert.equal(mk(tp + 0.4), 0, 'менше за тік — ні'); assert.equal(mk(tp + 0.5), 1, 'на тік — так');
});

test('бектест: докупівля лімітом виконується лише після проходу рівня', () => {
  const g = G({ slip: 0, orders: 2, step: 0.02, tp: 0.5, sl: 0.5 }), lvl = 98;
  const n = l => E.run([C(0, 100, 100, 100, 100), C(1, 100, 100, l, 99)], [true, false], g, 0, 0, 0).b.pos.n;
  assert.equal(n(lvl), 1, 'торкання'); assert.equal(n(lvl * (1 - 2e-4)), 2, 'прохід');
});

test('бектест: стоп — з прослизанням один раз, вихід трейлінгом — з прослизанням', () => {
  const g = G({ sl: 0.02, tp: 0.5 }), A = [C(0, 100, 100, 100, 100), C(1, 100, 100, 95, 96)], t = E.run(A, [true, false], g, 0, 0, 0).b.tr[0];
  assert.ok(t.sl); near(t.f.at(-1).p, 100 * 1.001 * 0.98 * 0.999, 1e-9, 'стоп від середньої з прослизанням');
});

test('просадка рахується за найгіршою ціною всередині свічки, а не лише за закриттям', () => {
  const g = G({ slip: 0, ftk: 0, fmk: 0, tp: 0.5, sl: 0.5 });
  // вхід на закритті 0-ї свічки за 100; 1-ша свічка падає до 90 і закривається за 99
  const A = [C(0, 100, 100, 95, 100), C(1, 100, 100, 90, 99)], R = E.run(A, [true, false], g, 0, 0, 0);
  near(R.dd, -10, 1e-9, '1 BTC-екв. × (90 − 100)');
  // свічка входу: її low (95) був до входу — не рахується
  near(E.run([A[0]], [true], g, 0, 0, 0).dd, 0, 1e-12, 'свічка входу');
  const S = E.run([C(0, 100, 105, 100, 100), C(1, 100, 108, 100, 101)], [true, false], G({ d: -1, slip: 0, ftk: 0, fmk: 0, tp: 0.5, sl: 0.5 }), 0, 0, 0);
  near(S.dd, -8, 1e-9, 'Short — за high');
});

test('комісії за біржею: Bybit-ф\'ючерси — тейкер 0,055 %, Binance/OKX — 0,05 %, спот — 0,1 %', () => {
  const f = o => { const g = E.normG({ ...E.DEF, ...o }); return [g.ftk, g.fmk]; };
  assert.deepEqual(f({ fut: 1, ex: 'Bybit' }), [0.00055, 0.0002]);
  assert.deepEqual(f({ fut: 1, ex: 'Binance' }), [0.0005, 0.0002]);
  assert.deepEqual(f({ fut: 1 }), [0.0005, 0.0002]);
  assert.deepEqual(f({ fut: 0, ex: 'Bybit' }), [0.001, 0.001]);
  assert.deepEqual(f({ fut: 1, ex: 'Bybit', ftk: 0.0004, fmk: 0.0001 }), [0.0004, 0.0001], 'задані вручну не перезаписуються');
});

test('грід у бектесті: рівень від торкання не виконується, після проходу — так; живий грід — від торкання', () => {
  const g = E.normG({ ...E.DEF, pair: 'BTC/USDT', grd: 1, qn: 4, qlo: 0.04, qhi: 0.04, qg: 0, d: 0, base: 400, lev: 1, qsl: 0, qrs: 0, slip: 0.001 });
  const F = { tick: 0.01, step: 0.0001, minQty: 0, minN: 0 };
  const go = (bt, l) => { const b = new E.GridBot(g, null, F); b.bt = bt; b.step(0, C(0, 100, 100, 100, 100), true); b.step(1, C(1, 100, 100, l, 99), false); return b.gs.c - b.gs.c0; };
  assert.equal(go(1, 98), 0, 'бектест: торкання 98 — без купівлі');
  assert.equal(go(1, 97.99), 1, 'бектест: прохід на тік — купівля');
  assert.equal(go(0, 98), 1, 'живий: торкання — купівля');
});

test('грід Long у бектесті: стартова позиція ринком — з прослизанням', () => {
  const g = E.normG({ ...E.DEF, pair: 'BTC/USDT', grd: 1, qn: 4, qlo: 0.04, qhi: 0.04, qg: 0, d: 1, base: 400, lev: 1, qsl: 0, qrs: 0, slip: 0.001 });
  const b = new E.GridBot(g, null, null); b.bt = 1; b.step(0, C(0, 100, 100, 100, 100), true);
  near(b.gs.A, 100 * 1.001, 1e-9, 'середня ціна старту');
  const live = new E.GridBot(g, null, null); live.step(0, C(0, 100, 100, 100, 100), true); near(live.gs.A, 100, 1e-12, 'живий: за закриттям');
});
