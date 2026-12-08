// Лімітні тейки на Bybit Demo (mirror.js tpPlan / tpSync / part): частини позиції закриває біржа точно за ціною тейку,
// а не сервер ринковим ордером після закриття свічки. Фейкова біржа з reduce-only, amend і частковим виконанням.
import test from 'node:test';
import assert from 'node:assert/strict';
import { actionsFor, execute, linkId, onReconcile, reconcile, sync, tpPend, tpPlan } from '../supabase/functions/runner/mirror.js';
import { botConfig, processBot } from '../supabase/functions/runner/core.js';

const BOT = '7a1c0e20-795d-450f-8a9e-fe9ca731dc22', T = Date.UTC(2026, 11, 7, 0);
const F = { step: 0.1, minQty: 0.1, minN: 5, tick: 0.0001 };
const G = (o = {}) => botConfig({ pair: 'TON/USDT', tf: 1, d: 1, fut: 1, lev: 3, orders: 3, base: 20, step: 0.02, smul: 1, mult: 1.5, tp: 0.01, s1: 0.5, tp2: 0.03, sl: 0.08, ...o });

function fakeEx({ px = 2.5 } = {}) {
  const S = { px, pos: null, orders: [], calls: [] };
  const fill = (side, qty, price) => {
    const sg = side === 'BUY' ? 1 : -1, p = S.pos;
    if (!p) { S.pos = { symbol: 'TONUSDT', amt: sg * qty, entry: price, tp: 0, sl: 0, ts: 0 }; return; }
    if (Math.sign(p.amt) === sg) { const q = Math.abs(p.amt) + qty; p.entry = (p.entry * Math.abs(p.amt) + price * qty) / q; p.amt = sg * q; }
    else { const q = +(Math.abs(p.amt) - qty).toFixed(10); if (q <= 1e-12) S.pos = null; else p.amt = -sg * q; }
  };
  const ex = {
    native: true, S,
    async positions() { S.calls.push('positions'); return S.pos ? [{ ...S.pos, mark: S.px }] : []; },
    async filt() { return F; },
    async mark() { return S.px; },
    async leverage() {},
    async market(symbol, side, qty, reduceOnly, link) {
      if (link && S.orders.some((o) => o.link === link)) { const e = new Error('dup'); e.code = 110072; throw e; }
      S.calls.push('market:' + side + ':' + qty); S.orders.push({ link, side, qty, price: S.px, status: 'Filled', filled: qty }); fill(side, qty, S.px);
      return { id: S.orders.length, qty, price: S.px, link };
    },
    async limit(symbol, side, qty, price, link, reduceOnly = false) {
      if (S.orders.some((o) => o.link === link)) { const e = new Error('dup'); e.code = 110072; throw e; }
      S.calls.push('limit' + (reduceOnly ? ':ro' : '')); S.orders.push({ link, side, qty, price, status: 'New', filled: 0, ro: !!reduceOnly });
      return { id: S.orders.length, qty, price, link };
    },
    async amend(_s, link, { qty, price }) { S.calls.push('amend'); const o = S.orders.find((x) => x.link === link && /^(New|PartiallyFilled)$/.test(x.status)); if (!o) { const e = new Error('order not exists'); e.code = 110001; throw e; } if (qty) o.qty = qty; if (price) o.price = price; },
    async byLink(_s, link) { const o = S.orders.find((x) => x.link === link); return o ? { id: 1, qty: o.filled, price: o.price, status: o.status, link } : null; },
    async openOrders() { return S.orders.filter((o) => /^(New|PartiallyFilled)$/.test(o.status)).map((o) => ({ link: o.link, side: o.side === 'BUY' ? 'Buy' : 'Sell', price: o.price, qty: o.qty, reduceOnly: o.ro })); },
    async cancel(_s, link) { S.calls.push('cancel'); const o = S.orders.find((x) => x.link === link && /^(New|PartiallyFilled)$/.test(x.status)); if (o) o.status = o.filled > 0 ? 'PartiallyFilledCanceled' : 'Cancelled'; },
    async tradingStop(_s, { tp, sl, ts = 0, ap = 0 }) { S.calls.push('tradingStop'); if (S.pos) Object.assign(S.pos, { tp, sl, ts, ap }); },
    /* ціна дійшла до рівня: лімітні ордери виконуються (part — частка виконання для першого ордера, що спрацював) */
    hit(price, part = 1) {
      S.px = price;
      for (const o of S.orders) {
        if (!/^(New|PartiallyFilled)$/.test(o.status) || !(o.side === 'BUY' ? price <= o.price : price >= o.price)) continue;
        let q = +((o.qty - o.filled) * part).toFixed(10);
        if (o.ro && S.pos) q = Math.min(q, Math.abs(S.pos.amt));
        if (!(q > 0)) continue;
        o.filled = +(o.filled + q).toFixed(10); o.status = o.filled >= o.qty - 1e-12 ? 'Filled' : 'PartiallyFilled'; fill(o.side, q, o.price); part = 1;
      }
      // TP позиції (Full): ринкове закриття всієї решти
      if (S.pos && S.pos.tp > 0 && (S.pos.amt > 0 ? price >= S.pos.tp : price <= S.pos.tp)) { S.calls.push('tp-full'); S.pos = null; }
    },
  };
  return ex;
}
const ctx = (g, fl) => ({ g, symbol: 'TONUSDT', native: true, botId: BOT, fl });
const openAct = (g, notional = 20 * 3, price = 2.5) => ({ id: linkId(BOT, T, 'o'), kind: 'open', t: T, notional, price });
const tpOrders = (ex, fl) => ex.S.orders.filter((o) => o.link.startsWith(fl.lb + 't'));

test('План тейків: Multi-TP — один ліміт на частку s1, решта як TP позиції за TP2; округлення в бік виконання', () => {
  const g = G(), P = tpPlan(g, 2.5, 24, F);
  assert.equal(P.lim.length, 1);
  assert.equal(P.lim[0].qty, 12);
  assert.ok(P.lim[0].price <= 2.5 * 1.01 + 1e-12 && 2.5 * 1.01 - P.lim[0].price < F.tick, 'Long: ціна не вище рівня моделі');
  assert.ok(Math.abs(P.full - 2.575) < F.tick);
  const S = tpPlan({ ...g, d: -1 }, 2.5, 24, F);
  assert.ok(S.lim[0].price >= 2.5 * 0.99 - 1e-12, 'Short: ціна не нижче рівня моделі');
  // після TP1: лімітів більше немає, TP2 — від середньої на момент TP1 (mp.a1)
  const A = tpPlan(g, 2.4, 12, F, { t1: 1, a1: 2.45, q: 12, q0: 24 });
  assert.equal(A.lim.length, 0); assert.ok(Math.abs(A.full - 2.45 * 1.03) < F.tick);
  // з трейлінгом решту веде трейлінг сервера — TP позиції немає
  assert.equal(tpPlan({ ...g, trail: 0.01 }, 2.5, 24, F).full, 0);
});

test('План тейків: кілька тейків — ліміти на всі рівні, крім останнього; після TP1 лише невзяті, обсяг від позиції в момент TP1', () => {
  const g = G({ s1: 0, tps: [[0.01, 0.3], [0.02, 0.3], [0.04, 0.4]] }), P = tpPlan(g, 2, 30, F);
  assert.deepEqual(P.lim.map((x) => [x.k, x.qty]), [[0, 9], [1, 9]]);
  assert.ok(Math.abs(P.full - 2.08) < F.tick);
  const A = tpPlan(g, 2, 21, F, { t1: 1, a1: 2, tk: 1, q: 21, q0: 30 });
  assert.deepEqual(A.lim.map((x) => [x.k, x.qty]), [[1, 9]]);
  assert.ok(Math.abs(tpPend(g, { t1: 1, tk: 1, q: 21, q0: 30 }) - 9 / 21) < 1e-9);
  assert.equal(tpPend(G(), { q: 24 }), 0.5);
});

test('Вхід: на біржі лімітні докупівлі, reduce-only ліміт TP1 і TP2 позиції; після докупівлі тейк зсувається (amend)', async () => {
  const g = G(), ex = fakeEx(), fl = {};
  const m = await execute(ex, openAct(g), ctx(g, fl));
  assert.match(m, /лімітні тейки: тейк 1/);
  const tp = tpOrders(ex, fl);
  assert.equal(tp.length, 1); assert.equal(tp[0].ro, true); assert.equal(tp[0].side, 'SELL');
  assert.equal(tp[0].qty, Math.floor(Math.abs(ex.S.pos.amt) * 0.5 / F.step) * F.step);
  assert.equal(fl.tpl, 1);
  assert.ok(ex.S.pos.tp > 0 && Math.abs(ex.S.pos.tp - ex.S.pos.entry * 1.03) < 2 * F.tick, 'TP2 на всю решту — TP позиції');
  // ціна дійшла до першої докупівлі: середня нижче — тейк переставлено з тим самим ідентифікатором
  const dca = ex.S.orders.find((o) => o.link === fl.lb + 'd1');
  ex.hit(dca.price);
  const before = { ...tpOrders(ex, fl)[0] };
  const r = await sync(ex, { ...ctx(g, fl), out: {} });
  const after = tpOrders(ex, fl)[0];
  assert.match(r, /змінено/);
  assert.equal(after.link, before.link); assert.ok(after.price < before.price); assert.ok(after.qty > before.qty);
  assert.ok(Math.abs(after.price - ex.S.pos.entry * 1.01) < F.tick + 1e-12);
  assert.equal(tpOrders(ex, fl).length, 1, 'новий ордер не створено');
});

test('Різка свічка: біржа закриває частину за ціною тейку, а не за закриттям свічки; модель потім ринком не дублює', async () => {
  const g = G(), ex = fakeEx(), fl = {};
  await execute(ex, openAct(g), ctx(g, fl));
  const tp = tpOrders(ex, fl)[0], q0 = Math.abs(ex.S.pos.amt);
  // свічка злетіла на 2 % і закрилась на 0,5 % — ліміт виконано за ціною тейку
  ex.hit(2.55); ex.S.px = 2.5125;
  assert.equal(tp.status, 'Filled');
  assert.equal(Math.abs(ex.S.pos.amt), +(q0 - tp.qty).toFixed(10));
  // поки модель чекає закриття свічки — звірка не тривожить (біржа випередила модель на частку тейку)
  const mp = { q: q0, n: 1, first: 2.5, cost: q0 * 2.5 };
  assert.equal(reconcile(mp, ex.S.pos, g, tpPend(g, mp)), null);
  assert.ok(reconcile(mp, ex.S.pos, g, 0), 'без поправки на тейки це була б розбіжність');
  // синхронізація того ж запуску: тейк виконано — лімітні докупівлі знято (після TP1 модель не докуповує)
  await sync(ex, { ...ctx(g, fl), out: {} });
  assert.equal(ex.S.orders.filter((o) => o.status === 'New' && !o.ro).length, 0);
  // модель зарахувала TP1 — дія part не продає ще раз
  const n0 = ex.S.calls.filter((c) => c.startsWith('market')).length;
  const m = await execute(ex, { id: linkId(BOT, T + 36e5, 'p'), kind: 'part', t: T + 36e5, share: 0.5, ks: [1] }, ctx(g, fl));
  assert.match(m, /тейк 1: лімітом/);
  assert.equal(ex.S.calls.filter((c) => c.startsWith('market')).length, n0, 'ринкового ордера немає');
});

test('Ціна лише торкнулась тейку (ліміт не виконано) або виконала його частково — залишок закривається ринком один раз', async () => {
  const g = G();
  for (const part of [0, 0.4]) {
    const ex = fakeEx(), fl = {};
    await execute(ex, openAct(g), ctx(g, fl));
    const tp = tpOrders(ex, fl)[0], q0 = Math.abs(ex.S.pos.amt);
    if (part) ex.hit(tp.price, part); else ex.S.px = tp.price;
    const filled = tp.filled, a = { id: linkId(BOT, T + 36e5, 'p'), kind: 'part', t: T + 36e5, share: 0.5, ks: [1] };
    const m = await execute(ex, a, ctx(g, fl));
    assert.match(m, /ринком/);
    assert.ok(Math.abs(Math.abs(ex.S.pos.amt) - (q0 - tp.qty)) < 1e-9, `частина закрита повністю (виконано лімітом ${filled})`);
    assert.notEqual(tp.status, 'New', 'ліміт знято');
    // повтор тієї самої дії (наприклад, після збою мережі) не закриває ще раз
    const amt = ex.S.pos.amt;
    await execute(ex, a, ctx(g, fl));
    assert.equal(ex.S.pos.amt, amt);
  }
});

test('Збій мережі під час часткової фіксації: дія лишається в черзі, повтор не дублює', async () => {
  const g = G(), ex = fakeEx(), fl = {};
  await execute(ex, openAct(g), ctx(g, fl));
  const tp = tpOrders(ex, fl)[0], q0 = Math.abs(ex.S.pos.amt);
  ex.S.px = tp.price;
  const bl = ex.byLink, a = { id: linkId(BOT, T + 36e5, 'p'), kind: 'part', t: T + 36e5, share: 0.5, ks: [1] };
  let calls = 0; ex.byLink = async (...x) => { if (++calls === 2) throw new Error('timeout'); return bl(...x); };
  await assert.rejects(execute(ex, a, ctx(g, fl)));
  ex.byLink = bl;
  await execute(ex, a, ctx(g, fl));
  assert.ok(Math.abs(Math.abs(ex.S.pos.amt) - (q0 - tp.qty)) < 1e-9);
});

test('Кілька тейків: ліміти на проміжні рівні, останній — TP позиції; частина за частиною закриває біржа', async () => {
  const g = G({ s1: 0, tps: [[0.01, 0.3], [0.02, 0.3], [0.04, 0.4]] }), ex = fakeEx(), fl = {};
  await execute(ex, openAct(g), ctx(g, fl));
  const L = tpOrders(ex, fl);
  assert.deepEqual(L.map((o) => o.link.slice(fl.lb.length)), ['t0', 't1']);
  const q0 = Math.abs(ex.S.pos.amt);
  ex.hit(2.5 * 1.021);
  assert.ok(L.every((o) => o.status === 'Filled'));
  assert.ok(Math.abs(Math.abs(ex.S.pos.amt) - (q0 - L[0].qty - L[1].qty)) < 1e-9);
  ex.hit(2.5 * 1.041);
  assert.equal(ex.S.pos, null, 'решту закрив TP позиції');
});

test('Події моделі: часткова фіксація несе номери взятих тейків; дія на біржі їх зберігає', () => {
  const g = G({ s1: 0, tps: [[0.01, 0.3], [0.02, 0.3], [0.04, 0.4]], tf: 1 });
  const H = 36e5, c = (i, o, h, l, cl) => ({ t: T + i * H, o, h, l, c: cl, v: 1 });
  const st0 = processBot({ g: { ...g, sg: ['rsi'], k: 1 }, state: null, candles: [c(0, 2.5, 2.5, 2.5, 2.5)], now: T + H }).state;
  // вхід вручну в стан: позиція моделі на 2.5
  const b = { pos: { n: 1, q: 24, cost: 60, real: 0, last: 2.5, first: 2.5, peak: 2.5, st: 2.5, fd: 0, t1: 0, f: [{ t: T, p: 2.5, k: 'e' }] }, tr: [], cd: 0, cum: 0, nd: 0 };
  const r = processBot({ g, state: { ...st0, b, lt: T + H }, candles: [c(1, 2.5, 2.5 * 1.025, 2.49, 2.51)], now: T + 3 * H });
  const ev = r.events.find((e) => e.kind === 'part');
  assert.ok(ev, 'є часткова фіксація'); assert.deepEqual(ev.ks, [0, 1]);
  const [a] = actionsFor([ev], BOT, true, g);
  assert.deepEqual(a.ks, [0, 1]);
});

test('Звірка: поправка на тейки діє лише до величини невзятих частин', () => {
  const g = G(), mp = { q: 24, n: 1, first: 2.5 };
  assert.equal(reconcile(mp, { amt: 12 }, g, tpPend(g, mp)), null);
  assert.ok(reconcile(mp, { amt: 6 }, g, tpPend(g, mp)), 'закрито більше, ніж могли тейки, — розбіжність');
});

test('Звірка через onReconcile враховує лімітні тейки бота (fl.tpl)', async () => {
  const g = G(), fl = { tpl: 1 }, mp = { q: 24, n: 1, first: 2.5, f: [{ t: T }] }, logs = [];
  const r = await onReconcile({ fl, mp, out: { pos: { amt: 12 }, seen: true }, g, log: async (...x) => logs.push(x), notify: async () => {}, now: T });
  assert.equal(r, null); assert.equal(fl.mis, undefined);
});

/* ---------- Вхід з відступом (g.eo): лімітний вхід на біржі ---------- */
const H = 36e5, cdl = (i, o, h, l, cl) => ({ t: T + i * H, o, h, l, c: cl, v: 1 });
const poState = (g, px) => ({ b: { pos: null, tr: [], cd: 0, cum: 0, nd: 0, po: { px, d: 1, t: T, exp: Math.floor(T / H) + 3, bf: 1 } }, lt: T });

test('Модель: виконаний ліміт дає подію open з ціною ліміту й часом його створення (lt) — той самий id на біржі', () => {
  const g = G({ eo: 0.01, ew: 3, s1: 0 });
  const r = processBot({ g, state: poState(g, 2.475), candles: [cdl(1, 2.5, 2.5, 2.47, 2.49)], now: T + 2 * H });
  const ev = r.events.find((e) => e.kind === 'open');
  assert.ok(ev); assert.equal(ev.price, 2.475); assert.equal(ev.lt, T);
  const [a] = actionsFor([ev], BOT, true, g);
  assert.equal(a.id, linkId(BOT, T, 'o')); assert.equal(a.lim, 1);
  assert.equal(r.state.b.po, undefined);
});

test('Модель: ліміт не дочекався — подія pox, у стані ордера немає', () => {
  const g = G({ eo: 0.01, ew: 3, s1: 0 });
  const r = processBot({ g, state: poState(g, 2.475), candles: [cdl(4, 2.5, 2.6, 2.49, 2.55)], now: T + 5 * H });
  const ev = r.events.find((e) => e.kind === 'pox');
  assert.ok(ev); assert.equal(ev.lt, T); assert.equal(r.state.b.po, undefined);
  const [a] = actionsFor([ev], BOT, true, g); assert.equal(a.kind, 'pox'); assert.equal(a.id, linkId(BOT, T, 'o'));
});

test('Біржа: po ставить лімітний вхід; виконання на біржі підхоплює open без другого входу', async () => {
  const g = G({ eo: 0.01, ew: 3, s1: 0 }), ex = fakeEx(), fl = {};
  const id = linkId(BOT, T, 'o');
  await execute(ex, { id, kind: 'po', t: T, notional: 60, price: 2.475 }, ctx(g, fl));
  assert.equal(fl.po, id); assert.equal(ex.S.orders[0].status, 'New'); assert.equal(ex.S.orders[0].price, 2.475);
  // поки модель чекає, sync не знімає ліміт входу
  await sync(ex, { g, symbol: 'TONUSDT', botId: BOT, fl, out: {} }); assert.equal(ex.S.orders[0].status, 'New');
  ex.hit(2.47);
  const q = ex.S.pos.amt;
  await execute(ex, { id, kind: 'open', t: T + 2 * H, notional: 60, price: 2.475, lim: 1 }, ctx(g, fl));
  assert.equal(ex.S.pos.amt, q, 'другого входу немає'); assert.equal(fl.po, undefined);
  assert.ok(!ex.S.calls.some((c) => c.startsWith('market:BUY')), 'ринком не докуплено');
});

test('Біржа: модель увійшла, а ліміт на біржі не виконався — знімається, вхід ринком', async () => {
  const g = G({ eo: 0.01, ew: 3, s1: 0 }), ex = fakeEx(), fl = {};
  const id = linkId(BOT, T, 'o');
  await execute(ex, { id, kind: 'po', t: T, notional: 60, price: 2.475 }, ctx(g, fl));
  await execute(ex, { id, kind: 'open', t: T + 2 * H, notional: 60, price: 2.475, lim: 1 }, ctx(g, fl));
  assert.equal(ex.S.orders[0].status, 'Cancelled');
  assert.ok(ex.S.pos && ex.S.pos.amt > 0, 'позицію відкрито ринком');
  assert.ok(ex.S.orders.some((o) => o.link === id + 'm'));
});

test('Біржа: pox знімає ліміт; частину, виконану на біржі, закриває ринком', async () => {
  const g = G({ eo: 0.01, ew: 3, s1: 0 }), ex = fakeEx(), fl = {};
  const id = linkId(BOT, T, 'o');
  await execute(ex, { id, kind: 'po', t: T, notional: 60, price: 2.475 }, ctx(g, fl));
  ex.hit(2.47, 0.5);
  assert.ok(ex.S.pos);
  const m = await execute(ex, { id, kind: 'pox', t: T + 4 * H }, ctx(g, fl));
  assert.equal(ex.S.pos, null, String(m)); assert.equal(fl.po, undefined);
  assert.equal(ex.S.orders[0].status, 'PartiallyFilledCanceled');
});
