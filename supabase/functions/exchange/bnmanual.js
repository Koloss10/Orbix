// Ручна торгівля зі «Стакану» на Binance Futures Testnet (v73): стан пари, лімітки, стоп-заявки, TP/SL і трейлінг позиції.
// Умовні ордери Binance приймає лише через /fapi/v1/algoOrder (з 09.12.2025). Тейк і стоп — на всю позицію (closePosition).
// Адресу дає index.ts (BINANCE з exchanges.ts); мережа — параметр fetchImpl, тож усе тестується без Deno.
import { sign } from "./sign.js";

export const TP_LINK = "okmtp", SL_LINK = "okmsl", TR_LINK = "okmtr"; // мітки захисту, який поставив «Стакан»
const ALGO_ID = "algo-"; // так сторінка відрізняє умовний ордер від звичайного
const GONE = [-2011, -2013]; // ордера вже немає
const MIN_TRAIL = 0.1, MAX_TRAIL = 20; // межі Binance для callbackRate, %
const isAny = (s, list) => list.some((x) => String(s || "").startsWith(x));
const mine = (o) => isAny(o.clientAlgoId, [TP_LINK, SL_LINK, TR_LINK]);
const isTrail = (o) => o.orderType === "TRAILING_STOP_MARKET";
const isClose = (o) => o.closePosition === true || o.closePosition === "true";
const isProtect = (o) => mine(o) || isClose(o) || isTrail(o);

export class BnErr extends Error { constructor(m, code = null) { super(m); this.code = code; } }

// відстань трейлінгу в ціні → відсоток Binance (крок 0,1)
export function trailRate(ts, mark) {
  const r = Math.round((ts / mark) * 1000) / 10;
  return r >= MIN_TRAIL && r <= MAX_TRAIL ? r : null;
}

export function bnManual({ base, key, secret, fetchImpl = fetch, now = Date.now }) {
  const call = async (method, path, params = {}) => {
    const q = new URLSearchParams(Object.entries({ ...params, recvWindow: 5000, timestamp: now() }).map(([a, b]) => [a, String(b)])).toString();
    const r = await fetchImpl(`${base}${path}?${q}&signature=${await sign(q, secret)}`, { method, headers: { "X-MBX-APIKEY": key } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || (j && typeof j.code === "number" && j.code < 0)) throw new BnErr(j?.msg || `HTTP ${r.status}`, j?.code ?? null);
    return j;
  };
  const link = (p) => p + now().toString(36);
  const algos = async (symbol) => {
    const j = await call("GET", "/fapi/v1/openAlgoOrders", { symbol });
    return Array.isArray(j) ? j : [];
  };
  const position = async (symbol) => {
    const x = (await call("GET", "/fapi/v2/positionRisk", { symbol })).find((p) => +p.positionAmt !== 0);
    return x ? { symbol, amt: +x.positionAmt, entry: +x.entryPrice, mark: +x.markPrice, pnl: +x.unRealizedProfit, lev: +x.leverage, liq: +x.liquidationPrice } : null;
  };
  const dropAlgo = async (id) => {
    try { await call("DELETE", "/fapi/v1/algoOrder", { algoId: id }); }
    catch (e) { if (!GONE.includes(e.code)) throw e; }
  };
  const conditional = (symbol, side, type, clientAlgoId, more) =>
    call("POST", "/fapi/v1/algoOrder", { algoType: "CONDITIONAL", symbol, side, type, workingType: "CONTRACT_PRICE", clientAlgoId, ...more });
  // тейк, стоп і трейлінг, що лишились після закриття позиції: інакше вони закрили б наступну позицію на цій парі
  // Позицію читаємо після списку ордерів: захист з'являється лише після входу, тож щойно поставлений стоп не знімемо.
  const sweep = async (symbol, list) => {
    const old = (list || await algos(symbol)).filter(mine);
    if (!old.length || await position(symbol)) return 0;
    for (const o of old) await dropAlgo(o.algoId);
    return old.length;
  };
  const protection = (list, amt, mark) => {
    const side = amt > 0 ? "SELL" : "BUY", L = list.filter((o) => o.side === side);
    const pick = (type) => L.find((o) => o.orderType === type && isClose(o)) || null;
    return { tp: pick("TAKE_PROFIT_MARKET"), sl: pick("STOP_MARKET"), tr: L.find(isTrail) || null, mark };
  };

  return {
    async state(symbol) {
      const [p, open, list] = await Promise.all([position(symbol), call("GET", "/fapi/v1/openOrders", { symbol }), algos(symbol)]);
      if (!p) await sweep(symbol, list);
      const P = p ? protection(list, p.amt, p.mark) : null;
      return {
        position: p ? { ...p, tp: +(P.tp?.triggerPrice || 0), sl: +(P.sl?.triggerPrice || 0), ts: P.tr ? (+P.tr.callbackRate / 100) * p.mark : 0 } : null,
        orders: open.map((o) => ({ id: String(o.orderId), link: o.clientOrderId, side: o.side, price: +o.price, qty: +o.origQty, reduceOnly: !!o.reduceOnly })),
        stops: list.filter((o) => !isProtect(o)).map((o) => ({ id: ALGO_ID + o.algoId, link: o.clientAlgoId, side: o.side, trig: +o.triggerPrice, qty: +o.quantity, type: o.orderType })),
      };
    },
    position, sweep,
    async limit(symbol, side, qty, price, clientId) {
      const o = await call("POST", "/fapi/v1/order", { symbol, side, type: "LIMIT", timeInForce: "GTC", quantity: qty, price, newClientOrderId: clientId });
      return { id: String(o.orderId), symbol, side, qty, price, status: o.status || "NEW", link: clientId };
    },
    async trigger(symbol, side, qty, price, clientId) {
      const o = await conditional(symbol, side, "STOP_MARKET", clientId, { quantity: qty, triggerPrice: price });
      return { id: ALGO_ID + o.algoId, symbol, side, qty, price, status: o.algoStatus || "NEW", link: clientId };
    },
    async cancel(symbol, id) {
      if (id.startsWith(ALGO_ID)) return await dropAlgo(id.slice(ALGO_ID.length));
      try { await call("DELETE", "/fapi/v1/order", { symbol, orderId: id }); }
      catch (e) { if (!GONE.includes(e.code)) throw e; }
    },
    // tp, sl: 0 — прибрати; ts: undefined — не чіпати, 0 — вимкнути, >0 — відстань у ціні.
    // Binance не дає мати два стопи на всю позицію, тож старий знімаємо перед новим; якщо новий не став — повертаємо старий.
    async setStops(symbol, { tp, sl, ts }) {
      const p = await position(symbol);
      if (!p) throw new BnErr("no position");
      const rate = ts > 0 ? trailRate(ts, p.mark) : 0;
      if (rate === null) throw new BnErr("trailing 0.1%..20%");
      const side = p.amt > 0 ? "SELL" : "BUY", P = protection(await algos(symbol), p.amt, p.mark);
      const swap = async (type, prefix, old, price) => {
        const was = +(old?.triggerPrice || 0);
        if (was === price) return;
        if (old) await dropAlgo(old.algoId);
        if (!price) return;
        try { await conditional(symbol, side, type, link(prefix), { triggerPrice: price, closePosition: true }); }
        catch (e) {
          if (!old) throw e;
          const back = await conditional(symbol, side, type, link(prefix), { triggerPrice: was, closePosition: true }).then(() => true, () => false);
          throw new BnErr(back ? e.message : `protection lost: ${e.message}`, e.code);
        }
      };
      await swap("STOP_MARKET", SL_LINK, P.sl, sl); // стоп важливіший за тейк — першим
      await swap("TAKE_PROFIT_MARKET", TP_LINK, P.tp, tp);
      if (ts === undefined) return { ts: P.tr ? (+P.tr.callbackRate / 100) * p.mark : 0 };
      // трейлінги можуть стояти поруч: спершу новий, потім зняти старий
      if (rate) await conditional(symbol, side, "TRAILING_STOP_MARKET", link(TR_LINK), { quantity: Math.abs(p.amt), reduceOnly: true, callbackRate: rate });
      if (P.tr) await dropAlgo(P.tr.algoId);
      return { ts: rate ? (rate / 100) * p.mark : 0 };
    },
  };
}
