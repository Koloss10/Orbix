// Щотижневий звіт у Telegram (v62): раз на тиждень (понеділок, перший запуск розкладу після 07:00 UTC — 09:00/10:00 за Києвом)
// runner збирає по кожному користувачу результат серверних ботів за 7 днів, комісії й ботів, що відстають від бектесту.
// Чиста функція (тести: tests/watch.test.mjs).
import { bxLive, driftOf, feeStat } from "./engine.js";
import { pairsOf } from "./multi.js";

const D = 864e5;
export const reportDue = (t) => { const d = new Date(t); return d.getUTCDay() === 1 && d.getUTCHours() === 7 && d.getUTCMinutes() < 5; };
const f2 = (v) => (v > 0 ? "+" : "") + v.toFixed(2);

/* бот на кілька пар: основна пара й кількість решти */
const nameOf = (b) => { const n = pairsOf({ ...b.cfg, pair: b.g.pair }).length; return n > 1 ? `${b.g.pair} +${n - 1}` : b.g.pair; };

/* bots — [{ g, cfg, state }] серверні боти користувача, pt — рядок pt_bots або null */
export function weekReport({ bots, pt = null, now }) {
  const from = now - 7 * D, rows = [], lag = [];
  let pnl = 0, n = 0, fee = 0;
  for (const b of bots) {
    const T = (b.state?.b?.tr || []).filter((t) => t && t.ts >= from), p = T.reduce((a, t) => a + (+t.pnl || 0), 0);
    const k = feeStat(T);
    pnl += p; n += T.length; fee += k ? k.fee : 0;
    if (T.length || b.state?.b?.pos) rows.push({ pair: nameOf(b), p, n: T.length, open: !!b.state?.b?.pos });
    const bx = bxLive({ ...b.g, _bx: b.cfg?._bx });
    const dr = bx ? driftOf(bx, b.state?.b?.tr, Math.max(+b.cfg?._t0 || 0, +bx.at || 0), now) : null;
    if (dr?.st === "warn") lag.push(`${nameOf(b)}: ${dr.why}`);
  }
  if (!bots.length && !pt) return null;
  const L = [`Okavo — тиждень ${new Date(from).toLocaleDateString("uk-UA")}–${new Date(now).toLocaleDateString("uk-UA")}`];
  if (bots.length) {
    L.push(`Серверні боти: ${bots.length}, угод за тиждень: ${n}, результат ${f2(pnl)} USDT${fee > 0 ? `, з них комісії ${fee.toFixed(2)} USDT` : ""}.`);
    for (const r of rows.sort((a, b) => b.p - a.p).slice(0, 8)) L.push(`• ${r.pair}: ${f2(r.p)} USDT, угод ${r.n}${r.open ? ", угода відкрита" : ""}`);
  }
  if (lag.length) { L.push("Відстають від бектесту:"); for (const x of lag.slice(0, 5)) L.push(`• ${x}`); L.push("Варто перевірити їх у Pilot (головна → «Що потребує уваги»)."); }
  if (pt) {
    const h = pt.state?.hist || [], a = h.filter(([t]) => t >= from - D), e0 = a.length ? a[0][1] : null, e1 = h.length ? h[h.length - 1][1] : null;
    L.push(`Портфельний тренд (${pt.status === "running" ? (pt.live ? "ордери на Bybit Demo" : "лише розрахунок") : "пауза"}): ${e0 && e1 ? `модель за тиждень ${f2((e1 / e0 - 1) * 100)} %` : "даних за тиждень ще немає"}.`);
  }
  return L.join("\n");
}
