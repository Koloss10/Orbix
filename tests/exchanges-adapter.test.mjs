// Адаптери бірж (supabase/functions/_shared/exchanges.ts) з підставним fetch: які запити йдуть на Bybit Demo
// і Binance Futures Testnet, як обробляються коди помилок і що повертається серверу.
// Живих угод тут немає: перевіряється лише форма запитів і розбір відповідей (те, що ще не перевірене наживо:
// SL на біржі, Binance Testnet, скальп-бот, закриття позиції).
// Файл .ts завантажується напряму, тож потрібен Node з type stripping (22.18+); на старішому тести пропускаються.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

const TS = !!process.features?.typescript;
const X = TS ? await import('../supabase/functions/_shared/exchanges.ts') : null;
const t = (name, fn) => test(name, { skip: TS ? false : 'Node без type stripping' }, fn);

// Підставний fetch: відповіді за шляхом (функція або масив по черзі), журнал усіх викликів
function mockFetch(routes) {
  const calls = [], queue = {};
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    const call = { url: String(url), host: u.origin, path: u.pathname, query: Object.fromEntries(u.searchParams), method: init.method || 'GET', headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : null, rawQuery: u.search.slice(1) };
    calls.push(call);
    let h = routes[u.pathname];
    if (Array.isArray(h)) { queue[u.pathname] ??= 0; h = h[Math.min(queue[u.pathname]++, h.length - 1)]; }
    const res = typeof h === 'function' ? h(call) : h;
    if (res === undefined) throw new Error('unexpected request ' + u.pathname);
    const { status = 200, json } = res;
    return { ok: status >= 200 && status < 300, status, json: async () => json };
  };
  return { calls, restore: () => { globalThis.fetch = real; } };
}
const bb = (result, retCode = 0, retMsg = 'OK') => ({ json: { retCode, retMsg, result } });
const quiet = () => { const w = console.warn; console.warn = () => {}; return () => { console.warn = w; }; };
const hmac = (s, secret) => createHmac('sha256', secret).update(s).digest('hex');

// ---------- безпека: лише демо-адреси ----------
t('Адаптери ходять лише на Bybit Demo і Binance Futures Testnet', () => {
  assert.equal(X.BYBIT, 'https://api-demo.bybit.com');
  assert.equal(X.BINANCE, 'https://testnet.binancefuture.com');
});

// ---------- Binance Futures Testnet ----------
t('Binance: ринкове закриття — reduceOnly, власний id, підпис і ключ у заголовку', async () => {
  const m = mockFetch({ '/fapi/v1/order': { json: { orderId: 77, executedQty: '12', avgPrice: '2.5', status: 'FILLED', clientOrderId: 'oxabc-1-c' } } });
  try {
    const ex = X.binance('KEY', 'SECRET');
    const o = await ex.market('TONUSDT', 'SELL', 12, true, 'oxabc-1-c');
    assert.deepEqual(o, { id: 77, symbol: 'TONUSDT', side: 'SELL', qty: 12, price: 2.5, status: 'FILLED', link: 'oxabc-1-c' });
    const c = m.calls[0];
    assert.equal(c.host, X.BINANCE);
    assert.equal(c.method, 'POST');
    assert.equal(c.headers['X-MBX-APIKEY'], 'KEY');
    assert.equal(c.query.type, 'MARKET');
    assert.equal(c.query.reduceOnly, 'true');
    assert.equal(c.query.newClientOrderId, 'oxabc-1-c');
    assert.equal(c.query.quantity, '12');
    // підпис — HMAC рядка параметрів без самого підпису
    const [q, sig] = c.rawQuery.split('&signature=');
    assert.equal(sig, hmac(q, 'SECRET'));
  } finally { m.restore(); }
});

t('Binance: звичайний вхід не має reduceOnly', async () => {
  const m = mockFetch({ '/fapi/v1/order': { json: { orderId: 1, executedQty: '1', avgPrice: '100', status: 'FILLED' } } });
  try {
    await X.binance('K', 'S').market('BTCUSDT', 'BUY', 1);
    assert.equal(m.calls[0].query.reduceOnly, undefined);
    assert.equal(m.calls[0].query.newClientOrderId, undefined);
  } finally { m.restore(); }
});

t('Binance: відмова біржі — ExErr з кодом Binance (і при HTTP 200 з від’ємним code)', async () => {
  const back = quiet();
  const m = mockFetch({ '/fapi/v1/order': [{ status: 400, json: { code: -2019, msg: 'Margin is insufficient.' } }, { status: 200, json: { code: -1121, msg: 'Invalid symbol.' } }] });
  try {
    const ex = X.binance('K', 'S');
    await assert.rejects(ex.market('BTCUSDT', 'BUY', 1), (e) => e instanceof X.ExErr && e.code === -2019 && /insufficient/.test(e.message));
    await assert.rejects(ex.market('BTCUSDT', 'BUY', 1), (e) => e.code === -1121);
  } finally { m.restore(); back(); }
});

t('Binance: byLink — немає ордера (-2013) → null, інша помилка не ковтається', async () => {
  const back = quiet();
  const m = mockFetch({ '/fapi/v1/order': [{ status: 400, json: { code: -2013, msg: 'Order does not exist.' } }, { status: 200, json: { orderId: 5, side: 'BUY', executedQty: '0', avgPrice: '0', price: '1.5', status: 'NEW' } }, { status: 500, json: {} }] });
  try {
    const ex = X.binance('K', 'S');
    assert.equal(await ex.byLink('TONUSDT', 'ox1'), null);
    assert.deepEqual(await ex.byLink('TONUSDT', 'ox1'), { id: 5, symbol: 'TONUSDT', side: 'BUY', qty: 0, price: 1.5, status: 'NEW', link: 'ox1' });
    assert.equal(m.calls[1].query.origClientOrderId, 'ox1');
    await assert.rejects(ex.byLink('TONUSDT', 'ox1'), (e) => e.code === null && /HTTP 500/.test(e.message));
  } finally { m.restore(); back(); }
});

t('Binance: позиції — лише ненульові, знак кількості = напрям', async () => {
  const m = mockFetch({ '/fapi/v2/positionRisk': { json: [
    { symbol: 'TONUSDT', positionAmt: '-12', entryPrice: '2.5', markPrice: '2.4', unRealizedProfit: '1.2', leverage: '3', liquidationPrice: '3.3' },
    { symbol: 'BTCUSDT', positionAmt: '0', entryPrice: '0', markPrice: '1', unRealizedProfit: '0', leverage: '3', liquidationPrice: '0' }] } });
  try {
    const p = await X.binance('K', 'S').positions();
    assert.deepEqual(p, [{ symbol: 'TONUSDT', amt: -12, entry: 2.5, mark: 2.4, pnl: 1.2, lev: 3, liq: 3.3 }]);
  } finally { m.restore(); }
});

t('Binance: недійсний ключ розпізнається, TP/SL на біржі не ставляться (native=false)', () => {
  const ex = X.binance('K', 'S');
  assert.equal(ex.native, false);
  for (const c of [-2014, -2015, -1022]) assert.equal(ex.invalid(c), true);
  assert.equal(ex.invalid(-2019), false);
});

// ---------- Bybit Demo ----------
t('Bybit: підпис v5 у заголовку (POST — тіло JSON)', async () => {
  const m = mockFetch({ '/v5/order/create': bb({ orderId: 'o1' }) });
  try {
    await X.bybit('KEY', 'SECRET').limit('TONUSDT', 'BUY', 10, 2.4, 'oxabc-1-d1');
    const c = m.calls[0], h = c.headers;
    assert.equal(c.host, X.BYBIT);
    assert.equal(h['X-BAPI-API-KEY'], 'KEY');
    assert.equal(h['X-BAPI-SIGN'], hmac(h['X-BAPI-TIMESTAMP'] + 'KEY' + h['X-BAPI-RECV-WINDOW'] + JSON.stringify(c.body), 'SECRET'));
    assert.deepEqual(c.body, { category: 'linear', symbol: 'TONUSDT', side: 'Buy', orderType: 'Limit', qty: '10', price: '2.4', timeInForce: 'GTC', orderLinkId: 'oxabc-1-d1' });
  } finally { m.restore(); }
});

t('Bybit: стоп на позиції (tradingStop) — SL рядком, ціна останньої угоди; «без змін» 34040 не помилка', async () => {
  const back = quiet();
  const m = mockFetch({ '/v5/position/trading-stop': [bb({}), bb(null, 34040, 'not modified'), bb(null, 10001, 'params error')] });
  try {
    const ex = X.bybit('K', 'S');
    await ex.tradingStop('TONUSDT', { tp: 2.75, sl: 2.1 });
    assert.deepEqual(m.calls[0].body, { category: 'linear', symbol: 'TONUSDT', positionIdx: 0, tpslMode: 'Full', takeProfit: '2.75', stopLoss: '2.1', trailingStop: '0', tpTriggerBy: 'LastPrice', slTriggerBy: 'LastPrice' });
    await ex.tradingStop('TONUSDT', { tp: 2.75, sl: 2.1 });
    await assert.rejects(ex.tradingStop('TONUSDT', { tp: 0, sl: 2.1 }), (e) => e.code === 10001);
    assert.equal(m.calls[2].body.takeProfit, '0'); // 0 — прибрати TP
  } finally { m.restore(); back(); }
});

t('Bybit: трейлінг з ціною активації; без трейлінгу activePrice не передається', async () => {
  const m = mockFetch({ '/v5/position/trading-stop': bb({}) });
  try {
    const ex = X.bybit('K', 'S');
    await ex.tradingStop('TONUSDT', { tp: 0, sl: 2, ts: 0.05, ap: 2.6 });
    assert.equal(m.calls[0].body.trailingStop, '0.05');
    assert.equal(m.calls[0].body.activePrice, '2.6');
    await ex.tradingStop('TONUSDT', { tp: 0, sl: 2, ap: 2.6 });
    assert.equal(m.calls[1].body.activePrice, undefined);
  } finally { m.restore(); }
});

t('Bybit: вхід скальп-бота (limitTpsl) — лише стоп, лише тейк, обидва', async () => {
  const m = mockFetch({ '/v5/order/create': bb({ orderId: 'o' }) });
  try {
    const ex = X.bybit('K', 'S');
    await ex.limitTpsl('TONUSDT', 'SELL', 5, 2.5, 'oxsl1', 0, 2.6);
    assert.equal(m.calls[0].body.side, 'Sell');
    assert.equal(m.calls[0].body.tpslMode, 'Full');
    assert.equal(m.calls[0].body.stopLoss, '2.6');
    assert.equal(m.calls[0].body.takeProfit, undefined);
    await ex.limitTpsl('TONUSDT', 'BUY', 5, 2.5, 'oxsl2', 2.6, 0);
    assert.equal(m.calls[1].body.takeProfit, '2.6');
    assert.equal(m.calls[1].body.stopLoss, undefined);
    await ex.limitTpsl('TONUSDT', 'BUY', 5, 2.5, 'oxsl3', 0, 0);
    assert.equal(m.calls[2].body.tpslMode, undefined);
  } finally { m.restore(); }
});

t('Bybit: ринковий ордер дочитує ціну виконання з історії', async () => {
  const m = mockFetch({ '/v5/order/create': bb({ orderId: 'm1' }), '/v5/order/history': [bb({ list: [{ avgPrice: '', cumExecQty: '0', orderStatus: 'New' }] }), bb({ list: [{ avgPrice: '2.51', cumExecQty: '12', orderStatus: 'Filled' }] })] });
  try {
    const o = await X.bybit('K', 'S').market('TONUSDT', 'SELL', 12, true, 'oxabc-1-c');
    assert.deepEqual(o, { id: 'm1', symbol: 'TONUSDT', side: 'SELL', qty: 12, price: 2.51, status: 'Filled', link: 'oxabc-1-c' });
    assert.equal(m.calls[0].body.reduceOnly, true);
    assert.equal(m.calls[0].body.orderLinkId, 'oxabc-1-c');
    assert.equal(m.calls.filter((c) => c.path === '/v5/order/history').length, 2);
  } finally { m.restore(); }
});

t('Bybit: скасування неіснуючого ордера (110001) не помилка; плече «вже таке» (110043) теж', async () => {
  const back = quiet();
  const m = mockFetch({ '/v5/order/cancel': [bb(null, 110001, 'order not exists'), bb(null, 10006, 'too many visits')], '/v5/position/set-leverage': bb(null, 110043, 'leverage not modified') });
  try {
    const ex = X.bybit('K', 'S');
    await ex.cancel('TONUSDT', 'ox1');
    await assert.rejects(ex.cancel('TONUSDT', 'ox1'), (e) => e.code === 10006);
    await ex.leverage('TONUSDT', 3);
  } finally { m.restore(); back(); }
});

t('Bybit: byLink — спершу активні, потім історія; немає ніде → null', async () => {
  const m = mockFetch({ '/v5/order/realtime': [bb({ list: [] }), bb({ list: [] })], '/v5/order/history': [bb({ list: [{ orderId: 'h', side: 'Sell', cumExecQty: '3', avgPrice: '2.5', orderStatus: 'Filled' }] }), bb({ list: [] })] });
  try {
    const ex = X.bybit('K', 'S');
    assert.deepEqual(await ex.byLink('TONUSDT', 'ox1'), { id: 'h', symbol: 'TONUSDT', side: 'SELL', qty: 3, price: 2.5, status: 'Filled', link: 'ox1' });
    assert.equal(await ex.byLink('TONUSDT', 'ox1'), null);
  } finally { m.restore(); }
});

t('cancelPrefix знімає лише ордери свого бота; ручні ордери й чужі префікси лишаються', async () => {
  const m = mockFetch({
    '/v5/order/realtime': bb({ list: [
      { orderId: '1', orderLinkId: 'oxaaaaaaaaaaaa-1-d1', side: 'Buy', price: '2', qty: '1' },
      { orderId: '2', orderLinkId: 'oxbbbbbbbbbbbb-1-d1', side: 'Buy', price: '2', qty: '1' },
      { orderId: '3', orderLinkId: 'okmn123', side: 'Buy', price: '2', qty: '1' },
      { orderId: '4', orderLinkId: '', side: 'Buy', price: '2', qty: '1' }] }),
    '/v5/order/cancel': bb({}),
  });
  try {
    const ex = X.bybit('K', 'S');
    assert.equal(await X.cancelPrefix(ex, 'TONUSDT', X.botPrefix('aaaaaaaa-aaaa-4aaa')), 1);
    const cancelled = m.calls.filter((c) => c.path === '/v5/order/cancel').map((c) => c.body.orderLinkId);
    assert.deepEqual(cancelled, ['oxaaaaaaaaaaaa-1-d1']);
    assert.equal(m.calls.some((c) => c.path === '/v5/order/cancel-all'), false);
    await assert.rejects(X.cancelPrefix(ex, 'TONUSDT', ''), /invalid order prefix/);
    await assert.rejects(X.cancelPrefix(ex, 'TONUSDT', 'o'), /invalid order prefix/);
  } finally { m.restore(); }
});

t('closePosition: Short закривається купівлею reduceOnly, без позиції — нічого', async () => {
  const m = mockFetch({
    '/v5/position/list': [bb({ list: [{ symbol: 'TONUSDT', side: 'Sell', size: '12', avgPrice: '2.5', markPrice: '2.4', unrealisedPnl: '1', leverage: '3', liqPrice: '3' }] }), bb({ list: [] })],
    '/v5/order/create': bb({ orderId: 'c1' }), '/v5/order/history': bb({ list: [{ avgPrice: '2.4', cumExecQty: '12', orderStatus: 'Filled' }] }),
  });
  try {
    const ex = X.bybit('K', 'S');
    const o = await X.closePosition(ex, 'TONUSDT', 'oxabc-9-x');
    assert.equal(o.side, 'BUY');
    const c = m.calls.find((x) => x.path === '/v5/order/create').body;
    assert.equal(c.side, 'Buy'); assert.equal(c.reduceOnly, true); assert.equal(c.qty, '12');
    assert.equal(await X.closePosition(ex, 'TONUSDT'), null);
  } finally { m.restore(); }
});

t('marketNotional: замалий ордер відхиляється до біржі; без ціни виконання — оцінка за mark', async () => {
  const m = mockFetch({
    '/fapi/v1/exchangeInfo': { json: { symbols: [{ symbol: 'TONUSDT', filters: [{ filterType: 'LOT_SIZE', stepSize: '0.1', minQty: '0.1' }, { filterType: 'MARKET_LOT_SIZE', stepSize: '1', minQty: '1' }, { filterType: 'MIN_NOTIONAL', notional: '5' }, { filterType: 'PRICE_FILTER', tickSize: '0.0001' }] }] } },
    '/fapi/v1/premiumIndex': { json: { markPrice: '2.5' } },
    '/fapi/v1/leverage': { json: { leverage: 3 } },
    '/fapi/v1/order': { json: { orderId: 9, executedQty: '40', avgPrice: '0', status: 'NEW' } },
  });
  try {
    const ex = X.binance('K', 'S');
    assert.deepEqual(await ex.filt('TONUSDT'), { step: 1, minQty: 1, minN: 5, tick: 0.0001 }); // для ринкових — MARKET_LOT_SIZE
    await assert.rejects(X.marketNotional(ex, 'TONUSDT', 'BUY', 4), /order too small: min 5.00 USDT/);
    assert.equal(m.calls.some((c) => c.path === '/fapi/v1/order'), false);
    const o = await X.marketNotional(ex, 'TONUSDT', 'BUY', 101, 3, 'oxabc-1-o');
    assert.equal(m.calls.find((c) => c.path === '/fapi/v1/order').query.quantity, '40'); // 101/2.5 = 40.4 → крок 1
    assert.equal(o.price, 2.5); assert.equal(o.approx, true);
    assert.equal(m.calls.find((c) => c.path === '/fapi/v1/leverage').query.leverage, '3');
  } finally { m.restore(); }
});
