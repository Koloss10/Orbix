-- Orbix v72: статистика й щоденник ручної торгівлі зі «Стакану» (Bybit Demo).
-- Біржа зберігає ордери Demo лише 7 днів, тому функція exchange (дія mstat) складає сюди закриті угоди.
-- Рядки пише тільки сервер; користувач бачить лише свої й може змінити лише нотатку та позначку.

create table if not exists public.mn_trades (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[0-9a-zA-Z-]{6,64}$'),
  symbol text not null check (symbol ~ '^[A-Z0-9]{2,30}$'),
  side text not null check (side in ('LONG', 'SHORT')),
  qty numeric not null,
  entry numeric not null,
  exit numeric not null,
  pnl numeric not null,
  fee numeric not null default 0,
  origin text not null check (origin in ('manual', 'unknown')),
  closed_at timestamptz not null,
  note text not null default '' check (char_length(note) <= 500),
  tag text check (tag is null or tag in ('plan', 'emo')),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists mn_trades_user_closed on public.mn_trades (user_id, closed_at desc);

alter table public.mn_trades enable row level security;
revoke all on public.mn_trades from anon, authenticated;
grant select on public.mn_trades to authenticated;
grant update (note, tag) on public.mn_trades to authenticated;
grant all on public.mn_trades to service_role;

drop policy if exists "own mn trades read" on public.mn_trades;
create policy "own mn trades read" on public.mn_trades for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own mn trades update" on public.mn_trades;
create policy "own mn trades update" on public.mn_trades for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "mfa required when enrolled" on public.mn_trades;
create policy "mfa required when enrolled" on public.mn_trades as restrictive for all to authenticated
  using ((select private.mfa_ok())) with check ((select private.mfa_ok()));
