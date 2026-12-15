// Міні-графік біля стакану (v55): свічки, зони підтримки й опору, рівні дня, теплокарта, ліквідації, малюнки.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const J = (x) => JSON.parse(JSON.stringify(x));
const k = (t, o, h, l, c) => ({ t, o, h, l, c, v: 1 });

test('Свічки з потоку: остання оновлюється, нова додається, стара не ламає порядок', () => {
  const K = [k(1, 1, 2, 1, 2)];
  E.kAdd(K, E.kRow({ start: '1', open: '1', high: '3', low: '1', close: '3', volume: '5' }));
  assert.equal(K.length, 1); assert.equal(K[0].h, 3);
  E.kAdd(K, k(2, 3, 4, 3, 4)); assert.equal(K.length, 2);
  E.kAdd(K, k(0, 1, 1, 1, 1)); assert.equal(K.length, 2);
  E.kAdd(K, k(3, 4, 4, 4, 4), 2); assert.deepEqual(J(K.map((x) => x.t)), [2, 3]);
});

test('Зони: два розвороти біля 110 — опір, два біля 90 — підтримка; одиночний розворот не зона', () => {
  // пилка: вершини 110, 110.2, низи 90, 89.9, ціна в кінці 100
  const P = [100, 104, 110, 104, 100, 95, 90, 95, 100, 105, 110.2, 105, 100, 94, 89.9, 94, 100, 101, 100, 99, 100];
  const K = P.map((c, i) => k(i, c, c + 0.1, c - 0.1, c));
  const Z = E.chSR(K, { w: 2, tol: 1 });
  assert.equal(Z.length, 2);
  const r = Z.find((z) => z.k === 'r'), s = Z.find((z) => z.k === 's');
  assert.ok(r.p > 110 && r.p < 110.4 && r.n === 2);
  assert.ok(s.p > 89.7 && s.p < 90 && s.n === 2);
  assert.ok(r.lo < r.p && r.hi > r.p);
  assert.equal(E.chSR(K.slice(0, 5), { w: 2 }).length, 0);
});

test('Рівні дня: відкриття, максимум і мінімум сьогодні, максимум і мінімум учора', () => {
  const L = E.chDay([k(1, 10, 12, 9, 11), k(2, 11, 15, 10, 14)]);
  assert.deepEqual(J(L.map((x) => [x.t, x.p])), [['Відкриття дня', 11], ['Максимум дня', 15], ['Мінімум дня', 10], ['Максимум учора', 12], ['Мінімум учора', 9]]);
  assert.equal(E.chDay([]).length, 0);
});

test('Теплокарта: заявки в діапазоні розкладені по рядках у $, поза ним — ні', () => {
  const V = { bids: [[99, 2], [95, 1]], asks: [[101, 1], [150, 9]] };
  const H = E.chHeat(V, 90, 110, 4); // рядки: 110–105, 105–100, 100–95, 95–90
  assert.deepEqual(J(H), [0, 101, 198, 95]);
  assert.deepEqual(J(E.chHeat(V, 100, 100, 3)), [0, 0, 0]);
});

test('Ліквідації: Buy — ліквідували лонг, сума в $, старі й зайві відкидаються', () => {
  const L = [];
  E.chLiq(L, [{ T: 1000, S: 'Buy', v: '2', p: '50' }, { T: 2000, S: 'Sell', v: '1', p: '60' }, { T: 3000, S: 'Sell', v: '0', p: '60' }], 3000);
  assert.deepEqual(J(L), [{ t: 1000, s: 1, v: 2, p: 50, u: 100 }, { t: 2000, s: -1, v: 1, p: 60, u: 60 }]);
  E.chLiq(L, [], 3500, 2000); assert.equal(L.length, 1);
});

test('Малюнки: лише правильні лишаються; влучання в рівень, лінію й зону', () => {
  const D = E.chDrSan([{ k: 'h', p: 100 }, { k: 'h', p: -1 }, { k: 't', t1: 0, p1: 1, t2: 10, p2: 2 }, { k: 'z', t1: 0, p1: 1, t2: NaN, p2: 2 }, null, { k: 'q' }]);
  assert.deepEqual(J(D), [{ k: 'h', p: 100 }, { k: 't', t1: 0, p1: 1, t2: 10, p2: 2 }]);
  const X = (t) => t, Y = (p) => 200 - p;
  assert.equal(E.chHit({ k: 'h', p: 100 }, 50, 103, X, Y), 3);
  assert.equal(E.chHit({ k: 't', t1: 0, p1: 200, t2: 100, p2: 100 }, 50, 50, X, Y), 0);
  assert.equal(E.chHit({ k: 'z', t1: 10, p1: 150, t2: 30, p2: 170 }, 20, 40, X, Y), 0);
  assert.equal(E.chHit({ k: 'z', t1: 10, p1: 150, t2: 30, p2: 170 }, 40, 40, X, Y), 10);
  assert.equal(E.chPick([{ k: 'h', p: 100 }, { k: 'h', p: 120 }], 0, 81, X, Y), 1);
  assert.equal(E.chPick([{ k: 'h', p: 100 }], 0, 50, X, Y), -1);
});

test('Шкала ціни з полями й рівні для драбини', () => {
  const R = E.chRange([k(1, 100, 110, 90, 100)], [120]);
  assert.ok(Math.abs(R.lo - 87.6) < 1e-9 && Math.abs(R.hi - 122.4) < 1e-9);
  assert.equal(E.chRange([]), null);
  const L = E.chLevels([{ k: 'h', p: 5 }, { k: 'z', t1: 0, p1: 7, t2: 1, p2: 6 }], [{ p: 9, k: 'r' }], [{ p: 4, t: 'Максимум дня' }]);
  assert.deepEqual(J(L), [{ p: 5, k: 'u', t: 'ваш рівень' }, { p: 7, k: 'u', t: 'ваша зона' }, { p: 6, k: 'u', t: 'ваша зона' }, { p: 9, k: 'a', t: 'опір' }, { p: 4, k: 'a', t: 'максимум дня' }]);
});

test('Масштаб: ширина свічки в межах, x ↔ індекс, видимі свічки', () => {
  assert.equal(E.chZoom(10, 10), 48); assert.equal(E.chZoom(10, 0.01), 2); assert.equal(E.chZoom(10, 1.1), 11);
  // 100 свічок, область 200 px, свічка 10 px, живий край, 2 порожні місця справа
  assert.equal(E.chXi(99, 100, 200, 10, 0), 175);
  assert.equal(E.chIx(175, 100, 200, 10, 0), 99);
  assert.deepEqual(J(E.chVis(100, 200, 10, 0)), [81, 99]);
  // відгорнули на 30 свічок у минуле
  assert.deepEqual(J(E.chVis(100, 200, 10, 30)), [51, 72]);
  assert.deepEqual(J(E.chVis(0, 200, 10, 0)), [0, -1]);
});

test('Масштаб навколо курсора: свічка під x лишається на місці; межі зсуву', () => {
  const x = 120, i = E.chIx(x, 100, 200, 10, 7), off2 = E.chAnchor(7, 10, 20, x, 200);
  assert.ok(Math.abs(E.chIx(x, 100, 200, 20, off2) - i) < 1e-9);
  assert.equal(E.chClampOff(500, 100, 200, 10), 95);
  assert.equal(E.chClampOff(-100, 100, 200, 10), -16);
  assert.equal(E.chClampOff(3, 100, 200, 10), 3);
});

test('Шкала цін: розтягування навколо середини, зсув, межі множника', () => {
  assert.deepEqual(J(E.chPScale(90, 110, 2)), { lo: 80, hi: 120 });
  assert.deepEqual(J(E.chPScale(90, 110, 0.5)), { lo: 95, hi: 105 });
  assert.deepEqual(J(E.chPShift(90, 110, 50, 100)), { lo: 100, hi: 120 });
  const r = E.chPScale(90, 110, 1000); assert.equal(r.hi - r.lo, 1000);
});

test('Шкала часу: підписи на круглих свічках, не частіше ніж через 80 px; нові таймфрейми', () => {
  const K = Array.from({ length: 40 }, (_, i) => ({ t: i * 6e4 }));
  assert.deepEqual(J(E.chTicks(K, 0, 39, 10, 6e4)), [0, 10, 20, 30]);
  // місцевий час +2 год: денні свічки, крок ≥ 2 дні
  const D = Array.from({ length: 6 }, (_, i) => ({ t: i * 864e5 }));
  assert.deepEqual(J(E.chTicks(D, 0, 5, 40, 864e5)), [0, 2, 4]);
  assert.deepEqual(J(E.chTicks(K, 0, 39, 10, 6e4, 80, 3e5)), [5, 15, 25, 35]);
  assert.equal(E.CH_TF[30], 18e5); assert.equal(E.CH_TF[240], 144e5); assert.equal(E.CH_TF.D, 864e5);
});
