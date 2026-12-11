-- Orbix v55: сигнали TradingView (вебхук) для серверного бота.
-- private.tv_hooks — токен бота (лише SHA-256), час останнього сигналу (обмеження частоти).
-- public.tv_token_new / tv_token_drop / tv_token_info — для власника бота (2FA); public.tv_hook_take — лише для service_role
-- (функція tv-hook): перетворює сигнал на ручну команду бота (go / close) у public.bot_commands, тригер будить runner.
create table if not exists private.tv_hooks (
  bot_id uuid primary key references public.bots (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  last_at timestamptz,
  last_act text
);
revoke all on private.tv_hooks from public, anon, authenticated;

create or replace function public.tv_token_new(p_bot uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_tok text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not private.mfa_ok() then raise exception 'mfa required'; end if;
  if not exists (select 1 from public.bots b where b.id = p_bot and b.user_id = auth.uid()) then raise exception 'not your bot'; end if;
  v_tok := encode(extensions.gen_random_bytes(24), 'hex');
  insert into private.tv_hooks (bot_id, user_id, token_hash) values (p_bot, auth.uid(), encode(extensions.digest(v_tok, 'sha256'), 'hex'))
    on conflict (bot_id) do update set token_hash = excluded.token_hash, created_at = now(), last_at = null, last_act = null;
  return v_tok;
end $$;

create or replace function public.tv_token_drop(p_bot uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not private.mfa_ok() then raise exception 'mfa required'; end if;
  delete from private.tv_hooks h where h.bot_id = p_bot and h.user_id = auth.uid();
end $$;

create or replace function public.tv_token_info(p_bot uuid) returns table (created_at timestamptz, last_at timestamptz, last_act text)
language sql stable security definer set search_path = '' as $$
  select h.created_at, h.last_at, h.last_act from private.tv_hooks h where h.bot_id = p_bot and h.user_id = auth.uid();
$$;

-- результат: queued | unknown | rate | off | busy
create or replace function public.tv_hook_take(p_hash text, p_act text) returns text
language plpgsql security definer set search_path = '' as $$
declare h private.tv_hooks%rowtype; b public.bots%rowtype; v_kind text; v_amt numeric;
begin
  if p_act not in ('long', 'short', 'close') then return 'unknown'; end if;
  select * into h from private.tv_hooks where token_hash = p_hash for update;
  if not found then return 'unknown'; end if;
  if h.last_at is not null and h.last_at > now() - interval '10 seconds' then return 'rate'; end if;
  update private.tv_hooks set last_at = now(), last_act = p_act where bot_id = h.bot_id;
  select * into b from public.bots where id = h.bot_id;
  if b.status <> 'running' or not coalesce((b.config ->> '_srv')::boolean, false) then return 'off'; end if;
  if p_act = 'close' then v_kind := 'close';
  elsif b.side = 'neutral' then v_kind := 'go'; v_amt := case when p_act = 'long' then 1 else -1 end;
  elsif (b.side = 'long') = (p_act = 'long') then v_kind := 'go';
  else v_kind := 'close'; -- протилежний сигнал для Long/Short бота — вихід з угоди (як у стратегіях TradingView)
  end if;
  insert into public.bot_commands (bot_id, user_id, kind, amount) values (b.id, b.user_id, v_kind, v_amt)
    on conflict do nothing;
  if not found then return 'busy'; end if;
  return 'queued';
end $$;

revoke all on function public.tv_token_new(uuid), public.tv_token_drop(uuid), public.tv_token_info(uuid) from public, anon;
grant execute on function public.tv_token_new(uuid), public.tv_token_drop(uuid), public.tv_token_info(uuid) to authenticated;
revoke all on function public.tv_hook_take(text, text) from public, anon, authenticated;
grant execute on function public.tv_hook_take(text, text) to service_role;
