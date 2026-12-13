// Okavo intel (v63): чисті функції збирача «Великий капітал» — розбір публічних джерел, зміни гаманців, тексти сповіщень.
// Без мережі й бази (тести: tests/intel.test.mjs). Мережу, базу й Telegram робить index.ts.

export const DAY = 864e5;
export const BRAKE_USD = 50e6, BRAKE_H = 12; // відтік ≥ $50 млн з гаманця уряду/відомої особи за добу → 12 год без нових Long (лише боти з g.wb)

/* число у форматі Farside: «1,234.5», «(56.7)» — мінус, «-» — немає даних */
export function farNum(s) {
  const v = String(s || "").trim().replace(/,/g, "");
  if (!v || v === "-") return null;
  const neg = /^\(.*\)$/.test(v), x = parseFloat(v.replace(/[()]/g, ""));
  return Number.isFinite(x) ? (neg ? -x : x) : null;
}
/* таблиця Farside (BTC або ETH): рядки «дата | фонди… | Total» → [{t: 00:00 UTC мс, v: млн USD за день}] */
export function parseFarside(html) {
  const txt = String(html || "").replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/[|\s]*\|[|\s]*/g, "|");
  const re = /(\d\d) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})\|((?:[^|]*\|){11,15}?)(?=\d\d (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}|Total)/g;
  const M = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 }, out = [];
  let m;
  while ((m = re.exec(txt))) {
    const cells = m[4].split("|").slice(0, -1), v = farNum(cells[cells.length - 1]);
    if (v != null && cells.some((c) => farNum(c) != null && c.trim() !== "-")) out.push({ t: Date.UTC(+m[3], M[m[2]], +m[1]), v });
  }
  return out;
}

const unCdata = (s) => String(s || "").replace(/^\s*<!\[CDATA\[/, "").replace(/\]\]>\s*$/, "").trim();
const unEnt = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&#8217;/g, "’");
const httpsUrl = (u) => (/^https:\/\/[^\s"'<>]+$/.test(u || "") ? u : "");
const strip = (h) => unEnt(String(h || "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
/* RSS → [{title, url, t, src, img, desc}] (лише записи з датою й посиланням http(s)); img — лише https, desc — до 400 символів без HTML */
export function parseRss(xml, src, max = 30) {
  const out = [];
  for (const it of String(xml || "").split(/<item[\s>]/).slice(1, max + 1)) {
    const g = (tag) => { const m = it.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)); return m ? unEnt(unCdata(m[1])) : ""; };
    const title = g("title").replace(/\s+/g, " ").slice(0, 300), url = g("link"), t = Date.parse(g("pubDate"));
    const raw = g("description") || g("content:encoded");
    const attr = (re) => { const m = it.match(re); return m ? unEnt(m[1]) : ""; };
    const img = httpsUrl(attr(/<media:content[^>]*\burl="([^"]+)"/)) || httpsUrl(attr(/<media:thumbnail[^>]*\burl="([^"]+)"/))
      || httpsUrl(attr(/<enclosure[^>]*\burl="([^"]+)"[^>]*type="image/)) || httpsUrl((raw.match(/<img[^>]*\bsrc="([^"]+)"/) || [])[1]);
    const desc = strip(raw).slice(0, 400);
    if (title && /^https?:\/\//.test(url) && Number.isFinite(t)) out.push({ title, url, t, src, img, desc });
  }
  return out;
}

/* які новини віддати AI: нові (nw) і вже збережені без перекладу; work — разом, не більше max, нові першими;
   imgs — збережені без фото, для яких RSS тепер дає фото (записуються окремо, незалежно від перекладу) */
export function newsWork(recent, have, max = 10) {
  const H = new Map((have || []).map((x) => [x.id, x]));
  const nw = recent.filter((x) => !H.has(x.id)).slice(0, max);
  const old = recent.filter((x) => H.has(x.id) && !H.get(x.id).i18n);
  const imgs = recent.filter((x) => H.has(x.id) && !H.get(x.id).img && x.img).map((x) => ({ id: x.id, img: x.img }));
  return { nw, work: [...nw, ...old].slice(0, max), imgs };
}

/* премія Coinbase за останню спільну закриту годину: cb — свічки Coinbase [[t (с), low, high, open, close, vol]], bn — Binance klines [[t (мс), o, h, l, c, …]] */
export function cbPremium(cb, bn, now) {
  const C = new Map((cb || []).map((r) => [r[0] * 1000, +r[4]])), last = Math.floor(now / 36e5) * 36e5 - 36e5;
  for (const r of [...(bn || [])].sort((a, b) => b[0] - a[0])) {
    if (r[0] > last) continue; // свічка ще не закрита
    const c = C.get(r[0]);
    if (c > 0 && +r[4] > 0) return { t: r[0], v: c / +r[4] - 1 };
  }
  return null;
}

/* перші рядки таблиці лідерів Hyperliquid (повна таблиця ~40 МБ, читаємо початок) → N найбільших рахунків */
export function hlTop(text, n = 30) {
  const re = /"ethAddress":\s*"(0x[0-9a-fA-F]{40})",\s*"accountValue":\s*"([0-9.]+)"/g, L = [];
  let m;
  while ((m = re.exec(text))) L.push({ a: m[1].toLowerCase(), v: +m[2] });
  return L.sort((x, y) => y.v - x.v).slice(0, n);
}
/* стани рахунків Hyperliquid → чиста позиція великих гравців у USD по BTC і ETH (+ Long, − Short) і кількість у Long/Short */
export function hlNet(states, coins = ["BTC", "ETH"]) {
  const R = Object.fromEntries(coins.map((c) => [c, { net: 0, long: 0, short: 0 }]));
  for (const s of states || []) for (const ap of s?.assetPositions || []) {
    const p = ap?.position, r = p && R[p.coin];
    if (!r) continue;
    const sz = +p.szi, val = Math.abs(+p.positionValue || 0);
    if (!sz || !val) continue;
    r.net += sz > 0 ? val : -val;
    if (sz > 0) r.long++; else r.short++;
  }
  return R;
}

/* ERC-20 balanceOf: дані для eth_call і розбір відповіді */
export const TOKENS = {
  WETH: { a: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", d: 18 }, WBTC: { a: "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599", d: 8 },
  USDC: { a: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", d: 6 }, USDT: { a: "0xdac17f958d2ee523a2206206994597c13d831ec7", d: 6 },
};
export const balData = (addr) => "0x70a08231" + addr.toLowerCase().replace(/^0x/, "").padStart(64, "0");
export const hexAmt = (hex, dec) => { try { return Number(BigInt(hex || "0x0")) / 10 ** dec; } catch (_e) { return 0; } };
/* ціна активу в USD (стейблкоїни — 1) */
export const usdOf = (asset, px) => (["USDC", "USDT"].includes(asset) ? 1 : asset === "WBTC" || asset === "BTC" ? px.BTC : asset === "WETH" || asset === "ETH" ? px.ETH : 0) || 0;
/* зміни балансів гаманця, більші за minUsd → події (перший замір — без подій) */
export function walletDeltas(prev, cur, px, minUsd = 1e6) {
  if (!prev) return [];
  const out = [];
  for (const a of new Set([...Object.keys(prev), ...Object.keys(cur)])) {
    const d = (+cur[a] || 0) - (+prev[a] || 0), usd = d * usdOf(a, px);
    if (Math.abs(usd) >= minUsd) out.push({ asset: a, delta: d, usd });
  }
  return out;
}
/* запобіжник для ботів: сумарний відтік з гаманців урядів/відомих осіб/компаній за 24 год ≥ BRAKE_USD → до якого часу не відкривати Long */
export function brakeUntil(events, now) {
  const out = (events || []).filter((e) => now - e.t <= DAY && e.usd < 0).reduce((a, e) => a - e.usd, 0);
  return out >= BRAKE_USD ? now + BRAKE_H * 36e5 : 0;
}

/* AI-оцінка й переклад новин: запит і розбір відповіді ([{i, s, tag, tt, ts}]) — лише публічні заголовки й описи, жодних даних користувачів */
export function newsPrompt(items) {
  return [
    { role: "system", content: "You rate crypto news for short-term market impact on crypto prices and translate it for Ukrainian readers. Reply ONLY with JSON array: [{\"i\":index,\"s\":score,\"tag\":tag,\"tt\":title,\"ts\":summary}], score integer -2..2 (-2 very bearish, 0 neutral, 2 very bullish), tag one of: btc, eth, alts, regulation, politics, macro, etf, hack, other; tt — the headline translated into Ukrainian; ts — the key facts in Ukrainian, 1–2 short sentences (max 300 chars), no advice." },
    { role: "user", content: items.map((x, i) => `${i}. ${x.title}${x.desc ? "\n   " + x.desc.slice(0, 300) : ""}`).join("\n") },
  ];
}
export function parseScores(text, n) {
  const m = String(text || "").match(/\[[\s\S]*\]/);
  if (!m) return [];
  try {
    const TAGS = ["btc", "eth", "alts", "regulation", "politics", "macro", "etf", "hack", "other"];
    const str = (v, max) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
    return JSON.parse(m[0]).filter((x) => Number.isInteger(x?.i) && x.i >= 0 && x.i < n)
      .map((x) => {
        const r = { i: x.i, s: Math.max(-2, Math.min(2, Math.round(+x.s) || 0)), tag: TAGS.includes(x.tag) ? x.tag : "other" };
        const tt = str(x.tt, 200), ts = str(x.ts, 400);
        if (tt) r.tt = tt;
        if (ts) r.ts = ts;
        return r;
      });
  } catch (_e) { return []; }
}

const usdS = (v) => (Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(2) + " млрд" : (v / 1e6).toFixed(1) + " млн") + " $";
const amtS = (v) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString("uk-UA") : Math.abs(v) >= 1 ? v.toFixed(2) : v.toPrecision(3));
export const walletText = (w, e) =>
  `🐋 ${w.label}: ${e.delta < 0 ? "відтік" : "приплив"} ${amtS(Math.abs(e.delta))} ${e.asset} (≈ ${usdS(Math.abs(e.usd))}). ` +
  (e.delta < 0 && (w.kind === "gov" || w.kind === "person") ? "Великі перекази з таких гаманців часто передують продажу, але не завжди. " : "") +
  `Джерело атрибуції: ${w.source.split(":")[0]}.`;
export const etfText = (asset, v) => `🏦 ETF ${asset.toUpperCase()}: за день ${v > 0 ? "приплив" : "відтік"} ${usdS(Math.abs(v) * 1e6)} (Farside).`;
export const brakeText = (until) => `⛔ Запобіжник: великі відтоки з гаманців урядів/відомих осіб за добу. Боти з увімкненим запобіжником не відкривають нові Long до ${new Date(until).toISOString().slice(11, 16)} UTC.`;
