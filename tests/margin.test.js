// Перехресна маржа: ліквідація від балансу рахунку, втрата при ліквідації, зупинка бота; ізольована — як раніше.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H = 36e5, T0 = Date.UTC(2026, 0, 5);
const bar = (i, o, h, l, c) => ({ t: T0 + i * H, o, h, l, c, v: 1 });
const G = (o) => E.normG({ ...E.DEF, pair: 'BTC/USDT', base: 10, lev: 10, fut: 1, orders: 1, step: 0.02, mult: 1, tp: 0.5, sl: 0.9, trail: 0, d: 1, sg: ['rsi'], k: 1, ftk: 0, fmk: 0, ...o });

test('Ціна ліквідації: ізольована — 1/плече; перехресна — від балансу', () => {
  assert.ok(Math.abs(E.liqPx(G({}), 100, 1) - 100 * (1 - 0.095)) < 1e-9);
  const P = E.liqPx(G({ mg: 'c', cb: 50 }), 100, 1);
  assert.ok(Math.abs(P - (100 - 50) / (1 - 0.005)) < 1e-9);
  assert.equal(E.liqPx(G({ mg: 'c', cb: 200 }), 100, 1), 0, 'балансу вистачає до нуля ціни');
  assert.ok(Math.abs(E.liqPx(G({ mg: 'c', cb: 50, d: -1 }), 100, 1, 0, 0, 1, -1) - 150 / 1.005) < 1e-9, 'Short');
});

test('Перехресна: угода переживає −20 %, яке ліквідувало б ізольовану; після ліквідації бот зупиняється', () => {
  const path = [[100, 100, 100, 100], [100, 100, 80, 82], [82, 82, 82, 82]];
  const iso = new E.Bot(G({}), null, null); path.forEach(([o, h, l, c], i) => iso.step(i, bar(i, o, h, l, c), i === 0));
  assert.ok(iso.tr.length && iso.tr[0].liq, 'ізольована — ліквідація');
  const cr = new E.Bot(G({ mg: 'c', cb: 50 }), null, null); path.forEach(([o, h, l, c], i) => cr.step(i, bar(i, o, h, l, c), i === 0));
  assert.equal(cr.tr.length, 0, 'перехресна з балансом 50 — угода жива'); assert.ok(cr.pos);
  const wipe = new E.Bot(G({ mg: 'c', cb: 15 }), null, null); [[100, 100, 100, 100], [100, 100, 80, 82], [82, 82, 82, 82], [82, 82, 82, 82]].forEach(([o, h, l, c], i) => wipe.step(i, bar(i, o, h, l, c), true));
  assert.equal(wipe.tr.length, 1); assert.ok(wipe.tr[0].liq);
  assert.ok(Math.abs(wipe.tr[0].pnl - (-15 / 0.995 * 0.995 + -0.0)) < 1, `втрата ≈ баланс: ${wipe.tr[0].pnl}`);
  assert.equal(wipe.pos, null, 'після ліквідації перехресної маржі нових угод немає');
});
