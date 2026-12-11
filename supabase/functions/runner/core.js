// Ядро серверного запуску бота: чиста функція без мережі й бази (тестується в Node: tests/runner-core.test.mjs).
// Відновлює стан бота, проганяє закриті свічки після останньої обробленої (lt) і повертає новий стан і події.
import { DEF, entry, gridOn, mkBot, normG, ocAt, pairOf, setMx, tfMs, volF } from "./engine.js";

/* інтервали бірж для таймфреймів бота (години → рядок API) */
export const INTERVAL = { [1 / 12]: "5m", 0.25: "15m", 1: "1h", 4: "4h", 12: "12h", 24: "1d", 168: "1w" };

/* налаштування бота з конфігу хмари (службові поля _t0, _sp, _tn, _srv, _ex прибираються) */
export function botConfig(config) {
  const g = {};
  for (const [k, v] of Object.entries(config || {})) if (!k.startsWith("_")) g[k] = v;
  return normG({ ...DEF, ...g });
}

export function restoreBot(g, state, funding = null, filters = null) {
  const b = mkBot(g, funding, filters);
  // глибока копія: обробка не змінює переданий стан
  const s = state && state.b ? JSON.parse(JSON.stringify(state.b)) : null;
  if (s) { b.pos = s.pos ?? null; b.tr = Array.isArray(s.tr) ? s.tr : []; b.cd = s.cd ?? 0; b.cum = s.cum ?? 0; b.nd = s.nd ?? b.tr.length; b.hs = s.hs ? 1 : 0; b.wp = s.wp ? 1 : 0; b.po = s.po && s.po.px > 0 ? s.po : null; if (gridOn(g)) { b.gs = s.gs || null; b.lc = s.lc || 0; b.at = s.at || 0; b.pc = s.pc || 0; b.an = s.an || 0; } } // стан без лічильника (до оновлення): рахуємо наявні угоди
  return b;
}

/**
 * @param g        налаштування бота (botConfig)
 * @param state    збережений стан {b:{pos,tr,cd,cum,nd}, pk, dd, lt} або null для нового бота (nd — закритих угод, для g.maxd)
 * @param candles  свічки таймфрейму бота в порядку зростання {t,o,h,l,c,v,ml?,mh?} (t — час відкриття, мс)
 * @param now      поточний час, мс (обробляються лише закриті свічки)
 * @param spans    інтервали роботи бота [[від, до|null], …] (config._sp): свічки, що закрилися під час паузи,
 *                 пропускаються — як і в браузері, після зняття з паузи нічого не «дограється» заднім числом
 * @param entryOk  false — нових угод не відкривати (ліміт ризику, runner/risk.js): сигнал входу пропускається й рахується
 *                 в skipped, а позиція, що вже є, обробляється як завжди (докупівлі, TP, SL, трейлінг)
 * Новий бот починає з поточного моменту: історія не «програється» заднім числом.
 */
export function processBot({ g, state, candles, funding = null, oi = null, filters = null, now = Date.now(), keepTrades = 200, spans = null, entryOk = true }) {
  const act = (t) => !Array.isArray(spans) || !spans.length || spans.some(([a, b]) => t > a && (b == null || t <= b));
  if (g.pair) setMx(pairOf(g.pair), funding, oi); // гнучкі умови «Фандинг» і «Відкритий інтерес» беруть дані пари звідси
  const W = tfMs(g.tf || 1), A = candles.filter((c) => c.t + W <= now);
  const b = restoreBot(g, state, funding, filters);
  let lt = state && Number.isFinite(state.lt) ? state.lt : (A.length ? A[A.length - 1].t + W : now);
  let pk = state?.pk ?? 0, dd = state?.dd ?? 0;
  const events = [], e = A.length ? entry(A, g) : [], VF = +g.vs && A.length ? volF(A) : null; // VF — розмір угоди від волатильності
  if (gridOn(g) && +g.qa > 0 && !b.an) for (const c of A) if (c.t + W <= lt) b.gatr(c); // крок сітки за ATR: прогріти ATR на історії до першого старту
  let skipped = 0, gx = 0; // gx — обертів комірок гріда за цей запуск
  let go = state && state.fl && state.fl.go ? +state.fl.go : 0, goUsed = 0; // «Почати угоду зараз»: перша нова свічка без позиції — вхід без сигналу
  for (let i = 0; i < A.length; i++) {
    const c = A[i], ct = c.t + W;
    if (ct <= lt) continue;
    lt = ct;
    if (!act(ct)) continue;
    const n0 = b.tr.length, p0 = b.pos, o0 = p0 ? p0.n : 0, c0 = p0 ? p0.cost : 0, q0 = p0 ? p0.q : 0, h0 = p0 ? !!p0.t1 : false, z0 = p0 ? p0.nbz || 0 : 0, k0 = p0 && p0.t1 ? p0.tk || 0 : 0; // p0 — той самий об'єкт, що змінює step: значення до свічки — копіями
    let en = e[i];
    const goNow = go && !p0 && !b.po && !gridOn(g) && entryOk;
    if (goNow) en = g.d ? true : go;
    if (VF) b.vf = VF[i];
    if (en && !p0 && !entryOk) { en = false; skipped++; } // ліміт ризику: нову угоду не відкривати
    if (gridOn(g)) { // грід-бот: старт / кінець сітки — події для біржі; оберти комірок — лише в моделі (біржа веде свої ордери)
      const gs0 = b.gs ? b.gs.t0 : 0;
      if (!b.gs && !entryOk) { b.gatr(c); skipped++; continue; } // ліміт ризику: нову сітку не запускати (ATR — далі)
      b.step(Math.floor(c.t / W), c, !!en);
      for (const l of b.tr.slice(n0)) if (l.sl || l.liq || l.rg) events.push({ kind: "gend", why: l.liq ? "liq" : l.rg ? "rg" : "sl", pnl: l.pnl, price: l.f[l.f.length - 1].p, lt: gs0, t: ct });
      const gs = b.gs;
      if (gs0 && (!gs || gs.t0 !== gs0) && !b.tr.slice(n0).some((l) => l.sl || l.liq || l.rg)) events.push({ kind: "gend", why: "rs", pnl: 0, price: c.c, lt: gs0, t: ct });
      if (gs && gs.t0 !== gs0) events.push({ kind: "gstart", lt: gs.t0, t: ct, price: gs.p0, L: gs.L, q: gs.q, K: gs.K, d: g.d || 0, notional: g.base * (g.lev || 1) });
      gx += b.tr.slice(n0).filter((l) => !l.sl && !l.liq && !l.rg).length;
      const v = b.eqv(c); pk = Math.max(pk, v); dd = Math.min(dd, v - pk);
      continue;
    }
    const po0 = b.po ? b.po.t : 0;
    b.step(Math.floor(c.t / W), c, en, undefined, e.x && e.x[i], ocAt(e, i), e.s && e.s[i]);
    if (goNow && (b.pos || b.po)) { go = 0; goUsed = 1; } // угоду відкрито (або виставлено лімітний вхід)
    // вхід з відступом (g.eo): новий лімітний ордер входу — на біржу; знятий без виконання — зняти й на біржі
    if (b.po && b.po.t !== po0) events.push({ kind: "po", price: b.po.px, notional: g.base * (g.lev || 1) * (b.po.bf || 1), lt: b.po.t, t: ct, ...(g.d ? {} : { d: b.po.d }) });
    if (b.pox) { events.push({ kind: "pox", lt: b.pox, t: ct }); b.pox = 0; }
    const v = b.eqv(c); pk = Math.max(pk, v); dd = Math.min(dd, v - pk);
    const p = b.pos, nd = g.d ? {} : { d: (p || p0)?.d || 1 }; // нейтральний бот: напрям угоди в кожній події
    if (b.tr.length > n0) { const l = b.tr[b.tr.length - 1]; events.push({ kind: l.liq ? "liq" : l.sl ? "sl" : "close", pnl: l.pnl, price: l.f[l.f.length - 1].p, t: ct, ...(l.xs ? { xs: 1 } : {}), ...(l.ss ? { ss: 1 } : {}), ...nd }); }
    else if (!p0 && p) events.push({ kind: "open", notional: p.cost, price: p.f[0].lo ? p.f[0].p : c.c, t: ct, ...(p.f[0].lo ? { lt: p.f[0].lo } : {}), ...(p.bf && p.bf !== 1 ? { bf: p.bf } : {}) , ...nd }); // lt — вхід лімітом з відступом (id ордера) // bf — множник реінвесту (драбина на біржі)
    else if (p0 && p && p.n > o0) events.push({ kind: "dca", notional: p.cost - c0, price: p.last, n: p.n, t: ct , ...nd });
    // закриття в беззбиток (g.bz): модель закрила останні ордери — ту саму частку закрити й на біржі
    else if (p0 && p && (p.nbz || 0) > z0 && q0 > 0) events.push({ kind: "bz", share: 1 - p.q / q0, price: p.f[p.f.length - 1].p, n: p.n, t: ct, ...nd });
    // часткова фіксація TP (g.s1): модель зменшила позицію — цю частку треба закрити й на біржі
    // ks — номери тейків, узятих на цій свічці (лімітні тейки на біржі, mirror.js tpSync): s1 — [1], tps — індекси рівнів
    else if (p0 && p && p.t1 && q0 > 0 && p.q < q0 * (1 - 1e-9)) {
      const ks = Array.isArray(g.tps) && g.tps.length > 1 ? Array.from({ length: Math.max(0, (p.tk || 0) - k0) }, (_, i) => k0 + i) : [1];
      events.push({ kind: "part", share: 1 - p.q / q0, price: p.f[p.f.length - 1].p, t: ct, ks, ...nd });
    }
  }
  const tr = b.tr.slice(-keepTrades);
  return { state: { b: { pos: b.pos, tr, cd: b.cd, cum: b.cum, nd: b.nd, ...(b.hs ? { hs: 1 } : {}), ...(b.wp ? { wp: 1 } : {}), ...(b.po ? { po: b.po } : {}), ...(gridOn(g) ? { gs: b.gs, lc: b.lc, at: b.at, pc: b.pc, an: b.an, gn: (state?.b?.gn || 0) + gx } : {}) }, pk, dd, lt, equity: A.length ? b.eqv(A[A.length - 1]) : b.cum }, events, skipped, goUsed };
}

/* текст події для журналу й Telegram */
export function eventText(ev, g) {
  const pair = g.pair + ((ev.d || g.d) < 0 ? " Short" : " Long");
  const f = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(2);
  if (ev.kind === "open") return `Orbix (сервер): ${pair} — відкрито позицію по ${ev.price}`;
  if (ev.kind === "gstart") return `Orbix (сервер): ${g.pair} — грід запущено від ${ev.price}: ${ev.L.length - 1} комірок, ${ev.L[0]} … ${ev.L[ev.L.length - 1]}`;
  if (ev.kind === "gend") return `Orbix (сервер): ${g.pair} — ${ev.why === "sl" ? "грід закрито стопом за діапазоном" : ev.why === "liq" ? "грід ліквідовано" : ev.why === "rg" ? "режим ринку змінився — грід закрито" : "ціна вийшла з діапазону — сітку перезапущено"}${ev.why !== "rs" ? `, результат ${ev.pnl >= 0 ? "+" : "−"}${Math.abs(ev.pnl).toFixed(2)} USDT` : ""}`;
  if (ev.kind === "po") return `Orbix (сервер): ${pair} — сигнал входу: лімітний ордер по ${ev.price}`;
  if (ev.kind === "pox") return `Orbix (сервер): ${pair} — лімітний вхід знято: ціна не дійшла`;
  if (ev.kind === "dca") return `Orbix (сервер): ${pair} — докупівля №${ev.n} по ${ev.price}`;
  if (ev.kind === "bz") return `Orbix (сервер): ${pair} — закриття в беззбиток: закрито ${Math.round(ev.share * 100)} % позиції за ${ev.price}, лишилось ордерів: ${ev.n}`;
  if (ev.kind === "part") return `Orbix (сервер): ${pair} — часткова фіксація TP: закрито ${Math.round(ev.share * 100)} % позиції по ${ev.price}`;
  if (ev.kind === "close") return `Orbix (сервер): ${pair} — угоду закрито${ev.xs ? " за сигналом виходу по " + ev.price : ev.ss ? " за стоп-сигналом по " + ev.price : ""}, PnL ${f(ev.pnl)} USDT`;
  return `Orbix (сервер): ${pair} — ${ev.kind === "liq" ? "ліквідація" : "Stop-Loss"}, PnL ${f(ev.pnl)} USDT`;
}
