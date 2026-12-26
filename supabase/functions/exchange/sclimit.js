// Скальп-бот (v53): перевірка й округлення лімітного входу з тейком і стопом (чиста логіка, без мережі).
// side BUY: стоп < ціна < тейк; SELL — навпаки. Тейк і стоп — не далі 20 % від ціни входу.
// tick — крок ціни, step / minQty / minN — крок і мінімуми кількості біржі, notional — сума угоди в USDT (з плечем).
const roundTo = (x, t) => {
  if (!(t > 0)) return x;
  const d = Math.max(0, -Math.floor(Math.log10(t) + 1e-9));
  return +(Math.round(x / t) * t).toFixed(d);
};
const floorTo = (x, t) => {
  if (!(t > 0)) return x;
  const d = Math.max(0, -Math.floor(Math.log10(t) + 1e-9));
  return +(Math.floor(x / t + 1e-9) * t).toFixed(d);
};
export function scLimitCheck({ side, price, tp, sl, tick = 0, step = 0, minQty = 0, minN = 0, notional }) {
  if (side !== "BUY" && side !== "SELL") return { error: "invalid side" };
  if (!(price > 0 && tp > 0 && sl > 0)) return { error: "price/tp/sl required" };
  if (!(notional > 0 && notional <= 100000)) return { error: "invalid notional" };
  const px = roundTo(price, tick), t = roundTo(tp, tick), s = roundTo(sl, tick), k = side === "BUY" ? 1 : -1;
  if (!(k * (t - px) > 0 && k * (px - s) > 0)) return { error: "tp/sl on wrong side" };
  if (Math.abs(t - px) / px > 0.2 || Math.abs(px - s) / px > 0.2) return { error: "tp/sl further than 20%" };
  const qty = floorTo(notional / px, step);
  if (!(qty > 0) || qty < minQty || qty * px < minN) return { error: `order too small: min ${Math.max(minN, minQty * px).toFixed(2)} USDT` };
  return { price: px, tp: t, sl: s, qty };
}
// Обсяг ручного ордера: кількість монет qty (режим «лоти») або сума notional у USDT; завжди вниз до кроку біржі.
// Якщо задано qty, сума не використовується, але межа 100 000 USDT та сама.
function mnSize({ qty: q, notional, px, step = 0, minQty = 0, minN = 0 }) {
  const lots = q !== undefined && q !== null;
  if (lots ? !(q > 0 && q * px <= 100000) : !(notional > 0 && notional <= 100000)) return { error: lots ? "invalid qty" : "invalid notional" };
  const qty = floorTo(lots ? q : notional / px, step);
  if (!(qty > 0) || qty < minQty || qty * px < minN) return { error: `order too small: min ${Math.max(minN, minQty * px).toFixed(2)} USDT` };
  return { qty };
}
// Ринковий ручний ордер на кількість монет; mark — поточна ціна біржі
export function mnMarketCheck({ qty, step = 0, minQty = 0, minN = 0, mark }) {
  if (!(mark > 0)) return { error: "invalid mark" };
  return mnSize({ qty: +qty || 0, px: mark, step, minQty, minN });
}
// Ручна торгівля зі стакану (v54): лімітка за ціною кліку; тейк і стоп — необов'язкові (0 — без них).
// mark — поточна ціна біржі: лімітка не далі 10 % від неї (захист від помилкового кліку чи прокрутки).
export function mnLimitCheck({ side, price, tp = 0, sl = 0, tick = 0, step = 0, minQty = 0, minN = 0, notional, qty, mark }) {
  if (side !== "BUY" && side !== "SELL") return { error: "invalid side" };
  if (!(price > 0) || !(tp >= 0) || !(sl >= 0)) return { error: "invalid price" };
  if (!(mark > 0) || Math.abs(price - mark) / mark > 0.1) return { error: "price further than 10% from market" };
  const px = roundTo(price, tick), t = tp ? roundTo(tp, tick) : 0, s = sl ? roundTo(sl, tick) : 0, k = side === "BUY" ? 1 : -1;
  if ((t && !(k * (t - px) > 0)) || (s && !(k * (px - s) > 0))) return { error: "tp/sl on wrong side" };
  if ((t && Math.abs(t - px) / px > 0.2) || (s && Math.abs(px - s) / px > 0.2)) return { error: "tp/sl further than 20%" };
  const z = mnSize({ qty, notional, px, step, minQty, minN });
  if (z.error) return { error: z.error };
  return { price: px, tp: t, sl: s, qty: z.qty };
}
// TP/SL відкритої позиції (0 — прибрати); side позиції BUY (Long) або SELL (Short); не далі 50 % від ринку
export function mnStopCheck({ side, tp = 0, sl = 0, tick = 0, mark }) {
  if (side !== "BUY" && side !== "SELL") return { error: "no position" };
  if (!(tp >= 0 && sl >= 0) || !(mark > 0)) return { error: "invalid tp/sl" };
  const t = tp ? roundTo(tp, tick) : 0, s = sl ? roundTo(sl, tick) : 0, k = side === "BUY" ? 1 : -1;
  if ((t && Math.abs(t - mark) / mark > 0.5) || (s && Math.abs(s - mark) / mark > 0.5)) return { error: "tp/sl further than 50%" };
  if ((t && !(k * (t - mark) > 0)) || (s && !(k * (mark - s) > 0))) return { error: "tp/sl on wrong side of market" };
  return { tp: t, sl: s };
}
// Трейлінг-стоп позиції (25.12): ts — відстань у ціні; 0 — вимкнути. Від 0,05 % до 20 % від ринку, округлення до тіку.
export function mnTrailCheck({ ts, tick = 0, mark }) {
  if (!(mark > 0)) return { error: "invalid mark" };
  if (ts === 0) return { ts: 0 };
  if (!(ts > 0)) return { error: "invalid trailing" };
  const t = roundTo(ts, tick);
  if (!(t > 0) || t / mark < 0.0005 || t / mark > 0.2) return { error: "trailing 0.05%..20%" };
  return { ts: t };
}
// Стоп-заявка (25.12): ринковий вхід, коли остання ціна дійде до price. Купівля — вище ринку, продаж — нижче; не далі 10 %.
export function mnTrigCheck({ side, price, tick = 0, step = 0, minQty = 0, minN = 0, notional, qty, mark }) {
  if (side !== "BUY" && side !== "SELL") return { error: "invalid side" };
  if (!(price > 0) || !(mark > 0)) return { error: "invalid price" };
  if (Math.abs(price - mark) / mark > 0.1) return { error: "price further than 10% from market" };
  const px = roundTo(price, tick), k = side === "BUY" ? 1 : -1;
  if (!(k * (px - mark) > 0)) return { error: "stop on wrong side of market" };
  const z = mnSize({ qty, notional, px, step, minQty, minN });
  if (z.error) return { error: z.error };
  return { price: px, qty: z.qty, dir: side === "BUY" ? 1 : 2 };
}
