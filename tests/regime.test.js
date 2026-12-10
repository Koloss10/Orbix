// Режим ринку (g.rgm) і розмір від волатильності (g.vs): класифікація за закритими свічками, фільтр входу, грід, сервер.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H1 = 36e5, T0 = Date.UTC(2026, 0, 5);
// синтетика: 200 свічок флету (синус ±0,5 %), далі 200 свічок рівного зростання 0,4 % за свічку
const series = () => { const A = []; let p = 100; for (let i = 0; i < 400; i++) { const o = p; p = i < 200 ? 100 * (1 + 0.005 * Math.sin(i / 3)) : p * 1.004; A.push({ t: T0 + i * H1, o, h: Math.max(o, p) * 1.001, l: Math.min(o, p) * 0.999, c: p, v: 1 }); } return A; };

test('Класифікація: флет у боковику, тренд вгору на рівному зростанні; перші 120 свічок — без режиму', () => {
  const R = E.regime(series());
  assert.equal(R[50], 0); assert.equal(R[190], 2, 'боковик — флет'); assert.equal(R[390], 1, 'зростання — тренд вгору');
});

test('Фільтр: «лише флет» дозволяє вхід лише в боковику; Short нейтрального — дзеркало режимів', () => {
  const A = series(), F = E.rgF(A, { rgm: 2, d: 1 }), U = E.rgF(A, { rgm: 1, d: 1 }), M = E.rgF(A, { rgm: 4, d: -1, _nm: 1 });
  assert.equal(F[190], true); assert.equal(F[390], false); assert.equal(U[390], true); assert.equal(M[390], true, 'для Short нейтрального тренд вгору = «вниз»');
});

test('Розмір від волатильності: множник 0,5…1,5, у спокої більший', () => {
  const A = series(), V = E.volF(A);
  for (const v of V) assert.ok(v >= 0.5 && v <= 1.5);
  const b = new E.Bot({ ...E.DEF, pair: 'BTC/USDT', base: 100, lev: 1, orders: 1, fee: 0 }); b.vf = 0.5; assert.equal(b.bf(), 0.5);
});

test('Грід: старт лише в дозволеному режимі; rgx — закриття сітки при зміні режиму', () => {
  const g = { ...E.DEF, pair: 'BTC/USDT', grd: 1, qlo: 0.1, qhi: 0.1, qn: 10, qsl: 0, qrs: 1, base: 100, lev: 1, d: 1, fee: 0, ftk: 0, fmk: 0, slip: 0, rgm: 2, rgx: 1 };
  const b = new E.GridBot(g), C = (i, c) => ({ t: T0 + i * H1, o: c, h: c, l: c, c, v: 1 });
  b.step(0, C(0, 100), false); assert.equal(b.gs, null, 'режим не дозволений — сітки немає');
  b.step(1, C(1, 100), true); assert.ok(b.gs);
  b.step(2, C(2, 100), false); assert.equal(b.gs, null); assert.equal(b.tr[b.tr.length - 1].rg, 1);
});

test('Трендовий бот: ансамбль Дончіана — Long після пробою вгору у 2 з 3 каналів; Chandelier — вихід після відкату на k × ATR; Pilot', () => {
  const A = series(), S = E.SIG.dne(A, { dnp: 20 }), X = E.SIG.chx(A, { chk: 3 });
  assert.equal(S[150], 0, 'у боковику без пробою'); assert.equal(S[390], 1, 'тренд вгору');
  const B = A.slice(0, 380).concat(Array.from({ length: 30 }, (_, j) => { const c = A[379].c * (1 - 0.01 * (j + 1)); return { t: A[379].t + (j + 1) * H1, o: c * 1.01, h: c * 1.012, l: c * 0.998, c, v: 1 }; }));
  const XB = E.SIG.chx(B, { chk: 3 }); assert.equal(XB[XB.length - 1], -1, 'після падіння — вихід з Long');
  assert.ok(E.needOf({ ...E.DEF, sg: ['dne'], dnp: 55 }) >= 285);
  const E2 = loadEngine(); E2.MD.mode = 'demo';
  const r = E2.trendAuto({ pair: 'BTC/USDT', ex: 'Binance', amt: 1000, per: 2400, tf: 1, dr: 0, fut: 1, lev: 0 });
  assert.equal(r.scr.length, 3); for (const x of r) { assert.equal(x.g.orders, 1); assert.equal(x.g.xs, 'chx'); assert.deepEqual([...x.g.sg], ['dne']); assert.equal(x.g.trd, 1); }
});
