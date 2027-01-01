-- Copia literal de producción (31 dic 2026): las funciones que cambia 20270101011954_cam_temporada.sql y las de apoyo.
set check_function_bodies = off;
CREATE OR REPLACE FUNCTION public.cam_quiniela_bonus_applies(p_winner integer, p_counts integer[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select coalesce(coalesce(p_winner, 0) >= 1 and (
    (p_winner = 1 and (select coalesce(sum(c), 0) from unnest(p_counts) c) >= 2)
    or (p_winner = (select min(c) from unnest(p_counts) c where c > 0)
        and p_winner < (select max(c) from unnest(p_counts) c))), false);
$function$;

CREATE OR REPLACE FUNCTION public.cam_nfl_settlement_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_home integer := 0; v_away integer := 0; v_bonus boolean := false;
begin
  if (new.status,new.home_score,new.away_score,new.winner_id)
     is not distinct from (old.status,old.home_score,old.away_score,old.winner_id) then return new; end if;
  if new.is_bonus and new.status='final' and new.winner_id is not null then
    select count(*) filter (where p.team_id=new.home_id), count(*) filter (where p.team_id=new.away_id)
      into v_home, v_away from public.cam_nfl_picks p where p.game_id=new.id;
    v_bonus := public.cam_quiniela_bonus_applies(
      case when new.winner_id=new.home_id then v_home else v_away end, array[v_home, v_away]);
  end if;
  update public.cam_nfl_picks p
  set awarded_points=case when new.status='final' and new.winner_id is not null and p.team_id=new.winner_id then
        2 * case when exists(select 1 from public.cam_nfl_laurels l where l.user_id=p.user_id and l.game_id=new.id)
                 then 2 else 1 end
        + case when v_bonus then 5 else 0 end
        else 0 end,
      settled_at=case when (new.status='final' and new.winner_id is not null) or new.status in ('tie','cancelled') then now() else null end
  where p.game_id=new.id;
  insert into public.cam_nfl_audit(game_id,action,actor_id,detail)
  values(new.id,'result_changed',auth.uid(),jsonb_build_object(
  'old_status',old.status,'new_status',new.status,'old_winner',old.winner_id,'new_winner',new.winner_id,
  'old_home_score',old.home_score,'new_home_score',new.home_score,'old_away_score',old.away_score,'new_away_score',new.away_score,
  'is_bonus',new.is_bonus,'bonus_paid',v_bonus,'picks_home',v_home,'picks_away',v_away));
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.cam_football_settlement_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_home integer := 0; v_draw integer := 0; v_away integer := 0; v_bonus boolean := false;
begin
  if (new.status,new.home_score,new.away_score,new.outcome)
     is not distinct from (old.status,old.home_score,old.away_score,old.outcome) then return new; end if;
  if new.is_bonus and new.status='final' and new.outcome is not null then
    select count(*) filter (where p.pick='home'), count(*) filter (where p.pick='draw'), count(*) filter (where p.pick='away')
      into v_home, v_draw, v_away from public.cam_football_picks p where p.game_id=new.id;
    v_bonus := public.cam_quiniela_bonus_applies(
      case new.outcome when 'home' then v_home when 'draw' then v_draw else v_away end,
      array[v_home, v_draw, v_away]);
  end if;
  update public.cam_football_picks p
  set awarded_points=case when new.status='final' and new.outcome is not null and p.pick=new.outcome
        then 2 + case when v_bonus then 5 else 0 end else 0 end,
      settled_at=case when (new.status='final' and new.outcome is not null) or new.status='cancelled' then now() else null end
  where p.game_id=new.id;
  insert into public.cam_football_audit(game_id,action,actor_id,detail)
  values(new.id,'result_changed',auth.uid(),jsonb_build_object(
  'old_status',old.status,'new_status',new.status,'old_outcome',old.outcome,'new_outcome',new.outcome,
  'old_home_score',old.home_score,'new_home_score',new.home_score,'old_away_score',old.away_score,'new_away_score',new.away_score,
  'is_bonus',new.is_bonus,'bonus_paid',v_bonus,'picks_home',v_home,'picks_draw',v_draw,'picks_away',v_away));
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.cam_nfl_leaderboard(p_scope text, p_season integer, p_week integer DEFAULT NULL::integer, p_month text DEFAULT NULL::text)
 RETURNS TABLE(rank_position bigint, user_id uuid, username text, points bigint, hits bigint, resolved bigint, accuracy numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  union all
  -- El cuadro de playoffs, el día en que se decide cada elección (cam_playoffs).
  select l.user_id, l.points::bigint, l.won::int::bigint, 1::bigint, l.happened
  from cam_playoffs_private.ledger l
  where l.won is not null and p_scope<>'week' and (p_scope='all' or l.season=p_season)
  and (p_scope<>'month' or to_char(l.happened at time zone 'America/New_York','YYYY-MM')=p_month)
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

CREATE OR REPLACE FUNCTION public.cam_football_leaderboard(p_scope text, p_season integer, p_competition text DEFAULT NULL::text, p_matchday integer DEFAULT NULL::integer, p_month text DEFAULT NULL::text)
 RETURNS TABLE(rank_position bigint, user_id uuid, username text, points bigint, hits bigint, resolved bigint, accuracy numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

CREATE OR REPLACE FUNCTION public.cam_league_outcome(p_rank integer, p_position integer, p_total integer, p_eligible boolean, p_inactive integer, p_streak integer, p_available integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare target integer:=p_rank; inactive integer:=p_inactive; streak integer:=p_streak; zone text:='permanencia';
begin
 if p_rank not between 0 and 6 or p_total<0 or p_inactive<0 or p_streak<0 then
   raise exception 'Parámetros de liga inválidos';
 end if;
 if p_available=0 then zone:='pausa';
 elsif not p_eligible then
   inactive:=p_inactive+1; streak:=0;
   if inactive%2=0 then target:=greatest(0,p_rank-1); end if;
   zone:=case when target<p_rank then 'inactividad' else 'pausa' end;
 else
   inactive:=0;
   streak:=case when p_rank>=5 and p_position<=greatest(1,ceil(p_total*.05)) then p_streak+1 else 0 end;
   if p_rank=6 then
     target:=case when p_position<=greatest(1,ceil(p_total*.10)) then 6 else 5 end;
   elsif p_rank=5 and streak>=2 then target:=6;
   elsif p_position<=greatest(1,ceil(p_total*.20)) then target:=least(5,p_rank+1);
   elsif p_position>p_total-floor(p_total*.20) then target:=greatest(0,p_rank-1);
   end if;
   zone:=case when target>p_rank then 'ascenso' when target<p_rank then 'descenso'
     when p_rank=5 and streak=1 then 'leyenda' else 'permanencia' end;
 end if;
 return jsonb_build_object('rank',target,'zone',zone,'inactive',inactive,'streak',streak);
end $function$;

CREATE OR REPLACE FUNCTION cam_competitive.refresh_month(p_month date)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare c record; n integer; needed integer; start_at timestamptz; end_at timestamptz;
begin
 if p_month<>date_trunc('month',p_month)::date then raise exception 'Mes inválido'; end if;
 start_at:=p_month::timestamp at time zone 'America/Toronto';
 end_at:=(p_month+interval '1 month')::timestamp at time zone 'America/Toronto';
 for c in select * from public.cam_league_competitions where starts_on<=p_month loop
   if exists(select 1 from public.cam_league_seasons s where s.competition=c.id and s.season_month=p_month) then continue; end if;
   if c.id='picks' then
     select count(*) into n from public.ae_community_picks p where not p.hidden and p.moderation_status='approved'
       and p.outcome in ('won','lost') and p.settled_at>=start_at and p.settled_at<end_at
       and not exists(select 1 from public.cam_demo_accounts d where d.user_id=p.user_id);
     needed:=c.minimum;
   elsif c.id='nfl' then
     select count(*) into n from public.cam_nfl_games g where g.status='final' and g.winner_id is not null and g.kickoff>=start_at and g.kickoff<end_at;
     needed:=greatest(c.minimum,least(10,ceil(n*.5)));
   else
     select count(*) into n from public.cam_football_games g where g.status='final' and g.outcome is not null and g.kickoff>=start_at and g.kickoff<end_at;
     needed:=greatest(c.minimum,least(10,ceil(n*.5)));
   end if;
   delete from public.cam_league_standings where competition=c.id and season_month=p_month;
   insert into public.cam_league_standings(competition,season_month,user_id,username,points,correct,resolved,required,available,eligible,position,participants,rank_before,rank_after,zone,next_inactive,next_streak)
   with events as (
     select p.user_id,coalesce(p.result_points,0)::numeric pts,(p.outcome='won')::integer hit,p.settled_at happened
     from public.ae_community_picks p where c.id='picks' and not p.hidden and p.moderation_status='approved'
       and p.outcome in ('won','lost') and p.settled_at>=start_at and p.settled_at<end_at
     union all
     select p.user_id,p.awarded_points::numeric,(p.team_id=g.winner_id)::integer,g.kickoff
     from public.cam_nfl_picks p join public.cam_nfl_games g on g.id=p.game_id
     where c.id='nfl' and g.status='final' and g.winner_id is not null and p.awarded_points is not null and g.kickoff>=start_at and g.kickoff<end_at
     union all
     -- Fútbol: 1X2, «¿Quién pasa?» y cuadro de la liguilla, el día en que se deciden.
     select l.user_id,l.points::numeric,l.won::integer,l.kickoff
     from cam_football_private.ledger l
     where c.id='football' and l.kickoff>=start_at and l.kickoff<end_at
     union all
     -- NFL: el cuadro de playoffs, el día en que se decide cada elección.
     select l.user_id,l.points::numeric,l.won::integer,l.happened
     from cam_playoffs_private.ledger l
     where c.id='nfl' and l.won is not null and l.happened>=start_at and l.happened<end_at
   ), totals as (
     select user_id,sum(pts) points,sum(hit)::integer correct,count(*)::integer resolved,min(happened) first_result from events e where not exists(select 1 from public.cam_demo_accounts d where d.user_id=e.user_id) group by user_id
   ), ranked as (
     select t.*,row_number() over(order by points desc,correct desc,1.0*correct/resolved desc,first_result,user_id)::integer pos,
       count(*) over()::integer total from totals t where resolved>=needed
   ), people as (
     select user_id from totals union select m.user_id from public.cam_league_members m where m.competition=c.id and not exists(select 1 from public.cam_demo_accounts d where d.user_id=m.user_id)
   ), scored as (
     select p.user_id,coalesce(a.username,nullif(u.raw_user_meta_data->>'username',''),'Aficionado') username,
       coalesce(t.points,0) points,coalesce(t.correct,0) correct,coalesce(t.resolved,0) resolved,
       r.pos,r.total,coalesce(m.rank_level,0) current_rank,
       public.cam_league_outcome(coalesce(m.rank_level,0),r.pos,coalesce(r.total,(select count(*)::integer from ranked)),r.pos is not null,
         coalesce(m.inactive_months,0),coalesce(m.elite_streak,0),n) decision,
       exists(select 1 from public.editors e where e.user_id=p.user_id) is_editor
     from people p join auth.users u on u.id=p.user_id
     left join public.ae_auth_accounts a on a.user_id=p.user_id
     left join totals t on t.user_id=p.user_id left join ranked r on r.user_id=p.user_id
     left join public.cam_league_members m on m.user_id=p.user_id and m.competition=c.id
   )
   -- Los editores (admins) no descienden: si la liga los bajaría, conservan su rango.
   select c.id,p_month,s.user_id,left(s.username,40),s.points,s.correct,s.resolved,needed,n,s.pos is not null,s.pos,
     coalesce(s.total,(select count(*)::integer from ranked)),s.current_rank,
     case when s.is_editor then greatest(s.current_rank,(s.decision->>'rank')::integer) else (s.decision->>'rank')::integer end,
     case when s.is_editor and (s.decision->>'rank')::integer<s.current_rank then 'permanencia' else s.decision->>'zone' end,
     (s.decision->>'inactive')::integer,(s.decision->>'streak')::integer from scored s;
 end loop;
end $function$;

CREATE OR REPLACE FUNCTION cam_competitive.close_month(p_month date)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare c record;
begin
 if now()<((p_month+interval '1 month 12 hours')::timestamp at time zone 'America/Toronto') then raise exception 'El mes sigue abierto'; end if;
 perform pg_advisory_xact_lock(hashtext('cam-monthly-leagues'));
 perform cam_competitive.refresh_month(p_month);
 for c in select * from public.cam_league_competitions where starts_on<=p_month loop
   if exists(select 1 from public.cam_league_seasons s where s.competition=c.id and s.season_month=p_month) then continue; end if;
   insert into public.cam_league_history(competition,season_month,user_id,points,correct,resolved,eligible,position,participants,rank_before,rank_after,zone)
     select competition,season_month,user_id,points,correct,resolved,eligible,position,participants,rank_before,rank_after,zone
     from public.cam_league_standings where competition=c.id and season_month=p_month;
   insert into public.cam_league_members(user_id,competition,rank_level,best_rank,inactive_months,elite_streak,last_month)
     select user_id,competition,rank_after,greatest(rank_before,rank_after),next_inactive,next_streak,p_month
     from public.cam_league_standings where competition=c.id and season_month=p_month
     on conflict(user_id,competition) do update set rank_level=excluded.rank_level,
       best_rank=greatest(cam_league_members.best_rank,excluded.best_rank),inactive_months=excluded.inactive_months,
       elite_streak=excluded.elite_streak,last_month=excluded.last_month;
   insert into public.cam_league_seasons(competition,season_month,available)
     select c.id,p_month,coalesce(max(available),0) from public.cam_league_standings where competition=c.id and season_month=p_month;
 end loop;
end $function$;

CREATE OR REPLACE FUNCTION cam_competitive.tick()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare m date; current_month date:=date_trunc('month',now() at time zone 'America/Toronto')::date;
begin
 if not pg_try_advisory_xact_lock(hashtext('cam-monthly-leagues')) then return; end if;
 for m in select generate_series((select min(starts_on) from public.cam_league_competitions),current_month-interval '1 month',interval '1 month')::date loop
   if now()>=((m+interval '1 month 12 hours')::timestamp at time zone 'America/Toronto') then perform cam_competitive.close_month(m); end if;
 end loop;
 perform cam_competitive.refresh_month(current_month);
end $function$;

CREATE OR REPLACE FUNCTION public.cam_quiniela_table(p_sport text, p_period text DEFAULT 'all'::text, p_competition text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

CREATE OR REPLACE FUNCTION public.ae_submit_take(p_question_id uuid, p_option_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); allowed boolean;
begin
 if me is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Inicia sesión'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_question_id::text));
 select status='open' and closes_at>now() into allowed from public.ae_take_questions where id=p_question_id;
 if not coalesce(allowed,false) then raise exception 'Take cerrado'; end if;
 if not exists(select 1 from public.ae_take_options where question_id=p_question_id and id=p_option_id)
 then raise exception 'Opción inválida'; end if;
 insert into public.ae_take_predictions(question_id,user_id,option_id) values(p_question_id,me,p_option_id)
 on conflict(question_id,user_id) do nothing;
 if not found then raise exception 'Ya participaste'; end if;
 return true;
end $function$;

CREATE OR REPLACE FUNCTION public.ae_settle_take(p_question_id uuid, p_option_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare q public.ae_take_questions%rowtype; winners int; pay int;
begin
  if auth.uid() is null or not public.rcm_is_editor() then raise exception 'Solo administradores'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_question_id::text));
  select * into q from public.ae_take_questions where id = p_question_id for update;
  if not found or q.status <> 'open' or q.closes_at > now() then raise exception 'Take no finalizado'; end if;
  select coalesce(o.points, q.points) into pay from public.ae_take_options o
   where o.question_id = p_question_id and o.id = p_option_id;
  if pay is null then raise exception 'Resultado inválido'; end if;
  update public.ae_take_questions set status = 'settled', correct_option_id = p_option_id, settled_at = now()
   where id = p_question_id;
  update public.ae_take_predictions set awarded_points = case when option_id = p_option_id then pay else 0 end
   where question_id = p_question_id;
  select count(*) into winners from public.ae_take_predictions
   where question_id = p_question_id and option_id = p_option_id;
  return winners;
end $function$;

CREATE OR REPLACE FUNCTION public.ae_user_champion_picks(p_user_id uuid)
 RETURNS TABLE(question_id uuid, competition text, season text, prompt text, team text, points integer, state text, awarded_points integer, winner text, closes_at timestamp with time zone, settled_at timestamp with time zone, picked_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select q.id, q.competition, q.season, q.prompt, o.label,
         coalesce(o.points, q.points)::integer,
         case when q.status='settled' then case when coalesce(p.awarded_points,0)>0 then 'won' else 'lost' end
              when q.status='open' and q.closes_at>now() then 'open'
              else 'pending' end,
         coalesce(p.awarded_points,0),
         w.label, q.closes_at, q.settled_at, p.created_at
    from public.ae_take_predictions p
    join public.ae_take_questions q on q.id=p.question_id
    join public.ae_take_options o on o.id=p.option_id
    left join public.ae_take_options w on w.id=q.correct_option_id
   where p.user_id=p_user_id and q.period='season' and q.status<>'void'
   order by coalesce(q.settled_at,q.closes_at) desc,
     array_position(array['laliga','premier','ligamx','champions','nfl','colegial'],q.competition)
   limit 40
$function$;

