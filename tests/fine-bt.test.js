// Точний бектест за хвилинними свічками (06-fine.js)
'use strict';
const test = require('node:test'), assert = require('node:assert');
const X = require('./load-engine').loadEngine();
const pj = v => JSON.parse(JSON.stringify(v)), H = 36e5, M = 6e4, T0 = Date.UTC(2026, 0, 1);
const cfg = x => X.normG({ ...X.DEF, pair: 'BTC/USDT', d: 1, fut: 0, tf: 1, lev: 1, sg: ['rsi'], k: 1, base: 100, orders: 1, tp: .01, sl: .02, trail: 0, cd: 0, slip: 0, step: .01, mult: 1, smul: 1, ...x });
// година з 60 хвилин, що йде через задані точки
const hour = (t, pts) => Array.from({ length: 60 }, (_, i) => { const at = q => { const z = q / 60 * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(z)); return pts[k] + (pts[k + 1] - pts[k]) * (z - k); }; const o = at(i), c = at(i + 1); return { t: t + i * M, o, c, h: Math.max(o, c), l: Math.min(o, c), v: 1 }; });
const agg = m => ({ t: m[0].t, o: m[0].o, c: m[59].c, h: Math.max(...m.map(x => x.h)), l: Math.min(...m.map(x => x.l)), v: 60 });
function play(g, hours, { entry = [0], gap = [], x = null, exits } = {}) {
  const ms = hours.map((p, i) => hour(T0 + i * H, p)), A = ms.map(agg), e = A.map((_, i) => entry.includes(i)); if (exits) e.x = A.map((_, i) => exits.includes(i));
  const F = X.fineNew((p, t) => { const i = (t - T0) / H; return gap.includes(i) ? null : ms[i]; });
  return { F, c: X.run(A, e, g, 0, 1, 1000), f: X.run(A, e, g, 0, 1, 1000, F), A };
}
test('тейк раніше за стоп в одній свічці: звичайний рахує стоп, точний — тейк; і навпаки', () => {
  const a = play(cfg({}), [[100, 100], [100, 102, 97, 98]]);
  assert.equal(a.c.b.tr[0].sl, 1); assert.ok(!a.f.b.tr[0].sl && a.f.b.tr[0].pnl > 0); assert.equal(a.F.hit, 1);
  const b = play(cfg({}), [[100, 100], [100, 97, 102, 101]]); assert.equal(b.f.b.tr[0].sl, 1);
});
test('час угоди — свічка таймфрейму, точна хвилина — mt', () => {
  const t = play(cfg({}), [[100, 100], [100, 102, 97, 98]]).f.b.tr[0]; assert.equal(t.ts, T0 + H); assert.ok(t.mt > T0 + H && t.mt < T0 + H + 20 * M); assert.equal(t.f[1].t, T0 + H); assert.equal(t.f[1].mt, t.mt);
});
test('докупівля й тейк від нової середньої в одній свічці', () => {
  const r = play(cfg({ orders: 2, sl: .1 }), [[100, 100], [100, 98.8, 101.5, 101]]);
  assert.equal(r.c.b.tr.length, 0, 'звичайний чекає наступної свічки'); assert.equal(r.f.b.tr.length, 1); assert.equal(r.f.b.tr[0].n, 2);
});
test('трейлінг: пік усередині свічки враховано', () => {
  const r = play(cfg({ trail: .005, sl: .1 }), [[100, 100], [100, 101.2, 105, 104.9], [104.9, 104, 103.9]]);
  const x = r.f.b.tr[0].f[1].p; assert.ok(x > 104.3 && x < 104.6, String(x));
});
test('хвилини просять лише для свічок, де зачеплено рівень', () => {
  const r = play(cfg({}), [[100, 100], [100, 100.4, 99.6, 100], [100, 100.5, 100], [100, 101.5, 101]]); assert.equal(r.F.all, 1); assert.equal(r.f.b.tr.length, 1);
});
test('немає хвилин — результат як у звичайного, свічка у списку пропущених', () => {
  const r = play(cfg({}), [[100, 100], [100, 102, 97, 98]], { gap: [1] }); assert.deepEqual(pj(r.f.b.tr), pj(r.c.b.tr)); assert.equal(r.f.dd, r.c.dd); assert.equal(r.F.hit, 0); assert.equal(r.F.miss.size, 1);
  assert.deepEqual(pj([...r.F.miss.values()]), [{ pair: 'BTC/USDT', t: T0 + H, W: H }]);
});
test('після закриття всередині свічки нового входу на ній немає; вихід за сигналом — на закритті', () => {
  assert.equal(play(cfg({}), [[100, 100], [100, 102, 100], [100, 100]], { entry: [0, 1] }).f.b.pos, null);
  const r = play(cfg({ orders: 2, sl: .1, xs: 'rsi', xmin: -1 }), [[100, 100], [100, 98.8, 99.5]], { exits: [1] }); assert.equal(r.f.b.tr[0].xs, 1); assert.ok(Math.abs(r.f.b.tr[0].f.at(-1).p - 99.5) < 1e-9);
});
test('лімітний вхід: після виконання угода йде далі в тій самій свічці', () => {
  const r = play(cfg({ eo: .01, ew: 3 }), [[100, 100], [100, 98.9, 100.5, 100]]); assert.equal(r.c.b.tr.length, 0); assert.equal(r.f.b.tr.length, 1); assert.ok(r.f.b.tr[0].pnl > 0);
});
test('funding на свічці з рівнем рахується один раз', () => {
  X.setMx('BTC/USDT', [{ t: T0 + H, r: .001 }], null);
  const r = play(cfg({ fut: 1, orders: 2, sl: .1 }), [[100, 100], [100, 98.8, 99.5]]); X.MD.fr = {};
  assert.equal(r.f.b.pos.n, 2); assert.ok(Math.abs(r.f.b.pos.fd - .1) < 1e-6, String(r.f.b.pos.fd));
});
test('підтяжка сітки — лише на закритті свічки', () => {
  const g = cfg({ orders: 2, trail: .02, pu: .002, sl: .1, step: .02 }), r = play(g, [[100, 100], [100, 101.5, 100.5]]);
  assert.equal(r.F.hit, 1); assert.ok(r.f.b.pos.ta); assert.ok(Math.abs(r.f.b.pos.last - 100.5 * .998) < 1e-9, String(r.f.b.pos.last));
});
test('довгий випадковий ряд: угоди не перетинаються, просадка не краща за фактичну, звичайний бектест не змінився', () => {
  let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647; let p = 100; const hrs = Array.from({ length: 1500 }, () => { const a = [p]; for (let i = 0; i < 6; i++) a.push(p *= 1 + (R() - .5) * .012); return a; });
  for (const o of [{}, { orders: 4, mult: 1.4 }, { orders: 4, trail: .004 }, { d: -1, orders: 3 }, { orders: 4, bz: 1 }, { s1: .5, tp2: .02, be: 1 }]) {
    const g = cfg({ sl: .05, ...o }), r = play(g, hrs, { entry: hrs.map((_, i) => i) }), T = r.f.b.tr; assert.ok(T.length > 20); assert.equal(r.F.miss.size, 0);
    for (let i = 1; i < T.length; i++) assert.ok(T[i].f[0].t > T[i - 1].ts); assert.ok(r.f.dd <= Math.min(0, ...T.map(t => t.pnl)) + 1e-9);
    assert.ok(Math.abs(T.reduce((a, t) => a + t.pnl, 0) - r.f.b.cum) < 1e-6);
  }
});
test('бот на кілька пар: хвилини беруться з пари угоди; без хвилин — як звичайний', () => {
  const mk = seed => { let s = seed, p = 100; return Array.from({ length: 600 }, (_, i) => { const a = [p]; for (let j = 0; j < 6; j++) a.push(p *= 1 + ((s = s * 16807 % 2147483647) / 2147483647 - .5) * .014); return hour(T0 + i * H, a); }); };
  const D = { 'BTC/USDT': mk(5), 'ETH/USDT': mk(99) }, g = cfg({ rm: 45, orders: 3, sl: .04 }); for (const k in D) X.DT[k] = D[k].map(agg);
  const asked = new Set(), F = X.fineNew((p, t) => { asked.add(p); return D[p][(t - T0) / H]; }), a = X.runMulti(g, Object.keys(D), 500, 1000), b = X.runMulti(g, Object.keys(D), 500, 1000, 1, F);
  assert.equal(asked.size, 2); assert.ok(b.b.tr.length > 5); assert.equal(F.miss.size, 0); assert.ok(b.b.tr.every(t => D[t.pr]));
  const n = X.runMulti(g, Object.keys(D), 500, 1000, 1, X.fineNew(() => null)); assert.deepEqual(pj(n.b.tr), pj(a.b.tr)); assert.equal(n.dd, a.dd);
});
test('порівняння й план запитів', () => {
  const r = play(cfg({}), [[100, 100], [100, 102, 97, 98]]), d = X.fineDiff(r.c.b.tr, r.f.b.tr); assert.equal(d.same, 0); assert.equal(d.L.length, 1); assert.equal(X.fineDiff(r.c.b.tr, r.c.b.tr).same, 1);
  const z = pj(r.c.b.tr), late = X.fineDiff(z, z.map(t => ({ ...t, ts: t.ts + H }))); assert.equal(late.time, 1); assert.equal(late.L.length, 0);
  const only = X.fineDiff(r.c.b.tr, []); assert.equal(only.L[0].b, null);
  const P = pj(X.finePlan([{ pair: 'A', t: 5 * H, W: H }, { pair: 'A', t: 0, W: H }, { pair: 'A', t: 30 * H, W: H }, { pair: 'B', t: 6 * H, W: H }]));
  assert.deepEqual(P, [{ pair: 'A', s: 0, e: 6 * H }, { pair: 'A', s: 30 * H, e: 31 * H }, { pair: 'B', s: 6 * H, e: 7 * H }]);
  const D = X.finePlan([{ pair: 'A', t: 0, W: 24 * H }]); assert.equal(D.length, 2); assert.equal(D[1].e, 24 * H);
});
test('просадка всередині свічки — найгірша хвилина', () => {
  const r = play(cfg({ orders: 2, sl: .1 }), [[100, 100], [100, 98, 100, 100]]), q = 1 / 100 * 100; // 1 монета по 100 і 1/0.99·… по 99
  const q2 = 100 / 99, fee = .001, want = q * 98 + q2 * 98 - 200 - fee * 200 - fee * (q + q2) * 98; assert.equal(r.F.hit, 1); assert.ok(Math.abs(r.f.dd - want) < .02, r.f.dd + ' ' + want);
});
test('трейлінг, активний раніше: відкат від нового піку в тій самій свічці закриває угоду', () => {
  const r = play(cfg({ trail: .01, sl: .1 }), [[100, 100], [100, 101.3, 101.2], [101.2, 106, 103]]);
  assert.equal(r.c.b.tr.length, 0); assert.equal(r.f.b.tr.length, 1); assert.ok(r.f.b.tr[0].f[1].p > 104.7);
});
test('funding посеред свічки — один раз, на своїй хвилині', () => {
  X.setMx('BTC/USDT', [{ t: T0 + H + 30 * M, r: .001 }], null);
  const r = play(cfg({ fut: 1, orders: 2, sl: .1 }), [[100, 100], [100, 98.8, 99.5]]); X.MD.fr = {}; assert.ok(Math.abs(r.f.b.pos.fd - .2) < .003, String(r.f.b.pos.fd));
});
test('неповний набір хвилин не використовується', () => {
  const g = cfg({}), ms = [[100, 100], [100, 102, 97, 98]].map((p, i) => hour(T0 + i * H, p)), A = ms.map(agg), F = X.fineNew((p, t) => ms[(t - T0) / H].slice(0, 59));
  assert.equal(X.run(A, [true, false], g, 0, 1, 1000, F).b.tr[0].sl, 1); assert.equal(F.miss.size, 1);
});

test('кнопка точного бектесту стоїть одразу під головними цифрами, до довгих звітів', () => {
  const src = f => require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/js/bots', f), 'utf8');
  const one = src('14-builder-backtests.js'), multi = src('14-multibot.js');
  assert.ok(one.indexOf('${fineBox(c.g)}') > 0 && one.indexOf('${fineBox(c.g)}') < one.indexOf('btMoreHtml(btMore('));
  assert.ok(multi.indexOf('${fineBox(c.g)}') > 0 && multi.indexOf('${fineBox(c.g)}') < multi.indexOf('Внесок кожної пари'));
});
