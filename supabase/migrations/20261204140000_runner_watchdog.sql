-- Сторож сервера: runner після кожного розкладового запуску відмічається (runner_beat);
-- pg_cron щоп'ять хвилин перевіряє відмітку і, якщо успішного запуску не було понад 15 хв,
-- надсилає адміністраторам повідомлення в Telegram (їхній бот із налаштувань Orbix), не частіше разу на годину,
-- а коли сервер знову працює — повідомлення про відновлення.
create table if not exists private.runner_health (
  id int primary key default 1 check (id = 1),
  last_ok timestamptz,
  last_ms int,
  bots int,
  processed int,
  alerted_at timestamptz
);
alter table private.runner_health enable row level security;
insert into private.runner_health (id) values (1) on conflict do nothing;

-- надіслати текст усім адміністраторам, у кого налаштовано Telegram
create or replace function private.admin_tg(p_text text)
returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select t.token, t.chat_id from private.admins a cross join lateral public.tg_secret_for(a.user_id) t
           where t.token is not null and t.chat_id is not null loop
    perform net.http_post(url := 'https://api.telegram.org/bot' || r.token || '/sendMessage',
      headers := jsonb_build_object('content-type', 'application/json'),
      body := jsonb_build_object('chat_id', r.chat_id, 'text', p_text, 'disable_web_page_preview', true));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.admin_tg(text) from public, anon, authenticated;

-- відмітка успішного запуску (викликає лише runner із ключем service_role)
create or replace function public.runner_beat(p_ms int, p_bots int, p_processed int)
returns void language plpgsql security definer set search_path = '' as $$
declare was timestamptz;
begin
  select alerted_at into was from private.runner_health where id = 1 for update;
  update private.runner_health set last_ok = now(), last_ms = p_ms, bots = p_bots, processed = p_processed, alerted_at = null where id = 1;
  if was is not null then
    perform private.admin_tg('✅ Orbix: сервер ботів знову працює (оброблено ' || p_processed || ' з ' || p_bots || ' ботів).');
  end if;
end $$;
revoke all on function public.runner_beat(int, int, int) from public, anon, authenticated;
grant execute on function public.runner_beat(int, int, int) to service_role;

-- перевірка розкладом: немає успішного запуску понад 15 хв → тривога (не частіше разу на годину)
create or replace function private.runner_watchdog()
returns void language plpgsql security definer set search_path = '' as $$
declare h private.runner_health;
begin
  select * into h from private.runner_health where id = 1 for update;
  if h.last_ok is null or h.last_ok > now() - interval '15 minutes' then return; end if;
  if h.alerted_at is not null and h.alerted_at > now() - interval '1 hour' then return; end if;
  perform private.admin_tg('⚠️ Orbix: сервер ботів не мав успішного запуску ' ||
    round(extract(epoch from now() - h.last_ok) / 60) || ' хв. Боти не обробляються — перевірте функцію runner і розклад orbix-runner у Supabase.');
  update private.runner_health set alerted_at = now() where id = 1;
end $$;
revoke all on function private.runner_watchdog() from public, anon, authenticated;

select cron.schedule('orbix-runner-watchdog', '2-59/5 * * * *', 'select private.runner_watchdog()');
