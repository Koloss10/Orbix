// Грід-бот на Bybit Demo (runner/grid.js): старт, вікно ордерів біля ціни, перемикання комірок за виконаннями,
// невідомий статус ордера, стоп біржі, кінець сітки; події моделі (core.js) gstart / gend.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gridStart, gridSync, gridEnd, gridActions, handleGrid, GW } from '../supabase/functions/runner/grid.js';
import { botConfig, processBot } from '../supabase/functions/runner/core.js';
import { linkId } from '../supabase/functions/runner/mirror.js';

const BOT = '9b1c0e20-795d-450f-8a9e-fe9ca731dc22', T = Date.UTC(2026, 11, 9, 0), H = 36e5;
const F = { step: 0.001, minQty: 0.001, minN: 5, tick: 0.01 };
const G = (o = {}) => botConfig({ pair: 'ETH/USDT', tf: 1, d: 1, fut: 1, lev: 2, grd: 1, qlo: 0.1, qhi: 0.1, qn: 40, qg: 0, qsl: 0.05, qrs: 1, base: 400, ...o });
const levels = (p0, n = 40) => Array.from({ length: n + 1 }, (_, k) => +(p0 * 0.9 + (p0 * 0.2) * k / n).toFixed(2));

function fakeEx(px = 100) {
  const S = { px, pos: null, orders: [], calls: [], unknown: new Set() };
  const fill = (side, qty, price) => {
    const sg = side === 'BUY' ? 1 : -1, p = S.pos;
    if (!p) { S.pos = { amt: sg * qty, entry: price, sl: 0 }; return; }
    const a = +(p.amt + sg * qty).toFixed(10);
    if (Math.abs(a) < 1e-12) { S.pos = null; return; }
    if (Math.sign(p.amt) === sg) p.entry = (p.entry * Math.abs(p.amt) + price * qty) / Math.abs(a);
    p.amt = a;
  };
  return {
    native: true, S,
    async positions() { return S.pos ? [{ ...S.pos, mark: S.px }] : []; },
    async filt() { return F; }, async mark() { return S.px; }, async leverage() {},
    async market(sym, side, qty, ro, link) { S.calls.push('market:' + side); S.orders.push({ link, side, qty, price: S.px, status: 'Filled', filled: qty }); fill(side, qty, S.px); return { qty, price: S.px }; },
    async limit(sym, side, qty, price, link, ro = false) {
      if (S.orders.some((o) => o.link === link)) { const e = new Error('dup'); e.code = 110072; throw e; }
      S.calls.push('limit'); S.orders.push({ link, side, qty, price, status: 'New', filled: 0, ro }); return { qty, price, link };
    },
    async cancel(sym, link) { S.calls.push('cancel'); const o = S.orders.find((x) => x.link === link && x.status === 'New'); if (o) o.status = 'Cancelled'; },
    async byLink(sym, link) { if (S.unknown.has(link)) return null; const o = S.orders.find((x) => x.link === link); return o ? { qty: o.filled, price: o.price, status: o.status } : null; },
    async openOrders() { return S.orders.filter((o) => o.status === 'New').map((o) => ({ link: o.link, side: o.side === 'BUY' ? 'Buy' : 'Sell', price: o.price, qty: o.qty, reduceOnly: o.ro })); },
    async tradingStop(sym, { sl }) { S.calls.push('sl'); if (S.pos) S.pos.sl = sl; },
    move(price) { // ціна пройшла до price: лімітні ордери між старою й новою ціною виконуються
      const lo = Math.min(S.px, price), hi = Math.max(S.px, price);
      for (const o of S.orders) if (o.status === 'New' && o.price >= lo && o.price <= hi && (o.side === 'BUY' ? price <= o.price : price >= o.price)) { o.status = 'Filled'; o.filled = o.qty; fill(o.side, o.qty, o.price); }
      S.px = price;
    },
  };
}
const startA = (p0 = 100, d = 1) => ({ id: linkId(BOT, T, 'gi'), kind: 'gs', t: T, t0: T, L: levels(p0), q: 0.08, K: 0, d });
const ctx = (g, fl) => ({ g, symbol: 'ETHUSDT', botId: BOT, fl });

test('Старт Long: стартова позиція — комірки вище ціни; вікно — по GW ордерів з кожного боку', async () => {
  const ex = fakeEx(100), fl = {}, g = G();
  await gridStart(ex, startA(), ctx(g, fl));
  assert.ok(Math.abs(ex.S.pos.amt - 0.08 * 20) < 1e-9, 'куплено 20 комірок вище 100');
  await gridSync(ex, ctx(g, fl));
  const open = await ex.openOrders();
  assert.equal(open.filter((o) => o.side === 'Buy').length, GW); assert.equal(open.filter((o) => o.side === 'Sell').length, GW);
  assert.ok(open.filter((o) => o.side === 'Sell').every((o) => o.reduceOnly), 'Long: продажі reduce-only');
  assert.ok(ex.S.calls.includes('sl') && Math.abs(ex.S.pos.sl - 90 * 0.95) < 0.01, 'стоп за діапазоном на позиції');
});

test('Падіння й відскок: виконані купівлі перемикають комірки, ставляться зустрічні продажі, вікно рухається', async () => {
  const ex = fakeEx(100), fl = {}, g = G();
  await gridStart(ex, startA(), ctx(g, fl)); await gridSync(ex, ctx(g, fl));
  ex.move(97.9); // купівлі на 99.5, 99, 98.5, 98
  const m = await gridSync(ex, ctx(g, fl));
  assert.match(m, /виконано 4/);
  assert.ok(Math.abs(ex.S.pos.amt - 0.08 * 24) < 1e-9);
  const sells = (await ex.openOrders()).filter((o) => o.side === 'Sell').map((o) => o.price).sort((a, b) => a - b);
  assert.deepEqual(sells.slice(0, 4), [98.5, 99, 99.5, 100], 'продажі на рівень вище кожної купівлі');
  ex.move(100.1);
  await gridSync(ex, ctx(g, fl));
  assert.ok(Math.abs(ex.S.pos.amt - 0.08 * 20) < 1e-9, 'повернулись до стартової позиції');
  assert.equal(fl.gq.h.split('').filter((x) => x === '1').length, 20);
});

test('Статус ордера невідомий — нічого не перевиставляється', async () => {
  const ex = fakeEx(100), fl = {}, g = G();
  await gridStart(ex, startA(), ctx(g, fl)); await gridSync(ex, ctx(g, fl));
  const k = Object.keys(fl.gq.o).find((x) => fl.gq.o[x].s === 'b'), id = fl.gq.o[k].id;
  ex.S.orders.find((o) => o.link === id).status = 'Gone'; ex.S.unknown.add(id);
  const n0 = ex.S.calls.filter((c) => c === 'limit').length, m = await gridSync(ex, ctx(g, fl));
  assert.match(m, /невідомий 1/); assert.equal(fl.gq.o[k].id, id);
  assert.equal(ex.S.calls.filter((c) => c === 'limit').length, n0);
});

test('Скасований ордер (не бот) — ставиться знову з новим id', async () => {
  const ex = fakeEx(100), fl = {}, g = G();
  await gridStart(ex, startA(), ctx(g, fl)); await gridSync(ex, ctx(g, fl));
  const k = Object.keys(fl.gq.o)[0], id = fl.gq.o[k].id;
  await ex.cancel('ETHUSDT', id);
  await gridSync(ex, ctx(g, fl));
  assert.ok(fl.gq.o[k] && fl.gq.o[k].id !== id);
});

test('Стоп біржі закрив позицію — сітку зупинено, ордери знято', async () => {
  const ex = fakeEx(100), fl = {}, g = G();
  await gridStart(ex, startA(), ctx(g, fl)); await gridSync(ex, ctx(g, fl));
  ex.S.pos = null; // SL біржі
  const m = await gridSync(ex, ctx(g, fl));
  assert.match(m, /позиції гріда на біржі немає/); assert.equal(fl.gq.st, 1); assert.equal((await ex.openOrders()).length, 0);
  assert.equal(await gridSync(ex, ctx(g, fl)), null, 'далі нічого не робить');
});

test('Кінець сітки: ордери знято, позицію закрито ринком', async () => {
  const ex = fakeEx(100), fl = {}, g = G();
  await gridStart(ex, startA(), ctx(g, fl)); await gridSync(ex, ctx(g, fl));
  await gridEnd(ex, { symbol: 'ETHUSDT', botId: BOT, fl, t0: T });
  assert.equal(ex.S.pos, null); assert.equal(fl.gq, undefined); assert.equal((await ex.openOrders()).length, 0);
});

test('Нейтральний: старт без позиції, продажі вище не reduce-only', async () => {
  const ex = fakeEx(100), fl = {}, g = G({ d: 0 });
  await gridStart(ex, { ...startA(100, 0), K: 20 }, ctx(g, fl)); await gridSync(ex, ctx(g, fl));
  assert.equal(ex.S.pos, null);
  assert.ok((await ex.openOrders()).every((o) => !o.reduceOnly));
  ex.move(101.1); await gridSync(ex, ctx(g, fl)); assert.ok(ex.S.pos.amt < 0, 'вище ціни запуску — Short');
});

test('Модель: перша свічка — gstart з рівнями; стоп — gend; дії біржі gs / ge', () => {
  const g = G({ qsl: 0.02 }), c = (i, o, h, l, cl) => ({ t: T + i * H, o, h, l, c: cl, v: 1 });
  const r0 = processBot({ g, state: { b: { pos: null, tr: [], cd: 0, cum: 0, nd: 0 }, lt: T }, candles: [c(0, 100, 100, 100, 100)], now: T + H });
  const ev = r0.events.find((e) => e.kind === 'gstart');
  assert.ok(ev); assert.equal(ev.L.length, 41); assert.ok(r0.state.b.gs);
  const [a] = gridActions(r0.events, BOT); assert.equal(a.kind, 'gs'); assert.equal(a.t0, ev.lt);
  const r1 = processBot({ g, state: { ...r0.state }, candles: [c(1, 100, 100, 85, 86)], now: T + 2 * H });
  const e1 = r1.events.find((e) => e.kind === 'gend'); assert.equal(e1.why, 'sl'); assert.equal(e1.lt, ev.lt);
  assert.equal(r1.state.b.gs, null);
});

test('handleGrid: стан не збережено (CAS) — біржу не чіпає', async () => {
  const ex = fakeEx(100), g = G(), logs = [];
  const r = { state: { b: {} }, events: [{ kind: 'gstart', lt: T, t: T, price: 100, L: levels(100), q: 0.08, K: 0, d: 1 }] };
  const out = await handleGrid({ bot: { id: BOT, state: {} }, g, r, symbol: 'ETHUSDT', mirror: true, native: true, ex, save: async () => false, log: async (...x) => logs.push(x), notify: async () => {} });
  assert.equal(out.saved, false); assert.equal(ex.S.calls.length, 0);
});

test('handleGrid: старт і синхронізація за один запуск, стан зі сіткою збережено', async () => {
  const ex = fakeEx(100), g = G(), saved = [];
  const r = { state: { b: {} }, events: [{ kind: 'gstart', lt: T, t: T, price: 100, L: levels(100), q: 0.08, K: 0, d: 1 }] };
  await handleGrid({ bot: { id: BOT, state: {} }, g, r, symbol: 'ETHUSDT', mirror: true, native: true, ex, save: async (s) => { saved.push(JSON.parse(JSON.stringify(s))); return true; }, log: async () => {}, notify: async () => {} });
  const last = saved[saved.length - 1];
  assert.equal(last.pend.length, 0); assert.ok(last.fl.gq); assert.equal(Object.keys(last.fl.gq.o).length, 2 * GW); assert.ok(last.xs && last.xs.amt > 0);
});
