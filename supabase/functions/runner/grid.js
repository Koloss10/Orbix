// Грід-бот на Bybit Demo. Біржа головна: стан комірок (fl.gq.h) веде сервер за фактичними виконаннями ордерів бота,
// а не за моделлю. Модель (core.js, GridBot) дає лише старт і кінець сітки (події gstart / gend) і результат для звіту.
//
// Комірка k — між рівнями L[k] і L[k+1]. h[k] = "1" — куплено на L[k], на біржі чекає продаж на L[k+1]; "0" — чекає купівля на L[k].
// На біржі стоять лише найближчі до ціни GW ордерів з кожного боку (до 200 рівнів не виставляються всі разом):
// щозапуску (кожні 5 хв) далекі знімаються, ближчі виставляються. Ордер зник із відкритих — перевіряється byLink:
// виконаний — комірка перемикається й ставиться зустрічний ордер; скасований — ставиться знову; невідомо (byLink = null) —
// нічого не надсилається (як у mirror.js once). Ідентифікатор ордера: linkId(бот, t0, "g" + k + b|s + цикл) — унікальний назавжди.
// Long: продажі reduce-only, Short: купівлі reduce-only; нейтральний — без reduce-only. Стоп за діапазоном — SL позиції на біржі.
import { linkId, cancelMine, MAX_TRIES } from "./mirror.js";
import { floorStep } from "./sign.js";
import { eventText } from "./core.js";

export const GW = 12; // ордерів з кожного боку від ціни
const NEW_MAX = 30; // нових ордерів за запуск (ліміт Bybit — 10 ордерів/с)
const lev = (g) => Math.min(20, Math.max(1, Math.round(g.lev || 1)));
const mine = async (ex, symbol, botId, t0) => {
  const pre = linkId(botId, t0, "g");
  return (await ex.openOrders(symbol)).filter((o) => String(o.link || "").startsWith(pre));
};
const oid = (botId, gq, k, s) => {
  gq.n[k] = (gq.n[k] || 0) + 1;
  return linkId(botId, gq.t0, "g" + k.toString(36) + s + gq.n[k].toString(36));
};
const setH = (gq, k, v) => { gq.h = gq.h.slice(0, k) + v + gq.h.slice(k + 1); };
const heldN = (gq) => [...gq.h].filter((x) => x === "1").length;

/* дії біржі з подій моделі: gstart → gs, gend → ge (лише Bybit) */
export function gridActions(events, botId) {
  const out = [];
  for (const ev of events) {
    if (ev.kind === "gend") out.push({ id: linkId(botId, ev.lt, "gx"), kind: "ge", t: ev.t, t0: ev.lt, why: ev.why, tries: 0 });
    else if (ev.kind === "gstart") out.push({ id: linkId(botId, ev.lt, "gi"), kind: "gs", t: ev.t, t0: ev.lt, L: ev.L, q: ev.q, K: ev.K, d: ev.d, tries: 0 });
  }
  return out;
}

/* кінець сітки: зняти ордери бота, закрити позицію ринком (reduce-only) */
export async function gridEnd(ex, { symbol, botId, fl, t0 }) {
  const n = await cancelMine(ex, symbol, botId);
  const p = (await ex.positions(symbol))[0];
  let m = `Bybit Demo: грід зупинено — знято ордерів ${n}`;
  if (p && Math.abs(+p.amt) > 0) {
    const o = await ex.market(symbol, p.amt > 0 ? "SELL" : "BUY", Math.abs(p.amt), true, linkId(botId, t0 || Date.now(), "gx"));
    m += `, позицію ${Math.abs(p.amt)} закрито ринком${o.price > 0 ? ` за ${o.price}` : ""}`;
  }
  delete fl.gq;
  return m;
}

/* старт сітки на біржі: стартова позиція ринком за поточною ціною (комірки вище ціни тримаються), рівні — моделі */
export async function gridStart(ex, a, { g, symbol, botId, fl }) {
  if (fl.gq && fl.gq.t0 === a.t0) return "Bybit Demo: грід уже запущено";
  if (fl.gq) await gridEnd(ex, { symbol, botId, fl, t0: fl.gq.t0 });
  const F = await ex.filt(symbol), q = floorStep(a.q, F && F.step), L = a.L;
  if (!(q > 0) || (F && (q < (F.minQty || 0) || q * L[0] < (F.minN || 0) - 1e-9))) throw new Error(`кількість на комірку ${q} менша за мінімальний ордер біржі — зменште кількість рівнів або збільште суму`);
  await ex.leverage(symbol, lev(g));
  const px = +(await ex.mark(symbol)) || L[Math.floor(L.length / 2)], n = L.length - 1;
  let h = "", c0 = 0;
  for (let k = 0; k < n; k++) { const v = L[k + 1] > px ? 1 : 0; h += v; c0 += v; }
  const K = a.d > 0 ? 0 : a.d < 0 ? n : c0, P0 = q * (c0 - K);
  let m = `Bybit Demo: грід ${n} комірок ${L[0]} … ${L[n]}, ${q} на комірку`;
  if (Math.abs(P0) > 0) {
    const o = await ex.market(symbol, P0 > 0 ? "BUY" : "SELL", Math.abs(+P0.toFixed(10)), false, a.id);
    m += `; стартова позиція ${P0 > 0 ? "Long" : "Short"} ${Math.abs(+P0.toFixed(10))} ринком${o.price > 0 ? ` за ${o.price}` : ""}`;
  }
  fl.gq = { t0: a.t0, L, q, h, K, d: a.d, n: {}, o: {} };
  return m;
}

/* щозапуску: виконання ордерів → перемикання комірок, вікно ордерів біля ціни, стоп за діапазоном на позиції */
export async function gridSync(ex, { g, symbol, botId, fl }) {
  const gq = fl.gq;
  if (!gq || gq.st) return null;
  const L = gq.L, n = L.length - 1, open = new Map((await mine(ex, symbol, botId, gq.t0)).map((o) => [o.link, o]));
  let filled = 0, unknown = 0, placed = 0, dropped = 0;
  for (const k of Object.keys(gq.o)) {
    const o = gq.o[k];
    if (open.has(o.id)) continue;
    const s = await ex.byLink(symbol, o.id);
    if (!s) { unknown++; continue; } // статус невідомий — нічого не перевиставляти
    if (s.status === "Filled" || (s.qty > 0 && s.qty >= gq.q / 2)) { setH(gq, +k, o.s === "b" ? "1" : "0"); filled++; }
    delete gq.o[k];
  }
  const p = (await ex.positions(symbol))[0], amt = p ? +p.amt : 0, want = gq.q * (heldN(gq) - gq.K);
  // позиції на біржі немає, а комірки тримаються — спрацював стоп біржі (або позицію закрили вручну): сітку зупинено
  if (!amt && Math.abs(want) >= gq.q - 1e-12 && !filled) {
    await cancelMine(ex, symbol, botId);
    gq.st = 1;
    return `Bybit Demo: позиції гріда на біржі немає (стоп біржі або закрито вручну) — ордери сітки знято, бот чекає кінця сітки в моделі`;
  }
  const px = p && +p.mark > 0 ? +p.mark : +(await ex.mark(symbol));
  // бажані ордери: купівлі нижче ціни, продажі вище — по GW найближчих з кожного боку
  const buys = [], sells = [];
  for (let k = 0; k < n; k++) {
    if (gq.h[k] === "0" && L[k] < px) buys.push({ k, s: "b", px: L[k] });
    else if (gq.h[k] === "1" && L[k + 1] > px) sells.push({ k, s: "s", px: L[k + 1] });
  }
  buys.sort((a, b) => b.px - a.px); sells.sort((a, b) => a.px - b.px);
  const W = new Map([...buys.slice(0, GW), ...sells.slice(0, GW)].map((x) => [String(x.k), x]));
  // далекі або не того боку — зняти (виконаний тим часом — перемкнути комірку)
  for (const k of Object.keys(gq.o)) {
    const o = gq.o[k], w = W.get(k);
    if (w && w.s === o.s) continue;
    if (!open.has(o.id)) continue;
    await ex.cancel(symbol, o.id);
    const s = await ex.byLink(symbol, o.id);
    if (s && s.qty > 0 && s.qty >= gq.q / 2) { setH(gq, +k, o.s === "b" ? "1" : "0"); filled++; }
    delete gq.o[k]; dropped++;
  }
  const ro = (s) => (gq.d > 0 ? s === "s" : gq.d < 0 ? s === "b" : false);
  for (const [k, w] of W) {
    if (gq.o[k] || placed >= NEW_MAX) continue;
    if ((w.s === "b" ? gq.h[+k] !== "0" : gq.h[+k] !== "1")) continue; // комірка перемкнулась у цьому ж запуску
    const id = oid(botId, gq, +k, w.s);
    await ex.limit(symbol, w.s === "b" ? "BUY" : "SELL", gq.q, w.px, id, ro(w.s));
    gq.o[k] = { id, s: w.s };
    placed++;
  }
  // стоп за діапазоном — SL позиції біржі (Long — нижче нижньої межі, Short — вище верхньої)
  if (+g.qsl > 0 && amt) {
    const sl = amt > 0 ? L[0] * (1 - g.qsl) : L[n] * (1 + g.qsl), F = await ex.filt(symbol), tk = F && F.tick || 0;
    const slr = tk ? Math.round(sl / tk) * tk : sl;
    if (!(Math.abs((+p.sl || 0) - slr) <= (tk || 0) / 2 + 1e-12)) await ex.tradingStop(symbol, { tp: 0, sl: +slr.toFixed(10) });
  }
  if (!filled && !placed && !dropped && !unknown) return null;
  return `Bybit Demo: грід — виконано ${filled}, виставлено ${placed}, знято ${dropped}${unknown ? `, статус невідомий ${unknown}` : ""}; комірок у роботі ${heldN(gq)} з ${n}`;
}

/* грід-бот у handleBot: події → дії біржі (з повторами), потім щозапускова синхронізація */
export async function handleGrid({ bot, g, r, symbol, mirror, native, ex, save, log, notify }) {
  const fl = { ...(bot.state?.fl || {}) };
  delete fl.parked; delete fl.rs; // після паузи gridSync сам перевиставить зняті ордери
  const pend = [...(Array.isArray(bot.state?.pend) ? bot.state.pend : []), ...(mirror && native ? gridActions(r.events, bot.id) : [])];
  const st = { ...r.state, pend, fl, ...(mirror && ex ? { xs: bot.state?.xs ?? null } : {}) };
  if (!(await save(st))) { await log("warn", "Стан не збережено (паралельний запуск або помилка бази) — біржу не чіпаю, повторю наступного разу"); return { saved: false }; }
  for (const ev of r.events) {
    const text = eventText(ev, g);
    await log(ev.kind === "gend" && ev.why !== "rs" ? "warn" : "info", text, ev);
    await notify(text, ev.kind === "gend" && ev.why !== "rs" ? "sl" : "other");
  }
  if (!mirror) return { saved: true };
  if (!ex) { if (pend.length) await log("error", "Ключі біржі не підключено — грід не продубльовано"); await save({ ...st, pend: [] }); return { saved: true }; }
  if (!native) { if (pend.length) await log("warn", "Грід на біржі поки працює лише на Bybit Demo — на Binance Testnet угоди не дублюються"); await save({ ...st, pend: [] }); return { saved: true }; }
  const left = [];
  let stop = false;
  for (const a of pend) {
    if (stop) { left.push(a); continue; }
    try {
      const m = a.kind === "ge" ? await gridEnd(ex, { symbol, botId: bot.id, fl, t0: a.t0 }) : await gridStart(ex, a, { g, symbol, botId: bot.id, fl });
      await log("info", m);
    } catch (e) {
      const b = { ...a, tries: (a.tries || 0) + 1 };
      if (b.tries >= MAX_TRIES) { const m = `Біржа: дію «${a.kind === "gs" ? "старт гріда" : "кінець гріда"}» знято після ${MAX_TRIES} спроб — ${e.message}`; await log("error", m); await notify(`Orbix (сервер): ${g.pair} — ${m}`, "error"); }
      else { await log("error", `Біржа: ${e.message} (спроба ${b.tries} з ${MAX_TRIES}, повторю)`); left.push(b); stop = true; }
    }
  }
  if (!left.length) {
    try {
      const m = await gridSync(ex, { g, symbol, botId: bot.id, fl });
      if (m) await log("info", m);
      const p = (await ex.positions(symbol))[0];
      st.xs = p ? { amt: p.amt, entry: p.entry, sl: +p.sl || 0, tp: 0, ts: 0, ord: fl.gq ? Object.keys(fl.gq.o).length : 0 } : null;
      delete st.xe;
    } catch (e) { st.xe = { m: String(e.message).slice(0, 200), at: Date.now() }; await log("error", `Біржа (грід): ${e.message}`); }
  }
  await save({ ...st, pend: left, fl });
  return { saved: true };
}
