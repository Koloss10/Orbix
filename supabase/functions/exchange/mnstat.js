// Статистика ручної торгівлі: хто відкрив закриту угоду — людина чи бот (чиста логіка, без мережі).
// Походження визначає мітка ордерів, що ВІДКРИЛИ позицію: "okmn…" — вручну зі «Стакану», "ox…" — бот Okavo.
// Немає мітки, мітки різні або початку позиції вже немає в історії біржі → "unknown".
const MANUAL = "okmn", BOT = "ox";
const kind = (link) => { const l = String(link || ""); return l.startsWith(MANUAL) ? "manual" : l.startsWith(BOT) ? "bot" : "unknown"; };
const seqOf = (x) => +x.seq || 0;
const originOf = (kinds) => (kinds && kinds.size === 1 ? [...kinds][0] : "unknown");

// execs — виконання біржі за період аж до «зараз», cur — поточна позиція зі знаком. Повертає {orderId: origin} для ордерів, що закривали.
function pairOrigins(execs, cur) {
  const L = [...execs].sort((a, b) => a.t - b.t || seqOf(a) - seqOf(b));
  const sum = L.reduce((s, x) => s + (x.side === "Buy" ? x.qty : -x.qty), 0);
  const eps = 1e-9 * Math.max(1, Math.abs(cur), ...L.map((x) => x.qty));
  let pos = cur - sum, kinds = Math.abs(pos) <= eps ? new Set() : null; // null — початку позиції не видно
  const out = new Map();
  for (const x of L) {
    const d = x.side === "Buy" ? x.qty : -x.qty, closes = Math.abs(pos) > eps && Math.sign(d) !== Math.sign(pos), next = pos + d;
    if (closes) {
      const o = originOf(kinds), was = out.get(x.id);
      out.set(x.id, was && was !== o ? "unknown" : o);
    }
    const flat = Math.abs(next) <= eps, flip = closes && !flat && Math.sign(next) !== Math.sign(pos);
    if (flat) kinds = new Set();
    else if (flip) kinds = new Set([kind(x.link)]);
    else if (!closes && kinds) kinds = new Set([...kinds, kind(x.link)]);
    pos = flat ? 0 : next;
  }
  return out;
}

const SKIP = /Funding|Settle|Session/i; // не угоди: фінансування й розрахунки
const num = (v) => (Number.isFinite(+v) ? +v : 0);
// closed — /v5/position/closed-pnl, execs — /v5/execution/list, positions — [{symbol, amt}]
export function manualTrades({ closed = [], execs = [], positions = [] }) {
  const bySym = new Map();
  for (const e of execs) {
    if (SKIP.test(e.execType || "") || !(+e.execQty > 0)) continue;
    const x = { id: String(e.orderId), link: e.orderLinkId, side: e.side, qty: +e.execQty, t: +e.execTime, seq: e.seq };
    bySym.set(e.symbol, [...(bySym.get(e.symbol) || []), x]);
  }
  const origins = new Map([...bySym].map(([s, L]) => [s, pairOrigins(L, num(positions.find((p) => p.symbol === s)?.amt))]));
  const rows = new Map(); let bots = 0;
  for (const c of closed) {
    if (SKIP.test(c.execType || "")) continue;
    const id = String(c.orderId || ""), qty = num(c.closedSize) || num(c.qty);
    if (!/^[0-9a-zA-Z-]{6,64}$/.test(id) || !(qty > 0)) continue;
    const origin = origins.get(c.symbol)?.get(id) || "unknown";
    if (origin === "bot") { bots++; continue; }
    // side біржі — сторона ордера, що закрив: Sell закриває лонг
    const long = c.side === "Sell", entry = num(c.avgEntryPrice), exit = num(c.avgExitPrice), pnl = num(c.closedPnl), t = num(c.updatedTime);
    const hasFee = c.openFee !== undefined && c.closeFee !== undefined && c.openFee !== "" && c.closeFee !== "";
    const fee = hasFee ? num(c.openFee) + num(c.closeFee) : (exit - entry) * qty * (long ? 1 : -1) - pnl;
    const was = rows.get(id), r = { id, symbol: c.symbol, side: long ? "LONG" : "SHORT", qty, entry, exit, pnl, fee: +fee.toFixed(8), origin, t };
    // один ордер може прийти кількома записами — складаємо
    rows.set(id, was ? { ...r, qty: was.qty + qty, entry: (was.entry * was.qty + entry * qty) / (was.qty + qty), exit: (was.exit * was.qty + exit * qty) / (was.qty + qty), pnl: was.pnl + pnl, fee: was.fee + r.fee, t: Math.max(was.t, t) } : r);
  }
  return { rows: [...rows.values()], bots };
}
export const samePositions = (a, b) => { const k = (L) => L.map((p) => `${p.symbol}:${p.amt}`).sort().join(); return k(a) === k(b); };
