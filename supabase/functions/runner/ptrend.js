// Бот «Портфельний тренд» на сервері (v61): раз на добу після закриття денної свічки — цільові частки кошика (рушій ptTarget)
// і, якщо live, перебудова позицій на Bybit Demo ринковими ордерами лише на різницю (ptOrders).
// Чиста логіка без бази й мережі: свічки, біржа, збереження й сповіщення передаються ззовні (тести: tests/ptrend-runner.test.mjs).
//
// Безпека й повтори:
// - стан із наміром (pend) зберігається з перевіркою версії ДО ордерів; не вдалося — ордерів немає;
// - перебудова ідемпотентна: різниця щоразу рахується від фактичних позицій біржі, а id ордера залежить від дня й монети —
//   повтор того самого ордера біржа відхилить (110072), і це вважається виконаним;
// - монети, на яких торгує інший серверний бот цього рахунку (reserved), не чіпаються зовсім;
// - знімаються й закриваються лише позиції монет кошика; cancelAll не викликається.
import { ptOrders, ptTarget } from "./engine.js";
import { linkBase } from "./mirror.js";

const FEE = 0.00055, LEV = 3, HIST = 400, EVN = 30;
const symOf = (p) => p.replace("/", "");
const pc = (v) => (v > 0 ? "+" : "") + (v * 100).toFixed(1) + " %";

/* монети бота: кошик і ті, що мали частку на минулій перебудові (прибрані з кошика закриваються) */
const ptPairs = (bot) => [...new Set([...(bot.pairs || []), ...Object.keys(bot.state?.w || {})])];

/* id ордера: ox<12 hex>-<час дня в base36>-<вид><номер монети> (той самий префікс, що в інших ботів); однаковий для повтору того самого дня */
export const ptLink = (botId, day, kind, i) => linkBase(botId, day) + kind + i;

/* модельний капітал: дохідність минулих часток від дня st.day до дня tg.t мінус комісія на обіг */
export function ptModelStep(st, tg, S) {
  if (!st.day || !st.w) return 1;
  let x = 0, turn = 0;
  for (const k of Object.keys({ ...st.w, ...tg.w })) {
    const w0 = +st.w[k] || 0;
    if (w0) {
      const c0 = (S[k] || []).find((c) => c.t === st.day)?.c, c1 = tg.px[k];
      x += w0 * (c0 > 0 && c1 > 0 ? c1 / c0 - 1 : tg.r1[k] || 0);
    }
    turn += Math.abs((+tg.w[k] || 0) - w0);
  }
  return Math.max(0, 1 + x - turn * FEE);
}

/* журнал бота в стані (останні 30); те саме повідомлення поспіль не дублюється — оновлюється час */
const evAdd = (st, now, m) => { const L = st.ev || []; st.ev = L[0]?.m === m ? [{ t: now, m }, ...L.slice(1)] : [{ t: now, m }, ...L].slice(0, EVN); };

/* закрити всі позиції бота (команда «Закрити все»): лише монети бота, не зарезервовані іншими ботами */
export async function ptClose({ bot, ex, reserved = new Set(), now }) {
  const st = { ...(bot.state || {}) }, out = [];
  if (bot.live && ex?.native) {
    const P = await ex.positions();
    const L = ptPairs(bot);
    for (let i = 0; i < L.length; i++) {
      const k = L[i], p = P.find((x) => x.symbol === symOf(k));
      if (!p || reserved.has(k)) continue;
      await ex.market(symOf(k), p.amt > 0 ? "SELL" : "BUY", Math.abs(p.amt), true, ptLink(bot.id, now, "c", i));
      out.push(k.replace("/USDT", ""));
    }
  }
  st.w = {}; st.err = null; delete st.pend;
  if (bot.live && !ex?.native) { evAdd(st, now, "Немає ключа Bybit Demo — позиції на біржі не закрито, закрийте їх вручну. Бот на паузі"); return { state: st, closed: out }; }
  evAdd(st, now, out.length ? `Закрито позиції: ${out.join(", ")}` : "Позицій бота на біржі немає — бот на паузі");
  return { state: st, closed: out };
}

/* один запуск бота: null — нічого робити (день уже перебудовано); інакше { state, text } для збереження й сповіщення */
export async function ptStep({ bot, S, ex, reserved = new Set(), now, save, stc = null }) {
  const st = { ...(bot.state || {}) };
  const hz = String(bot.hz || "7,14,28,56").split(",").map(Number); // періоди тренду, днів (pt_bots.hz)
  const tg = ptTarget(S, { hz, tv: +bot.tv || 0.25, lo: bot.lo ? 1 : 0, sf: bot.sf === false ? 0 : 1, stc }); // sf — фільтр стейблкоїнів (v63)
  if (!tg) { if (st.err !== "history") { st.err = "history"; evAdd(st, now, "Замало денної історії монет кошика (потрібно понад 62 дні) — чекаю"); return { state: st, text: null }; } return null; }
  if (st.day >= tg.t) return null;
  // модельний капітал оновлюється один раз за день (повтор того самого дня його не чіпає)
  if (st.eqT !== tg.t) { st.eq = (st.eq > 0 ? st.eq : 1) * ptModelStep(st, tg, S); st.eqT = tg.t; }
  const dep = +bot.dep || 0;
  let orders = [];
  const trade = !!(bot.live && ex?.native);
  if (bot.live && !trade) evAdd(st, now, "Немає ключа Bybit Demo з правом торгівлі — ордерів немає, модель рахується далі");
  if (trade) {
    const L = ptPairs(bot), P = await ex.positions(), pos = {}, F = {}, px = { ...tg.px };
    for (const k of L) { const p = P.find((x) => x.symbol === symOf(k)); if (p) pos[k] = +p.amt; }
    const skip = L.filter((k) => reserved.has(k));
    for (const k of L) {
      if (skip.includes(k) || (!tg.w[k] && !pos[k])) continue;
      const f = await ex.filt(symOf(k));
      if (!f) { skip.push(k); continue; } // монети немає на Bybit Demo
      F[k] = f;
      if (!(px[k] > 0)) px[k] = await ex.mark(symOf(k)); // монета прибрана з кошика — ціни з денних свічок немає
    }
    orders = ptOrders({ w: tg.w, px, pos, F, dep, skip });
    st.pend = { t: tg.t, n: orders.length };
    if (!(await save(st))) return null; // інший запуск уже змінив стан — без ордерів
    const idx = (k) => Math.max(0, L.indexOf(k));
    for (const o of orders) {
      const link = ptLink(bot.id, tg.t, o.ro ? "r" : "o", idx(o.pair));
      try {
        if (!o.ro) await ex.leverage(symOf(o.pair), LEV);
        await ex.market(symOf(o.pair), o.side, o.qty, !!o.ro, link);
      } catch (e) {
        if (e?.code === 110072) continue; // цей ордер уже виставлено попереднім запуском
        st.err = "order";
        evAdd(st, now, `Перебудову не завершено (${o.pair}: ${String(e?.message || e).slice(0, 120)}) — повтор наступним запуском`);
        return { state: st, text: null };
      }
    }
    if (skip.length) st.skip = skip; else delete st.skip;
  }
  delete st.pend;
  st.day = tg.t; st.w = tg.w; st.err = bot.live && !trade ? "keys" : null;
  st.hist = [...(st.hist || []), [tg.t, +(st.eq || 1).toFixed(6)]].slice(-HIST);
  const top = Object.entries(tg.w).filter(([, v]) => Math.abs(v) > 0.005).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const desc = top.length ? top.slice(0, 6).map(([k, v]) => `${k.replace("/USDT", "")} ${v > 0 ? "Long" : "Short"} ${(Math.abs(v) * 100).toFixed(0)} %`).join(", ") + (top.length > 6 ? ` і ще ${top.length - 6}` : "") : "тренду немає — у USDT";
  const m = `${trade ? `Перебудова: ордерів ${orders.length}` : "Розрахунок (без ордерів)"} · модель ${pc((st.eq || 1) - 1)} · ${desc}${tg.sg === 1 ? " · стейблкоїни прибувають — без Short" : ""}`;
  evAdd(st, now, m);
  return { state: st, text: `Okavo — портфельний тренд. ${m}` };
}
