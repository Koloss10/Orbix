// Ручна торгівля на Binance Futures Testnet (v73): увесь запит exchange/index.ts (без Deno) з підставною біржею.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stripTypeScriptTypes } from 'node:module';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bnManual, trailRate } from '../supabase/functions/exchange/bnmanual.js';

const dir = new URL('../supabase/functions/exchange/', import.meta.url), HOST = 'https://testnet.binancefuture.com', S = 'BTCUSDT';

/* біржа: одна позиція, звичайні й умовні ордери; правила Binance, на які спирається код */
function venue() {
  const X = { mark: 60000, amt: 0, entry: 0, orders: [], algos: [], log: [], fail: {}, id: 1000 };
  const bad = (code, msg) => ({ status: 400, j: { code, msg } });
  const fill = (side, q) => { X.amt = +(X.amt + (side === 'BUY' ? q : -q)).toFixed(6); X.entry = X.amt ? X.mark : 0; };
  const R = {
    'GET /fapi/v1/premiumIndex': () => ({ markPrice: String(X.mark) }),
    'GET /fapi/v1/exchangeInfo': () => ({ symbols: [{ symbol: S, filters: [{ filterType: 'LOT_SIZE', stepSize: '0.001', minQty: '0.001' }, { filterType: 'MIN_NOTIONAL', notional: '50' }, { filterType: 'PRICE_FILTER', tickSize: '0.1' }] }] }),
    'GET /fapi/v2/positionRisk': () => [{ symbol: S, positionAmt: String(X.amt), entryPrice: String(X.entry), markPrice: String(X.mark), unRealizedProfit: '1.5', leverage: '5', liquidationPrice: '0' }],
    'GET /fapi/v1/openOrders': () => X.orders,
    'GET /fapi/v1/openAlgoOrders': () => X.algos,
    'POST /fapi/v1/leverage': () => ({}),
    'POST /fapi/v1/order': (q) => {
      if (/STOP|TAKE_PROFIT/.test(q.type)) return bad(-4120, 'STOP_ORDER_SWITCH_ALGO');
      const o = { orderId: ++X.id, clientOrderId: q.newClientOrderId, side: q.side, price: q.price, origQty: q.quantity, status: 'NEW' };
      if (q.type === 'LIMIT') { X.orders.push(o); return o; }
      fill(q.side, q.reduceOnly ? Math.min(+q.quantity, Math.abs(X.amt)) : +q.quantity);
      return { ...o, executedQty: q.quantity, avgPrice: String(X.mark), status: 'FILLED' };
    },
    'DELETE /fapi/v1/order': (q) => { const n = X.orders.length; X.orders = X.orders.filter((o) => String(o.orderId) !== q.orderId); return n === X.orders.length ? bad(-2011, 'Unknown order sent.') : {}; },
    'POST /fapi/v1/algoOrder': (q) => {
      if (X.fail.algo?.(q)) return bad(-2021, 'Order would immediately trigger.');
      if (q.closePosition === 'true' && (q.quantity || q.reduceOnly)) return bad(-4136, 'Target strategy invalid');
      if (q.closePosition === 'true' && X.algos.some((o) => o.closePosition && o.orderType === q.type && o.side === q.side)) return bad(-4130, 'An open stop or take profit order with GTE and closePosition in the direction is existing.');
      const o = { algoId: ++X.id, clientAlgoId: q.clientAlgoId, orderType: q.type, side: q.side, quantity: q.quantity || '0', triggerPrice: q.triggerPrice || '0', callbackRate: q.callbackRate || '', closePosition: q.closePosition === 'true', reduceOnly: q.reduceOnly === 'true', algoStatus: 'NEW' };
      X.algos.push(o); return o;
    },
    'DELETE /fapi/v1/algoOrder': (q) => { X.algos = X.algos.filter((o) => String(o.algoId) !== q.algoId); return { code: '200', msg: 'success' }; },
  };
  X.fetch = async (url, init = {}) => {
    const u = new URL(url), q = Object.fromEntries(u.searchParams), k = `${init.method || 'GET'} ${u.pathname}`;
    assert.equal(u.origin, HOST);
    if (!k.startsWith('GET')) X.log.push([k.replace('/fapi/v1/', ''), q.type || '']);
    const r = R[k]?.(q);
    if (r === undefined) throw new Error('неочікуваний запит ' + k);
    const st = r.status >= 400 ? r.status : 200;
    return { ok: st === 200, status: st, json: async () => structuredClone(r.j ?? r) };
  };
  X.algo = (type) => X.algos.find((o) => o.orderType === type);
  return X;
}

/* exchange/index.ts з підставними Deno, supabase-js і мережею */
let server = null, X = null;
const net = globalThis.fetch;
test.before(async () => {
  const tmp = await mkdtemp(join(tmpdir(), 'ox-exchange-'));
  for (const f of ['sclimit.js', 'mnstat.js', 'sign.js', 'bnmanual.js']) await writeFile(join(tmp, f), await readFile(new URL(f, dir), 'utf8'));
  await writeFile(join(tmp, 'exchanges.mjs'), stripTypeScriptTypes(await readFile(new URL('exchanges.ts', dir), 'utf8')));
  await writeFile(join(tmp, 'package.json'), '{"type":"module"}');
  const src = stripTypeScriptTypes(await readFile(new URL('index.ts', dir), 'utf8'))
    .replace(/import \{ createClient \} from "npm:[^"]+";/, 'const createClient = () => globalThis.__sb;').replace('"./exchanges.ts"', '"./exchanges.mjs"');
  await writeFile(join(tmp, 'index.mjs'), src);
  const upd = { update: () => ({ eq: async () => ({}) }) };
  globalThis.__sb = { auth: { getUser: async () => ({ data: { user: { id: 'u' } } }) }, rpc: async (n) => ({ data: n === 'mfa_ok_now' ? true : { api_key: 'k', api_secret: 's', conn_id: 1 } }), from: () => upd };
  globalThis.Deno = { env: { get: () => 'x' }, serve: (h) => { server = h; } };
  globalThis.fetch = (u, o) => X.fetch(u, o);
  await import(pathToFileURL(join(tmp, 'index.mjs')));
  await rm(tmp, { recursive: true });
});
test.after(() => { globalThis.fetch = net; delete globalThis.Deno; delete globalThis.__sb; });
const ask = async (body) => { const r = await server(new Request('http://x', { method: 'POST', body: JSON.stringify({ exchange: 'binance', symbol: S, ...body }) })); return { status: r.status, ...(await r.json()) }; };
const buy = (more = {}) => ask({ action: 'order', mn: 1, side: 'BUY', notional: 600, leverage: 5, ...more });

test('Лімітка, стоп-заявка і їх зняття: умовний ордер іде через algoOrder', async () => {
  X = venue();
  const l = await ask({ action: 'mlimit', side: 'BUY', price: 59900.04, notional: 600, leverage: 5 });
  assert.equal(l.order.price, 59900); assert.equal(l.order.qty, 0.01);
  const t = await ask({ action: 'mtrig', side: 'BUY', price: 60500, notional: 600, leverage: 5 });
  assert.match(t.order.id, /^algo-\d+$/);
  const s = await ask({ action: 'mstate' });
  assert.equal(s.position, null); assert.equal(s.mark, 60000);
  assert.deepEqual([s.orders.length, s.stops.length, s.stops[0].trig, s.stops[0].id], [1, 1, 60500, t.order.id]);
  assert.match(s.orders[0].link, /^okmn/);
  await ask({ action: 'mcancel', id: t.order.id }); assert.equal(X.algos.length, 0); assert.equal(X.orders.length, 1);
  await ask({ action: 'mcancel', id: l.order.id }); assert.equal(X.orders.length, 0);
  assert.equal((await ask({ action: 'mcancel', id: l.order.id })).ok, true); // уже немає — не помилка
  assert.equal((await ask({ action: 'mcancel', id: '../x' })).status, 400);
});

test('«Зняти мої» не чіпає ордерів ботів і захисту позиції', async () => {
  X = venue(); await buy({ tpPct: 0.01, slPct: 0.01 });
  await ask({ action: 'mlimit', side: 'BUY', price: 59000, notional: 600 }); await ask({ action: 'mtrig', side: 'SELL', price: 59500, notional: 600 });
  X.orders.push({ orderId: 5, clientOrderId: 'oxabc', side: 'BUY', price: '58000', origQty: '0.01' });
  assert.equal((await ask({ action: 'mcancel', all: true })).cancelled, 2);
  assert.deepEqual(X.orders.map((o) => o.clientOrderId), ['oxabc']);
  assert.ok(X.algo('STOP_MARKET') && X.algo('TAKE_PROFIT_MARKET'));
});

test('Вхід ринком із TP і SL: захист на всю позицію; закриття прибирає його', async () => {
  X = venue();
  const r = await buy({ tpPct: 0.01, slPct: 0.005 });
  assert.deepEqual([r.tp, r.sl], [60600, 59700]);
  assert.ok(X.algos.every((o) => o.closePosition && o.side === 'SELL'));
  const s = await ask({ action: 'mstate' });
  assert.deepEqual([s.position.amt, s.position.tp, s.position.sl, s.stops.length], [0.01, 60600, 59700, 0]);
  const c = await ask({ action: 'close', mn: 1 });
  assert.equal(c.closed, true); assert.equal(X.amt, 0); assert.equal(X.algos.length, 0);
});

test('Захист не став — позиція закривається, сирих ордерів не лишається', async () => {
  X = venue(); X.fail.algo = (q) => q.type === 'TAKE_PROFIT_MARKET';
  const r = await buy({ tpPct: 0.01, slPct: 0.005 });
  assert.equal(r.status, 502); assert.equal(r.closed, true); assert.equal(X.amt, 0); assert.equal(X.algos.length, 0);
});

test('Біржа закрила позицію стопом: тейк, що лишився, знімається до нового входу', async () => {
  X = venue(); await buy({ tpPct: 0.01, slPct: 0.005 }); X.amt = 0;
  await ask({ action: 'mstate' }); assert.equal(X.algos.length, 0);
  await buy({ tpPct: 0.01, slPct: 0.005 }); X.amt = 0;
  await ask({ action: 'mtrig', side: 'BUY', price: 60500, notional: 600 }); assert.equal(X.algos.length, 1); // лише нова заявка
  await ask({ action: 'mstate' }); assert.equal(X.algos.length, 1);                                           // без позиції вона лишається
  X.algos = []; await buy({ tpPct: 0.01, slPct: 0.005 }); X.amt = 0; await buy();
  assert.equal(X.algos.length, 0); assert.equal(X.amt, 0.01);
});

test('Опитування, що почалось до входу, не знімає щойно поставлений стоп', async () => {
  X = venue(); const b = bnManual({ base: HOST, key: 'k', secret: 's', fetchImpl: (u, o) => X.fetch(u, o) });
  await buy({ tpPct: 0.01, slPct: 0.005 });
  const real = X.fetch; let first = true;                       // перша відповідь про позицію — застаріла
  X.fetch = async (u, o) => { if (u.includes('positionRisk') && first) { first = false; return { ok: true, status: 200, json: async () => [] }; } return real(u, o); };
  await b.state(S); assert.equal(X.algos.length, 2);
});

test('Зміна стопу: старий знято, тейк той самий; відмова біржі повертає старий стоп', async () => {
  X = venue(); await buy({ tpPct: 0.01, slPct: 0.005 }); const tp = X.algo('TAKE_PROFIT_MARKET').algoId;
  assert.equal((await ask({ action: 'mstop', tp: 60600, sl: 59800 })).sl, 59800);
  assert.equal(X.algo('STOP_MARKET').triggerPrice, '59800'); assert.equal(X.algo('TAKE_PROFIT_MARKET').algoId, tp);
  X.fail.algo = (q) => q.triggerPrice === '59900';
  const r = await ask({ action: 'mstop', tp: 60600, sl: 59900 });
  assert.equal(r.status, 502); assert.match(r.error, /immediately trigger/); assert.equal(X.algo('STOP_MARKET').triggerPrice, '59800');
  X.fail.algo = (q) => q.type === 'STOP_MARKET';
  assert.match((await ask({ action: 'mstop', tp: 60600, sl: 59900 })).error, /protection lost/);
  X.fail = {};
  await ask({ action: 'mstop', tp: 0, sl: 0 }); assert.equal(X.algos.length, 0);
});

test('Трейлінг: відсоток Binance, без ts лишається, 0 — вимкнути; у Short сторона BUY', async () => {
  X = venue(); await ask({ action: 'order', mn: 1, side: 'SELL', notional: 600 });
  const r = await ask({ action: 'mstop', tp: 0, sl: 0, ts: 300 });
  assert.ok(Math.abs(r.ts - 300) < 1e-6);
  const t = X.algo('TRAILING_STOP_MARKET'); assert.deepEqual([t.side, t.callbackRate, t.reduceOnly, t.quantity], ['BUY', '0.5', true, '0.01']);
  const k = await ask({ action: 'mstop', tp: 0, sl: 60300 }); assert.ok(k.ts > 0); assert.equal(X.algo('TRAILING_STOP_MARKET').algoId, t.algoId);
  assert.ok((await ask({ action: 'mstate' })).position.ts > 0);
  await ask({ action: 'mstop', tp: 0, sl: 60300, ts: 0 }); assert.equal(X.algo('TRAILING_STOP_MARKET'), undefined); assert.ok(X.algo('STOP_MARKET'));
  assert.equal(trailRate(30, 60000), 0.1); assert.equal(trailRate(20, 60000), null);
});

test('Межі: тейк на лімітці, далека ціна, плече, стоп без позиції, вхід бота із захистом', async () => {
  X = venue();
  assert.match((await ask({ action: 'mlimit', side: 'BUY', price: 59900, notional: 600, sl: 59000 })).error, /Bybit only/);
  assert.match((await ask({ action: 'mlimit', side: 'BUY', price: 50000, notional: 600 })).error, /10%/);
  assert.match((await ask({ action: 'mlimit', side: 'BUY', price: 59900, notional: 600, leverage: 50 })).error, /leverage/);
  assert.match((await ask({ action: 'mstop', tp: 0, sl: 59000 })).error, /no position/);
  assert.match((await ask({ action: 'order', side: 'BUY', notional: 600, tpPct: 0.01, slPct: 0.01 })).error, /Bybit only/);
  assert.match((await ask({ action: 'mstat' })).error, /Bybit only/);
  assert.equal(X.log.length, 0);
});

test('Помилка біржі має текст і код; ключ не потрапляє в адресу', async () => {
  let url = '';
  const b = bnManual({ base: HOST, key: 'KEY', secret: 's', fetchImpl: async (u) => { url = u; return { ok: false, status: 400, json: async () => ({ code: -2019, msg: 'Margin is insufficient.' }) }; } });
  await assert.rejects(b.position(S), (e) => e.code === -2019 && /insufficient/.test(e.message));
  assert.ok(!url.includes('KEY'));
});
