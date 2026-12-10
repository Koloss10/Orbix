// Грід: крок за волатильністю (g.qa, v49) — межі від ATR(14) на момент старту; той самий ATR у браузері й на сервері.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { botConfig, processBot } from '../supabase/functions/runner/core.js';
const require = createRequire(import.meta.url);
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H = 36e5, T = Date.UTC(2026, 0, 5);
// свічки з однаковим діапазоном 2 (ATR = 2 при ціні 100 → 2 %)
const C = (i) => ({ t: T + i * H, o: 100, h: 101, l: 99, c: 100, v: 1 });
const G = (o) => ({ ...E.DEF, pair: 'BTC/USDT', grd: 1, qlo: 0.1, qhi: 0.1, qn: 10, qa: 0.5, qsl: 0, qrs: 0, base: 100, lev: 1, d: 1, fee: 0, ftk: 0, fmk: 0, slip: 0, cd: 0, ...o });

test('Межі від ATR: крок 0,5 × 2 % = 1 %, 10 рівнів → ±5 %; не більше 30 %', () => {
  const L = E.gridLv(G(), 100, (x) => x, 0.02);
  assert.ok(Math.abs(L[0] - 95) < 1e-9 && Math.abs(L[10] - 105) < 1e-9, `${L[0]} … ${L[10]}`);
  const W = E.gridLv(G({ qa: 5, qn: 200 }), 100, (x) => x, 0.02);
  assert.ok(Math.abs(W[0] - 70) < 1e-9, 'обмеження 30 %');
  const N = E.gridLv(G({ qa: 0 }), 100, (x) => x, 0.02);
  assert.ok(Math.abs(N[0] - 90) < 1e-9, 'qa = 0 — звичайні межі');
});

test('Бот не стартує, поки ATR не прогрітий (14 свічок); старт — з межами від ATR', () => {
  const b = new E.GridBot(G());
  for (let i = 0; i < 13; i++) b.step(i, C(i), true);
  assert.equal(b.gs, null, '13 свічок — ще без сітки');
  b.step(13, C(13), true);
  assert.ok(b.gs, 'на 14-й свічці — старт');
  assert.ok(Math.abs(b.gs.L[0] - 95) < 1e-6 && Math.abs(b.gs.L[10] - 105) < 1e-6);
  assert.ok(Math.abs(E.gridAp([...Array(14)].map((_, i) => C(i))) - 0.02) < 1e-12, 'gridAp = ATR бота');
});

test('Сервер: ATR прогрівається на історії до першого старту і зберігається в стані', () => {
  const g = botConfig({ pair: 'ETH/USDT', tf: 1, d: 1, fut: 1, lev: 1, grd: 1, qlo: 0.1, qhi: 0.1, qn: 10, qa: 0.5, qg: 0, qsl: 0, qrs: 1, base: 400 });
  const hist = [...Array(20)].map((_, i) => C(i));
  const r0 = processBot({ g, state: null, candles: hist, now: T + 20 * H });
  assert.ok(r0.state.b.an >= 14 && r0.state.b.at > 0, 'прогріто на історії');
  const r1 = processBot({ g, state: r0.state, candles: [...hist, C(20)], now: T + 21 * H });
  const st = r1.events.find((e) => e.kind === 'gstart');
  assert.ok(st, 'перша нова свічка — старт сітки');
  assert.ok(Math.abs(st.L[0] / 100 - 0.95) < 0.002 && Math.abs(st.L[st.L.length - 1] / 100 - 1.05) < 0.002, `${st.L[0]} … ${st.L[st.L.length - 1]}`);
  assert.ok(r1.state.b.at > 0 && r1.state.b.pc === 100);
});
