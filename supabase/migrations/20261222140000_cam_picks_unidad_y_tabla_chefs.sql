-- Picks · cada Pick vale 1 y tabla de Chefs (22 dic 2026, pedido de Eduard).
--
-- Antes: puntos = |momio| / 100, igual al acertar que al fallar. Un −1320 acertado
-- daba +13,20 y un +213 acertado +2,13: mandaba quien iba siempre con el favorito.
-- Ahora: acierto = lo que paga el momio por cada 1 (+213 → +2,13; −150 → +0,67),
-- fallo = −1, anulado = 0. La Liga CAM de Picks pide 5 resueltos al mes (eran 10)
-- y la tabla de Chefs usa ese mismo mínimo.
--
-- Los meses ya cerrados (cam_league_seasons / cam_league_history) no cambian.
-- Para volver atrás: ver el bloque «Deshacer» al final.
begin;

-- 1 · Copia de los puntos anteriores.
create schema if not exists cam_backup;
create table if not exists cam_backup.pick_points_20261222 as
  select id, user_id, outcome, american_odds, result_points, settled_at, now() as saved_at
    from public.ae_community_picks;
alter table cam_backup.pick_points_20261222 enable row level security;
revoke all on cam_backup.pick_points_20261222 from public, anon, authenticated;

-- 2 · La regla vive en la columna generada: recalcula de una vez todos los Picks.
alter table public.ae_community_picks
  alter column result_points set expression as (
    case
      when outcome = 'won' and american_odds > 0 then round(american_odds::numeric / 100, 2)
      when outcome = 'won' then round(100::numeric / abs(american_odds)::numeric, 2)
      when outcome = 'lost' then (-1)::numeric
      else 0::numeric
    end);

-- 3 · Mínimo de la Liga CAM de Picks.
update public.cam_league_competitions set minimum = 5 where id = 'picks';

-- 4 · Tabla de Chefs en una sola llamada: diez primeros, diez últimos, los tres del
--     Olimpo con sus tres mejores Picks y la fila de quien mira.
create or replace function public.cam_chef_table(p_period text default 'month')
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_viewer uuid := auth.uid();
  v_month date := date_trunc('month', now() at time zone 'America/Toronto')::date;
  v_need integer;
  v_result jsonb;
begin
  if p_period is null or p_period not in ('month', 'all') then
    raise exception 'Periodo inválido' using errcode = '22023';
  end if;
  select greatest(1, coalesce(max(c.minimum), 5)) into v_need
    from public.cam_league_competitions c where c.id = 'picks';

  with src as (
    select p.id, p.user_id, p.author, p.title, p.american_odds, p.event_date,
           -- Solo lo que hace falta para nombrar el Pick.
           (select jsonb_agg(jsonb_build_object('event', l.leg->'event', 'selection', l.leg->'selection', 'sport', l.leg->'sport') order by l.n)
              from jsonb_array_elements(case when jsonb_typeof(p.legs) = 'array' then p.legs else '[]'::jsonb end) with ordinality l(leg, n)) as legs,
           p.outcome, p.result_points::numeric as pts, p.settled_at
      from public.ae_community_picks p
     where not p.hidden and p.moderation_status = 'approved'
       and p.outcome in ('won', 'lost') and p.settled_at is not null
       and (p_period = 'all'
            or date_trunc('month', p.settled_at at time zone 'America/Toronto')::date = v_month)
  ), totals as (
    select s.user_id, count(*)::integer as played,
           (count(*) filter (where s.outcome = 'won'))::integer as won,
           sum(s.pts) as points, min(s.settled_at) as first_result, max(s.author) as author
      from src s group by s.user_id
  ), ranked as (
    -- Mismo orden que la Liga CAM (cam_competitive.refresh_month).
    select t.*, row_number() over (order by t.points desc, t.won desc, 1.0 * t.won / t.played desc,
                                            t.first_result, t.user_id)::integer as pos,
           count(*) over ()::integer as total
      from totals t where t.played >= v_need
  ), shown as (
    select r.*, coalesce(nullif(left(a.username, 40), ''), nullif(left(r.author, 40), ''), 'Aficionado') as username
      from ranked r left join public.ae_auth_accounts a on a.user_id = r.user_id
     where r.pos <= 10 or r.pos > r.total - 10 or r.user_id = v_viewer
  ), lines as (
    select h.pos, jsonb_build_object(
      'position', h.pos, 'user_id', h.user_id, 'username', h.username,
      'played', h.played, 'won', h.won, 'lost', h.played - h.won, 'points', h.points,
      -- Un mes: sube el 20 % mejor (hacia arriba) y baja el 20 % peor (hacia abajo).
      'zone', case when p_period <> 'month' then null
                   when h.pos <= greatest(1, ceil(h.total * .2)) then 'ascenso'
                   when h.pos > h.total - floor(h.total * .2) then 'descenso' end,
      'mine', h.user_id = v_viewer,
      'form', (select jsonb_agg(f.outcome order by f.event_date, f.settled_at, f.id)
                 from (select s.id, s.outcome, s.event_date, s.settled_at from src s
                        where s.user_id = h.user_id
                        order by s.event_date desc nulls last, s.settled_at desc, s.id desc limit 5) f),
      'best', (select jsonb_agg(jsonb_build_object('id', b.id, 'title', b.title, 'legs', b.legs,
                        'american_odds', b.american_odds, 'event_date', b.event_date, 'points', b.pts)
                        order by b.pts desc, b.event_date desc, b.id)
                 from (select s.* from src s where s.user_id = h.user_id and s.outcome = 'won'
                        order by s.pts desc, s.event_date desc, s.id
                        limit case when h.pos <= 3 then 3 else 1 end) b),
      -- El que se le quemó: el fallo con el momio más favorito.
      'burnt', (select jsonb_build_object('id', b.id, 'title', b.title, 'legs', b.legs,
                        'american_odds', b.american_odds, 'event_date', b.event_date, 'points', b.pts)
                  from src b where b.user_id = h.user_id and b.outcome = 'lost'
                 order by case when b.american_odds < 0 then 100.0 / abs(b.american_odds)
                               else b.american_odds / 100.0 end, b.event_date desc, b.id limit 1)
    ) as line
      from shown h
  )
  select jsonb_build_object(
    'period', p_period, 'month', v_month, 'required', v_need,
    'total', (select count(*) from ranked),
    'rows', coalesce((select jsonb_agg(l.line order by l.pos) from lines l), '[]'::jsonb),
    'me', case when v_viewer is null then null else jsonb_build_object(
      'played', coalesce((select t.played from totals t where t.user_id = v_viewer), 0),
      'position', (select r.pos from ranked r where r.user_id = v_viewer)) end)
    into v_result;
  return v_result;
end;
$function$;
revoke all on function public.cam_chef_table(text) from public;
grant execute on function public.cam_chef_table(text) to anon, authenticated, service_role;

-- 5 · Las clasificaciones que lee el conector de Claude, con el mismo mínimo.
create or replace function public.ae_pick_result_ranking(p_period text default 'month'::text)
returns table(user_id uuid, username text, points numeric, correct_picks bigint, total_resolved bigint)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if p_period is null or p_period not in ('month','all') then
    raise exception 'Periodo inválido';
  end if;
  return query
    select p.user_id, max(coalesce(nullif(p.author,''),'Aficionado'))::text,
           sum(p.result_points)::numeric(12,2),
           count(*) filter (where p.outcome='won'), count(*)
      from public.ae_community_picks p
     where not p.hidden and p.moderation_status='approved'
       and p.outcome in ('won','lost','void') and p.settled_at is not null
       and (p_period='all' or date_trunc('month',p.settled_at at time zone 'America/Toronto')
            = date_trunc('month',now() at time zone 'America/Toronto'))
     group by p.user_id
    having count(*) filter (where p.outcome in ('won','lost'))
           >= (select greatest(1,coalesce(max(c.minimum),5)) from public.cam_league_competitions c where c.id='picks')
     order by sum(p.result_points) desc, count(*) filter (where p.outcome='won') desc, p.user_id
     limit 10;
end
$function$;
create or replace function public.ae_pick_result_ranking_worst(p_period text default 'month'::text)
returns table(user_id uuid, username text, points numeric, correct_picks bigint, total_resolved bigint)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if p_period is null or p_period not in ('month','all') then
    raise exception 'Periodo inválido';
  end if;
  return query
    select p.user_id, max(coalesce(nullif(p.author,''),'Aficionado'))::text,
           sum(p.result_points)::numeric(12,2),
           count(*) filter (where p.outcome='won'), count(*)
      from public.ae_community_picks p
     where not p.hidden and p.moderation_status='approved'
       and p.outcome in ('won','lost','void') and p.settled_at is not null
       and (p_period='all' or date_trunc('month',p.settled_at at time zone 'America/Toronto')
            = date_trunc('month',now() at time zone 'America/Toronto'))
     group by p.user_id
    having count(*) filter (where p.outcome in ('won','lost'))
           >= (select greatest(1,coalesce(max(c.minimum),5)) from public.cam_league_competitions c where c.id='picks')
     order by sum(p.result_points) asc, count(*) filter (where p.outcome='won') asc, p.user_id
     limit 10;
end
$function$;

-- 6 · La clasificación del mes abierto se rehace ya con la regla nueva
--     (el cron cam-monthly-leagues la repite cada 15 minutos).
select cam_competitive.refresh_month(date_trunc('month', now() at time zone 'America/Toronto')::date);

commit;

-- Deshacer:
--   alter table public.ae_community_picks alter column result_points set expression as (
--     case when outcome = 'won' then round(abs(american_odds)::numeric / 100, 2)
--          when outcome = 'lost' then -round(abs(american_odds)::numeric / 100, 2) else 0::numeric end);
--   update public.cam_league_competitions set minimum = 10 where id = 'picks';
--   drop function if exists public.cam_chef_table(text);
--   select cam_competitive.refresh_month(date_trunc('month', now() at time zone 'America/Toronto')::date);
