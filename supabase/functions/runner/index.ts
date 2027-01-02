// Okavo runner: боти на сервері 24/7. Викликається розкладом бази (pg_cron) кожні 5 хвилин.
// Для кожного бота з позначкою «Сервер 24/7» бере свіжі закриті свічки з біржі, проганяє той самий
// торговий рушій, що й у браузері (engine.js, згенерований з src/js), зберігає стан, пише події,
// за потреби виконує угоди на Bybit Demo / Binance Testnet (mirror.js) і надсилає сповіщення в Telegram.
// Порядок: стан (разом із чергою дій для біржі) зберігається першим із перевіркою версії — лише потім біржа.
// Доступ лише з секретом розкладу (x-runner-secret), перевірка — RPC runner_check.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { botConfig, INTERVAL, processBot } from "./core.js";
import { binance, bybit } from "./exchanges.ts";
import { handleBot, owners, ownKey, park } from "./mirror.js";
import { dealPair, freshDeal, holds, inDeal, isMulti, pairsOf, processMulti } from "./multi.js";
import { addCap, limitsOf, riskBlock } from "./risk.js";
import { gridOn, needOf, tfMs } from "./engine.js";
import { applyCommands, CMD_TTL } from "./commands.js";
import { cardCaption, cardPrefs, cardSpec, entryReasons, themeFor, wantCard, wantMsg } from "./signal.js";
import { ptClose, ptStep } from "./ptrend.js";
import { watch } from "./watch.js";
import { reportDue, weekReport } from "./report.js";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });
const BYIV: Record<string, string> = { "5m": "5", "15m": "15", "1h": "60", "4h": "240", "12h": "720", "1d": "D", "1w": "W" };
type C = { t: number; o: number; h: number; l: number; c: number; v: number; bv?: number; nt?: number; ml?: number; mh?: number };

async function getJson(u: string) { const r = await fetch(u); if (!r.ok) throw new Error(`HTTP ${r.status} ${u.split("?")[0]}`); return r.json(); }
/* ринкові дані: Binance (ф'ючерси з mark price і funding або спот), резерв — Bybit */
/* відкритий інтерес (Bybit, 1 год, останні 200 записів): для гнучкої умови «Відкритий інтерес» */
async function openInterest(symbol: string): Promise<{ t: number; v: number }[] | null> {
  const j = await getJson(`https://api.bybit.com/v5/market/open-interest?category=linear&symbol=${symbol}&intervalTime=1h&limit=200`).catch(() => null);
  const L = (j?.result?.list ?? []).map((r: any) => ({ t: +r.timestamp, v: +r.openInterest })).filter((x: any) => isFinite(x.t) && isFinite(x.v));
  return L.length ? L.reverse() : null;
}
async function market(symbol: string, iv: string, fut: boolean, lim = 400) {
  const m = await marketRaw(symbol, iv, fut, lim);
  return { ...m, oi: fut ? await openInterest(symbol) : null };
}
async function marketRaw(symbol: string, iv: string, fut: boolean, lim = 400) {
  try {
    const base = fut ? "https://fapi.binance.com/fapi/v1" : "https://api.binance.com/api/v3";
    const k = await getJson(`${base}/klines?symbol=${symbol}&interval=${iv}&limit=${lim}`);
    const candles: C[] = k.map((r: any[]) => ({ t: +r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5], bv: +r[9], nt: +r[8] })); // bv — об'єм покупців (taker buy) для фільтра китів, nt — кількість угод (сплеск активності)
    let funding: { t: number; r: number }[] | null = null;
    if (fut) {
      const m = await getJson(`${base}/markPriceKlines?symbol=${symbol}&interval=${iv}&limit=${lim}`).catch(() => []);
      const mm = new Map(m.map((r: any[]) => [+r[0], r]));
      for (const c of candles) { const x: any = mm.get(c.t); if (x) { c.ml = +x[3]; c.mh = +x[2]; } }
      const f = await getJson(`${base}/fundingRate?symbol=${symbol}&startTime=${Date.now() - 45 * 864e5}&limit=1000`).catch(() => []);
      funding = f.map((x: any) => ({ t: +x.fundingTime, r: +x.fundingRate }));
    }
    return { candles, funding, src: "binance" };
  } catch (_e) {
    const cat = fut ? "linear" : "spot";
    const j = await getJson(`https://api.bybit.com/v5/market/kline?category=${cat}&symbol=${symbol}&interval=${BYIV[iv]}&limit=${lim}`);
    const candles: C[] = (j.result?.list ?? []).map((r: any[]) => ({ t: +r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5] })).reverse();
    let funding: { t: number; r: number }[] | null = null;
    if (fut) {
      const m = await getJson(`https://api.bybit.com/v5/market/mark-price-kline?category=linear&symbol=${symbol}&interval=${BYIV[iv]}&limit=${lim}`).catch(() => ({}));
      const mm = new Map((m.result?.list ?? []).map((r: any[]) => [+r[0], r]));
      for (const c of candles) { const x: any = mm.get(c.t); if (x) { c.ml = +x[3]; c.mh = +x[2]; } }
      const f = await getJson(`https://api.bybit.com/v5/market/funding/history?category=linear&symbol=${symbol}&limit=200`).catch(() => ({}));
      funding = (f.result?.list ?? []).map((x: any) => ({ t: +x.fundingRateTimestamp, r: +x.fundingRate })).reverse();
    }
    return { candles, funding, src: "bybit" };
  }
}

/* денні закриття для «Портфельного тренду»: лише закриті свічки (останні 150 днів); Binance ф'ючерси, резерв — Bybit */
async function dailyCloses(symbol: string): Promise<{ t: number; c: number }[]> {
  const now = Date.now();
  let L: { t: number; c: number }[];
  try {
    const k = await getJson(`https://fapi.binance.com/fapi/v1/klines?symbol=${symbol}&interval=1d&limit=150`);
    L = k.map((r: any[]) => ({ t: +r[0], c: +r[4] }));
  } catch (_e) {
    const j = await getJson(`https://api.bybit.com/v5/market/kline?category=linear&symbol=${symbol}&interval=D&limit=150`);
    L = (j.result?.list ?? []).map((r: any[]) => ({ t: +r[0], c: +r[4] })).reverse();
  }
  return L.filter((x) => x.t + 864e5 <= now && x.c > 0);
}

Deno.serve(async (req) => {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: ok } = await admin.rpc("runner_check", { p_token: req.headers.get("x-runner-secret") ?? "" });
  if (ok !== true) return json({ error: "forbidden" }, 403);
  const started = Date.now();
  // адресний запуск одного бота (тригер таблиці bot_commands: кнопка на картці) — { bot: uuid }; розклад шле {}
  const body = await req.json().catch(() => ({}));
  const only = typeof body?.bot === "string" && /^[0-9a-f-]{36}$/i.test(body.bot) ? body.bot : null;
  // серверні боти: ті, що працюють (обробляються рушієм), і ті, що на паузі (знімаються їхні ордери на біржі)
  const { data: all, error } = await admin.from("bots").select("id,user_id,config,status").in("status", ["running", "paused"]).eq("config->>_srv", "true");
  if (error) return json({ error: error.message }, 500);
  const ids = (all ?? []).map((b: any) => b.id);
  // стани й їхні версії для збереження з перевіркою (compare-and-swap): паралельний запуск не продублює ордери
  const ver = new Map<string, string>(), stOf = new Map<string, any>();
  if (ids.length) {
    const { data: vs, error: ve } = await admin.from("bot_state").select("bot_id,state,updated_at").in("bot_id", ids);
    if (ve) return json({ error: ve.message }, 500);
    for (const v of vs ?? []) { ver.set(v.bot_id, v.updated_at); stOf.set(v.bot_id, v.state); }
  }
  for (const b of all ?? []) (b as any).state = stOf.get(b.id) ?? null;
  // ручні команди з кнопок картки (runner/commands.js); застарілі — позначаються пропущеними
  const cmdsOf = new Map<string, any[]>();
  await admin.from("bot_commands").update({ status: "skipped", result: "команда застаріла: сервер не обробив її за 30 хв", done_at: new Date().toISOString() })
    .eq("status", "new").lt("created_at", new Date(started - CMD_TTL).toISOString());
  if (ids.length) {
    const { data: cs, error: ce } = await admin.from("bot_commands").select("id,bot_id,kind,amount,created_at").eq("status", "new").in("bot_id", ids).order("id");
    if (ce) console.warn("runner: bot_commands", ce.message);
    for (const c of cs ?? []) { if (!cmdsOf.has(c.bot_id)) cmdsOf.set(c.bot_id, []); cmdsOf.get(c.bot_id)!.push(c); }
  }
  const markCmds = async (results: any[]) => {
    for (const x of results) await admin.from("bot_commands").update({ status: x.status, result: String(x.text).slice(0, 300), done_at: new Date().toISOString() }).eq("id", x.id).eq("status", "new");
  };
  const rows = (all ?? []).filter((b: any) => b.status === "running"), paused = (all ?? []).filter((b: any) => b.status === "paused");

  const mcache = new Map<string, Promise<any>>(), keys = new Map<string, Promise<any>>(), tgs = new Map<string, Promise<any>>();
  const log = (bot: any, level: string, message: string, data: unknown = null) =>
    admin.from("bot_events").insert({ bot_id: bot.id, user_id: bot.user_id, level, message: message.slice(0, 500), data });
  const exFor = (uid: string, exName: string) => {
    const k = `${uid}|${exName}`;
    if (!keys.has(k)) keys.set(k, admin.rpc("ex_secret_for", { p_uid: uid, p_exchange: exName }).then(({ data }) => {
      const s = Array.isArray(data) ? data[0] : data;
      return s?.api_key ? (exName === "bybit" ? bybit(s.api_key, s.api_secret) : binance(s.api_key, s.api_secret)) : null;
    }));
    return keys.get(k)!;
  };
  // налаштування карток сигналів (v18): що надсилати й як; немає рядка — значення за замовчуванням
  const cprefs = new Map<string, any>();
  {
    const uids = [...new Set((all ?? []).map((b: any) => b.user_id))];
    const { data: cp, error: cpe } = uids.length ? await admin.from("tg_card_prefs").select("*").in("user_id", uids) : { data: [], error: null };
    if (cpe) console.warn("runner: tg_card_prefs", cpe.message); // таблиці ще немає або збій — усе як раніше, текстом
    for (const p of cp ?? []) cprefs.set(p.user_id, p);
  }
  const prefsOf = (uid: string) => cardPrefs(cprefs.get(uid));
  const runnerSecret = req.headers.get("x-runner-secret") ?? "";
  const tgFor = (uid: string) => {
    if (!tgs.has(uid)) tgs.set(uid, admin.rpc("tg_secret_for", { p_uid: uid }).then(({ data }) => (Array.isArray(data) ? data[0] : data) ?? null));
    return tgs.get(uid)!;
  };

  const tgSend = async (uid: string, text: string) => {
    try {
      const t = await tgFor(uid);
      if (t?.token && t?.chat_id) await fetch(`https://api.telegram.org/bot${t.token}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: t.chat_id, text, disable_web_page_preview: true }) });
    } catch (_e) { /* сповіщення не критичні */ }
  };

  // запобіжник «великі відтоки з гаманців урядів/відомих осіб» (функція intel): поки діє — боти з config._wb не відкривають нові Long
  let brakeTill = 0;
  {
    const { data: bk } = await admin.from("mkt_intel").select("v").eq("src", "brake").eq("k", "long").gte("t", new Date(Date.now() - 13 * 36e5).toISOString()).order("t", { ascending: false }).limit(1);
    brakeTill = +(bk?.[0]?.v ?? 0);
  }
  const braked = (cfg: any, g: any) => !!cfg?._wb && brakeTill > Date.now() && g.d !== -1;
  let done = 0, evCount = 0;
  // один рахунок біржі — одна позиція на символ: другий бот із «Тестнет» на тій самій парі угод не дублює
  const owner = owners(rows ?? []);
  // ліміти ризику (profiles.risk_*) і боти кожного користувача, що торгують на біржі, — для загального й денного ліміту
  const lims = new Map<string, any>(), tnBots = new Map<string, { uid: string; g: any; state: any }>();
  {
    const uids = [...new Set((rows ?? []).map((b: any) => b.user_id))];
    const { data: pr, error: pe } = uids.length ? await admin.from("profiles").select("id,risk_max_pos,risk_max_total,risk_day_loss,risk_max_deals,risk_max_long,risk_max_short").in("id", uids) : { data: [], error: null };
    if (pe) console.warn("runner: profiles", pe.message); // ліміти за замовчуванням (limitsOf(undefined))
    for (const p of pr ?? []) lims.set(p.id, p);
    for (const b of rows ?? []) {
      try {
        const g: any = botConfig(b.config), cfg = b.config || {};
        if (cfg._tn && g.fut && (isMulti(cfg, b.state) || owner.get(ownKey(b, g.pair)) === b.id)) tnBots.set(b.id, { uid: b.user_id, g, state: b.state });
      } catch (_e) { /* бот із пошкодженим конфігом обробиться (і запишеться помилка) нижче */ }
    }
  }
  const saver = (bot: any) => async (state: unknown) => {
    const at = new Date().toISOString(), old = ver.get(bot.id);
    if (old) {
      const { data, error } = await admin.from("bot_state").update({ state, updated_at: at }).eq("bot_id", bot.id).eq("updated_at", old).select("bot_id");
      if (error || !data?.length) return false;
    } else {
      const { error } = await admin.from("bot_state").insert({ bot_id: bot.id, user_id: bot.user_id, state, updated_at: at });
      if (error) return false;
    }
    ver.set(bot.id, at);
    return true;
  };

  // ключ кешу свічок: однакові пара, таймфрейм, ринок і глибина — один запит на весь запуск
  const marketKey = (g: any, iv: string) => {
    const lim = Math.min(1000, Math.max(400, needOf(g) + 30)), symbol = g.pair.replace("/", "");
    return { symbol, lim, mk: `${symbol}|${iv}|${g.fut ? 1 : 0}|${lim}` };
  };
  const marketOf = (g: any, iv: string) => { const { symbol, lim } = marketKey(g, iv); return market(symbol, iv, !!g.fut, lim); };
  // один бот: свічки → команди → рушій → стан (CAS) → біржа; помилка бота не зупиняє інших
  const runBot = async (bot: any) => {
    try {
      let g: any = botConfig(bot.config);
      const cfg = bot.config || {};
      if (!/^[A-Z0-9]{2,20}\/USDT$/.test(g.pair || "")) return;
      const iv = (INTERVAL as Record<number, string>)[+g.tf > 0 && +g.tf < 1 ? Math.round(+g.tf * 60) / 60 : g.tf || 1];
      if (!iv) return;
      // фільтр тренду старшого таймфрейму й умови докупівлі потребують довшої історії: до 1000 свічок (ліміт Bybit)
      const load = (pair: string) => {
        const gp = { ...g, pair }, { mk } = marketKey(gp, iv);
        if (!mcache.has(mk)) { const pr = marketOf(gp, iv); pr.catch(() => {}); mcache.set(mk, pr); }
        return mcache.get(mk)!;
      };
      // бот на кілька пар (multi.js): g.pair — пара його угоди; без угоди свічки пар завантажить processMulti
      const multi = isMulti(cfg, bot.state);
      if (multi) g = { ...g, pair: dealPair(cfg, bot.state) };
      let symbol = g.pair.replace("/", "");
      let m: any = multi && !inDeal(bot.state) ? { candles: [], funding: null, oi: null, src: "" } : await load(g.pair);
      const exName = cfg._ex === "binance" ? "binance" : "bybit";
      const want = !!(cfg._tn && g.fut);
      // сторож розриву з бектестом і пробний запуск (runner/watch.js): зміни — у стан бота, збережеться разом з ним
      const wt = watch({ g, cfg, state: bot.state, now: Date.now(), want });
      bot.state = wt.state;
      for (const n of wt.notes) {
        await log(bot, n.level, n.text);
        if (wantMsg(prefsOf(bot.user_id), n.cat)) await tgSend(bot.user_id, `Okavo (сервер): ${g.pair} — ${n.text}`);
      }
      const live = want && !wt.trial;
      let mirror = live && owner.get(ownKey(bot, g.pair)) === bot.id;
      const ex = mirror || (multi && live) ? await exFor(bot.user_id, exName) : null;
      // ручні команди: застосовуються до збереженого стану до прогону рушія; позначка «виконано» — після першого збереження
      let cmdRes: any[] = [], cmdNotes: any[] = [];
      const cmds = cmdsOf.get(bot.id) ?? [];
      // ліміт ризику: перевищено — нових угод не відкривати (позиції, що вже є, бот веде далі); стеля — і для «Докупити зараз»
      const peers = mirror || (multi && live) ? [...tnBots.entries()].filter(([id, x]) => id !== bot.id && x.uid === bot.user_id).map(([, x]) => x) : [];
      if (cmds.length) {
        const live = m.candles[m.candles.length - 1];
        const cap = mirror ? addCap(limitsOf(lims.get(bot.user_id)), peers) : 0;
        const a = applyCommands({ cmds, state: bot.state, g, botId: bot.id, mirror: mirror && !!ex, native: !!ex?.native, price: live ? live.c : 0, now: Date.now(), addCap: cap });
        bot.state = a.state; cmdRes = a.results; cmdNotes = a.notes;
      }
      // «Підхопити позицію з біржі» (v57): модель приймає позицію біржі як вхід; дія open з adopt ставить драбину й захист без ордера входу
      let adoptEv: any = null;
      if (bot.state?.fl?.adopt) {
        const fl = (bot.state.fl = { ...bot.state.fl }); delete fl.adopt;
        if (multi) await log(bot, "warn", "Підхопити позицію: недоступно для бота на кілька пар");
        else try {
          const p = ex && ex.native ? (await ex.positions(symbol))[0] : null, dir = p ? (+p.amt > 0 ? 1 : -1) : 0, live = m.candles[m.candles.length - 1];
          if (!p) await log(bot, "warn", `Підхопити позицію: на Bybit Demo немає позиції ${g.pair}`);
          else if (g.d && g.d !== dir) await log(bot, "warn", `Підхопити позицію: на біржі ${dir > 0 ? "Long" : "Short"}, а бот ${g.d > 0 ? "Long" : "Short"} — не підхоплено`);
          else if (bot.state?.b?.pos || gridOn(g)) await log(bot, "warn", "Підхопити позицію: у бота вже є угода або це грід-бот — не підхоплено");
          else {
            const q = Math.abs(+p.amt), px = +p.entry, t = live ? live.t : Date.now();
            bot.state.b = { ...(bot.state.b || {}), pos: { q, bf: 1, cost: q * px, n: 1, last: px, first: px, peak: px, real: 0, fd: 0, t1: 0, f: [{ t, p: px, k: "e" }], ...(+g.bz > 0 ? { lots: [q] } : {}), ...(g.d ? {} : { d: dir }) } };
            adoptEv = { kind: "open", notional: q * px, price: px, t: t + tfMs(g.tf || 1), adopt: 1, ...(g.d ? {} : { d: dir }) };
          }
        } catch (e) { await log(bot, "warn", `Підхопити позицію: ${(e as Error).message}`); }
      }
      const blk = mirror || (multi && live) ? riskBlock({ limits: limitsOf(lims.get(bot.user_id)), self: { g, state: bot.state }, peers, now: Date.now() }) : null;
      const entryOk = !blk && !bot.state?.fl?.sa && !braked(cfg, g); // fl.sa — «Пауза до кінця угоди»
      let r: any;
      if (multi) {
        // пара вільна: її не веде інший бот і на рахунку немає позиції (ручної, портфельного бота чи залишку попередньої угоди)
        const free = async (pair: string) => {
          if (!live || !ex) return true;
          const by = owner.get(ownKey(bot, pair));
          let why = by && by !== bot.id ? "на ній уже торгує інший бот" : "";
          try {
            for (const p of why ? [] : new Set([pair, ...(!ex.native && bot.state?.b?.tr?.length ? [g.pair] : [])])) // Binance не має знімка біржі: перевірити й попередню пару
              if ((await ex.positions(p.replace("/", "")))[0]) why = `на рахунку вже є позиція ${p}`;
          } catch (e) { why = `не вдалося перевірити позицію на біржі (${(e as Error).message})`; }
          if (why) await log(bot, "warn", `${pair}: сигнал входу пропущено — ${why}`);
          return !why;
        };
        // адресний запуск (кнопка) нових угод не шукає: їх відкриває лише розклад, щоб два запуски не зайняли одну пару
        r = await processMulti({ g, pairs: pairsOf(cfg), state: bot.state, load, free, live: live && !!ex, scan: !only, entryOk, spans: cfg._sp, now: Date.now() });
        if (r.miss.length) await log(bot, "warn", `Немає свічок: ${r.miss.join(", ")} — сигнали цих пар зараз не перевірено`);
        if (r.opened) {
          g = { ...g, pair: r.pair }; symbol = r.pair.replace("/", ""); m = await load(r.pair);
          bot.state = freshDeal(bot.state, Date.now());
          mirror = live;
          if (live) owner.set(ownKey(bot, r.pair), bot.id);
        } // угоди немає — пара нікому не належить (owners), на біржі робити нічого
        if (mirror || (bot.state?.prx && inDeal(bot.state))) r.state.prx = 1; // «Тестнет» тимчасово вимкнено — угода на біржі лишається за ботом
      } else r = processBot({ g, state: bot.state, candles: m.candles, funding: m.funding, oi: m.oi, now: Date.now(), spans: cfg._sp, entryOk });
      if (adoptEv) r.events.unshift(adoptEv);
      evCount += r.events.length;
      if (tnBots.has(bot.id)) tnBots.get(bot.id)!.state = { ...(bot.state || {}), ...r.state }; // нова угода цього запуску займає ліміт для наступних ботів
      if (live && !multi && !mirror && r.events.length) await log(bot, "warn", `На демо-рахунку вже торгує інший бот ${g.pair} — угоду не продубльовано (позиції злилися б в одну)`);
      await handleBot({
        bot, g, r, symbol, mirror, native: !!ex?.native, ex, risk: mirror || (multi && live) ? { blk } : null,
        save: async (state: unknown) => {
          const ok = await saver(bot)(state);
          if (ok && cmdRes.length) { // стан із командами збережено — позначити їх і повідомити
            const res = cmdRes, notes = cmdNotes; cmdRes = []; cmdNotes = [];
            await markCmds(res);
            for (const n of notes) {
              await log(bot, "info", `Ручна команда: ${n.text}`);
              if (wantMsg(prefsOf(bot.user_id), n.kind === "close" || n.kind === "cancel" ? "close" : "other")) await tgSend(bot.user_id, `Okavo (сервер): ${g.pair} — ${n.text}`);
            }
          }
          return ok;
        },
        log: (level: string, text: string, data: unknown = null) => log(bot, level, text, data && typeof data === "object" ? { ...(data as object), src: m.src } : data),
        card: async (ev: any, text: string) => {
          const pf = prefsOf(bot.user_id);
          if (!wantMsg(pf, ev.kind)) return true; // подію вимкнено в налаштуваннях — нічого не надсилаємо
          if (!wantCard(pf, bot.id, ev.kind)) return false;
          try {
            const t = await tgFor(bot.user_id);
            if (!t?.token || !t?.chat_id) return true;
            const W = tfMs(g.tf || 1), A = m.candles.filter((c: C) => c.t + W <= (ev.t || Date.now()));
            const st: any = r.state?.b || {}, pos = ev.kind === "open" || ev.kind === "dca" ? st.pos : null;
            const trade = ev.trade || (["close", "sl", "liq"].includes(ev.kind) ? st.tr?.[st.tr.length - 1] : null);
            const gx = g.d ? g : { ...g, d: ev.d || st.pos?.d || 1 }; // нейтральний бот — напрям угоди
            const reasons = ev.kind === "open" && pf.parts.logic ? entryReasons(A, gx) : [];
            const spec = cardSpec({ g: gx, ev, pos, trade, candles: A, reasons, exchange: mirror ? (exName === "binance" ? "Binance Testnet" : "Bybit Demo") : "модель Okavo",
              theme: themeFor(pf), n: pf.candles, parts: pf.parts });
            const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/tg-card`, { method: "POST",
              headers: { "content-type": "application/json", "x-runner-secret": runnerSecret },
              body: JSON.stringify({ uid: bot.user_id, spec, caption: cardCaption(text, reasons.slice(1)) }) });
            if (res.ok) return true;
            console.warn("runner: tg-card", res.status);
          } catch (e) { console.warn("runner: tg-card", (e as Error).message); }
          return false; // картка не вийшла — надішлемо текстом
        },
        notify: async (text: string, cat = "other") => {
          if (!wantMsg(prefsOf(bot.user_id), cat)) return;
          try {
            const t = await tgFor(bot.user_id);
            if (t?.token && t?.chat_id) await fetch(`https://api.telegram.org/bot${t.token}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: t.chat_id, text, disable_web_page_preview: true }) });
          } catch (_e) { /* сповіщення не критичні */ }
        },
      });
      done++;
    } catch (e) {
      console.warn("runner bot failed", bot.id, (e as Error).message);
      await log(bot, "error", `Сервер: ${(e as Error).message}`);
    }
    };
  // боти різних користувачів — паралельно (до RUN_PAR груп), боти одного користувача — по черзі:
  // спільні ліміти ризику, один рахунок біржі й одна позиція на символ лишаються послідовними
  const RUN_PAR = 6, BUDGET = 100e3, groups = new Map<string, any[]>();
  let skipped = 0;
  for (const bot of rows ?? []) {
    if (only && bot.id !== only) continue;
    if (!groups.has(bot.user_id)) groups.set(bot.user_id, []);
    groups.get(bot.user_id)!.push(bot);
  }
  // свічки всіх ботів — паралельно наперед (найдовша частина запуску — запити до бірж); помилку побачить сам бот
  for (const bot of rows ?? []) {
    if (only && bot.id !== only) continue;
    try {
      const g: any = botConfig(bot.config);
      if (isMulti(bot.config, bot.state)) { if (!inDeal(bot.state)) continue; g.pair = dealPair(bot.config, bot.state); } // без угоди — свічки лише коли закрилась нова (multi.js)
      const iv = (INTERVAL as Record<number, string>)[+g.tf > 0 && +g.tf < 1 ? Math.round(+g.tf * 60) / 60 : g.tf || 1];
      if (!iv || !/^[A-Z0-9]{2,20}\/USDT$/.test(g.pair || "")) continue;
      const { mk } = marketKey(g, iv);
      if (!mcache.has(mk)) { const pr = marketOf(g, iv); pr.catch(() => {}); mcache.set(mk, pr); }
    } catch (_e) { /* пошкоджений конфіг — помилку запише runBot */ }
  }
  const queue = [...groups.values()];
  const worker = async () => {
    for (let list = queue.shift(); list; list = queue.shift())
      for (const bot of list) {
        if (Date.now() - started > BUDGET) { skipped++; continue; } // запас до ліміту часу функції: решта — наступним запуском
        await runBot(bot);
      }
  };
  await Promise.all(Array.from({ length: Math.min(RUN_PAR, queue.length) }, worker));
  // боти на паузі, яких сервер уже вів із «Тестнет»: один раз зняти їхні лімітні докупівлі на біржі
  let parked = 0;
  for (const bot of paused) {
    const pc = cmdsOf.get(bot.id);
    if (pc?.length) await markCmds(pc.map((c: any) => ({ id: c.id, status: "skipped", text: "бот на паузі — увімкніть бота, щоб виконати команду" })));
    if (only) continue;
    if (Date.now() - started > 110e3) break;
    try {
      const cfg = bot.config || {}, st = bot.state, pair = isMulti(cfg, st) ? dealPair(cfg, st) : cfg.pair;
      if (!st || st.fl?.parked || !cfg._tn || !(cfg.fut ?? 1) || typeof pair !== "string") continue;
      if (isMulti(cfg, st) && !holds(st)) continue; // угоди немає — на біржі нічого знімати
      const exName = cfg._ex === "binance" ? "binance" : "bybit", symbol = pair.replace("/", "");
      const busy = owner.has(ownKey(bot, pair)); // на цій парі вже працює інший бот — його ордери не чіпаємо
      const ex = await exFor(bot.user_id, exName);
      const msg = ex?.native ? await park(ex, { symbol, botId: bot.id }) : null;
      if (!(await saver(bot)({ ...st, pend: [], fl: { ...(st.fl || {}), parked: 1 } }))) continue;
      parked++;
      if (msg && !busy) {
        await log(bot, "warn", msg);
        if (wantMsg(prefsOf(bot.user_id), "other")) try {
          const t = await tgFor(bot.user_id);
          if (t?.token && t?.chat_id) await fetch(`https://api.telegram.org/bot${t.token}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: t.chat_id, text: `Okavo (сервер): ${pair} — ${msg}`, disable_web_page_preview: true }) });
        } catch (_e) { /* сповіщення не критичні */ }
      }
    } catch (e) {
      console.warn("runner park failed", bot.id, (e as Error).message);
      await log(bot, "error", `Сервер (пауза): ${(e as Error).message}`);
    }
  }
  // «Портфельний тренд» (v61, runner/ptrend.js): раз на добу після закриття денної свічки; команда «Закрити все» — одразу
  let ptDone = 0;
  if (!only) {
    const { data: pts, error: pte } = await admin.from("pt_bots").select("id,user_id,status,live,pairs,dep,tv,lo,sf,hz,cmd,state,updated_at").or("status.eq.running,cmd.eq.close");
    if (pte) console.warn("runner: pt_bots", pte.message);
    const dcache = new Map<string, Promise<any>>();
    // випуск стейблкоїнів за останні 30 днів (функція intel, public.mkt_intel) — для фільтра стейблкоїнів портфельного бота
    let stcP: Promise<number[][] | null> | null = null;
    const stcHist = () => (stcP ??= admin.from("mkt_intel").select("t,v").eq("src", "stable").eq("k", "total").gte("t", new Date(Date.now() - 30 * 864e5).toISOString())
      .order("t").then(({ data, error }) => (error || !data?.length ? null : data.map((x: any) => [Date.parse(x.t), +x.v]))));
    const daily = (pair: string) => {
      if (!dcache.has(pair)) { const pr = dailyCloses(pair.replace("/", "")); pr.catch(() => {}); dcache.set(pair, pr); }
      return dcache.get(pair)!;
    };
    for (const pb of pts ?? []) {
      if (Date.now() - started > 110e3) break;
      try {
        // монети, на яких торгує інший серверний бот цього рахунку Bybit Demo, — не чіпати
        const reserved = new Set<string>();
        for (const k of owner.keys()) { const [u, e, p] = String(k).split("|"); if (u === pb.user_id && e === "bybit") reserved.add(p); }
        const ex: any = pb.live ? await exFor(pb.user_id, "bybit") : null;
        let old = pb.updated_at;
        const save = async (state: unknown) => {
          const at = new Date().toISOString();
          const { data, error } = await admin.from("pt_bots").update({ state, updated_at: at }).eq("id", pb.id).eq("updated_at", old).select("id");
          if (error || !data?.length) return false;
          old = at; pb.state = state; return true;
        };
        const notify = async (text: string | null) => { if (text && wantMsg(prefsOf(pb.user_id), "other")) await tgSend(pb.user_id, text); };
        if (pb.cmd === "close") {
          const c = await ptClose({ bot: pb, ex, reserved, now: Date.now() });
          await admin.from("pt_bots").update({ cmd: null, status: "paused" }).eq("id", pb.id).eq("cmd", "close");
          if (await save(c.state)) await notify(`Okavo — портфельний тренд: ${c.state.ev[0].m}`);
          ptDone++; continue;
        }
        const S: Record<string, any> = {};
        for (const p of pb.pairs || []) { try { S[p] = await daily(p); } catch (_e) { /* монета без даних — без неї */ } }
        const r = await ptStep({ bot: pb, S, ex, reserved, now: Date.now(), save, stc: await stcHist() });
        if (r && (await save(r.state))) await notify(r.text);
        ptDone++;
      } catch (e) {
        console.warn("runner pt failed", pb.id, (e as Error).message);
        try {
          const st: any = { ...(pb.state || {}), err: "server" };
          st.ev = [{ t: Date.now(), m: `Сервер: ${(e as Error).message}`.slice(0, 200) }, ...(st.ev || [])].slice(0, 30);
          await admin.from("pt_bots").update({ state: st, updated_at: new Date().toISOString() }).eq("id", pb.id);
        } catch (_e) { /* журнал не критичний */ }
      }
    }
  }
  // щотижневий звіт у Telegram (runner/report.js): понеділок, перший запуск розкладу після 07:00 UTC
  let reports = 0;
  if (!only && reportDue(started)) {
    const byUser = new Map<string, any[]>();
    for (const b of rows ?? []) { try { const g = botConfig(b.config); if (!byUser.has(b.user_id)) byUser.set(b.user_id, []); byUser.get(b.user_id)!.push({ g, cfg: b.config || {}, state: b.state }); } catch (_e) { /* пошкоджений конфіг */ } }
    const { data: ptr } = await admin.from("pt_bots").select("user_id,status,live,state");
    const ptOf = new Map((ptr ?? []).map((p: any) => [p.user_id, p]));
    for (const uid of new Set([...byUser.keys(), ...ptOf.keys()])) {
      if (Date.now() - started > 115e3) break;
      try {
        const text = weekReport({ bots: byUser.get(uid) ?? [], pt: ptOf.get(uid) ?? null, now: Date.now() });
        if (text && wantMsg(prefsOf(uid), "other")) { await tgSend(uid, text); reports++; }
      } catch (e) { console.warn("runner report failed", uid, (e as Error).message); }
    }
  }
  // відмітка для сторожа (pg_cron runner_watchdog): немає відмітки понад 15 хв — тривога адміністраторам у Telegram
  if (!only) {
    const { error: he } = await admin.rpc("runner_beat", { p_ms: Date.now() - started, p_bots: rows?.length ?? 0, p_processed: done });
    if (he) console.warn("runner: runner_beat", he.message);
  }
  return json({ ok: true, bots: rows?.length ?? 0, processed: done, skipped, events: evCount, paused: paused.length, parked, pt: ptDone, reports, ms: Date.now() - started });
});
