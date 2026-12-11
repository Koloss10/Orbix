-- Orbix v53: ліміти кількості одночасних угод серверних ботів на демо-біржі.
--   risk_max_deals — усього угод разом; risk_max_long / risk_max_short — окремо Long і Short.
-- null — ліміт вимкнено (за замовчуванням). Діють у runner/risk.js так само, як ліміти в USDT: нова угода не відкривається.
alter table public.profiles
  add column if not exists risk_max_deals integer check (risk_max_deals is null or risk_max_deals between 1 and 1000),
  add column if not exists risk_max_long integer check (risk_max_long is null or risk_max_long between 1 and 1000),
  add column if not exists risk_max_short integer check (risk_max_short is null or risk_max_short between 1 and 1000);
