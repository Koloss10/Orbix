// «Проста» сітка з логарифмічним розподілом цін і копіювання фільтрів докупівель (src/js/bots/14-grid-calc.js).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const { list, modText } = require('../tools/modules.js');
const mods = list().map((m) => m.name).filter((f) => /^0[1-6]-/.test(f)).concat('14-grid-calc.js');
const E = vm.runInContext(mods.map(modText).join('\n') + '\n;({DEF,normG,lv,Bot,gridSimple,gridLogBad,gridOffs,gtToGrid,gridToRows,ocAll,ocCount})',
  vm.createContext({ console, Math, Date, JSON, Array, Object, Number, String, Set, Map, Promise, Proxy, isFinite, Infinity, NaN, setTimeout, clearTimeout, AbortController, indexedDB: undefined, fetch: undefined }));
const G = (o) => E.normG({ ...E.DEF, pair: 'BTC/USDT', base: 10, lev: 1, orders: 6, tp: 0.02, sl: 0.9, trail: 0, s1: 0, d: 1, ...o });
const levels = (s, p0) => s.gs.reduce((a, x) => a.concat(a[a.length - 1] * (1 - x)), [p0]);
const RSI = [[{ a: { t: 'f', i: 'rsi', tf: 0, p: [14] }, op: '<', b: { t: 'n', v: 30 } }]];

test('Логарифмічна сітка збігається з попереднім розрахунком Veles (6 ордерів, перекриття 20 %)', () => {
  const V = { 1.5: [99900, 98112.9, 94845.4, 90614.1, 85603.4, 79920], 0.5: [99900, 90964.6, 87263.5, 84423.5, 82029.3, 79920] };
  for (const [f, want] of Object.entries(V)) levels(E.gridSimple(6, 20, 5, +f), 99900).forEach((p, k) => assert.ok(Math.abs(p - want[k]) < 0.11, `${f}, ордер ${k + 1}: ${p}`));
});

test('Без коефіцієнта сітка рівномірна, як раніше; обсяги від розподілу не залежать', () => {
  const a = E.gridSimple(5, 20, 5), b = E.gridSimple(5, 20, 5, 2);
  levels(a, 100).forEach((p, k) => assert.ok(Math.abs(p - (100 - 5 * k)) < 1e-9));
  assert.deepEqual([...a.gv], [...b.gv]);
});

test('Рушій ставить докупівлі саме на логарифмічних рівнях', () => {
  const S = E.gridSimple(6, 20, 5, 1.5), g = G({ gs: S.gs, gv: S.gv, slip: 0, fee: 0 });
  const L = E.lv(g, 100, null).L.map((x) => x.p), want = levels(S, 100);
  L.forEach((p, k) => assert.ok(Math.abs(p - want[k]) < 1e-9));
  const off = E.gridOffs(g); assert.ok(Math.abs(off[off.length - 1] - 0.2) < 1e-9);
  assert.ok(E.gridOffs({ ...g, d: -1 }).every((x, k, a) => x > 0 && (!k || x > a[k - 1])));
});

test('Перевірка: межі коефіцієнта й надто близькі ордери', () => {
  const bad = (n, ov, glf) => E.gridLogBad({ glf, gs: E.gridSimple(n, ov, 5, glf || 1).gs });
  assert.equal(bad(6, 20, 1.5), ''); assert.equal(bad(40, 1, 0), '');
  assert.match(bad(6, 20, 3.1), /від 0,1 до 3/); assert.match(bad(6, 20, 0.05), /від 0,1 до 3/); assert.match(bad(6, 20, NaN) || E.gridLogBad({ glf: -1, gs: [] }), /від 0,1 до 3/);
  assert.match(bad(20, 40, 3), /ближче ніж за 0,05/);
});

test('Фільтри одного ордера — на всі докупівлі, незалежними копіями; вхід без фільтра', () => {
  const oc = E.ocAll([[], [], RSI], 2, 4);
  assert.equal(oc.length, 4); assert.equal(oc[0].length, 0);
  assert.equal(JSON.stringify(oc[1]), JSON.stringify(RSI)); assert.equal(JSON.stringify(oc[3]), JSON.stringify(RSI));
  oc[1][0][0].b.v = 20; assert.equal(oc[2][0][0].b.v, 30); assert.equal(RSI[0][0].b.v, 30);
  assert.deepEqual([...E.ocCount({ orders: 4, oc })], [3, 3]);
  assert.deepEqual([...E.ocCount({ orders: 6, oc })], [3, 5]);
  assert.deepEqual([...E.ocCount({ orders: 4, oc: [] })], [0, 3]);
  assert.ok(E.ocAll([[], []], 1, 3).every((x) => x.length === 0));
});

test('Short: остання докупівля рівно на заданому перекритті (20 % — це 20 %, а не 24 %)', () => {
  for (const lf of [1, 0.5, 1.5]) {
    const S = E.gridSimple(6, 20, 5, lf, -1), g = G({ d: -1, gs: S.gs, gv: S.gv, slip: 0, fee: 0 });
    const off = E.gridOffs(g), long = E.gridOffs(G({ gs: E.gridSimple(6, 20, 5, lf).gs }));
    off.forEach((x, k) => assert.ok(Math.abs(x - long[k]) < 1e-9, `Short симетричний Long: ${lf}, ${k}`));
    const L = E.lv(g, 100, null).L.map((x) => x.p);
    assert.ok(Math.abs(L[L.length - 1] - 120) < 1e-6, `рушій: ${L[L.length - 1]}`);
  }
});

test('Своя таблиця: відступ «від ціни входу» точний для Short і Long; «від попереднього» не змінюється', () => {
  const R = [[0, 25], [5, 25], [10, 25], [20, 25]];
  for (const d of [1, -1, 0]) {
    const S = E.gtToGrid(R, true, d), g = G({ d, orders: 4, gs: S.gs, gv: S.gv }), off = E.gridOffs(g);
    [0.05, 0.1, 0.2].forEach((w, k) => assert.ok(Math.abs(off[k] - w) < 1e-9, `d=${d}: ${off[k]}`));
    assert.equal(JSON.stringify(E.gridToRows(g, true).map((r) => r[0])), '[0,5,10,20]');
    const P = E.gtToGrid(R, false, d).gs; [0.05, 0.1, 0.2].forEach((w, k) => assert.ok(Math.abs(P[k] - w) < 1e-9));
  }
});
