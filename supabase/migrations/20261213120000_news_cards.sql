-- Новини «Великого капіталу» як картки: фото з RSS і переклад/переказ AI мовою програми.
-- i18n: {"uk": {"t": "заголовок", "s": "коротко суть"}} — ключ мови як у <html lang>.
alter table public.news_items add column if not exists img text;
alter table public.news_items add column if not exists i18n jsonb;
alter table public.news_items drop constraint if exists news_items_img_https;
alter table public.news_items add constraint news_items_img_https check (img is null or img ~ '^https://');
