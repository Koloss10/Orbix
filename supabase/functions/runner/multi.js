// Один бот на кілька пар (config._ps): поки угоди немає, бот чекає сигнал на всіх парах списку; де сигнал з'явився
// першим (за однакового часу — вища у списку пара), там відкриває угоду й веде лише її до закриття. Одна угода за раз.
// Чиста логіка без бази (ринок і перевірка пари — функції ззовні); тести: tests/multi.test.mjs. Викликається в runner/index.ts.
//
// Стан: state.pr — пара поточної (або останньої) угоди, state.prx = 1 — цю угоду бот веде й на біржі (пара зайнята для інших ботів,
// mirror.js owners). Закриті угоди отримують позначку tr[].pr. Боти з однією парою цього модуля не торкаються.
// Час (lt), пауза після угоди (cd), ліміт угод (nd) і PnL (cum) — спільні для всіх пар бота.
import { entry, gridOn, setMx, pairOf, tfMs } from "./engine.js";
import { processBot } from "./core.js";

export const MULTI_MAX = 20;
/* скільки пар завантажувати одночасно: щоб не впертися в ліміт запитів біржі */
const LOAD_PAR = 5;
export const PAIR_RE = /^[A-Z0-9]{2,20}\/USDT$/;
/* прапорці, що стосуються попередньої угоди (іншого символу): нова пара починає без них */
const DEAL_FL = ["mis", "had", "xc", "tid", "nots", "lb", "e0", "ex", "tpl", "rg", "zg", "rs", "lt", "po", "mc"];

/* пари бота: основна (config.pair) і решта списку; грід-бот завжди на одній */
export function pairsOf(cfg) {
  const c = cfg || {}, extra = Array.isArray(c._ps) && !gridOn(c) ? c._ps : [];
  return [...new Set([c.pair, ...extra])].filter((p) => typeof p === "string" && PAIR_RE.test(p)).slice(0, MULTI_MAX);
}
export const inDeal = (st) => !!(st && st.b && (st.b.pos || st.b.po));
/* біржа ще не завершила попередню угоду: дії в черзі, позиція чи ордер входу лишились, закриття ще не записано */
const exBusy = (st) => !!(st && (st.prx || st.pr == null) && ((Array.isArray(st.pend) && st.pend.length) || (st.xs && st.xs.amt) || (st.xr && st.xr.due) || (st.fl && (st.fl.po || st.fl.mc))));
/* чи тримає бот свою пару: угода в моделі або незавершені справи на біржі (live — бот торгує на біржі) */
export const holds = (st, live = true) => inDeal(st) || (live && exBusy(st));
export const dealPair = (cfg, st) => (st && st.pr) || (cfg && cfg.pair);
/* бот на кілька пар; також бот, якого повернули до однієї пари, поки він ще веде угоду на іншій */
export const isMulti = (cfg, st) => pairsOf(cfg).length > 1 || !!(st && st.pr && st.pr !== cfg.pair && holds(st));

/* стан без слідів попередньої угоди на біржі — перед входом на новій парі */
export function freshDeal(st, now) {
  const fl = { ...(st && st.fl) };
  for (const k of DEAL_FL) delete fl[k];
  const s = { ...st, pend: [], fl };
  delete s.xs;
  if (s.xr) s.xr = { ...s.xr, at: Math.max(+s.xr.at || 0, now) }; // закриття цього символу до входу — не наші
  return s;
}

/* час закриття останньої свічки таймфрейму (тиждень біржі — з понеділка) */
const lastClose = (tf, now) => { const W = tfMs(tf || 1), o = tf == 168 ? 4 * 864e5 : 0; return Math.floor((now - o) / W) * W + o; };

async function loadAll(pairs, load) {
  const M = new Map(), miss = [];
  for (let i = 0; i < pairs.length; i += LOAD_PAR) {
    const part = pairs.slice(i, i + LOAD_PAR), res = await Promise.allSettled(part.map((p) => load(p)));
    res.forEach((r, k) => { if (r.status === "fulfilled" && r.value?.candles?.length) M.set(part[k], r.value); else miss.push(part[k]); });
  }
  return { M, miss };
}

/* входи всіх пар після lt у порядку часу, за однакового часу — у порядку списку; go — «Почати угоду зараз» */
function signals({ g, pairs, M, lt, now, act, go }) {
  const W = tfMs(g.tf || 1), L = [];
  pairs.forEach((pair, n) => {
    const m = M.get(pair);
    if (!m) return;
    const A = m.candles.filter((c) => c.t + W <= now), gp = { ...g, pair };
    if (!A.length || A[A.length - 1].t + W <= lt) return;
    setMx(pairOf(pair), m.funding ?? null, m.oi ?? null);
    const e = entry(A, gp);
    let first = true;
    A.forEach((c, i) => {
      const ct = c.t + W;
      if (ct <= lt || !act(ct)) return;
      if (e[i] || (go && first)) L.push({ ct, n, pair, i: Math.floor(c.t / W) });
      first = false;
    });
  });
  return L.sort((a, b) => a.ct - b.ct || a.n - b.n);
}

/**
 * Прогін бота на кілька пар. Повертає те саме, що processBot, і pair — пара, до якої належать стан і події,
 * opened — цим запуском відкрито угоду на pair, miss — пари без свічок, busy — пари, пропущені через free().
 * @param load  async (pair) → { candles, funding, oi, src }
 * @param free  async (pair) → true, якщо на парі можна відкрити угоду (немає іншого бота чи позиції на рахунку)
 * @param live  бот торгує на біржі; scan — false: нових угод зараз не шукати (адресний запуск за кнопкою)
 * За один запуск бот веде одну пару: якщо угоду закрито, нову він шукає з наступної свічки.
 */
export async function processMulti({ g, pairs, state, load, free = async () => true, live = false, scan = true, entryOk = true, spans = null, now = Date.now() }) {
  const pr0 = dealPair(g, state), b0 = state?.b || { pos: null, tr: [], cd: 0, cum: 0, nd: 0 };
  // закриті угоди без позначки належать парі останньої угоди
  const tag = (b, p) => ({ ...b, tr: (b.tr || []).map((t) => (t.pr ? t : { ...t, pr: p })) });
  const keep = (s, p) => ({ ...s, b: tag(s.b, p), ...(p ? { pr: p } : {}), ...(state?.xr ? { xr: state.xr } : {}) });
  const idle = (lt, x = {}) => ({ state: { ...keep({ b: b0, pk: state?.pk ?? 0, dd: state?.dd ?? 0, lt, equity: b0.cum || 0 }, pr0) }, events: [], skipped: 0, goUsed: 0, pair: pr0, opened: false, miss: [], busy: [], ...x });

  if (inDeal(state)) {
    const m = await load(pr0), r = processBot({ g: { ...g, pair: pr0 }, state, candles: m.candles, funding: m.funding, oi: m.oi, now, spans, entryOk: false });
    const s = keep(r.state, pr0);
    // угоду закрито: решту вже закритих свічок не переглядати — біржа має спершу завершити цю пару
    return { ...idle(0), ...r, skipped: 0, state: inDeal(s) ? s : { ...s, lt: Math.max(s.lt, lastClose(g.tf, now)) } };
  }
  if (holds(state, live)) return idle(Math.max(state.lt || 0, lastClose(g.tf, now)));
  const end = lastClose(g.tf, now), lt = Number.isFinite(state?.lt) ? state.lt : null;
  if (lt == null) return idle(end); // новий бот починає з поточного моменту
  if (!scan || lt >= end) return idle(lt);

  const { M, miss } = await loadAll(pairs, load);
  if (!M.size) throw new Error("немає свічок жодної пари бота — повторю наступного запуску");
  const act = (t) => !Array.isArray(spans) || !spans.length || spans.some(([a, z]) => t > a && (z == null || t <= z));
  const go = +state.fl?.go || 0, L = signals({ g, pairs, M, lt, now, act, go }), W = tfMs(g.tf || 1), busy = [];
  if (!entryOk) return idle(end, { skipped: L.length, miss });
  const stopped = (g.maxd > 0 && (b0.nd ?? (b0.tr || []).length) >= g.maxd) || (g.sls && b0.hs) || b0.wp;
  for (const x of stopped ? [] : L) {
    if (x.i < (b0.cd || 0) || busy.includes(x.pair)) continue;
    if (!(await free(x.pair))) { busy.push(x.pair); continue; }
    const m = M.get(x.pair), gp = { ...g, pair: x.pair }, base = { candles: m.candles, funding: m.funding, oi: m.oi, spans, g: gp };
    const a = processBot({ ...base, state: { ...state, b: tag(b0, pr0), lt: x.ct - W }, now: x.ct });
    if (!inDeal(a.state)) continue;
    const r = processBot({ ...base, state: a.state, now, entryOk: false }), s = keep(r.state, x.pair);
    return { ...idle(0), ...r, events: [...a.events, ...r.events], skipped: 0, goUsed: a.goUsed, pair: x.pair, opened: true, miss, busy, state: { ...s, lt: Math.max(s.lt, inDeal(s) ? 0 : end) } };
  }
  return idle(end, { miss, busy });
}
