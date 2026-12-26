// Драбина стакану (v54): суцільні рядки, центр, кластери стовпчиками, стрічка-кружечки, формат обсягу, лінійка, ручні лімітки.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const J = (x) => JSON.parse(JSON.stringify(x));
const V = { bids: [[100, 2], [99, 1], [97, 5]], asks: [[101, 3], [103, 4]], bb: 100, ba: 101, mid: 100.5, spr: 0.01 };

test('Рядки: кожен крок ціни, порожні теж; сторони й обсяги на своїх цінах', () => {
  const R = E.ldRows(V, 1, 100, 3);
  assert.deepEqual(J(R.map((r) => r.p)), [103, 102, 101, 100, 99, 98, 97]);
  assert.deepEqual(J(R.map((r) => r.sd)), ['a', 'a', 'a', 'b', 'b', 'b', 'b']);
  assert.equal(R[0].a, 4); assert.equal(R[1].a, 0); assert.equal(R[3].b, 2); assert.equal(R[5].b, 0);
  // зі стисненням 2: продавці вгору, покупці вниз, обсяги складаються
  const R2 = E.ldRows(V, 2, 50, 2);
  assert.deepEqual(J(R2.map((r) => [r.p, r.a, r.b])), [[104, 4, 0], [102, 3, 0], [100, 0, 2], [98, 0, 1], [96, 0, 5]]);
});

test('Спред ширший за крок — рядки між кращими цінами позначені як спред', () => {
  const W = { bids: [[100, 1]], asks: [[104, 1]], bb: 100, ba: 104, mid: 102, spr: 0.04 };
  assert.deepEqual(J(E.ldRows(W, 1, 102, 2).map((r) => r.sd)), ['a', 's', 's', 's', 'b']);
});

test('Центр: перший раз — на ціні; автоцентр повертає, коли ціна відійшла; без нього стоїть', () => {
  assert.equal(E.ldCenter(0, 100.4, 1, 20, 1), 100);
  assert.equal(E.ldCenter(100, 104, 1, 20, 1), 100);
  assert.equal(E.ldCenter(100, 108, 1, 20, 1), 108);
  assert.equal(E.ldCenter(100, 108, 1, 20, 0), 100);
});

test('Кластери стовпчиками: поточна хвилина окремо від попередніх, старші за cn стовпчиків відкинуті', () => {
  const now = 10 * 6e4 + 30e3;
  const L = [
    { t: 7 * 6e4 + 1, s: 1, v: 9, p: 100 }, // 3 хвилини тому — поза 3 стовпчиками
    { t: 8 * 6e4 + 5, s: 1, v: 2, p: 100 },
    { t: 9 * 6e4 + 5, s: -1, v: 1, p: 100.4 },
    { t: 10 * 6e4 + 5, s: 1, v: 3, p: 100 },
    { t: 10 * 6e4 + 9, s: -1, v: 4, p: 100 },
  ];
  const C = E.ldCols(L, now, 6e4, 3, 1);
  assert.equal(C.length, 3);
  assert.equal(C[0].t, 10 * 6e4); assert.equal(C[2].t, 8 * 6e4);
  assert.deepEqual(J(C[0].M.get(100)), { b: 3, s: 4 });
  assert.deepEqual(J(C[1].M.get(100)), { b: 0, s: 1 });
  assert.deepEqual(J(C[2].M.get(100)), { b: 2, s: 0 });
});

test('Стрічка: склеює угоди однієї сторони й ціни за ta мс від першої, фільтр за обсягом у $', () => {
  const T = [ // нові спереду
    { t: 1200, s: 1, v: 1, p: 100 },
    { t: 1100, s: 1, v: 2, p: 100 },
    { t: 1000, s: 1, v: 3, p: 100 },
    { t: 900, s: -1, v: 0.1, p: 100 },
  ];
  assert.equal(E.ldTape(T, 2000).length, 4);
  const g = E.ldTape(T, 2000, { ta: 250 });
  assert.deepEqual(J(g.map((x) => [x.s, x.v, x.n])), [[1, 6, 3], [-1, 0.1, 1]]);
  assert.deepEqual(J(E.ldTape(T, 2000, { ta: 250, min: 50 }).map((x) => x.v)), [6]);
  assert.equal(E.ldTape(T, 70000).length, 0);
});

test('Формат обсягу: скорочення тисяч або знаки після коми', () => {
  assert.equal(E.ldFmt(1500, 1, 2), '1.5K'); assert.equal(E.ldFmt(2345678, 1, 2), '2.35M'); assert.equal(E.ldFmt(250000, 1, 0), '250K');
  assert.equal(E.ldFmt(1500, 0, 2), '1500'); assert.equal(E.ldFmt(0.12345, 0, 3), '0.123'); assert.equal(E.ldFmt(0, 1, 2), '');
});

test('Лінійка: відсоток від кращої ціни своєї сторони', () => {
  assert.ok(Math.abs(E.ldRuler(102.01, V) - 0.01) < 1e-9);
  assert.ok(Math.abs(E.ldRuler(99, V) + 0.01) < 1e-9);
  assert.equal(E.ldRuler(100.5, V), 0);
});

test('Ручні лімітки: сторона за кліком, тейк і стоп за відсотками, перехрещення спреду', () => {
  assert.equal(E.mnSide(99, V), 'BUY'); assert.equal(E.mnSide(102, V), 'SELL'); assert.equal(E.mnSide(100, V), 'BUY'); assert.equal(E.mnSide(101, V), 'SELL');
  assert.deepEqual(J(E.mnPlan('BUY', 100, 0.5, 0.25, 0.1)), { tp: 100.5, sl: 99.8 });
  assert.deepEqual(J(E.mnPlan('SELL', 100, 0.5, 0, 0.1)), { tp: 99.5, sl: 0 });
  assert.equal(E.mnCross('BUY', 102, V), true); assert.equal(E.mnCross('BUY', 100, V), false);
  assert.equal(E.mnCross('SELL', 99, V), true); assert.equal(E.mnCross('SELL', 101, V), false);
});

test('Налаштування: межі, старий формат стає базовим, свої — для кожної пари', () => {
  const s = E.ldSan({ st: 0, n: 999, cn: 3.6, dp: 500, tm: -5 });
  assert.equal(s.st, 1); assert.equal(s.n, 40); assert.equal(s.cn, 4); assert.equal(s.dp, 200); assert.equal(s.tm, 0);
  const S = E.ldStore('{"st":5,"mn":70000}');
  assert.equal(S.b.st, 5); assert.equal(S.b.mn, 70000); assert.deepEqual(J(S.p), {});
  const S2 = E.ldStore({ b: { st: 2 }, p: { 'ETH/USDT': { st: 10 } } });
  assert.equal(E.ldFor(S2, 'ETH/USDT').st, 10); assert.equal(E.ldFor(S2, 'BTC/USDT').st, 2);
  assert.equal(E.ldStore('not json').b.st, 1);
});

test('Режим T / L: тейк і стоп кліком по ціні, друге значення лишається', () => {
  const L = { amt: 2, entry: 100, tp: 110, sl: 95 }, S = { amt: -1, entry: 100, tp: 0, sl: 0 };
  assert.deepEqual(J(E.mnStopPick('tp', 105, L, 101)), { tp: 105, sl: 95 });
  assert.deepEqual(J(E.mnStopPick('sl', 98, L, 101)), { tp: 110, sl: 98 });
  assert.match(E.mnStopPick('tp', 99, L, 101).error, /вище ринку/);
  assert.match(E.mnStopPick('sl', 102, L, 101).error, /нижче ринку/);
  assert.deepEqual(J(E.mnStopPick('tp', 95, S, 99)), { tp: 95, sl: 0 });
  assert.deepEqual(J(E.mnStopPick('sl', 103, S, 99)), { tp: 0, sl: 103 });
  assert.match(E.mnStopPick('sl', 97, S, 99).error, /вище ринку/);
  assert.match(E.mnStopPick('tp', 105, null, 101).error, /Позиції немає/);
  assert.match(E.mnStopPick('tp', 105, L, 0).error, /ціни/);
  assert.match(E.mnStopPick('x', 105, L, 101).error, /режим/);
});

test('Переворот: протилежна сторона на той самий обсяг', () => {
  assert.deepEqual(J(E.mnRevPlan({ amt: 0.5, entry: 200 })), { side: 'SELL', notional: 100, qty: 0.5 });
  assert.deepEqual(J(E.mnRevPlan({ amt: -3, entry: 1.234 })), { side: 'BUY', notional: 3.7, qty: 3 });
  assert.equal(E.mnRevPlan(null), null);
  assert.equal(E.mnRevPlan({ amt: 0, entry: 100 }), null);
});

test('Стоп-заявка: вище ринку — купівля, нижче — продаж', () => {
  assert.equal(E.mnTrigSide(102, V), 'BUY'); assert.equal(E.mnTrigSide(99, V), 'SELL');
  assert.equal(E.mnTrigSide(100.5, V), ''); assert.equal(E.mnTrigSide(99, {}), '');
});

test('Трейлінг: вмикає на % від ціни, вимикає, якщо вже стоїть', () => {
  assert.deepEqual(J(E.mnTrailPlan({ amt: 1, ts: 0 }, 200, 0.5, 0.1)), { ts: 1 });
  assert.deepEqual(J(E.mnTrailPlan({ amt: -1, ts: 2 }, 200, 0.5, 0.1)), { ts: 0 });
  assert.match(E.mnTrailPlan(null, 200, 0.5, 0.1).error, /Позиції немає/);
  assert.match(E.mnTrailPlan({ amt: 1 }, 200, 50, 0.1).error, /0,05 до 20/);
  assert.match(E.mnTrailPlan({ amt: 1 }, 1, 0.05, 1).error, /замалий/);
});
