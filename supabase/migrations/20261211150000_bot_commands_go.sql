-- Orbix v53: ручна команда «Почати угоду зараз» (go) для серверного бота.
--   go — відкрити угоду на найближчій закритій свічці без сигналу входу; amount — напрям для нейтрального бота (1 Long / −1 Short),
--   для Long/Short бота — порожній. Старий runner нову команду пропускає як «невідома команда».

alter table public.bot_commands drop constraint if exists bot_commands_kind_check;
alter table public.bot_commands add constraint bot_commands_kind_check
  check (kind in ('close', 'cancel', 'stop_after', 'resume', 'resync', 'add', 'go'));

alter table public.bot_commands drop constraint if exists bot_commands_amount_check;
alter table public.bot_commands add constraint bot_commands_amount_check
  check (
    (kind = 'add' and amount > 0 and amount <= 1000000)
    or (kind = 'go' and (amount is null or amount in (-1, 1)))
    or (kind not in ('add', 'go') and amount is null)
  );
