// Orbix: приймач сигналів TradingView (вебхук) для серверного бота — v55.
// POST /functions/v1/tv-hook?t=<токен бота> з текстом сповіщення (buy / sell / close або JSON {"action": ...}).
// Токен (48 hex) видає власник бота в Orbix (RPC tv_token_new, 2FA); у базі — лише його SHA-256.
// Функція нічого не торгує сама: записує ручну команду бота (go / close) у public.bot_commands через tv_hook_take —
// далі як кнопки на картці (runner/commands.js, ліміти ризику, CAS перед біржею). verify_jwt вимкнено (TradingView не має JWT).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { parseTv, sha256Hex, TOKEN } from "./logic.js";

const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return out({ error: "method not allowed" }, 405);
  const t = new URL(req.url).searchParams.get("t") || "";
  if (!TOKEN.test(t)) return out({ error: "bad token" }, 401);
  const len = +(req.headers.get("content-length") || 0);
  if (len > 4000) return out({ error: "too large" }, 413);
  const act = parseTv((await req.text()).slice(0, 4000));
  if (!act) return out({ error: "unknown action: use buy, sell or close" }, 400);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await admin.rpc("tv_hook_take", { p_hash: await sha256Hex(t), p_act: act });
  if (error) { console.warn("tv-hook", error.message); return out({ error: "server error" }, 500); }
  return out({ ok: data === "queued", result: data }, data === "unknown" ? 401 : 200);
});
