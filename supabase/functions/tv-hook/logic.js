// Сигнали TradingView для серверного бота (v55): розбір тексту сповіщення. Чиста логіка без мережі (тести: tests/tv.test.mjs).
// Повідомлення сповіщення — текст або JSON: buy / long, sell / short, close / exit (також {"action": "..."} або стратегія
// TradingView: {"action": "{{strategy.order.action}}"} — buy / sell). Напрям угоди відносно бота визначає база (tv_hook_take).
const MAP = { buy: "long", long: "long", sell: "short", short: "short", close: "close", exit: "close", flat: "close" };
export const TOKEN = /^[0-9a-f]{48}$/;
export function parseTv(text) {
  const s = String(text || "").trim().slice(0, 2000);
  if (!s) return null;
  let a = s;
  if (s[0] === "{") {
    try { const j = JSON.parse(s); a = j.action ?? j.side ?? j.signal ?? ""; } catch { return null; }
  }
  return MAP[String(a).trim().toLowerCase()] || null;
}
export async function sha256Hex(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
