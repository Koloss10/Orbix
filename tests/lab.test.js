// Лабораторія чесності (v58): випадковий вхід з тією самою частотою, ті самі виходи; облік комісій в угоді.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H = 36e5, T0 = Date.UTC(2026, 0, 5);
const C = [...Array(600)].map((_, i) => { const c = 100 * (1 + 0.05 * Math.sin(i / 9)) * (1 + 0.0004 * i); return { t: T0 + i * H, o: c * 0.999, h: c * 1.004, l: c * 0.996, c, v: 1 }; });
const G = (o) => ({ ...E.DEF, pair: 'BTC/USDT', d: 1, base: 10, lev: 1, orders: 3, step: 0.02, smul: 1, vmul: 1, tp: 0.01, sl: 0, ftk: 0.00055, fmk: 0.0002, fee: 0, slip: 0, cd: 0, flx: 0, ...o });

test('Випадковий вхід: та сама щільність сигналів, детермінований seed, виходи стратегії збережено', () => {
  const e = C.map((_, i) => i % 10 === 0);
  Object.defineProperty(e, 'x', { value: C.map((_, i) => i % 13 === 0) });
  const a = E.labRand(e, 5), b = E.labRand(e, 5), c = E.labRand(e, 6);
  assert.equal(JSON.stringify(a), JSON.stringify(b)); assert.notEqual(JSON.stringify(a), JSON.stringify(c));
  const k = a.filter(Boolean).length; assert.ok(Math.abs(k - 60) < 25, `сигналів ${k} ≈ 60`);
  assert.ok(a.x && a.x[13] === true, 'виходи за сигналом — ті самі');
  const n = E.labRand(C.map((_, i) => (i % 10 ? 0 : i % 20 ? 1 : -1)), 3);
  assert.ok(n.includes(1) && n.includes(-1), 'нейтральний бот — обидва напрями');
});

test('labBench: місце стратегії серед випадкових прогонів (0–100) і вердикт', () => {
  const g = G(), e = C.map((_, i) => i % 7 === 0), r = E.labBench(C, e, g, 1000, 20, 1);
  assert.equal(r.N, 20); assert.ok(r.pct >= 0 && r.pct <= 100); assert.ok(r.p10 <= r.med && r.med <= r.p90);
  assert.equal(E.labVerdict(95).k, 2); assert.equal(E.labVerdict(75).k, 1); assert.equal(E.labVerdict(40).k, 0);
});

test('Комісії угоди: pnl + fee = результат без комісій', () => {
  const run = (o) => { const b = new E.Bot(G(o)); b.step(0, C[0], true); for (let i = 1; i < 200 && b.tr.length === 0; i++) b.step(i, C[i], false); return b.tr[0]; };
  const t = run({}), t0 = run({ ftk: 0, fmk: 0 });
  assert.ok(t.fee > 0); assert.ok(Math.abs(t.pnl + t.fee - t0.pnl) < 1e-6, `${t.pnl} + ${t.fee} ≈ ${t0.pnl}`);
});

test('Портфельний тренд: тренд угору — Long і прибуток; плече не більше cap; лише Long не відкриває Short', () => {
  const D = 864e5, mk = (f) => [...Array(400)].map((_, i) => ({ t: i * D, c: f(i) }));
  const S = { 'A/USDT': mk((i) => 100 * Math.exp(0.004 * i + 0.02 * Math.sin(i))), 'B/USDT': mk((i) => 50 * Math.exp(-0.003 * i + 0.03 * Math.cos(i / 2))), 'C/USDT': mk((i) => 10 * Math.exp(0.002 * i + 0.025 * Math.sin(i / 3))) };
  const r = E.ptRun(S, {});
  assert.ok(r.ret > 0, `результат ${r.ret}`); assert.ok(r.w['A/USDT'] > 0 && r.w['B/USDT'] < 0, 'A — Long, B — Short');
  assert.ok(Object.values(r.w).reduce((a, v) => a + Math.abs(v), 0) <= 2 + 1e-9, 'плече ≤ 2');
  const l = E.ptRun(S, { lo: 1 }); assert.ok(Object.values(l.w).every((v) => v >= 0));
  assert.ok(r.fee > 0 && r.days === 400 - 61 - 1);
});
