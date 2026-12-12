// Сторож розриву «бектест / наживо» і пробний запуск серверного бота (v62). Чиста логіка без бази й мережі
// (тести: tests/watch.test.mjs); викликається в runner/index.ts до прогону рушія, зміни йдуть у стан бота і зберігаються разом з ним (CAS).
//
// Очікування (config._bx) ставить Pilot під час створення бота: PnL за день, вінрейт, угод за тиждень з перевірки поза підбором.
// Раз на добу driftOf (рушій) порівнює їх з угодами наживо (вікно 21 день, не раніше 14 днів роботи):
// - warn → запис у журнал і сповіщення (не частіше ніж раз на 7 днів) і, якщо config._ap !== false, «пауза до кінця угоди» (fl.sa, fl.sad);
// - користувач натиснув «Відновити нові угоди» після такої паузи (fl.dok) — 14 днів без повторної автопаузи.
// Пробний запуск (config._tr — кінець пробного періоду): до кінця періоду, поки модель у угоді або якщо бот відстає від бектесту —
// угоди лише в моделі, без ордерів на біржі; потім fl.trd = 1 і ордери вмикаються (один раз, назавжди для цього бота).
import { bxLive, driftOf } from "./engine.js";

const D = 864e5, REWARN = 7 * D, OKQUIET = 14 * D;

export function watch({ g, cfg = {}, state, now, want }) {
  const st = { ...(state || {}) }, fl = { ...(st.fl || {}) }, notes = [];
  const bx = bxLive({ ...g, _bx: cfg._bx });
  const dr = bx ? driftOf(bx, st.b?.tr, Math.max(+cfg._t0 || 0, +bx.at || 0), now) : { st: "na" };
  const day = Math.floor(now / D);
  if (bx && fl.dc !== day) {
    fl.dc = day;
    if (dr.st === "warn" && !(fl.dok && now - fl.dok < OKQUIET) && !(fl.dw && now - fl.dw < REWARN)) {
      fl.dw = now;
      const pause = cfg._ap !== false && !fl.sa;
      if (pause) { fl.sa = 1; fl.sad = 1; }
      notes.push({ level: "warn", cat: "other", text: `Бот відстає від бектесту: ${dr.why}.${pause ? " Нові угоди призупинено (поточну угоду бот доведе до кінця). Перевірте бота в Pilot або натисніть «⋯» → «Відновити нові угоди»." : " Перевірте бота в Pilot."}` });
    }
    if (dr.st === "ok" && fl.dw) delete fl.dw;
  }
  let trial = false;
  const tr = +cfg._tr || 0;
  if (want && tr && !fl.trd) {
    if (now < tr || st.b?.pos) trial = true;
    else if (dr.st === "warn") {
      trial = true;
      if (!fl.trw) { fl.trw = now; notes.push({ level: "warn", cat: "other", text: `Пробний період завершено, але бот відстає від бектесту (${dr.why}) — ордери на біржі не вмикаю. Перевірте бота в Pilot.` }); }
    } else {
      fl.trd = 1; delete fl.trw;
      notes.push({ level: "info", cat: "other", text: "Пробний період завершено — бот не гірший за бектест, ордери на біржі ввімкнено з наступної угоди." });
    }
  }
  st.fl = fl;
  return { state: st, notes, trial, drift: dr };
}
