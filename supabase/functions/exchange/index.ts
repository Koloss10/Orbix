// Okavo: торгівля на ДЕМО/ТЕСТНЕТІ біржі від імені користувача.
//   exchange = "bybit"   → Bybit Demo Trading (віртуальні кошти, реальні ринкові ціни): https://api-demo.bybit.com
//   exchange = "binance" → Binance Futures Testnet: https://testnet.binancefuture.com
// Ключі API зберігаються в Supabase Vault і не потрапляють у браузер.
// Адреси бірж зашиті (exchanges.ts): ця функція фізично не може надіслати ордер на реальний рахунок.
// POST /functions/v1/exchange { exchange, action: "check" | "balance" | "positions" | "order" | "close" | "flat" | "sclimit" | "scstate" | "sccancel" | "mstate" | "mlimit" | "mcancel" | "mstop" | "mtrig" | "mstat", ... }
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { BINANCE, binance, botPrefix, bybit, cancelPrefix, closePosition, ExErr, marketNotional, MN_PREFIX, SC_PREFIX, SYM } from "./exchanges.ts";
import { mnLimitCheck, mnMarketCheck, mnStopCheck, mnTrailCheck, mnTrigCheck, scLimitCheck } from "./sclimit.js";
import { bnManual } from "./bnmanual.js";
import { manualTrades, samePositions } from "./mnstat.js";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });

// ручна торгівля в лотах: ринковий ордер на кількість монет (вниз до кроку біржі)
async function marketQty(ex: ReturnType<typeof bybit> | ReturnType<typeof binance>, symbol: string, side: "BUY" | "SELL", qty: number, lev = 0, link = "") {
  const [F, mark] = await Promise.all([ex.filt(symbol), ex.mark(symbol)]);
  if (!F) throw new ExErr("symbol not on testnet");
  const c = mnMarketCheck({ qty, step: F.step, minQty: F.minQty, minN: F.minN, mark });
  if (c.error || !c.qty) throw new ExErr(c.error || "invalid qty");
  if (lev) await ex.leverage(symbol, lev);
  const o = await ex.market(symbol, side, c.qty, false, link);
  return o.price > 0 ? o : { ...o, price: mark, approx: true };
}
// мітка ручного ордера зі стакану (body.mn): за нею статистика відрізняє ручні угоди від угод ботів
const mnLink = (body: { mn?: unknown }) => (body?.mn ? MN_PREFIX + Date.now().toString(36) : "");

// ручна торгівля зі «Стакану» на Binance Futures Testnet (v73): ті самі перевірки, що й для Bybit, ордери — bnmanual.js
type Manual = { exchange?: unknown; action?: unknown; side?: unknown; price?: unknown; tp?: unknown; sl?: unknown; ts?: unknown; notional?: unknown; qty?: unknown; leverage?: unknown; id?: unknown; all?: unknown };
async function binanceManual(bn: ReturnType<typeof bnManual>, ex: ReturnType<typeof binance>, action: string, symbol: string, body: Manual) {
  if (action === "mstate") {
    const [s, mark] = await Promise.all([bn.state(symbol), ex.mark(symbol)]);
    return json({ ok: true, ...s, mark });
  }
  if (action === "mcancel") {
    if (body?.all) {
      const s = await bn.state(symbol), L = [...s.orders, ...s.stops].filter((o) => !String(o.link || "").startsWith("ox"));
      for (const o of L) await bn.cancel(symbol, o.id);
      return json({ ok: true, cancelled: L.length });
    }
    const id = String(body?.id || "");
    if (!/^(algo-)?[0-9]{1,20}$/.test(id)) return json({ error: "invalid order id" }, 400);
    await bn.cancel(symbol, id);
    return json({ ok: true, cancelled: 1 });
  }
  const [F, mark] = await Promise.all([ex.filt(symbol), ex.mark(symbol)]);
  if (!F) return json({ error: "symbol not on testnet" }, 400);
  if (action === "mstop") {
    const p = await bn.position(symbol);
    const c = mnStopCheck({ side: p ? (p.amt > 0 ? "BUY" : "SELL") : "", tp: +(body?.tp || 0), sl: +(body?.sl || 0), tick: F.tick, mark });
    if ("error" in c) return json({ error: c.error }, 400);
    const keep = body?.ts === undefined || body?.ts === null, t = keep ? { ts: undefined } : mnTrailCheck({ ts: +(body.ts as number), tick: F.tick, mark });
    if ("error" in t) return json({ error: t.error }, 400);
    const r = await bn.setStops(symbol, { tp: c.tp, sl: c.sl, ts: t.ts });
    return json({ ok: true, tp: c.tp, sl: c.sl, ts: r.ts });
  }
  const side = body?.side === "SELL" ? "SELL" : body?.side === "BUY" ? "BUY" : "";
  const lev = Math.round(+(body?.leverage || 0));
  if (lev && (lev < 1 || lev > 20)) return json({ error: "leverage 1..20" }, 400);
  // на Binance тейк і стоп не можна прикріпити до ордера, що ще не виконаний: мовчки їх не губимо
  if (+(body?.tp || 0) || +(body?.sl || 0)) return json({ error: "tp/sl on pending order: Bybit only" }, 400);
  const A = { side, price: +(body?.price as number), tick: F.tick, step: F.step, minQty: F.minQty, minN: F.minN, notional: +(body?.notional as number), qty: body?.qty == null ? undefined : +(body.qty as number), mark };
  const c = action === "mtrig" ? mnTrigCheck(A) : mnLimitCheck(A);
  if ("error" in c) return json({ error: c.error }, 400);
  await bn.sweep(symbol);
  if (lev) await ex.leverage(symbol, lev);
  const link = MN_PREFIX + Date.now().toString(36);
  const o = action === "mtrig" ? await bn.trigger(symbol, side, c.qty, c.price, link) : await bn.limit(symbol, side, c.qty, c.price, link);
  return json({ ok: true, order: o });
}

// статистика ручної торгівлі: закриті угоди за 7 днів → таблиця mn_trades. Угоди ботів не записуються.
// deno-lint-ignore no-explicit-any
async function syncManual(by: ReturnType<typeof bybit>, admin: any, uid: string) {
  // позиція до й після читання історії має збігатись, інакше ордери прив'язались би не до тієї позиції
  let p = await by.positions(), ok = false, ex = { list: [] as unknown[], more: false };
  for (let i = 0; i < 2 && !ok; i++) {
    ex = await by.week("/v5/execution/list");
    const q = await by.positions();
    ok = samePositions(p, q); p = q;
  }
  if (!ok) throw new ExErr("positions are changing, retry");
  const cl = await by.week("/v5/position/closed-pnl");
  const { rows, bots } = manualTrades({ closed: cl.list, execs: ex.list, positions: p });
  // deno-lint-ignore no-explicit-any
  const db = (L: any[]) => L.map(({ t, ...r }) => ({ ...r, user_id: uid, closed_at: new Date(t).toISOString() }));
  // «невідомо» не затирає вже визначене походження; нотатка й позначка не змінюються ніколи
  for (const [L, ignoreDuplicates] of [[rows.filter((r) => r.origin === "manual"), false], [rows.filter((r) => r.origin !== "manual"), true]] as const) {
    if (!L.length) continue;
    const { error } = await admin.from("mn_trades").upsert(db([...L]), { onConflict: "user_id,id", ignoreDuplicates });
    if (error) throw new ExErr("save failed: " + error.message);
  }
  return { saved: rows.length, bots, more: ex.more || cl.more };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: u, error: ue } = await asUser.auth.getUser();
    if (ue || !u?.user) return json({ error: "unauthorized" }, 401);
    const { data: mfa, error: me } = await asUser.rpc("mfa_ok_now");
    if (me) return json({ error: me.message }, 500);
    if (!mfa) return json({ error: "mfa required" }, 403);

    const body = await req.json().catch(() => ({}));
    const exName = body?.exchange === "bybit" ? "bybit" : "binance";
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data, error } = await admin.rpc("ex_secret_for", { p_uid: u.user.id, p_exchange: exName });
    if (error) return json({ error: error.message }, 500);
    const k = Array.isArray(data) ? data[0] : data;
    if (!k?.api_key || !k?.api_secret) return json({ error: "keys not configured" }, 404);
    const ex = exName === "bybit" ? bybit(k.api_key, k.api_secret) : binance(k.api_key, k.api_secret);
    const bn = exName === "binance" ? bnManual({ base: BINANCE, key: k.api_key, secret: k.api_secret }) : null;
    const setStatus = (status: string, canTrade = false) =>
      admin.from("exchange_connections").update({ status, can_trade: canTrade, last_checked_at: new Date().toISOString() }).eq("id", k.conn_id);

    const action = String(body?.action || "");
    try {
      if (action === "check" || action === "balance") {
        const a = await ex.check();
        // ключ із правом виведення коштів відхиляється: сервер його не використовує (ex_secret_for пропускає revoked)
        if (a.withdraw) { await setStatus("revoked"); return json({ error: "withdraw permission", code: "withdraw" }, 403); }
        await setStatus("active", a.canTrade);
        return json({ ok: true, ...a });
      }
      if (action === "positions") return json({ ok: true, positions: await ex.positions() });
      if (action === "mstat") {
        if (!ex.native) return json({ error: "manual stats: Bybit only" }, 400);
        return json({ ok: true, ...(await syncManual(ex as ReturnType<typeof bybit>, admin, u.user.id)) });
      }
      const symbol = String(body?.symbol || "");
      if (!SYM.test(symbol)) return json({ error: "invalid symbol" }, 400);
      if (action === "order") {
        const side = body?.side === "SELL" ? "SELL" : body?.side === "BUY" ? "BUY" : "";
        const notional = +body?.notional;
        // qty — кількість монет (ручна торгівля в лотах); інакше обсяг задає сума notional у USDT
        const lots = body?.qty !== undefined && body?.qty !== null;
        if (!side || (!lots && !(notional > 0 && notional <= 100000))) return json({ error: "invalid order" }, 400);
        const lev = Math.round(+body?.leverage || 0);
        if (lev && (lev < 1 || lev > 20)) return json({ error: "leverage 1..20" }, 400);
        // скальп-бот (v52): вхід із захистом на біржі — TP і SL позиції одразу після виконання (бот — лише Bybit Demo; вручну зі «Стакану» — і Binance Testnet).
        // Лише якщо на парі немає позиції: інакше ордер злився б із позицією іншого бота (одна позиція на символ рахунку).
        const tpP = +body?.tpPct || 0, slP = +body?.slPct || 0;
        if (tpP || slP) {
          if (!ex.native && !body?.mn) return json({ error: "protected order: Bybit only" }, 400);
          if (!(tpP >= 0.0005 && tpP <= 0.2 && slP >= 0.0005 && slP <= 0.2)) return json({ error: "tpPct/slPct 0.0005..0.2" }, 400);
          if ((await ex.positions(symbol)).length) return json({ error: "position exists", code: "busy" }, 409);
          if (bn) await bn.sweep(symbol);
          const link = mnLink(body) || "oxsc" + Date.now().toString(36);
          const o = lots ? await marketQty(ex, symbol, side, +body.qty, lev, link) : await marketNotional(ex, symbol, side, notional, lev, link);
          const F = await ex.filt(symbol), tick = F && F.tick > 0 ? F.tick : 0, dec = tick ? Math.max(0, -Math.floor(Math.log10(tick) + 1e-9)) : 8;
          const r = (x: number) => +(tick ? Math.round(x / tick) * tick : x).toFixed(dec);
          const k = side === "BUY" ? 1 : -1, tp = r(o.price * (1 + k * tpP)), sl = r(o.price * (1 - k * slP));
          try {
            if (bn) await bn.setStops(symbol, { tp, sl, ts: undefined });
            else await (ex as ReturnType<typeof bybit>).tradingStop(symbol, { tp, sl });
          } catch (e) { // без захисту позицію не лишаємо
            const c = await closePosition(ex, symbol).catch(() => null);
            if (bn && c) await bn.sweep(symbol).catch(() => 0);
            return json({ error: "protect failed: " + (e as Error).message, closed: !!c, order: o }, 502);
          }
          return json({ ok: true, order: o, tp, sl });
        }
        if (bn && body?.mn) await bn.sweep(symbol);
        return json({ ok: true, order: lots ? await marketQty(ex, symbol, side, +body.qty, lev, mnLink(body)) : await marketNotional(ex, symbol, side, notional, lev, mnLink(body)) });
      }
      // скальп-бот (v53), лише Bybit Demo: лімітний вхід перед плотністю з тейком і стопом на ордері; один такий ордер на пару
      if (action === "sclimit" || action === "scstate" || action === "sccancel") {
        if (!ex.native) return json({ error: "scalp limit: Bybit only" }, 400);
        const by = ex as ReturnType<typeof bybit>;
        const mine = async () => (await by.openOrders(symbol)).filter((o: { link?: string }) => String(o.link || "").startsWith(SC_PREFIX));
        if (action === "scstate") {
          // link — лімітка бота: якщо її вже немає серед активних, біржа скаже, чи її виконали, і результат закритих позицій з since (мс)
          const link = String(body?.link || "");
          if (link && !/^oxsl[0-9a-z]{1,16}$/.test(link)) return json({ error: "invalid link" }, 400);
          const p = (await by.positions(symbol))[0] || null, orders = await mine();
          const gone = link && !orders.some((o: { link?: string }) => o.link === link);
          const fill = gone ? await by.byLink(symbol, link) : null;
          const closed = fill && fill.qty > 0 && !p ? await by.closedPnl(symbol, +body?.since || Date.now() - 36e5) : [];
          return json({ ok: true, position: p, orders, fill, closed });
        }
        if (action === "sccancel") return json({ ok: true, cancelled: await cancelPrefix(by, symbol, SC_PREFIX) });
        const side = body?.side === "SELL" ? "SELL" : body?.side === "BUY" ? "BUY" : "";
        const lev = Math.round(+body?.leverage || 0);
        if (lev && (lev < 1 || lev > 20)) return json({ error: "leverage 1..20" }, 400);
        if ((await by.positions(symbol)).length) return json({ error: "position exists", code: "busy" }, 409);
        const F = await by.filt(symbol);
        if (!F) return json({ error: "symbol not on testnet" }, 400);
        const c = scLimitCheck({ side, price: +body?.price, tp: +body?.tp, sl: +body?.sl, tick: F.tick, step: F.step, minQty: F.minQty, minN: F.minN, notional: +body?.notional });
        if (c.error) return json({ error: c.error }, 400);
        await cancelPrefix(by, symbol, SC_PREFIX); // попередня лімітка бота на цій парі
        if (lev) await by.leverage(symbol, lev);
        const o = await by.limitTpsl(symbol, side as "BUY" | "SELL", c.qty, c.price, SC_PREFIX + Date.now().toString(36), c.tp, c.sl);
        return json({ ok: true, order: o, tp: c.tp, sl: c.sl });
      }
      // ручна торгівля зі стакану (v54; Binance Testnet — v73): стан пари, лімітка за ціною кліку, зняття ордерів, TP/SL позиції
      if (action === "mstate" || action === "mlimit" || action === "mcancel" || action === "mstop" || action === "mtrig") {
        if (bn) return await binanceManual(bn, ex as ReturnType<typeof binance>, action, symbol, body);
        const by = ex as ReturnType<typeof bybit>;
        if (action === "mstate") {
          // stops — стоп-заявки без TP/SL позиції (ті показує сама позиція)
          const [p, orders, st] = await Promise.all([by.positions(symbol), by.openOrders(symbol), by.stopOrders(symbol)]);
          const stops = st.filter((o: { type: string }) => !/TakeProfit|StopLoss|TrailingStop/i.test(o.type));
          return json({ ok: true, position: p[0] || null, orders, stops });
        }
        if (action === "mcancel") {
          // id — один ордер; all — усі, крім ордерів ботів Okavo (їхні ідентифікатори починаються з "ox")
          if (body?.all) {
            const st = (await by.stopOrders(symbol)).filter((o: { type: string }) => !/TakeProfit|StopLoss|TrailingStop/i.test(o.type));
            const L = [...(await by.openOrders(symbol)), ...st].filter((o: { link?: string }) => !String(o.link || "").startsWith("ox"));
            for (const o of L) await by.cancelId(symbol, o.id);
            return json({ ok: true, cancelled: L.length });
          }
          const id = String(body?.id || "");
          if (!/^[0-9a-zA-Z-]{6,64}$/.test(id)) return json({ error: "invalid order id" }, 400);
          await by.cancelId(symbol, id);
          return json({ ok: true, cancelled: 1 });
        }
        const [F, mark] = await Promise.all([by.filt(symbol), by.mark(symbol)]);
        if (!F) return json({ error: "symbol not on testnet" }, 400);
        if (action === "mstop") {
          const p = (await by.positions(symbol))[0];
          const c = mnStopCheck({ side: p ? (p.amt > 0 ? "BUY" : "SELL") : "", tp: +body?.tp || 0, sl: +body?.sl || 0, tick: F.tick, mark });
          if (c.error) return json({ error: c.error }, 400);
          // трейлінг (25.12): без ts у запиті лишається той, що вже стоїть на позиції — інакше зміна тейку чи стопу вимкнула б його
          const t = body?.ts === undefined || body?.ts === null ? { ts: +(p?.ts || 0) } : mnTrailCheck({ ts: +body.ts, tick: F.tick, mark });
          if ("error" in t) return json({ error: t.error }, 400);
          await by.tradingStop(symbol, { tp: c.tp, sl: c.sl, ts: t.ts });
          return json({ ok: true, tp: c.tp, sl: c.sl, ts: t.ts });
        }
        if (action === "mtrig") {
          const side = body?.side === "SELL" ? "SELL" : body?.side === "BUY" ? "BUY" : "";
          const lev = Math.round(+body?.leverage || 0);
          if (lev && (lev < 1 || lev > 20)) return json({ error: "leverage 1..20" }, 400);
          const c = mnTrigCheck({ side, price: +body?.price, tick: F.tick, step: F.step, minQty: F.minQty, minN: F.minN, notional: +body?.notional, qty: body?.qty == null ? undefined : +body.qty, mark });
          if ("error" in c) return json({ error: c.error }, 400);
          if (lev) await by.leverage(symbol, lev);
          const o = await by.trigMarket(symbol, side as "BUY" | "SELL", c.qty, c.price, c.dir as 1 | 2, MN_PREFIX + Date.now().toString(36));
          return json({ ok: true, order: o });
        }
        const side = body?.side === "SELL" ? "SELL" : body?.side === "BUY" ? "BUY" : "";
        const lev = Math.round(+body?.leverage || 0);
        if (lev && (lev < 1 || lev > 20)) return json({ error: "leverage 1..20" }, 400);
        const c = mnLimitCheck({ side, price: +body?.price, tp: +body?.tp || 0, sl: +body?.sl || 0, tick: F.tick, step: F.step, minQty: F.minQty, minN: F.minN, notional: +body?.notional, qty: body?.qty == null ? undefined : +body.qty, mark });
        if (c.error) return json({ error: c.error }, 400);
        if (lev) await by.leverage(symbol, lev);
        const o = await by.limitTpsl(symbol, side as "BUY" | "SELL", c.qty, c.price, MN_PREFIX + Date.now().toString(36), c.tp, c.sl);
        return json({ ok: true, order: o, tp: c.tp, sl: c.sl });
      }
      if (action === "flat") { // зняти лімітні ордери бота й закрити позицію пари (зупинка або видалення серверного бота)
        // лише ордери цього бота (botId) або, для старої сторінки без botId, будь-які ордери Okavo — ручні ордери не чіпаються
        const bid = String(body?.botId || "");
        if (bid && !/^[0-9a-f-]{36}$/i.test(bid)) return json({ error: "invalid botId" }, 400);
        if (ex.native) await cancelPrefix(ex as ReturnType<typeof bybit>, symbol, bid ? botPrefix(bid.toLowerCase()) : "ox");
        const o = await closePosition(ex, symbol);
        return json({ ok: true, closed: !!o, order: o });
      }
      if (action === "close") {
        const o = await closePosition(ex, symbol, mnLink(body));
        // позицію вже закрито: збій прибирання не є помилкою закриття, його повторить наступний mstate
        if (bn && body?.mn) await bn.sweep(symbol).catch((e: Error) => console.warn("binance sweep failed", e.message));
        return json(o ? { ok: true, closed: true, order: o } : { ok: true, closed: false });
      }
      return json({ error: "unknown action" }, 400);
    } catch (e) {
      const err = e as ExErr;
      if (ex.invalid(err.code ?? null)) await setStatus("invalid");
      else if (ex.noPerm(err.code ?? null)) await setStatus("active", false);
      return json({ error: err.message, code: err.code ?? null }, 502);
    }
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
