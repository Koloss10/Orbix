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

test('feeStat: частка комісій у прибутку до комісій; старі угоди без fee не рахуються', () => {
  assert.equal(E.feeStat([{ pnl: 5 }]), null);
  const k = E.feeStat([{ pnl: 6, fee: 2 }, { pnl: -1, fee: 1 }, { pnl: 9 }]);
  assert.equal(k.n, 2); assert.equal(k.fee, 3); assert.equal(k.gross, 8); assert.ok(Math.abs(k.sh - 3 / 8) < 1e-12);
  assert.equal(E.feeStat([{ pnl: -3, fee: 1 }]).sh, null);
});

test('ptSlice: дохідність і просадка лише за дні від t0', () => {
  const r = { R: [0.1, -0.5, 0.2, -0.1], D: [1, 2, 3, 4] };
  const s = E.ptSlice(r, 3); assert.equal(s.days, 2); assert.ok(Math.abs(s.ret - (1.2 * 0.9 - 1)) < 1e-12); assert.ok(Math.abs(s.dd + 0.1) < 1e-12);
  assert.equal(E.ptSlice(r, 9).days, 0);
});

test('ptOrders: зменшення reduceOnly спершу, розворот — закриття і новий бік, дрібниці пропускаються', () => {
  const F = { 'A/USDT': { step: 0.001, minQty: 0.001, minN: 5 }, 'B/USDT': { step: 1, minQty: 1, minN: 5 }, 'C/USDT': { step: 0.1, minQty: 0.1, minN: 5 } };
  const px = { 'A/USDT': 100, 'B/USDT': 2, 'C/USDT': 10 };
  const o = E.ptOrders({ w: { 'A/USDT': 0.5, 'B/USDT': -0.3, 'C/USDT': 0.101 }, px, pos: { 'B/USDT': 100, 'C/USDT': 10 }, F, dep: 1000 });
  assert.equal(JSON.stringify(o[0]), JSON.stringify({ pair: 'B/USDT', side: 'SELL', qty: 100, ro: 1 }));           // Long B закрито повністю
  assert.ok(o.some((x) => x.pair === 'B/USDT' && x.side === 'SELL' && x.qty === 150 && !x.ro)); // і відкрито Short 150
  assert.ok(o.some((x) => x.pair === 'A/USDT' && x.side === 'BUY' && x.qty === 5 && !x.ro));
  assert.ok(!o.some((x) => x.pair === 'C/USDT'), 'C: різниця 1 USDT — пропуск');
  const z = E.ptOrders({ w: {}, px, pos: { 'A/USDT': -0.2 }, F, dep: 1000 });
  assert.equal(JSON.stringify(z), JSON.stringify([{ pair: 'A/USDT', side: 'BUY', qty: 0.2, ro: 1 }]));              // ціль 0 — закрити навіть дрібну
  assert.equal(JSON.stringify(E.ptOrders({ w: { 'A/USDT': 0.5 }, px, pos: {}, F, dep: 1000, skip: ['A/USDT'] })), JSON.stringify([]));
});
test('ptTarget: ваги на останній закритий день збігаються з ptRun', () => {
  const D = 864e5, S = {}; for (const [k, a] of [['A/USDT', 0.004], ['B/USDT', -0.003], ['C/USDT', 0.001]]) S[k] = [...Array(200)].map((_, i) => ({ t: i * D, c: 100 * Math.exp(a * i + 0.02 * Math.sin(i * (1 + a * 100))) }));
  const t = E.ptTarget(S, {}), r = E.ptRun(S, {});
  assert.equal(t.t, 199 * D); for (const k of Object.keys(S)) assert.ok(Math.abs(t.w[k] - r.w[k]) < 1e-12);
  assert.equal(E.ptTarget({ 'A/USDT': S['A/USDT'].slice(0, 50) }, {}), null);
});

test('stcSig: приплив за 7 днів лише з даних до вчора; ptGate гасить лише Short', () => {
  const D = 864e5, stc = [...Array(30)].map((_, i) => [i * D, 100 + i]);
  assert.equal(E.stcSig(stc, 20 * D + 5), 1);
  assert.equal(E.stcSig(stc.map(([t, v]) => [t, 200 - v]), 20 * D), -1);
  assert.equal(E.stcSig(stc, 5 * D), 0, 'замало історії');
  assert.equal(E.stcSig([...stc.slice(0, 20), [20 * D, 1e9]], 20 * D), 1, 'сьогоднішнє значення не використовується');
  assert.equal(E.stcSig(stc.slice(0, 20).concat([[20 * D, 0]]), 20 * D), 1);
  assert.equal(JSON.stringify(E.ptGate({ A: 0.2, B: -0.1 }, 1)), JSON.stringify({ A: 0.2, B: 0 }));
  assert.equal(JSON.stringify(E.ptGate({ A: 0.2, B: -0.1 }, -1)), JSON.stringify({ A: 0.2, B: -0.1 }));
  const S = {}; for (const [k, a] of [['A/USDT', 0.004], ['B/USDT', -0.003], ['C/USDT', 0.001]]) S[k] = [...Array(200)].map((_, i) => ({ t: i * D, c: 100 * Math.exp(a * i + 0.02 * Math.sin(i)) }));
  const up = [...Array(200)].map((_, i) => [i * D, 1000 + i]);
  assert.ok(E.ptTarget(S, {}).w['B/USDT'] < 0); assert.equal(E.ptTarget(S, { sf: 1, stc: up }).w['B/USDT'], 0);
});
