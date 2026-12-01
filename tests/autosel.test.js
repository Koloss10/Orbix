// Авто-майстер «Підібрати самостійно» (c.nf = −2): фільтри бібліотеки додаються до знайдених ботів,
// налаштування «Стоп-лос» (c.sm) і «Реінвестування» (c.rv), жодного зазирання в перевірку (останні 30 %).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const base = { pair: 'BTC/USDT', ex: 'Binance', amt: 0, per: 2400, tf: 1, dr: 0, fut: 1, lev: 0, nf: -2 };
const fresh = () => { const E2 = loadEngine(); E2.MD.mode = 'demo'; return E2; };

test('Готова стратегія як набір сигналів: k з n → усі поєднання, входи ті самі', () => {
  assert.equal(JSON.stringify(E.strCS(['rsi', 'cci', 'stoch'], 2).map((g) => g.map((f) => f.a.i))), JSON.stringify([['rsi', 'cci'], ['rsi', 'stoch'], ['cci', 'stoch']]));
  const E2 = fresh(); E2.auto({ ...base, nf: 0 }, 0);
  const A = E2.aggC(E2.DT['BTC/USDT'], 1);
  for (const [, sg, k] of E2.STR.slice(0, 3)) {
    const g = E2.normG({ ...E2.DEF, pair: 'BTC/USDT', d: 1, tf: 1, sg, k, rm: 35 }), e1 = E2.entry(A, g), e2 = E2.entry(A, { ...g, flx: 1, fe: E2.strCS(sg, k), sg: ['rsi'], k: 1 });
    let diff = 0; for (let i = 0; i < A.length; i++) diff += !!e1[i] !== !!e2[i];
    assert.ok(diff / A.length < 0.01, `${sg} розбіжність ${diff}`);
  }
});

test('Доданий фільтр: до кожної групи входу; для Short — дзеркально', () => {
  const f = { a: { t: 'f', i: 'rsi', tf: 0, p: [14] }, op: '<', b: { t: 'n', v: 30 } };
  const g = E.normG({ ...E.DEF, pair: 'BTC/USDT', d: 1, sg: ['rsi', 'cci', 'stoch'], k: 2, name: 'Осцилятори' }), L = E.selAdd(g, f);
  assert.equal(L.flx, 1); assert.equal(L.fe.length, 3); assert.ok(L.fe.every((gr) => gr.length === 3 && gr[2] === f));
  assert.ok(L.name.startsWith('Осцилятори + '));
  const S = E.selAdd({ ...g, d: -1 }, f), m = S.fe[0][2];
  assert.equal(m.op, '>'); assert.equal(m.b.v, 70);
  // другий фільтр додається до того ж набору, назва основи не дублюється
  const L2 = E.selAdd(L, { a: { t: 'f', i: 'adx', tf: 0, p: [14] }, op: '>', b: { t: 'n', v: 20 } });
  assert.ok(L2.fe.every((gr) => gr.length === 4)); assert.equal(L2.name.split(' + ').length, 3);
});

test('Бібліотека для перебору: усі шаблони, без повторів', () => {
  const A = E.ftAll(1), ids = new Set(A.map((x) => x.id)), keys = new Set(A.map((x) => JSON.stringify(x.f)));
  assert.ok(A.length >= 60, `варіантів ${A.length}`); assert.equal(keys.size, A.length); assert.ok(ids.size >= 20);
});

test('Підібрати самостійно: до 3 ботів, прогрес від 0 до 1, фільтри — лише з бібліотеки', () => {
  const E2 = fresh(), P = []; let out = null;
  for (const x of E2.autoSelG({ ...base }, 1)) { P.push(x.p); if (x.done) out = x.done; }
  assert.ok(out && out.length > 0 && out.length <= 3);
  for (let i = 1; i < P.length; i++) assert.ok(P[i] >= P[i - 1]);
  assert.equal(P[P.length - 1], 1);
  for (const o of out) { const r = E2.evalC(o, base); assert.ok(isFinite(r.st.roi)); if (o.g.flx) assert.equal(E2.csBad(o.g.fe, 'Вхід', o.g.tf), ''); }
});

test('Задана кількість фільтрів: рівно стільки додано до основи', () => {
  const E2 = fresh(), out = E2.auto({ ...base, dr: 1, nf2: 2 }, 2);
  assert.ok(out.length > 0);
  for (const o of out) assert.equal(o.g.name.split(' + ').length - (o.g.n0 || '').split(' + ').length, 2, o.g.name);
});

test('Стоп-лос: «без стопу» — далекий стоп і перехресна маржа з балансом; «зі стопом» — звичайний стоп', () => {
  const E2 = fresh();
  for (const o of E2.auto({ ...base, sm: 2 }, 1)) { assert.equal(o.g.sl, E2.NOSL); assert.equal(o.g.mg, 'c'); assert.ok(o.g.cb > 0); }
  for (const o of E2.auto({ ...base, sm: 1 }, 1)) { assert.ok(o.g.sl < 0.5); assert.equal(o.g.mg, 'i'); }
  // з депозитом: сітка — половина депозиту, баланс маржі — весь депозит
  for (const o of E2.auto({ ...base, sm: 2, amt: 2000, nf: 0 }, 1)) { assert.equal(o.g.cb, 2000); assert.ok(o.g.base * E2.ladder(o.g) <= 1000 + 1e-6); }
});

test('Реінвестування передається боту', () => {
  const E2 = fresh();
  for (const o of E2.auto({ ...base, nf: 0, rv: 0.5 }, 1)) assert.equal(o.g.rv, 0.5);
  for (const o of E2.auto({ ...base, rv: 0.25 }, 1)) assert.equal(o.g.rv, 0.25);
});

test('Підібрати самостійно: вибір не залежить від свічок перевірки (останні 30 %)', () => {
  const E2 = fresh(), c = { ...base, dr: 1 }, a = E2.auto(c, 3).map((o) => JSON.stringify(o.g));
  const H = E2.DT['BTC/USDT'], from = H.length - Math.floor(2400 * 0.3) + 1;
  for (let i = from; i < H.length; i++) { const k = 1 + Math.sin(i) * 0.05; H[i] = { ...H[i], o: H[i].o * k, h: H[i].h * k * 1.01, l: H[i].l * k * 0.99, c: H[i].c * k }; }
  assert.deepEqual(E2.auto(c, 3).map((o) => JSON.stringify(o.g)), a);
});

test('Фільтр як самостійний вхід: один фільтр бібліотеки на сітці кандидата, з активністю на відборі', () => {
  const E2 = fresh(), c = { ...base, dr: 1 }, lib = E2.ftAll(1);
  const out = E2.auto(c, 4);
  assert.ok(out.length > 0);
  assert.ok(out.every((o) => o.g.name), 'назва є');
  let sl = null; for (const x of E2.autoSelG(c, 4)) if (x.done) sl = x;
  assert.ok(sl.solo.length > 0, 'є кандидати з одним фільтром');
  for (const q of sl.solo) { assert.equal(q.g.fe.length, 1); assert.equal(q.g.fe[0].length, 1); assert.ok(q.v.n >= E2.SELMV); }
  for (const o of out) if (o.g.name.startsWith('Фільтр:')) { assert.equal(o.g.flx, 1); assert.equal(o.g.fe.length, 1); assert.equal(o.g.fe[0].length, 1); assert.ok(lib.some((x) => JSON.stringify(x.f) === JSON.stringify(o.g.fe[0][0]))); }
});
