// Гнучкі індикатори: набори умов (групи АБО, фільтри І), перетини, дзеркало для Short нейтрального бота,
// вхід / вихід / стоп за сигналом, умови ордерів, бібліотека індикаторів без зазирання вперед.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H = 36e5, T0 = Date.UTC(2026, 0, 5);
const mk = (n, f) => { const A = []; let c = 100; for (let i = 0; i < n; i++) { const nc = f(i, c); A.push({ t: T0 + i * H, o: c, h: Math.max(c, nc) * 1.002, l: Math.min(c, nc) * 0.998, c: nc, v: 10 + (i % 7) }); c = nc; } return A; };
const wave = (n) => mk(n, (i, c) => 100 * (1 + 0.08 * Math.sin(i / 11)) * (1 + 0.01 * Math.sin(i / 3)));
const G = (o) => E.normG({ ...E.DEF, pair: 'BTC/USDT', base: 10, lev: 1, orders: 3, step: 0.02, mult: 1.5, tp: 0.03, sl: 0.5, trail: 0, d: 1, sg: ['rsi'], k: 1, tf: 1, ...o });
const F = (i, op, b, extra = {}) => ({ a: { t: 'f', i, tf: 0, p: [], ...extra }, op, b: typeof b === 'object' ? b : { t: 'n', v: b } });

test('Групи АБО, фільтри І: година доби', () => {
  const A = wave(200), g = G({});
  const cs = [[F('hod', '<', 3)], [F('hod', '>', 20), F('dow', '<', 3)]];
  const r = E.csEval(A, g, cs, 1, false);
  A.forEach((x, i) => { const d = new Date(x.t), h = d.getUTCHours(), w = (d.getUTCDay() + 6) % 7 + 1; assert.equal(r[i], h < 3 || (h > 20 && w < 3), `свічка ${i}`); });
  assert.deepEqual([...E.csEval(A, g, [], 1)], A.map(() => false), 'порожній набір — ніколи');
});

test('Перетин: ціна перетинає EMA 20 вгору / вниз', () => {
  const A = wave(300), g = G({}), e = E.ema(A.map((x) => x.c), 20);
  const up = E.csEval(A, g, [[F('c', 'xu', { t: 'f', i: 'ema', tf: 0, p: [20] })]], 1), dn = E.csEval(A, g, [[F('c', 'xd', { t: 'f', i: 'ema', tf: 0, p: [20] })]], 1);
  let nu = 0;
  for (let i = 41; i < A.length; i++) { const u = A[i].c > e[i] && A[i - 1].c <= e[i - 1], d = A[i].c < e[i] && A[i - 1].c >= e[i - 1]; assert.equal(up[i], u, `вгору ${i}`); assert.equal(dn[i], d, `вниз ${i}`); nu += u; }
  assert.ok(nu > 2);
});

test('Дзеркало для Short нейтрального бота: RSI < 30 → RSI > 70; ціна < нижньої смуги → ціна > верхньої', () => {
  const A = wave(300), g = G({ d: 0 }), r = E.rsi(A.map((x) => x.c), 14);
  const m = E.csEval(A, g, [[F('rsi', '<', 30)]], -1, true);
  for (let i = 28; i < A.length; i++) assert.equal(m[i], r[i] > 70);
  const [L, U] = E.bbands(A.map((x) => x.c), 20, 2), b = E.csEval(A, g, [[F('c', '<', { t: 'f', i: 'bbl', tf: 0, p: [20, 2] })]], -1, true);
  for (let i = 20; i < A.length; i++) assert.equal(b[i], A[i].c > U[i], `свічка ${i}`);
});

test('Вхід у гнучкому режимі: Long — набір як є; нейтральний — Short дзеркальний або окремий набір', () => {
  const A = wave(400), fe = [[F('rsi', '<', 35)]], r = E.rsi(A.map((x) => x.c), 14);
  const eL = E.entry(A, G({ flx: 1, fe }));
  for (let i = 28; i < A.length; i++) assert.equal(!!eL[i], r[i] < 35);
  const eN = E.entry(A, G({ d: 0, flx: 1, fe }));
  for (let i = 28; i < A.length; i++) assert.equal(eN[i], r[i] < 35 ? 1 : r[i] > 65 ? -1 : 0);
  const eS = E.entry(A, G({ d: 0, flx: 1, fe, fes: [[F('rsi', '>', 80)]] }));
  for (let i = 28; i < A.length; i++) assert.equal(eS[i], r[i] < 35 && !(r[i] > 80) ? 1 : r[i] > 80 && !(r[i] < 35) ? -1 : 0);
  const eO = E.entry(A, G({ flx: 0, fe }));
  assert.ok([...eO].some((x, i) => !!x !== (r[i] < 35)), 'без гнучкого режиму — прості сигнали');
});

test('Тейк за сигналом (fx) і стоп за сигналом (fsl): стоп закриває лише збиткову угоду', () => {
  const A = mk(260, (i, c) => (i < 120 ? 100 : i < 160 ? c * 0.995 : c * 1.004));
  const g = G({ flx: 1, fe: [[F('hod', '<', 99)]], fx: [[F('hod', '>', 99)]], fsl: [[F('pch', '<', -3, { p: [10] })]], orders: 1, tp: 5 });
  const e = E.entry(A, g), b = E.run(A, e, g, 0, 1, 0).b;
  const ss = b.tr.filter((t) => t.ss);
  assert.ok(ss.length > 0, 'стоп за сигналом спрацював'); ss.forEach((t) => assert.ok(t.pnl < 0, 'лише в мінусі'));
});

test('Гнучкі умови ордера: докупівля лише коли набір виконано', () => {
  const A = mk(70, (i, c) => (i < 40 ? 100 : c * 0.99));
  const g = G({ orders: 2, oc: [[], [[F('hod', '>', 99)]]] }), e = E.entry(A, { ...g, sg: ['rsi'] }), b = new E.Bot(g);
  A.forEach((r, i) => b.step(i, r, i === 40, i, false, E.ocAt(e, i)));
  assert.equal(b.pos.f.filter((x) => x.k === 'e').length, 1, 'умова не виконується — без докупівлі');
  const g2 = G({ orders: 2, oc: [[], [[F('hod', '<', 99)]]] }), e2 = E.entry(A, g2), b2 = new E.Bot(g2);
  A.forEach((r, i) => b2.step(i, r, i === 40, i, false, E.ocAt(e2, i)));
  assert.equal(b2.pos.f.filter((x) => x.k === 'e').length, 2);
});

test('Бібліотека: кожен індикатор дає скінченні значення після розігріву і не зазирає вперед (1 год і 4 год)', () => {
  const A = wave(700), g = G({});
  for (const id of Object.keys(E.FI)) for (const tf of [0, 4]) {
    const o = { t: 'f', i: id, tf, p: [] }, full = E.fiSeries(A, 1, o, false);
    assert.ok(full.slice(500).every((x) => Number.isFinite(x)), `${id} ${tf}: скінченні значення`);
    const part = E.fiSeries(A.slice(0, 450), 1, o, false);
    for (let i = 0; i < 450; i++) assert.ok(Object.is(part[i], full[i]) || Math.abs(part[i] - full[i]) < 1e-9, `${id} ${tf}: свічка ${i}`);
  }
});

test('Історія для сервера й перевірка наборів', () => {
  const g = G({ flx: 1, fe: [[F('ema', '<', 1, { tf: 4, p: [50] })]] });
  assert.equal(E.flexNeed(g), (100 * 2 + 3) * 4); assert.equal(E.needOf(g), (100 * 2 + 3) * 4);
  assert.equal(E.csBad(g, [[{ a: { t: 'f', i: 'rsi', tf: 0 }, op: '<', b: { t: 'n', v: NaN } }]], 'Вхід'), 'Вхід: вкажіть число для порівняння.');
  assert.ok(E.csBad(G({ tf: 4 }), [[F('rsi', '<', 30, { tf: 1 })]], 'Вхід').includes('меншим за таймфрейм'));
  assert.equal(E.csBad(g, [[{ a: { t: 's', i: 'rsi', tf: 0 } }]], 'Вхід'), '');
});

test('Дзеркальний набір для Short (csMirror) рівносильний дзеркалу в рушії', () => {
  const A = wave(500), g = G({ d: -1 }), R = E.rng ? E.rng(5) : (() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let t = 0; t < 30; t++) {
    const L = E.flexPick(R, 3, 1), m = E.csEval(A, g, E.csMirror(L), -1, false), e = E.csEval(A, g, L, -1, true);
    for (let i = 0; i < A.length; i++) assert.equal(m[i], e[i], `${JSON.stringify(L)} свічка ${i}`);
  }
});

test('Авто-майстер з кількістю фільтрів: гнучкі боти з рівно N фільтрами; без перевірки на майбутньому', () => {
  const E2 = loadEngine(); E2.MD.mode = 'demo';
  for (const nf of [3, 4]) {
    const c = { pair: 'BTC/USDT', ex: 'Binance', amt: 0, per: 2400, tf: 1, dr: 0, fut: 1, lev: 0, nf, rg: 0 };
    const out = E2.auto(c, 2);
    assert.ok(out.length > 0, `є результат для ${nf}`);
    for (const o of out) { assert.equal(o.g.flx, 1); assert.equal(o.g.fe[0].length, nf); assert.ok(o.g.name.startsWith('Гнучкі:')); }
  }
  const c = { pair: 'BTC/USDT', ex: 'Binance', amt: 0, per: 2400, tf: 1, dr: 1, fut: 1, lev: 0, nf: 4, rg: 0 }, a = E2.auto(c, 3).map((o) => JSON.stringify(o.g));
  const H = E2.DT['BTC/USDT'], from = H.length - Math.floor(2400 * 0.3) + 1;
  for (let i = from; i < H.length; i++) { const k = 1 + Math.sin(i) * 0.05; H[i] = { ...H[i], o: H[i].o * k, h: H[i].h * k * 1.01, l: H[i].l * k * 0.99, c: H[i].c * k }; }
  assert.deepEqual(E2.auto(c, 3).map((o) => JSON.stringify(o.g)), a);
});
