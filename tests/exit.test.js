// Вихід: кілька тейків (g.tps), «зупинити бота після стопу» (g.sls), події часткових тейків для сервера.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H = 36e5, T0 = Date.UTC(2026, 0, 5);
const bar = (i, o, h, l, c) => ({ t: T0 + i * H, o, h, l, c, v: 1 });
const G = (o) => E.normG({ ...E.DEF, pair: 'BTC/USDT', base: 100, lev: 1, orders: 1, step: 0.02, mult: 1, tp: 0.5, sl: 0.05, trail: 0, d: 1, sg: ['rsi'], k: 1, ...o });

test('Кілька тейків: 1 % — 30 %, 2 % — 30 %, 4 % — 40 % від середньої; PnL відповідає часткам', () => {
  const g = G({ tps: [[0.01, 0.3], [0.02, 0.3], [0.04, 0.4]], fmk: 0, ftk: 0 }), b = new E.Bot(g, null, null);
  b.step(0, bar(0, 100, 100, 100, 100), true);
  b.step(1, bar(1, 100, 101.5, 100, 101.2), false);
  assert.ok(Math.abs(b.pos.q - 0.7) < 1e-9, 'перший тейк закрив 30 %'); assert.equal(b.pos.tk, 1);
  b.step(2, bar(2, 101.2, 102.5, 101, 102), false);
  assert.ok(Math.abs(b.pos.q - 0.4) < 1e-9, 'другий — ще 30 %');
  b.step(3, bar(3, 102, 104.5, 101.5, 104), false);
  assert.equal(b.pos, null, 'третій закрив решту');
  assert.ok(Math.abs(b.tr[0].pnl - (0.3 * 1 + 0.3 * 2 + 0.4 * 4)) < 1e-9, `PnL ${b.tr[0].pnl}`);
});

test('Кілька тейків в одній свічці — усі рівні, які ціна пройшла', () => {
  const g = G({ tps: [[0.01, 0.5], [0.02, 0.5]], fmk: 0, ftk: 0 }), b = new E.Bot(g, null, null);
  b.step(0, bar(0, 100, 100, 100, 100), true);
  b.step(1, bar(1, 100, 103, 100, 102), false);
  assert.equal(b.pos, null); assert.ok(Math.abs(b.tr[0].pnl - 1.5) < 1e-9);
});

test('Зупинити бота після стопу: після SL нових угод немає; без опції — є', () => {
  for (const [sls, want] of [[1, 1], [0, 2]]) {
    const g = G({ sls, tp: 0.03 }), b = new E.Bot(g, null, null);
    b.step(0, bar(0, 100, 100, 100, 100), true);
    b.step(1, bar(1, 100, 100, 94, 95), true); // SL 5 %
    b.step(2, bar(2, 95, 95, 95, 95), true);
    assert.equal(b.tr.length + (b.pos ? 1 : 0), want, `sls=${sls}`);
  }
});
