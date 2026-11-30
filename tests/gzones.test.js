// Зони покупців і продавців, зони ліквідацій, хвилі Елліотта (04-gzones.js):
// жодного зазирання вперед, дзеркало для Short, правила хвиль, робота у фільтрах і Авто-майстрі.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
E.MD.mode = 'demo';
E.auto({ pair: 'BTC/USDT', ex: 'Binance', amt: 0, per: 240, tf: 1, dr: 1, fut: 1, lev: 0, nf: 0 }, 0); // підготувати демо-дані
const H = E.DT['BTC/USDT'], A = E.aggC(H, 1);
const IDS = ['dzin', 'szin', 'dzd', 'szd', 'lxl', 'lxs', 'ldu', 'ldd', 'ew3', 'ew3s', 'ewc', 'ewcs', 'ew5', 'ew5s'];
const same = (a, b) => (Number.isNaN(a) && Number.isNaN(b)) || a === b || Math.abs(a - b) < 1e-9;

test('Кожен новий індикатор: значення на свічці не залежать від майбутніх свічок', () => {
  for (const id of IDS) {
    const P = E.fiP(id, []), full = E.FI[id][4](A, P);
    const cuts = id[0] === 'l' ? [400, 900, A.length - 37] : Array.from({ length: Math.floor((A.length - 300) / 41) }, (_, k) => 300 + k * 41);
    for (const cut of cuts) {
      const part = E.FI[id][4](A.slice(0, cut), P);
      for (let i = 0; i < cut; i++) assert.ok(same(part[i], full[i]), `${id}: свічка ${i} з ${cut}: ${part[i]} ≠ ${full[i]}`);
    }
  }
});

test('Дзеркало: індикатор Short на перевернутих свічках = парний індикатор Long', () => {
  const inv = A.map((x) => ({ t: x.t, o: 1e6 - x.o, h: 1e6 - x.l, l: 1e6 - x.h, c: 1e6 - x.c, v: x.v }));
  for (const [a, b] of [['dzin', 'szin'], ['ew3', 'ew3s'], ['ewc', 'ewcs'], ['ew5', 'ew5s']]) {
    const P = E.fiP(a, []), x = E.FI[a][4](A, P), y = E.FI[b][4](inv, P);
    let diff = 0; for (let i = 0; i < A.length; i++) diff += x[i] !== y[i];
    assert.ok(diff / A.length < 0.02, `${a}/${b}: розбіжність ${diff}`);
    assert.equal(E.FI[a][6], b); assert.equal(E.FI[b][6], a);
  }
  const f = { a: { t: 'f', i: 'dzin', tf: 0, p: [1.2, 300] }, op: '>', b: { t: 'n', v: 0.5 } };
  assert.equal(E.csMirror([[f]])[0][0].a.i, 'szin');
});

test('Зона покупців: база й імпульс — зона з\'являється на свічці імпульсу, реакція при поверненні', () => {
  const t0 = Date.UTC(2026, 0, 1), C = [];
  let p = 100;
  for (let i = 0; i < 40; i++) { const o = p, c = p + (i % 2 ? 0.3 : -0.3); C.push({ t: t0 + i * 36e5, o, h: Math.max(o, c) + 0.4, l: Math.min(o, c) - 0.4, c, v: 10 }); p = c; }
  C.push({ t: t0 + 40 * 36e5, o: p, h: p + 0.2, l: p - 0.2, c: p + 0.05, v: 10 }); // база
  C.push({ t: t0 + 41 * 36e5, o: p, h: p + 4.2, l: p - 0.1, c: p + 4, v: 30 }); // імпульс
  for (let i = 0; i < 5; i++) C.push({ t: t0 + (42 + i) * 36e5, o: p + 4, h: p + 4.5, l: p + 3.5, c: p + 4.2, v: 10 });
  C.push({ t: t0 + 47 * 36e5, o: p + 4, h: p + 4, l: p - 0.1, c: p + 0.1, v: 10 }); // повернення в зону, закриття вище
  const v = E.FI.dzin[4](C, { m: 1.2, n: 300 }), d = E.FI.dzd[4](C, { m: 1.2, n: 300 });
  assert.equal(v[47], 1); assert.ok(v.slice(0, 47).every((x) => x === 0));
  assert.ok(d[40] > 0); assert.ok(d[43] > 0 && d[43] < 5); assert.equal(d[47], 0);
});

test('Зони ліквідацій: рівні з плечем 10–100× нижче свінгу; знятий рівень зникає', () => {
  const v = E.gzView(A);
  assert.ok(v.lq.length > 0);
  for (const z of v.lq) { assert.ok(z.s > 0 ? z.p < v.c : z.p > v.c, 'Long — нижче ціни, Short — вище'); assert.ok(z.L.every((L) => [10, 25, 50, 100].includes(L))); }
  const sw = E.FI.lxl[4](A, { w: 3 }); assert.ok(sw.some((x) => x === 1));
});

test('Хвилі Елліотта: розмітка виконує правила (2 не нижче початку, 4 не заходить у 1, 3 не найкоротша)', () => {
  let n5 = 0, n3 = 0, nc = 0;
  for (const s of [1, -1]) {
    const r = E.ewOf(A, 3, s);
    for (const w of r.W) {
      const P = w.mk.map(([x]) => x.p);
      if (w.t === 'w3') { n3++; assert.ok(P[2] > P[0]); const rt = (P[1] - P[2]) / (P[1] - P[0]); assert.ok(rt >= 0.382 && rt <= 0.886); }
      if (w.t === 'w5') { n5++; assert.ok(P[2] > P[0] && P[3] > P[1] && P[4] > P[1]); if (P.length === 6) { const w1 = P[1] - P[0], w3 = P[3] - P[2], w5 = P[5] - P[4]; assert.ok(!(w3 < w1 && w3 < w5)); } }
      if (w.t === 'c') { nc++; assert.ok(P[2] < P[0] && P[3] < P[1]); }
    }
    for (let q = 1; q < r.P.length; q++) assert.notEqual(r.P[q].k, r.P[q - 1].k, 'зигзаг чергує вершини й западини');
  }
  assert.ok(n3 > 0 && n5 > 0 && nc > 0, `розмітки: 3-я ${n3}, 5-а ${n5}, A-B-C ${nc}`);
});

test('Нові фільтри працюють у гнучких наборах і є в бібліотеці Авто-майстра', () => {
  const ids = new Set(E.ftAll(1).map((x) => x.id));
  for (const k of ['dz', 'dzd', 'lx', 'ld', 'ew3', 'ewc', 'ew5']) assert.ok(ids.has(k), k);
  const g = E.normG({ ...E.DEF, pair: 'BTC/USDT', d: 1, tf: 1, flx: 1, fe: [[{ a: { t: 'f', i: 'ewc', tf: 0, p: [3] }, op: '>', b: { t: 'n', v: 0.5 } }]] });
  assert.equal(E.csBad(g, g.fe, 'Вхід'), '');
  assert.ok(E.needOf(g) < 970, 'серверу вистачає 1000 свічок');
  const e = E.entry(A, g); assert.ok(e.some(Boolean));
  const r = E.run(A, e, g); assert.ok(r.b.tr.length > 0, 'угоди є');
});
