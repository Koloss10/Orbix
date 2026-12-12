-- Orbix v63: «Великий капітал» — ринкові дані з публічних джерел, гаманці відомих гравців, новини, підписки на сповіщення.
-- Пише лише функція intel (service_role) щогодини; читати ринкові дані може будь-хто (це публічна інформація).

create table if not exists public.mkt_intel (
  src text not null,            -- stable, etf, fng, cbp, tls, hl, news, brake
  k text not null,              -- ключ у межах джерела: total, btc, eth, BTCUSDT, long…
  t timestamptz not null,       -- час значення (для денних — 00:00 UTC)
  v numeric not null,
  meta jsonb,
  primary key (src, k, t)
);
create index if not exists mkt_intel_recent on public.mkt_intel (src, k, t desc);

create table if not exists public.watch_wallets (
  id bigserial primary key,
  label text not null,          -- як показувати: «Дональд Трамп (особистий)»
  who text not null,            -- група: Трамп, Уряд США, …
  kind text not null check (kind in ('person', 'gov', 'fund', 'company')),
  chain text not null check (chain in ('btc', 'eth')),
  address text not null unique,
  source text not null,         -- звідки відомо, що гаманець належить саме їм (публікація)
  active boolean not null default true,
  bal jsonb,                    -- останні баланси {BTC|ETH|WETH|WBTC|USDC|USDT: кількість}
  bal_at timestamptz
);

create table if not exists public.whale_events (
  id bigserial primary key,
  t timestamptz not null default now(),
  wallet_id bigint not null references public.watch_wallets (id) on delete cascade,
  asset text not null,
  delta numeric not null,       -- зміна кількості (− відтік, + приплив)
  usd numeric not null,
  note text
);
create index if not exists whale_events_t on public.whale_events (t desc);

create table if not exists public.news_items (
  id text primary key,          -- sha1 посилання
  t timestamptz not null,
  src text not null,
  title text not null,
  url text not null,
  score smallint,               -- оцінка AI: −2 дуже погано для ринку … +2 дуже добре
  tag text
);
create index if not exists news_items_t on public.news_items (t desc);

create table if not exists public.intel_subs (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  wallets boolean not null default true,
  capital boolean not null default true,
  news boolean not null default false,
  min_usd numeric not null default 5000000 check (min_usd >= 100000)
);

alter table public.mkt_intel enable row level security;
alter table public.watch_wallets enable row level security;
alter table public.whale_events enable row level security;
alter table public.news_items enable row level security;
alter table public.intel_subs enable row level security;

revoke all on public.mkt_intel, public.watch_wallets, public.whale_events, public.news_items, public.intel_subs from anon, authenticated;
grant select on public.mkt_intel, public.watch_wallets, public.whale_events, public.news_items to anon, authenticated;
grant select, insert, update, delete on public.intel_subs to authenticated;
grant all on public.mkt_intel, public.watch_wallets, public.whale_events, public.news_items, public.intel_subs to service_role;
grant usage, select on sequence public.watch_wallets_id_seq, public.whale_events_id_seq to service_role;

drop policy if exists "public read" on public.mkt_intel;
create policy "public read" on public.mkt_intel for select to anon, authenticated using (true);
drop policy if exists "public read" on public.watch_wallets;
create policy "public read" on public.watch_wallets for select to anon, authenticated using (true);
drop policy if exists "public read" on public.whale_events;
create policy "public read" on public.whale_events for select to anon, authenticated using (true);
drop policy if exists "public read" on public.news_items;
create policy "public read" on public.news_items for select to anon, authenticated using (true);
drop policy if exists "own subs" on public.intel_subs;
create policy "own subs" on public.intel_subs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- портфельний бот: фільтр стейблкоїнів (за замовчуванням увімкнено — перевірено на історії)
alter table public.pt_bots add column if not exists sf boolean not null default true;
grant insert (sf) on public.pt_bots to authenticated;
grant update (sf) on public.pt_bots to authenticated;

-- гаманці з публічною атрибуцією (джерело — у полі source)
insert into public.watch_wallets (label, who, kind, chain, address, source) values
  ('Дональд Трамп (особистий гаманець)', 'Трамп', 'person', 'eth', '0x94845333028b1204fbe14e1278fd4adde46b22ce',
   'Arkham, 16.08.2023: збіг із фінансовою декларацією Трампа (info.arkm.com/announcements/donald-trumps-crypto-holdings-are-now-on-arkham)'),
  ('World Liberty Financial (мультипідпис)', 'Трамп', 'company', 'eth', '0x5be9a4959308a0d0c7bc0870e319314d8d957dbb',
   'Etherscan: мітка «World Liberty: Multisig»; Arkham — головна адреса WLFI'),
  ('Уряд США: конфіскація Bitfinex', 'Уряд США', 'gov', 'btc', 'bc1qazcm763858nkj2dj986etajv6wquslv8uxwczt',
   'Arkham, 05.05.2023: гаманець з 94 643 BTC, вилученими ФБР (info.arkm.com/announcements/the-us-government-is-now-an-entity-on-arkham)')
on conflict (address) do nothing;

-- щогодини о :07 — функція intel (той самий секрет розкладу, що й runner)
select cron.unschedule('orbix-intel') where exists (select 1 from cron.job where jobname = 'orbix-intel');
select cron.schedule('orbix-intel', '7 * * * *', $cron$
  select net.http_post(
    url := 'https://krmnaypaitruhqgaxkfw.supabase.co/functions/v1/intel',
    headers := jsonb_build_object('content-type', 'application/json',
      'x-runner-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'orbix_runner_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000)
$cron$);
