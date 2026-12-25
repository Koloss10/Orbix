// Спільний бектест одного бота на кілька пар (06-multi.js)
'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadEngine } = require('./load-engine');
const X = loadEngine();
const pj = v => JSON.parse(JSON.stringify(v));
const H = 36e5, T0 = Math.floor(Date.UTC(2026, 0, 1) / H) * H;
// детермінований ряд: хвиля з шумом, для кожної пари своя
function series(n, seed, p = 100) {
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, o = [];
  for (let i = 0; i < n; i++) { const c = p * (1 + (r() - .5) * .03 + Math.sin((i + seed) / 9) * .004), h = Math.max(p, c) * (1 + r() * .006), l = Math.min(p, c) * (1 - r() * .006); o.push({ t: T0 + i * H, o: p, h, l, c, v: 100 + r() * 50 }); p = c; }
  return o;
}
const G = { pair: 'BTC/USDT', d: 1, fut: 0, tf: 1, sg: ['rsi'], k: 1, rm: 40, base: 100, orders: 3, tp: .01, sl: .04, cd: 2 };
const cfg = x => X.normG({ ...X.DEF, ...G, ...x });
const put = m => { for (const [p, a] of Object.entries(m)) X.DT[X.dk(cfg({ pair: p }))] = a; };
const N = 900, P3 = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT'];
put({ 'BTC/USDT': series(N, 11), 'ETH/USDT': series(N, 77), 'SOL/USDT': series(N, 303) });

test('psOf: перша пара основна, без повторів і невідомих, не для гріда, не більше 20', () => {
  assert.deepEqual(pj(X.psOf({ pair: 'ETH/USDT', _ps: ['BTC/USDT', 'ETH/USDT', 'BTC/USDT', 'НЕМА/USDT', 5] })), ['BTC/USDT', 'ETH/USDT']);
  assert.equal(X.psOn({ pair: 'BTC/USDT' }), false); assert.equal(X.psOn({ pair: 'BTC/USDT', _ps: ['BTC/USDT'] }), false);
  assert.equal(X.psOn({ pair: 'BTC/USDT', grd: 1, _ps: P3 }), false);
  assert.ok(X.psOf({ pair: 'BTC/USDT', _ps: Object.keys(X.PAIRS) }).length <= X.PS_MAX);
});
for (const [name, o] of Object.entries({ 'спот': {}, 'пауза й ліміт': { cd: 6, maxd: 9 }, 'трейлінг': { trail: .004 }, 'шорт': { d: -1 }, 'розмір від волатильності': { vs: 1, per: N } }))
  test('одна пара: результат такий самий, як у звичайного бектесту — ' + name, () => {
    const { per = 700, ...x } = o, g = cfg(x), a = X.bt(g, per, 500, 1), b = X.runMulti(g, ['BTC/USDT'], per, 500);
    assert.ok(a.b.tr.length > 2, 'є угоди: ' + a.b.tr.length);
    assert.equal(b.b.tr.length, a.b.tr.length); assert.equal(b.last, a.last); assert.equal(b.dd, a.dd); assert.deepEqual(pj(b.eq), pj(a.eq));
  });
test('кілька пар: одна угода за раз, кожна угода має пару, внески пар дають увесь PnL', () => {
  const R = X.runMulti(cfg({}), P3, 800, 500), T = pj(R.b.tr);
  assert.ok(new Set(T.map(t => t.pr)).size === 3, 'угоди на всіх парах');
  for (let i = 1; i < T.length; i++) assert.ok(T[i].f[0].t > T[i - 1].ts, 'нова угода лише після закриття попередньої');
  const by = pj(X.multiBy(R, P3)), sum = by.reduce((a, r) => a + r.pnl, 0);
  assert.equal(by.reduce((a, r) => a + r.n, 0), T.length); assert.ok(Math.abs(sum - T.reduce((a, t) => a + t.pnl, 0)) < 1e-9);
  assert.ok(T.length < P3.reduce((a, p) => a + X.bt(cfg({ pair: p }), 800, 500, 1).b.tr.length, 0), 'менше, ніж в окремих ботів разом');
});
test('ціни угоди — з її пари', () => {
  const A = Object.fromEntries(P3.map(p => [p, new Map(X.DT[X.dk(cfg({ pair: p }))].map(c => [c.t, c]))]));
  for (const t of X.runMulti(cfg({}), P3, 800, 500).b.tr) { const c = A[t.pr].get(t.f[0].t); assert.ok(t.f[0].p >= c.l * .99 && t.f[0].p <= c.h * 1.01, t.pr); }
});
test('одночасний сигнал — вища пара у списку', () => {
  const a = X.DT[X.dk(cfg({}))]; put({ 'XRP/USDT': a });
  const g = cfg({});
  assert.ok(X.runMulti(g, ['BTC/USDT', 'XRP/USDT'], 700, 500).b.tr.every(t => t.pr === 'BTC/USDT'));
  assert.ok(X.runMulti(g, ['XRP/USDT', 'BTC/USDT'], 700, 500).b.tr.every(t => t.pr === 'XRP/USDT'));
});
test('пара без історії пропускається, без жодної — null; коротка історія не ламає', () => {
  const R = X.runMulti(cfg({}), ['BTC/USDT', 'ADA/USDT'], 700, 500); assert.deepEqual(pj(R.used), ['BTC/USDT']);
  assert.equal(X.runMulti(cfg({}), ['ADA/USDT'], 700, 500), null);
  put({ 'DOGE/USDT': series(N, 5).slice(-120) });
  const Q = X.runMulti(cfg({}), ['BTC/USDT', 'DOGE/USDT'], 700, 500); assert.equal(Q.eq.length, 700);
});
test('ліміт угод спільний для всіх пар', () => {
  assert.equal(X.runMulti(cfg({ maxd: 4 }), P3, 800, 500).b.tr.length, 4);
});
// сервер (multi.js) після простроченого лімітного входу шукає сигнал з наступної свічки, а не на тій самій
test('вхід з відступом: поки ордер стоїть, інші пари чекають; угоди не перетинаються', () => {
  const T = pj(X.runMulti(cfg({ eo: .004, ew: 3 }), P3, 800, 500).b.tr);
  assert.ok(T.length > 5); for (let i = 1; i < T.length; i++) assert.ok(T[i].f[0].t > T[i - 1].ts);
});
test('лімітний вхід виконується на своїй парі, навіть коли інша дає сигнал', () => {
  put({ 'ADA/USDT': series(N, 41, 10) }); const g = cfg({ eo: .006, ew: 8, rm: 48 });
  const T = X.runMulti(g, ['BTC/USDT', 'ADA/USDT'], 800, 500).b.tr; let n = 0;
  for (const t of T) { const c = X.DT[X.dk(cfg({ pair: t.pr }))].find(k => k.t === t.f[0].t); assert.ok(t.f[0].p >= c.l * .98 && t.f[0].p <= c.h * 1.02, t.pr + ' ' + t.f[0].p); n++; }
  assert.ok(n > 5 && new Set(T.map(t => t.pr)).size === 2);
});
test('funding береться з пари угоди', () => {
  const F = Array.from({ length: 200 }, (_, i) => ({ t: T0 + i * 8 * H, r: .001 }));
  X.setMx('ETH/USDT', F.map(x => ({ ...x })), null);
  const T = X.runMulti(cfg({ fut: 1 }), ['BTC/USDT', 'ETH/USDT'], 800, 500).b.tr;
  assert.ok(T.some(t => t.pr === 'ETH/USDT' && t.fd), 'на ETH funding є'); assert.ok(T.every(t => t.pr === 'ETH/USDT' || !t.fd), 'на BTC немає');
});
