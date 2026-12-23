-- 23 dic 2026, pedido de Eduard: sin comentarios, votos ni «me gusta» automáticos en las noticias.
-- Takes y Picks siguen igual. Para reactivarlo: update cam_editorial.community_config set news_enabled = true;
alter table cam_editorial.community_config
  add column if not exists news_enabled boolean not null default false;

create or replace function cam_editorial.skip_news_activity()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if new.action in ('article_comment','article_like','article_comment_like')
    and not exists (select 1 from cam_editorial.community_config where id and news_enabled) then
    return null;
  end if;
  return new;
end;
$function$;

revoke all on function cam_editorial.skip_news_activity() from public, anon, authenticated;

drop trigger if exists skip_news_activity on cam_editorial.automatic_activity;
create trigger skip_news_activity
  before insert on cam_editorial.automatic_activity
  for each row execute function cam_editorial.skip_news_activity();
