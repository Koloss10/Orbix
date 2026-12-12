// Ручні команди для серверного бота (кнопки на картці): закрити угоду за ринком, скасувати угоду,
// пауза до кінця угоди і відновлення входів. Команди приходять із таблиці public.bot_commands.
// Чиста логіка без мережі й бази (тестується в Node: tests/mirror.test.mjs, розділ «Ручні команди»).
//
// Команди застосовуються до збереженого стану бота ДО прогону рушія, а дії для біржі стають у чергу
// state.pend. Отже діє той самий порядок, що й для сигналів: спершу стан зберігається з перевіркою
// версії (CAS), лише потім щось іде на біржу. Повтор не дублює дію: fl.cmd — номер останньої
// застосованої команди, а ордер закриття має незмінний ідентифікатор.
//
//   close      — модель без біржі: угода закривається одразу за поточною ціною;
//                з біржею: у чергу йде дія mclose (зняти ордери бота й закрити позицію reduceOnly),
//                модель закривається після виконання — за ціною закриття на біржі (handleBot).
//   cancel     — бот «забуває» угоду: модель закриває її за поточною ціною (позначка cx),
//                на Bybit знімаються лише лімітні ордери бота (дія mcancel), позиція лишається на біржі.
//   stop_after — нові угоди не відкриваються (fl.sa), поточна доводиться до кінця.
//   resume     — знову дозволити нові угоди.
//   resync     — «Перезапустити угоду» після помилки: скинути помилку біржі й розбіжність; на Bybit з
//                відкритою угодою — fl.rs: сервер поверне відсутні лімітні ордери бота (restore) і оновить захист.
//   add        — «Докупити зараз» на amount USDT маржі: модель без біржі докуповує одразу за поточною ціною;
//                з біржею: у чергу йде ринкова дія madd, модель докуповує після виконання — за фактичною ціною й
//                кількістю на біржі (handleBot). Драбина лімітних докупівель не зсувається (рівні — від ціни входу),
//                тож переставляти її не треба; захист (TP/SL) біржі оновлює звірка від нової середньої.
//   adopt      — «Підхопити позицію з біржі» (v57, лише Bybit Demo, бот без угоди): fl.adopt; index.ts читає позицію пари на біржі,
//                модель приймає її як вхід (кількість і середня ціна біржі), далі — драбина й захист, як після звичайного входу.
//   go         — «Почати угоду зараз» (v53): fl.go = напрям (1 / −1; для Long/Short — напрям бота); рушій відкриває угоду
//                на найближчій закритій свічці без сигналу входу (ліміти ризику діють), далі — як звичайна угода.
import { tfMs } from "./engine.js";
import { addModel, linkId } from "./mirror.js";

export const CMD_KINDS = ["close", "cancel", "stop_after", "resume", "resync", "add", "go", "adopt"];
/* найбільша сума однієї ручної докупівлі (маржа, USDT) — як обмеження в базі */
export const ADD_MAX = 1e6;
/* команда, що чекає довше, вже неактуальна (бот вимкнули, сервер не працював тощо) */
export const CMD_TTL = 30 * 60e3;

const f2 = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(2);
/* угода моделі, до якої належить дія: час першого виконання (як tidOf у mirror.js) */
export const dealId = (pos) => (pos ? (pos.f && pos.f[0] && pos.f[0].t) || pos.first || 1 : null);

/* закрити позицію моделі за ціною px у момент t: той самий розрахунок, що й вихід рушія (тейкер) */
export function closeModel(b, g, { px, t, tag }) {
  const p = b.pos, d = p.d || g.d, ft = g.ftk != null ? g.ftk : g.fee, v = p.q * px;
  const pnl = p.real + d * (v - p.cost) - ft * v, W = tfMs(g.tf || 1), i = Math.floor(t / W);
  const tr = [...(b.tr || []), { i, ts: t, pnl, n: p.n, ...(p.d ? { d: p.d } : {}), liq: false, sl: false, [tag]: 1, fd: p.fd, f: p.f.concat({ t, p: px, k: "x" }) }];
  return { ...b, pos: null, tr, cum: (b.cum || 0) + pnl, cd: i + (g.cd || 0) + 1 };
}
/* дані сітки на біржі після кінця угоди не потрібні */
const DEAL_FL = ["lb", "e0", "ex", "rg", "rs", "lt", "mc", "xc", "tid", "had", "mis"];
export const clearDeal = (fl) => { for (const k of DEAL_FL) delete fl[k]; };

/**
 * @param cmds    нові команди бота [{ id, kind, created_at }] у порядку надходження
 * @param state   збережений стан бота (bot_state.state) або null
 * @param price   поточна ціна (остання свічка, зокрема незакрита)
 * @param mirror  чи торгує бот на демо-біржі; native — Bybit (лімітні ордери стоять на біржі)
 * @param addCap  стеля вартості позиції для «Докупити зараз» (USDT, з плечем; risk.js addCap); 0 — без обмеження
 * @returns { state, results: [{ id, kind, status: "done"|"skipped", text }], notes: [{ kind, text }] — для журналу й Telegram }
 */
export function applyCommands({ cmds, state, g, botId, mirror, native, price, now, addCap = 0 }) {
  const st = state ? JSON.parse(JSON.stringify(state)) : null;
  const results = [], notes = [];
  if (!Array.isArray(cmds) || !cmds.length) return { state: st, results, notes };
  const fl = st ? (st.fl = { ...(st.fl || {}) }) : null;
  const res = (c, status, text) => { results.push({ id: c.id, kind: c.kind, status, text }); if (status === "done") notes.push({ kind: c.kind, text }); };
  for (const c of [...cmds].sort((a, b) => a.id - b.id)) {
    if (fl && +fl.cmd >= +c.id) { results.push({ id: c.id, kind: c.kind, status: "done", text: "виконано" }); continue; } // уже застосовано попереднім запуском (стан збережено, позначку ще не поставлено)
    if (!CMD_KINDS.includes(c.kind)) { res(c, "skipped", "невідома команда"); continue; }
    if (now - Date.parse(c.created_at) > CMD_TTL) { res(c, "skipped", "команда застаріла (понад 30 хв) — натисніть ще раз"); continue; }
    if (!st) { res(c, "skipped", "сервер ще не обробляв цього бота — спробуйте за кілька хвилин"); continue; }
    if ((c.kind === "close" || c.kind === "cancel" || c.kind === "add") && st.b && st.b.pos && !(price > 0)) break; // немає ціни — ця й наступні команди чекають наступного запуску (порядок зберігається)
    fl.cmd = c.id;
    if (c.kind === "stop_after") { fl.sa = 1; res(c, "done", "Пауза до кінця угоди: нових угод бот не відкриватиме, поточну доведе до кінця"); continue; }
    if (c.kind === "resume") { const was = !!fl.sa; delete fl.sa; if (fl.sad) { delete fl.sad; fl.dok = now; } res(c, "done", was ? "Нові угоди знову дозволено" : "Нові угоди вже дозволено"); continue; }
    if (c.kind === "resync") {
      const p0 = st.b && st.b.pos, had = !!(st.xe || (fl.mis && fl.mis.on));
      delete st.xe; delete fl.mis;
      if (p0 && mirror && native) fl.rs = 1;
      res(c, "done", p0 && mirror && native ? "Перезапуск угоди: сервер перевірить біржу, поставить відсутні ордери бота й оновить захист"
        : had ? "Помилку скинуто" + (p0 ? ", угоду веде сервер" : "") : "Помилок не було — нічого скидати");
      continue;
    }
    if (c.kind === "adopt") {
      if (!mirror || !native) { res(c, "skipped", "підхопити позицію можна лише для бота на Bybit Demo"); continue; }
      if (st.b && (st.b.pos || st.b.po || st.b.gs)) { res(c, "skipped", "у бота вже є угода"); continue; }
      fl.adopt = 1;
      res(c, "done", "Сервер перевірить позицію на біржі й візьме її під керування (сітка, TP, SL бота)");
      continue;
    }
    if (c.kind === "go") {
      if (st.b && (st.b.pos || st.b.po || st.b.gs)) { res(c, "skipped", "угода вже відкрита"); continue; }
      const d = g.d ? g.d : +c.amount < 0 ? -1 : 1;
      fl.go = d; delete fl.sa;
      res(c, "done", `Угоду ${d > 0 ? "Long" : "Short"} буде відкрито на найближчій закритій свічці, без сигналу входу`);
      continue;
    }
    const b = st.b || {}, p = b.pos;
    if (!p) { res(c, "skipped", "відкритої угоди немає"); continue; }
    const pend = Array.isArray(st.pend) ? st.pend : [], tid = dealId(p);
    if (c.kind === "add") {
      const L = g.lev || 1, n = +c.amount, N = n * L;
      if (!(n > 0 && n <= ADD_MAX)) { res(c, "skipped", "сума докупівлі некоректна"); continue; }
      if (p.t1) { res(c, "skipped", "після першої фіксації TP бот не докуповує"); continue; }
      if (pend.some((a) => (a.kind === "mclose" || a.kind === "mcancel") && a.tid === tid)) { res(c, "skipped", "ця угода вже закривається"); continue; }
      if (addCap > 0 && p.cost + N > addCap + 1e-9) { res(c, "skipped", `перевищить ліміт ризику: позиція не може бути більшою за ${Math.round(addCap)} USDT`); continue; }
      if (mirror) {
        st.pend = [...pend, { id: linkId(botId, now, "u"), kind: "madd", t: now, tid, notional: N, price, tries: 0 }];
        res(c, "done", `Докупівлю на ${n} USDT${L > 1 ? ` (з плечем ${N} USDT)` : ""} надіслано на ${native ? "Bybit Demo" : "Binance Testnet"} — ринковий ордер`);
        continue;
      }
      st.b = addModel(b, g, { px: price, q: N / price, t: now });
      res(c, "done", `Докуплено вручну на ${n} USDT за ${price}`);
      continue;
    }
    if (pend.some((a) => (a.kind === "mclose" || a.kind === "mcancel") && a.tid === tid)) { res(c, "skipped", "ця угода вже закривається"); continue; }
    // докупівлі й часткові фіксації цієї угоди, що чекали в черзі, більше не потрібні
    const keep = pend.filter((a) => a.kind !== "dca" && a.kind !== "part" && a.kind !== "bz");
    if (c.kind === "close" && mirror) {
      st.pend = [...keep, { id: linkId(botId, now, "m"), kind: "mclose", t: now, tid, price, tries: 0 }];
      fl.mc = tid;
      res(c, "done", `Закриття угоди за ринком надіслано на ${native ? "Bybit Demo" : "Binance Testnet"}`);
      continue;
    }
    const tag = c.kind === "close" ? "man" : "cx";
    st.b = closeModel(b, g, { px: price, t: now, tag });
    st.equity = st.b.cum;
    const l = st.b.tr[st.b.tr.length - 1];
    clearDeal(fl);
    st.pend = mirror && native ? [...keep, { id: linkId(botId, now, "n"), kind: "mcancel", t: now, tid, tries: 0 }] : keep;
    res(c, "done", c.kind === "close"
      ? `Угоду закрито вручну за ринком за ${price}, PnL ${f2(l.pnl)} USDT`
      : `Угоду скасовано: бот більше її не веде (оцінка за ціною ${price}: ${f2(l.pnl)} USDT)${mirror ? ". Позиція лишилась на біржі — закрийте її вручну" + (native ? ", лімітні ордери бота знімаються" : "") : ""}`);
  }
  return { state: st, results, notes };
}
