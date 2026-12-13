// Okavo intel (v63): щогодинний збирач «Великий капітал» (pg_cron orbix-intel, :07) — лише публічні безкоштовні джерела, без ключів:
//   стейблкоїни (DefiLlama), потоки ETF (Farside), індекс страху й жадібності (alternative.me), премія Coinbase,
//   позиції топ-трейдерів Binance, великі рахунки Hyperliquid, новини (RSS) з оцінкою AI (Groq, лише заголовки),
//   баланси гаманців відомих гравців (mempool.space, публічний вузол Ethereum).
// Пише public.mkt_intel / whale_events / news_items, шле сповіщення підписникам (public.intel_subs) у Telegram.
// Нічого не торгує. Доступ — лише з секретом розкладу (x-runner-secret, RPC runner_check), verify_jwt вимкнено.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import {
  balData, brakeText, brakeUntil, cbPremium, DAY, etfText, hexAmt, hlNet, hlTop, newsPrompt, newsWork, parseFarside, parseRss, parseScores,
  TOKENS, walletDeltas, walletText,
} from "./logic.js";

const env = (k: string, d = "") => Deno.env.get(k) ?? d;
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });
const UA = { "user-agent": "Okavo/1.0 (+https://koloss10.github.io/Orbix/)" };
const get = async (url: string, ms = 15000, init: RequestInit = {}) => {
  const r = await fetch(url, { ...init, headers: { ...UA, ...(init.headers || {}) }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
  return r;
};
const getJson = async (url: string, ms?: number, init?: RequestInit) => (await get(url, ms, init)).json();
const getText = async (url: string, ms?: number) => (await get(url, ms)).text();
const iso = (t: number) => new Date(t).toISOString();
const sha1 = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const ETH_RPC = ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com"];
async function rpc(method: string, params: unknown[]) {
  let last: unknown;
  for (const u of ETH_RPC) {
    try {
      const j = await getJson(u, 15000, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
      if (j.error) throw new Error(j.error.message);
      return j.result;
    } catch (e) { last = e; }
  }
  throw last;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const { data: ok } = await admin.rpc("runner_check", { p_token: req.headers.get("x-runner-secret") ?? "" });
  if (ok !== true) return json({ error: "forbidden" }, 403);
  const now = Date.now(), res: Record<string, unknown> = {}, rows: any[] = [];
  const put = (src: string, k: string, t: number, v: number, meta: unknown = null) => { if (Number.isFinite(v)) rows.push({ src, k, t: iso(t), v, meta }); };
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try { res[name] = (await fn()) ?? "ok"; } catch (e) { res[name] = "error: " + String((e as Error)?.message || e).slice(0, 160); }
  };

  // ціни для оцінки гаманців і ринку
  const px: Record<string, number> = { BTC: 0, ETH: 0 };
  await step("px", async () => {
    for (const s of ["BTC", "ETH"]) px[s] = +(await getJson(`https://fapi.binance.com/fapi/v1/ticker/price?symbol=${s}USDT`)).price;
    return px;
  });

  // перший запуск — історія за кілька років (для перевірок на історії й фільтра портфельного тренду), далі — останні дні
  const cnt = async (src: string) => (await admin.from("mkt_intel").select("t", { count: "exact", head: true }).eq("src", src)).count ?? 0;
  await step("stable", async () => {
    const a = await getJson("https://stablecoins.llama.fi/stablecoincharts/all", 30000);
    const L = a.slice((await cnt("stable")) < 1000 ? -1800 : -40);
    for (const x of L) put("stable", "total", +x.date * 1000, Math.round(+x.totalCirculatingUSD?.peggedUSD / 1e6));
    return L.length;
  });
  await step("etf", async () => {
    let n = 0;
    const all = (await cnt("etf")) < 600;
    for (const [k, u] of all ? [["btc", "https://farside.co.uk/bitcoin-etf-flow-all-data/"], ["eth", "https://farside.co.uk/ethereum-etf-flow-all-data/"]]
      : [["btc", "https://farside.co.uk/btc/"], ["eth", "https://farside.co.uk/eth/"]]) {
      for (const x of parseFarside(await getText(u, 20000))) { put("etf", k, x.t, x.v); n++; }
    }
    return n;
  });
  await step("fng", async () => {
    const j = await getJson(`https://api.alternative.me/fng/?limit=${(await cnt("fng")) < 1000 ? 0 : 10}`, 20000);
    for (const x of j.data || []) put("fng", "index", +x.timestamp * 1000, +x.value);
    return (j.data || []).length;
  });
  await step("cbp", async () => {
    const cb = await getJson("https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600");
    const bn = await getJson("https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=6");
    const p = cbPremium(cb, bn, now);
    if (p) put("cbp", "btc", p.t, +p.v.toFixed(6));
    return p;
  });
  await step("tls", async () => {
    for (const s of ["BTCUSDT", "ETHUSDT"]) {
      const a = await getJson(`https://fapi.binance.com/futures/data/topLongShortPositionRatio?symbol=${s}&period=1h&limit=3`);
      for (const x of a) put("tls", s, +x.timestamp, +x.longShortRatio, { long: +x.longAccount, short: +x.shortAccount });
    }
  });
  await step("hl", async () => {
    // таблиця лідерів ~40 МБ — читаємо лише початок (~1 МБ) і беремо 30 найбільших рахунків з нього
    const r = await get("https://stats-data.hyperliquid.xyz/Mainnet/leaderboard", 30000), rd = r.body!.getReader(), dec = new TextDecoder();
    let txt = "";
    while (txt.length < 1_000_000) { const { value, done } = await rd.read(); if (done) break; txt += dec.decode(value, { stream: true }); }
    try { await rd.cancel(); } catch (_e) { /* далі не потрібно */ }
    const top = hlTop(txt, 30), st: any[] = [];
    for (const a of top) {
      try { st.push(await getJson("https://api.hyperliquid.xyz/info", 10000, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "clearinghouseState", user: a.a }) })); }
      catch (_e) { /* рахунок пропускаємо */ }
    }
    const n = hlNet(st), h = Math.floor(now / 36e5) * 36e5;
    for (const c of Object.keys(n)) put("hl", c, h, Math.round(n[c].net), { long: n[c].long, short: n[c].short, acc: st.length });
    return { acc: st.length };
  });

  // гаманці відомих гравців
  const events: any[] = [];
  await step("wallets", async () => {
    const { data: W } = await admin.from("watch_wallets").select("*").eq("active", true);
    for (const w of W ?? []) {
      try {
        let cur: Record<string, number>;
        if (w.chain === "btc") {
          const j = await getJson(`https://mempool.space/api/address/${w.address}`);
          const s = j.chain_stats || {};
          cur = { BTC: ((+s.funded_txo_sum || 0) - (+s.spent_txo_sum || 0)) / 1e8 };
        } else {
          cur = { ETH: hexAmt(await rpc("eth_getBalance", [w.address, "latest"]), 18) };
          for (const [sym, tk] of Object.entries(TOKENS)) cur[sym] = hexAmt(await rpc("eth_call", [{ to: tk.a, data: balData(w.address) }, "latest"]), tk.d);
        }
        if (!(px.BTC > 0 && px.ETH > 0)) continue; // без цін події не оцінити — баланс не оновлюємо
        for (const e of walletDeltas(w.bal, cur, px, 1e6)) events.push({ w, ...e });
        await admin.from("watch_wallets").update({ bal: cur, bal_at: iso(now) }).eq("id", w.id);
      } catch (e) { console.warn("intel wallet", w.address, (e as Error).message); }
    }
    if (events.length) await admin.from("whale_events").insert(events.map((e) => ({ wallet_id: e.w.id, asset: e.asset, delta: e.delta, usd: e.usd, note: e.w.kind })));
    return events.length;
  });
  // запобіжник: відтоки з гаманців урядів/відомих осіб за добу
  let brake = 0;
  await step("brake", async () => {
    const { data: E } = await admin.from("whale_events").select("t,usd,note").gte("t", iso(now - DAY));
    brake = brakeUntil((E ?? []).filter((e: any) => ["gov", "person", "company"].includes(e.note)).map((e: any) => ({ t: Date.parse(e.t), usd: +e.usd })), now);
    if (brake) put("brake", "long", Math.floor(now / 36e5) * 36e5, brake);
    return brake;
  });

  // новини: нові записи з RSS (заголовок, опис, фото) → оцінка, переклад і переказ українською від AI (лише публічний текст новин)
  const fresh: any[] = [];
  await step("news", async () => {
    const L: any[] = [];
    for (const [src, u] of [["Cointelegraph", "https://cointelegraph.com/rss"], ["CoinDesk", "https://www.coindesk.com/arc/outboundfeeds/rss/"], ["Decrypt", "https://decrypt.co/feed"]]) {
      try { L.push(...parseRss(await getText(u), src, 25)); } catch (_e) { /* джерело недоступне */ }
    }
    const recent = L.filter((x) => now - x.t < 2 * DAY);
    for (const x of recent) x.id = await sha1(x.url);
    const { data: have, error: he } = recent.length ? await admin.from("news_items").select("id,i18n,img").in("id", recent.map((x) => x.id)) : { data: [], error: null };
    if (he) throw new Error("news_items select: " + he.message);
    // нові новини + вже збережені без перекладу (дозаповнення фото й української мови)
    // партія по 10: заголовок і суть українською на 25 новин не вміщаються у відповідь AI
    const { nw, work, imgs } = newsWork(recent, have ?? [], 10);
    for (const x of imgs) {
      const { error: ie } = await admin.from("news_items").update({ img: x.img }).eq("id", x.id);
      if (ie) throw new Error("news_items img: " + ie.message);
    }
    if (work.length && env("AI_API_KEY")) {
      try {
        const r = await getJson(env("AI_BASE_URL", "https://api.groq.com/openai/v1") + "/chat/completions", 30000, {
          method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + env("AI_API_KEY") },
          body: JSON.stringify({ model: env("AI_NEWS_MODEL", env("AI_DEFAULT_MODEL", "openai/gpt-oss-120b")), temperature: 0, max_tokens: 6000, messages: newsPrompt(work) }),
        });
        for (const s of parseScores(r.choices?.[0]?.message?.content, work.length)) Object.assign(work[s.i], { score: s.s, tag: s.tag, i18n: s.tt ? { uk: { t: s.tt, s: s.ts ?? "" } } : null });
      } catch (e) { console.warn("intel news ai", (e as Error).message); }
    }
    // старі записи оновлюємо лише коли AI дав переклад, щоб не стерти їхню оцінку
    const up = work.filter((x) => nw.includes(x) || x.i18n);
    if (up.length) {
      const { error: ue } = await admin.from("news_items").upsert(up.map((x) => ({ id: x.id, t: iso(x.t), src: x.src, title: x.title, url: x.url, score: x.score ?? null, tag: x.tag ?? null, img: x.img || null, i18n: x.i18n ?? null })));
      if (ue) throw new Error("news_items upsert: " + ue.message);
    }
    fresh.push(...nw);
    const sc = nw.filter((x) => x.score != null);
    if (sc.length) put("news", "score", Math.floor(now / 36e5) * 36e5, +(sc.reduce((a, x) => a + x.score, 0) / sc.length).toFixed(3), { n: sc.length });
    return { new: nw.length, filled: up.length - nw.length, img: imgs.length };
  });

  if (rows.length) {
    const { error } = await admin.from("mkt_intel").upsert(rows, { onConflict: "src,k,t" });
    if (error) res.save = "error: " + error.message;
  }

  // сповіщення підписникам у Telegram
  await step("alerts", async () => {
    const { data: subs } = await admin.from("intel_subs").select("*");
    if (!subs?.length) return 0;
    const msgs: { cat: string; usd?: number; text: string }[] = [];
    for (const e of events) msgs.push({ cat: "wallets", usd: Math.abs(e.usd), text: walletText(e.w, e) });
    if (brake) {
      const { data: prev } = await admin.from("mkt_intel").select("t").eq("src", "brake").lt("t", iso(Math.floor(now / 36e5) * 36e5)).gte("t", iso(now - 13 * 36e5)).limit(1);
      if (!prev?.length) msgs.push({ cat: "wallets", text: brakeText(brake) });
    }
    // великий день ETF — один раз: коли рядок з'явився вперше (перевірка за meta не потрібна: Farside додає день раз)
    const h = new Date(now).getUTCHours();
    if (h === 22) for (const r of rows.filter((x) => x.src === "etf" && Date.parse(x.t) >= now - DAY - 36e5 && Math.abs(x.v) >= 500)) msgs.push({ cat: "capital", text: etfText(r.k, r.v) });
    for (const x of fresh.filter((x) => Math.abs(x.score ?? 0) === 2)) msgs.push({ cat: "news", text: `📰 ${x.score > 0 ? "🟢" : "🔴"} ${x.i18n?.uk?.t ?? x.title} (${x.src})${x.i18n?.uk?.s ? "\n" + x.i18n.uk.s : ""}\n${x.url}` });
    if (!msgs.length) return 0;
    let sent = 0;
    for (const s of subs) {
      const mine = msgs.filter((m) => s[m.cat] && (m.usd == null || m.usd >= +s.min_usd));
      if (!mine.length) continue;
      const { data: tg } = await admin.rpc("tg_secret_for", { p_uid: s.user_id });
      const t = Array.isArray(tg) ? tg[0] : tg;
      if (!t?.token || !t?.chat_id) continue;
      for (const m of mine.slice(0, 8)) {
        try { await fetch(`https://api.telegram.org/bot${t.token}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: t.chat_id, text: m.text, disable_web_page_preview: true }), signal: AbortSignal.timeout(10000) }); sent++; }
        catch (_e) { /* не критично */ }
      }
    }
    return sent;
  });

  return json({ ok: true, rows: rows.length, ...res, ms: Date.now() - now });
});
