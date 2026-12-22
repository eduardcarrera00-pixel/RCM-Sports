-- Quinielas · la clasificación con el formato de Chefs y El Olimpo (22 dic 2026, pedido de Eduard).
--
-- 1 · Las clasificaciones de NFL y Fútbol deshacen los empates como la Liga CAM (puntos,
--     aciertos, porcentaje y quién tuvo antes su primer resultado). Antes dos personas
--     podían compartir puesto (1, 1, 2…), y El Olimpo necesita un I, un II y un III.
--     Solo cambia el número de puesto: ni un punto ni un acierto.
-- 2 · cam_quiniela_table(deporte, periodo, competición): una llamada con toda la tabla,
--     los últimos 5 de cada uno, su acierto más improbable, el favorito que le falló y,
--     para los tres primeros, sus últimos aciertos. Solo lectura.
--
-- Solo enseña partidos terminados: nadie ve lo que otro eligió antes de que se juegue.
-- Para volver atrás: ver el bloque «Deshacer» al final.
begin;

create or replace function public.cam_nfl_leaderboard(p_scope text, p_season integer, p_week integer default null, p_month text default null)
returns table(rank_position bigint, user_id uuid, username text, points bigint, hits bigint, resolved bigint, accuracy numeric)
language plpgsql
stable security definer
set search_path to ''
as $function$
begin
 if p_scope not in ('week','month','season','all') or p_season not between 2020 and 2100
 or (p_scope='week' and (p_week is null or p_week not between 1 and 22))
 or (p_scope='month' and (p_month is null or p_month !~ '^[0-9]{4}-[0-9]{2}$'))
 then raise exception 'Periodo inválido'; end if;
 return query
 with base as (
  select p.user_id, p.awarded_points::bigint pts, (p.team_id=g.winner_id)::int::bigint wins, 1::bigint total, g.kickoff happened
  from public.cam_nfl_picks p join public.cam_nfl_games g on g.id=p.game_id
  where g.status='final' and g.winner_id is not null and (p_scope='all' or g.season=p_season)
  and (p_scope<>'week' or g.week=p_week)
  and (p_scope<>'month' or to_char(g.kickoff at time zone 'America/New_York','YYYY-MM')=p_month)
  union all
  select a.user_id, a.points::bigint, a.hits::bigint, a.total::bigint, null::timestamptz
  from public.cam_nfl_adjustments a
  where (p_scope='all' or a.season=p_season)
  and (p_scope<>'week' or a.week=p_week)
  and (p_scope<>'month' or (select to_char(min(g2.kickoff) at time zone 'America/New_York','YYYY-MM')
       from public.cam_nfl_games g2 where g2.season=a.season and g2.week=a.week)=p_month)
  union all
  select pr.user_id, pr.awarded_points::bigint, (pr.awarded_points > 0)::int::bigint, 1::bigint, null::timestamptz
  from public.ae_take_predictions pr join public.ae_take_questions q on q.id=pr.question_id
  where p_scope in ('season','all') and q.competition='nfl' and q.status='settled'
  and pr.awarded_points is not null
  and (p_scope='all' or substring(q.season from '[0-9]{4}')::int=p_season)
 ), totals as (
  select b.user_id, sum(b.pts)::bigint pts, sum(b.wins)::bigint wins, sum(b.total)::bigint total, min(b.happened) first_result
  from base b group by b.user_id
 ), ranked as (
 select t.*,round(100.0*t.wins/nullif(t.total,0),1) pct,
 -- Mismo desempate que la Liga CAM (cam_competitive.refresh_month).
 row_number() over(order by t.pts desc,t.wins desc,
 (100.0*t.wins/nullif(t.total,0)) desc nulls last,t.first_result nulls last,t.user_id) pos from totals t
 )
 select r.pos,r.user_id,
 coalesce(nullif(left(a.username,40),''),nullif(left(u.raw_user_meta_data->>'username',40),''),'Aficionado')::text,
 r.pts,r.wins,r.total,r.pct
 from ranked r join auth.users u on u.id=r.user_id
 left join public.ae_auth_accounts a on a.user_id=r.user_id
 order by r.pos,r.user_id;
end $function$;

create or replace function public.cam_football_leaderboard(p_scope text, p_season integer, p_competition text default null, p_matchday integer default null, p_month text default null)
returns table(rank_position bigint, user_id uuid, username text, points bigint, hits bigint, resolved bigint, accuracy numeric)
language plpgsql
stable security definer
set search_path to ''
as $function$
begin
 if p_scope not in ('matchday','month','season','all') or p_season not between 2020 and 2100
 or (p_competition is not null and p_competition not in ('laliga','premier','ligamx','champions'))
 or (p_scope='matchday' and (p_matchday is null or p_matchday not between 1 and 60 or p_competition is null))
 or (p_scope='month' and (p_month is null or p_month !~ '^[0-9]{4}-[0-9]{2}$'))
 then raise exception 'Periodo inválido'; end if;
 return query
 with base as (
 select l.user_id, l.points::bigint pts, l.won, l.kickoff happened
 from cam_football_private.ledger l
 where (p_scope='all' or l.season=p_season)
 and (p_competition is null or l.competition=p_competition)
 and (p_scope<>'matchday' or l.matchday=p_matchday)
 and (p_scope<>'month' or to_char(l.kickoff at time zone 'America/Toronto','YYYY-MM')=p_month)
 union all
 select pr.user_id, pr.awarded_points::bigint, pr.awarded_points > 0, null::timestamptz
 from public.ae_take_predictions pr join public.ae_take_questions q on q.id=pr.question_id
 where p_scope in ('season','all') and q.status='settled' and pr.awarded_points is not null
 and q.competition in ('laliga','premier','ligamx','champions')
 and (p_competition is null or q.competition=p_competition)
 and (p_scope='all' or substring(q.season from '[0-9]{4}')::int=p_season)
 ), totals as (
 select b.user_id, sum(b.pts)::bigint pts,
 count(*) filter (where b.won)::bigint wins, count(*)::bigint total, min(b.happened) first_result
 from base b
 group by b.user_id
 ), ranked as (
 select t.*,round(100.0*t.wins/nullif(t.total,0),1) pct,
 -- Mismo desempate que la Liga CAM (cam_competitive.refresh_month).
 row_number() over(order by t.pts desc,t.wins desc,
 (100.0*t.wins/nullif(t.total,0)) desc nulls last,t.first_result nulls last,t.user_id) pos from totals t
 )
 select r.pos,r.user_id,
 coalesce(nullif(left(a.username,40),''),nullif(left(u.raw_user_meta_data->>'username',40),''),'Aficionado')::text,
 r.pts,r.wins,r.total,r.pct
 from ranked r join auth.users u on u.id=r.user_id
 left join public.ae_auth_accounts a on a.user_id=r.user_id
 order by r.pos,r.user_id;
end $function$;

create or replace function public.cam_quiniela_table(p_sport text, p_period text default 'all', p_competition text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_viewer uuid := auth.uid();
  v_today date := (now() at time zone 'America/Toronto')::date;
  v_month date := date_trunc('month', v_today)::date;
  -- Las dos temporadas (NFL y las cuatro ligas) cambian de año en verano.
  v_season integer := extract(year from v_today)::integer - case when extract(month from v_today) < 7 then 1 else 0 end;
  v_result jsonb;
begin
  if p_sport is null or p_sport not in ('nfl', 'football') or p_period is null or p_period not in ('month', 'all')
     or (p_competition is not null and (p_sport <> 'football' or p_competition not in ('laliga', 'premier', 'ligamx', 'champions'))) then
    raise exception 'Clasificación inválida' using errcode = '22023';
  end if;

  with board as (
    -- Puestos, puntos, aciertos y total: los mismos del resto de la web.
    select b.* from public.cam_nfl_leaderboard(p_period, v_season, null, to_char(v_month, 'YYYY-MM')) b where p_sport = 'nfl'
    union all
    select b.* from public.cam_football_leaderboard(p_period, v_season, p_competition, null, to_char(v_month, 'YYYY-MM')) b where p_sport = 'football'
  ), games as (
    select g.id, g.kickoff, g.home_id, g.away_id, h.name as home, a.name as away, g.home_score, g.away_score,
           case g.winner_id when g.home_id then 'home' when g.away_id then 'away' end as outcome, 'nfl'::text as competition,
           g.odds_home, null::integer as odds_draw, g.odds_away,
           g.probability_home, null::numeric as probability_draw, g.probability_away
      from public.cam_nfl_games g left join public.nfl_teams h on h.id = g.home_id left join public.nfl_teams a on a.id = g.away_id
     where p_sport = 'nfl' and g.status = 'final' and g.winner_id is not null
    union all
    select g.id, g.kickoff, g.home_id, g.away_id, coalesce(h.short_name, h.name), coalesce(a.short_name, a.name), g.home_score, g.away_score,
           g.outcome, g.competition, g.odds_home, g.odds_draw, g.odds_away, g.probability_home, g.probability_draw, g.probability_away
      from public.cam_football_games g left join public.cam_football_teams h on h.id = g.home_id left join public.cam_football_teams a on a.id = g.away_id
     where p_sport = 'football' and g.status = 'final' and g.outcome is not null
       and (p_competition is null or g.competition = p_competition)
  ), played as (
    select g.* from games g
     where p_period = 'all' or date_trunc('month', g.kickoff at time zone 'America/Toronto')::date = v_month
  ), chosen as (
    select p.user_id, p.game_id, case p.team_id when g.home_id then 'home' else 'away' end as pick
      from public.cam_nfl_picks p join played g on g.id = p.game_id where p_sport = 'nfl' and p.awarded_points is not null
    union all
    select p.user_id, p.game_id, p.pick
      from public.cam_football_picks p join played g on g.id = p.game_id where p_sport = 'football' and p.awarded_points is not null
  ), src as (
    select c.user_id, g.id, g.kickoff, c.pick = g.outcome as won, w.chance,
           -- Improbable: no era el favorito y le daban menos del 40 %.
           coalesce(w.chance < .40 and w.chance < greatest(g.probability_home, g.probability_draw, g.probability_away), false) as rare,
           jsonb_build_object('id', g.id, 'competition', g.competition, 'pick', c.pick, 'home', g.home, 'away', g.away,
             'home_score', g.home_score, 'away_score', g.away_score, 'day', (g.kickoff at time zone 'America/Toronto')::date,
             'odds', w.odds, 'chance', round(100 * w.chance)) as line
      from chosen c join played g on g.id = c.game_id
      cross join lateral (select
        case c.pick when 'home' then g.probability_home when 'away' then g.probability_away else g.probability_draw end as chance,
        case c.pick when 'home' then g.odds_home when 'away' then g.odds_away else g.odds_draw end as odds) w
  ), started as (
    select s.user_id, min(s.kickoff) as first_at from src s group by s.user_id
  ), lines as (
    select b.rank_position as pos, jsonb_build_object(
      'position', b.rank_position, 'user_id', b.user_id, 'username', b.username,
      'played', b.resolved, 'won', b.hits, 'lost', greatest(0, b.resolved - b.hits), 'points', b.points, 'accuracy', b.accuracy,
      'mine', coalesce(b.user_id = v_viewer, false),
      -- Los rangos salen del mes y, en Fútbol, de las cuatro ligas juntas.
      'zone', case when p_period = 'month' and p_competition is null then (
          select case when s.zone = 'ascenso' then 'ascenso'
                      when s.zone in ('descenso', 'inactividad')
                        or (s.eligible and s.position > s.participants - floor(s.participants * .2)) then 'descenso' end
            from public.cam_league_standings s
           where s.competition = p_sport and s.season_month = v_month and s.user_id = b.user_id) end,
      -- Para «Peores»: al menos la mitad de los partidos del mes (como pide la Liga CAM);
      -- en el histórico, la mitad desde que empezó. Faltar no es fallar.
      'regular', b.resolved >= 3 and coalesce(2 * b.resolved >= (select count(*) from played g
                   where p_period = 'month' or g.kickoff >= t.first_at), false),
      'form', (select jsonb_agg(case when f.won then 'won' else 'lost' end order by f.kickoff, f.id)
                 from (select s.id, s.won, s.kickoff from src s where s.user_id = b.user_id
                        order by s.kickoff desc, s.id desc limit 5) f),
      'best', best.line,
      'recent', case when b.rank_position <= 3 then (
          select jsonb_agg(r.line order by r.kickoff desc, r.id desc)
            from (select s.line, s.kickoff, s.id from src s
                   where s.user_id = b.user_id and s.won and s.id is distinct from best.id
                   order by s.kickoff desc, s.id desc limit 3) r) end,
      'burnt', (select s.line from src s where s.user_id = b.user_id and not s.won and s.chance is not null
                 order by s.chance desc, s.kickoff desc, s.id limit 1)
    ) as line
      from board b left join started t on t.user_id = b.user_id
      left join lateral (select s.id, s.line from src s where s.user_id = b.user_id and s.won and s.rare
                          order by s.chance, s.kickoff desc, s.id limit 1) best on true
     where b.rank_position <= 200 or b.user_id = v_viewer
  )
  select jsonb_build_object(
    'sport', p_sport, 'period', p_period, 'competition', p_competition, 'month', v_month,
    'total', (select count(*) from board),
    'rows', coalesce((select jsonb_agg(l.line order by l.pos) from lines l), '[]'::jsonb),
    'signed', v_viewer is not null)
    into v_result;
  return v_result;
end;
$function$;

revoke all on function public.cam_quiniela_table(text, text, text) from public;
grant execute on function public.cam_quiniela_table(text, text, text) to anon, authenticated, service_role;
comment on function public.cam_quiniela_table(text, text, text) is
  'Clasificación de las quinielas (NFL y Fútbol) con el formato de Chefs: últimos 5, acierto más improbable y El Olimpo.';

commit;

-- Deshacer:
--   drop function public.cam_quiniela_table(text, text, text);
--   y volver a crear cam_nfl_leaderboard y cam_football_leaderboard como están en
--   20261218220000_cam_campeon_suma_quiniela.sql (dense_rank en lugar de row_number).
