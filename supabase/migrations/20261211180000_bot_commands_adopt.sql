-- Orbix v57: ручна команда «Підхопити позицію з біржі» (adopt) для серверного бота на Bybit Demo.
-- Сервер бере наявну позицію пари на біржі під керування бота (сітка, TP, SL). Старий runner команду пропускає.
alter table public.bot_commands drop constraint if exists bot_commands_kind_check;
alter table public.bot_commands add constraint bot_commands_kind_check
  check (kind in ('close', 'cancel', 'stop_after', 'resume', 'resync', 'add', 'go', 'adopt'));
