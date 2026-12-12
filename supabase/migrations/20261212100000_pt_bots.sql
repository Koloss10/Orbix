-- Orbix v61: бот «Портфельний тренд» на сервері (один на користувача).
-- Браузер задає кошик монет, суму, ціль волатильності й напрям; runner раз на добу (після закриття денної свічки)
-- рахує цільові частки (рушій ptTarget) і, якщо live = true, перебудовує позиції на Bybit Demo.
-- live = false — лише розрахунок: модель веде віртуальний капітал без ордерів. Стан пише тільки сервер.

create or replace function private.pt_pairs_ok(a text[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(array_length(a, 1) between 3 and 30, false)
     and coalesce((select bool_and(p ~ '^[A-Z0-9]{2,20}/USDT$') from unnest(a) p), false)
     and (select count(distinct p) from unnest(a) p) = array_length(a, 1)
$$;

create table if not exists public.pt_bots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() unique references auth.users (id) on delete cascade,
  status text not null default 'running' check (status in ('running', 'paused')),
  live boolean not null default false,
  pairs text[] not null check (private.pt_pairs_ok(pairs)),
  dep numeric not null check (dep >= 50 and dep <= 1000000),
  tv numeric not null default 0.25 check (tv in (0.15, 0.25, 0.35)),
  lo boolean not null default false,
  cmd text check (cmd is null or cmd = 'close'),
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.pt_bots enable row level security;
revoke all on public.pt_bots from anon, authenticated;
grant select, delete on public.pt_bots to authenticated;
grant insert (pairs, dep, tv, lo, live) on public.pt_bots to authenticated;
grant update (status, live, pairs, dep, tv, lo, cmd) on public.pt_bots to authenticated;
grant all on public.pt_bots to service_role;

drop policy if exists "own pt bot read" on public.pt_bots;
create policy "own pt bot read" on public.pt_bots for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own pt bot insert" on public.pt_bots;
create policy "own pt bot insert" on public.pt_bots for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "own pt bot update" on public.pt_bots;
create policy "own pt bot update" on public.pt_bots for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "own pt bot delete" on public.pt_bots;
create policy "own pt bot delete" on public.pt_bots for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists "mfa required when enrolled" on public.pt_bots;
create policy "mfa required when enrolled" on public.pt_bots as restrictive for all to authenticated
  using ((select private.mfa_ok())) with check ((select private.mfa_ok()));
