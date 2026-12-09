// Грід-бот (g.grd = 1): рівні, однакова кількість на комірку, оберти комірок, стоп за діапазоном, перезапуск.
// Очікувані значення пораховані вручну.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H1 = 36e5, T0 = Date.UTC(2026, 0, 5);
const near = (a, b, eps = 1e-6, m = '') => assert.ok(Math.abs(a - b) <= eps, `${m} очікувалось ${b}, отримано ${a}`);
const C = (i, o, h, l, c) => ({ t: T0 + i * H1, o, h, l, c, v: 1 });
// без комісій і прослизання — щоб арифметика була прозорою; 10 комірок 90…110, крок 2
const G = (o) => ({ ...E.DEF, pair: 'BTC/USDT', grd: 1, qlo: 0.1, qhi: 0.1, qn: 10, qg: 0, qsl: 0, qrs: 0, base: 100, lev: 1, d: 1, fee: 0, ftk: 0, fmk: 0, slip: 0, cd: 0, ...o });
const play = (g, cs) => { const b = new E.GridBot(g); cs.forEach((r, i) => b.step(i, r, false)); return b; };

test('Рівні: арифметичні й геометричні, межі від ціни запуску', () => {
  const L = E.gridLv(G(), 100); assert.equal(L.length, 11); near(L[0], 90); near(L[10], 110); near(L[1] - L[0], 2);
  const Q = E.gridLv(G({ qg: 1 }), 100); near(Q[0], 90); near(Q[10], 110); near(Q[1] / Q[0], Q[10] / Q[9], 1e-9);
  assert.equal(E.gridLv(G({ qn: 500 }), 100).length, 201, 'не більше 200 рівнів');
});

test('Long: старт купує комірки вище ціни; падіння й повернення — оберти по q × крок', () => {
  // q = 100 / 10 / середній рівень (90+…+108)/10 = 99 → 0.10101
  const b = play(G(), [C(0, 100, 100, 100, 100)]), q = 100 / 10 / 99;
  near(b.gs.q, q, 1e-9); near(b.gs.P, 5 * q, 1e-9, 'утримує 5 комірок 100…110');
  // ведмежа свічка до 95: купівлі на 98 і 96
  b.step(1, C(1, 100, 100, 95, 96), false); near(b.gs.P, 7 * q, 1e-9); assert.equal(b.tr.length, 0);
  // бича свічка до 101: продажі на 98 (комірка 96…98) і 100 (98…100) — два оберти по 2 × q
  b.step(2, C(2, 96, 101, 96, 101), false);
  assert.equal(b.tr.length, 2); near(b.tr[0].pnl, 2 * q, 1e-9); near(b.tr[1].pnl, 2 * q, 1e-9); near(b.gs.P, 5 * q, 1e-9);
  // реалізовано рівно 4q: середня після купівель (5×100 + 98 + 96)/7, продано 2 штуки за 98 і 100
  const A = (5 * 100 + 98 + 96) / 7; near(b.cum, q * ((98 - A) + (100 - A)), 1e-9);
  near(b.eqv({ c: 100 }), 4 * q, 1e-9, 'на ціні запуску еквіті = сума обертів');
});

test('Комірка виконується не більше одного разу за свічку', () => {
  const b = play(G(), [C(0, 100, 100, 100, 100)]);
  b.step(1, C(1, 100, 100.5, 97.5, 100), false); // ведмежа: high 100.5, low 97.5 — купівля на 98, продаж на 100 — у наступній свічці
  assert.equal(b.tr.length, 0);
  b.step(2, C(2, 100, 100.2, 99.5, 100), false); assert.equal(b.tr.length, 1);
});

test('Short: позиція не більша за нуль, оберти на продажах угорі', () => {
  const b = play(G({ d: -1 }), [C(0, 100, 100, 100, 100)]), q = b.gs.q;
  near(b.gs.P, -5 * q, 1e-9, 'продано комірки 90…100');
  b.step(1, C(1, 100, 105, 100, 105), false); near(b.gs.P, -7 * q, 1e-9);
  b.step(2, C(2, 105, 105, 99, 99.5), false); assert.equal(b.tr.length, 2); near(b.tr[0].pnl, 2 * q, 1e-9); assert.ok(b.gs.P <= 0);
});

test('Нейтральний: старт без позиції, далі Long нижче й Short вище ціни запуску', () => {
  const b = play(G({ d: 0 }), [C(0, 100, 100, 100, 100)]), q = b.gs.q;
  assert.equal(b.gs.P, 0); assert.equal(b.pos, null);
  b.step(1, C(1, 100, 100, 95, 95.5), false); near(b.gs.P, 2 * q, 1e-9);
  b.step(2, C(2, 95.5, 104.5, 95.5, 104.5), false); near(b.gs.P, -2 * q, 1e-9); assert.equal(b.tr.length, 2);
});

test('Стоп за межею діапазону: закриття ринком, запис зі стопом, без перезапуску бот стоїть', () => {
  const b = play(G({ qsl: 0.05 }), [C(0, 100, 100, 100, 100)]);
  b.step(1, C(1, 100, 100, 80, 82), false); // стоп 90 × 0.95 = 85.5
  const t = b.tr[b.tr.length - 1]; assert.equal(t.sl, 1); near(t.f[1].p, 85.5); assert.equal(b.gs, null);
  // уся сітка 90…110 куплена (10 комірок): збиток = Σ(рівень − 85.5) × q
  const q = 100 / 10 / 99, cost = q * (5 * 100 + 98 + 96 + 94 + 92 + 90); near(b.cum, q * 10 * 85.5 - cost, 1e-9);
  b.step(2, C(2, 82, 90, 80, 85), false); assert.equal(b.gs, null, 'qrs = 0 — не перезапускається');
});

test('Перезапуск Long: ціна вийшла вище діапазону — нова сітка від нової ціни', () => {
  const b = play(G({ qrs: 1 }), [C(0, 100, 100, 100, 100)]);
  b.step(1, C(1, 100, 112, 100, 112), false);
  near(b.gs.p0, 112); assert.equal(b.tr.length, 5, 'п\'ять обертів від стартової позиції'); assert.equal(b.nd, 2);
});

test('Сума замала для кількості рівнів — сітка не запускається', () => {
  const E2 = loadEngine(), F = { step: 0.001, minQty: 0.001, minN: 5, tick: 0.1 };
  const b = new E2.GridBot(G({ qn: 200, base: 50 }), null, F); b.step(0, C(0, 100, 100, 100, 100), false);
  assert.equal(b.gs, null);
});

test('Бектест через run(): грід — свій клас, маржа = сума бота', () => {
  const g = G(), cs = [C(0, 100, 100, 100, 100), C(1, 100, 100, 95, 96), C(2, 96, 101, 96, 101)];
  const R = E.run(cs, cs.map(() => false), g, 0, 1, 1000);
  assert.equal(R.b.tr.length, 2); assert.equal(E.ladder(g), 1);
});

test('Orbix Pilot для гріда: три напрями в звіті, результат — грід із допустимими налаштуваннями', () => {
  const E2 = loadEngine(); E2.MD.mode = 'demo';
  const r = E2.gridAuto({ pair: 'BTC/USDT', ex: 'Binance', amt: 1000, per: 2400, tf: 1, dr: 0, fut: 1, lev: 0 });
  assert.equal(r.scr.length, 3); assert.ok(r.nev > 20);
  for (const x of r) { assert.equal(x.g.grd, 1); assert.ok(x.g.qn >= 2 && x.g.qn <= 200); assert.ok(x.g.base > 0 && x.g.base <= 1000); }
});

test('Перевірка форми: крок менший за комісії — помилка', () => {
  assert.match(E.gridBad({ ...G(), qlo: 0.01, qhi: 0.01, qn: 200, fmk: 0.0002 }), /комісії/);
  assert.equal(E.gridBad({ ...G(), fmk: 0.0002 }), '');
});

test('Стоп для показу: Long — нижче нижньої межі, Short — вище верхньої, нейтральний — обидва; позиція несе рівні', () => {
  const L = E.gridLv(G(), 100);
  assert.equal(JSON.stringify(E.gridStops(G({ qsl: 0.05 }), L)), JSON.stringify({ lo: 90 * 0.95, hi: 0 }));
  near(E.gridStops(G({ d: -1, qsl: 0.05 }), L).hi, 110 * 1.05);
  const n = E.gridStops(G({ d: 0, qsl: 0.05 }), L); assert.ok(n.lo > 0 && n.hi > 0);
  assert.equal(JSON.stringify(E.gridStops(G({ qsl: 0 }), L)), '{"lo":0,"hi":0}');
  const b = play(G(), [C(0, 100, 100, 100, 100)]); assert.equal(b.pos.L, b.gs.L);
});
