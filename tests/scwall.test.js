// Скальп від плотності (v53): вибір плотності, план лімітки, коли знімати, автопідбір під пару.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const O = { ...E.DN_DEF, min: 1000, k: 5 };
const C = { wq: 0.5, wa: 20, wd: 0.5, ofp: 0.2, slp: 0.3, tp: 0.3, eta: 10, dir: 0 };
function view(walls = {}, mid = 100.5) {
  const bb = Math.floor(mid), ba = bb + 1, bids = [], asks = [];
  for (let i = 0; i < 20; i++) { const b = bb - i, a = ba + i; bids.push([b, walls[b] || 1]); asks.push([a, walls[a] || 1]); }
  return { bids, asks, bb, ba, mid: (bb + ba) / 2, spr: 0 };
}
// плотність покупців на 100, що стоїть 60 с і яку трохи їдять
function aged(walls = { 100: 60 }) {
  const D = E.dnNew();
  E.dnTrack(D, view(walls), 0, O);
  E.dnTrades(D, [{ t: 59e3, s: -1, v: 1, p: 100 }]);
  E.dnTrack(D, view(Object.fromEntries(Object.entries(walls).map(([p, q]) => [p, q - 1]))), 60e3, O);
  return D;
}

test('Вибір: справжня плотність поруч — є вхід; нова, далека чи заборонений напрям — ні, з причиною', () => {
  const D = aged(), V = view({ 100: 59 }), T = [{ t: 59e3, s: -1, v: 1, p: 100 }];
  const r = E.scwPick(C, D, V, T, 60e3, O);
  assert.ok(r.w, r.why); assert.equal(r.w.r.p, 100);
  assert.equal(E.scwPick({ ...C, wa: 120 }, D, V, T, 60e3, O).why, 'плотність ще нова');
  assert.equal(E.scwPick({ ...C, wd: 0.1 }, D, V, T, 60e3, O).why, 'немає плотності поруч');
  assert.equal(E.scwPick({ ...C, dir: -1 }, D, V, T, 60e3, O).why, 'немає плотності поруч');
  assert.equal(E.scwPick({ ...C, eta: 1e6 }, D, V, T, 60e3, O).why, "плотність швидко з'їдають");
});

test('План: лімітка на off тіків перед плотністю, стоп за нею, тейк від входу; вхід ринком — не план', () => {
  const D = aged(), V = view({ 100: 59 }), w = E.scwPick(C, D, V, [], 60e3, O).w;
  const W = { ...V, bb: 100.9, ba: 101 }, p = E.scwPlan(C, w, W, 0.1);
  assert.equal(p.d, 1); assert.equal(p.px, 100.2); assert.equal(p.sl, 99.7); assert.ok(Math.abs(p.tp - 100.5006) < 1e-9);
  assert.equal(E.scwPlan({ ...C, ofp: 2 }, w, W, 0.1).px, 100.9); // не далі найкращої ціни покупців
  assert.equal(E.scwPlan(C, { r: { s: 1, p: 100 } }, { ...V, bb: 100 }, 0.1), null); // плотність — найкраща ціна: перед нею немає місця
});

test('Тримати чи знімати лімітку', () => {
  const D = aged(), V = view({ 100: 59 }), ord = { key: 'b100', px: 100.2 };
  assert.equal(E.scwKeep(C, ord, D, V, 60e3, O), '');
  assert.equal(E.scwKeep(C, { ...ord, key: 'b90' }, D, V, 60e3, O), 'плотність зникла');
  assert.equal(E.scwKeep({ ...C, wd: 0.05 }, ord, D, V, 60e3, O), 'ціна пішла далеко');
  D.w.get('b100').q = 20;
  assert.equal(E.scwKeep(C, ord, D, V, 60e3, O), "плотність швидко з'їдають");
});

test('Чистий тейк після комісій; автопідбір дає налаштування з поясненнями', () => {
  assert.ok(Math.abs(E.scwNet(0.3) - 0.00225) < 1e-12);
  const V = view({ 100: 60 }), L = [];
  for (let m = 0; m < 10; m++) for (let i = 0; i < 5; i++) L.push({ t: 1e6 - (10 - m) * 6e4 + i * 1e4, s: 1, v: 1, p: 100 + (i % 2) * 0.4 });
  const a = E.scwAuto(V, E.dnNew(), L, 0.1, 1e6);
  assert.ok(a.mn >= 1e4); assert.ok(a.tp >= 0.12 && a.tp <= 1);
  assert.ok(a.slp >= 0.02 && a.ofp >= 0.005 && a.wd >= 0.1);
  assert.ok(a.why.length >= 4);
  assert.equal(E.scwAuto({ mid: 0 }, E.dnNew(), [], 0.1, 0), null);
});
