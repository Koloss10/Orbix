-- Портфельний тренд: періоди тренду (днів) для кожного бота окремо. Наявні боти лишаються на 7/14/28/56;
-- «спокійний» варіант — 14/28/56 (перевірка 2022–2026: okavo-notes, strategii/README.md).
alter table public.pt_bots add column if not exists hz text not null default '7,14,28,56';
alter table public.pt_bots drop constraint if exists pt_bots_hz_check;
alter table public.pt_bots add constraint pt_bots_hz_check check (hz in ('7,14,28,56', '14,28,56'));
grant insert (hz) on public.pt_bots to authenticated;
grant update (hz) on public.pt_bots to authenticated;
