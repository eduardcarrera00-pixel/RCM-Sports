-- CAM SPORTS · «¿Quién será campeón?» suma a la quiniela, no a Takes (18 dic 2026).
-- Pedido de Eduard: por ahora los Takes no tienen puntos; se compite en las quinielas.
-- Los puntos de una predicción de campeón ya resuelta (ae_take_predictions.awarded_points,
-- pregunta en estado 'settled') cuentan en la clasificación de la temporada ('season')
-- y en la histórica ('all') de la quiniela de su deporte: NFL para 'nfl'; Fútbol para
-- laliga/premier/ligamx/champions. No cuentan por semana, jornada ni mes: la liga del
-- mes (ascensos y descensos) no cambia. Cada predicción resuelta cuenta como un
-- partido más (acierto si dio puntos). La temporada sale del primer año de la pregunta
-- («2026/27» → 2026, «Apertura 2026» → 2026). Resto de ambas funciones, sin cambios.

create or replace function public.cam_nfl_leaderboard(p_scope text, p_season integer, p_week integer default null::integer, p_month text default null::text)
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
  select p.user_id, p.awarded_points::bigint pts, (p.team_id=g.winner_id)::int::bigint wins, 1::bigint total
  from public.cam_nfl_picks p join public.cam_nfl_games g on g.id=p.game_id
  where g.status='final' and g.winner_id is not null and (p_scope='all' or g.season=p_season)
  and (p_scope<>'week' or g.week=p_week)
  and (p_scope<>'month' or to_char(g.kickoff at time zone 'America/New_York','YYYY-MM')=p_month)
  union all
  select a.user_id, a.points::bigint, a.hits::bigint, a.total::bigint
  from public.cam_nfl_adjustments a
  where (p_scope='all' or a.season=p_season)
  and (p_scope<>'week' or a.week=p_week)
  and (p_scope<>'month' or (select to_char(min(g2.kickoff) at time zone 'America/New_York','YYYY-MM')
       from public.cam_nfl_games g2 where g2.season=a.season and g2.week=a.week)=p_month)
  union all
  select pr.user_id, pr.awarded_points::bigint, (pr.awarded_points > 0)::int::bigint, 1::bigint
  from public.ae_take_predictions pr join public.ae_take_questions q on q.id=pr.question_id
  where p_scope in ('season','all') and q.competition='nfl' and q.status='settled'
  and pr.awarded_points is not null
  and (p_scope='all' or substring(q.season from '[0-9]{4}')::int=p_season)
 ), totals as (
  select b.user_id, sum(b.pts)::bigint pts, sum(b.wins)::bigint wins, sum(b.total)::bigint total
  from base b group by b.user_id
 ), ranked as (
 select t.*,round(100.0*t.wins/nullif(t.total,0),1) pct,
 dense_rank() over(order by t.pts desc,t.wins desc,
 (100.0*t.wins/nullif(t.total,0)) desc) pos from totals t
 )
 select r.pos,r.user_id,
 coalesce(nullif(left(a.username,40),''),nullif(left(u.raw_user_meta_data->>'username',40),''),'Aficionado')::text,
 r.pts,r.wins,r.total,r.pct
 from ranked r join auth.users u on u.id=r.user_id
 left join public.ae_auth_accounts a on a.user_id=r.user_id
 order by r.pos,r.user_id;
end $function$;

create or replace function public.cam_football_leaderboard(p_scope text, p_season integer, p_competition text default null::text, p_matchday integer default null::integer, p_month text default null::text)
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
 select l.user_id, l.points::bigint pts, l.won
 from cam_football_private.ledger l
 where (p_scope='all' or l.season=p_season)
 and (p_competition is null or l.competition=p_competition)
 and (p_scope<>'matchday' or l.matchday=p_matchday)
 and (p_scope<>'month' or to_char(l.kickoff at time zone 'America/Toronto','YYYY-MM')=p_month)
 union all
 select pr.user_id, pr.awarded_points::bigint, pr.awarded_points > 0
 from public.ae_take_predictions pr join public.ae_take_questions q on q.id=pr.question_id
 where p_scope in ('season','all') and q.status='settled' and pr.awarded_points is not null
 and q.competition in ('laliga','premier','ligamx','champions')
 and (p_competition is null or q.competition=p_competition)
 and (p_scope='all' or substring(q.season from '[0-9]{4}')::int=p_season)
 ), totals as (
 select b.user_id, sum(b.pts)::bigint pts,
 count(*) filter (where b.won)::bigint wins, count(*)::bigint total
 from base b
 group by b.user_id
 ), ranked as (
 select t.*,round(100.0*t.wins/nullif(t.total,0),1) pct,
 dense_rank() over(order by t.pts desc,t.wins desc,
 (100.0*t.wins/nullif(t.total,0)) desc) pos from totals t
 )
 select r.pos,r.user_id,
 coalesce(nullif(left(a.username,40),''),nullif(left(u.raw_user_meta_data->>'username',40),''),'Aficionado')::text,
 r.pts,r.wins,r.total,r.pct
 from ranked r join auth.users u on u.id=r.user_id
 left join public.ae_auth_accounts a on a.user_id=r.user_id
 order by r.pos,r.user_id;
end $function$;
