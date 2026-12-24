-- Copia literal de producción (24 dic 2026): las tres funciones a las que cam_playoffs suma el cuadro y dos de apoyo.
set check_function_bodies = off;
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
end $function$
;
CREATE OR REPLACE FUNCTION public.cam_quiniela_score_rows(p_period text)
 RETURNS TABLE(sport text, game_id text, user_id uuid, kickoff timestamp with time zone, points numeric, won boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with week as (
    select w.sport, w.game_id from public.cam_quiniela_week_games() w where p_period = 'week'
  )
  select 'nfl'::text, g.id, p.user_id, g.kickoff, p.awarded_points::numeric, p.team_id = g.winner_id
    from public.cam_nfl_picks p
    join public.cam_nfl_games g on g.id = p.game_id
   where g.status = 'final' and g.winner_id is not null
     and (p_period = 'all'
          or (p_period = 'month'
              and date_trunc('month', g.kickoff at time zone 'America/Toronto')
                  = date_trunc('month', now() at time zone 'America/Toronto'))
          or (p_period = 'week' and exists (select 1 from week w where w.sport = 'nfl' and w.game_id = g.id)))
  union all
  select 'football'::text, l.game_id, l.user_id, l.kickoff, l.points::numeric, l.won
    from cam_football_private.ledger l
   where p_period = 'all'
      or (p_period = 'month'
          and date_trunc('month', l.kickoff at time zone 'America/Toronto')
              = date_trunc('month', now() at time zone 'America/Toronto'))
      or (p_period = 'week' and l.source <> 'bracket'
          and exists (select 1 from week w where w.sport = 'football' and w.game_id = l.game_id));
$function$
;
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
       and p.outcome in ('won','lost') and p.settled_at>=start_at and p.settled_at<end_at;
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
   ), totals as (
     select user_id,sum(pts) points,sum(hit)::integer correct,count(*)::integer resolved,min(happened) first_result from events group by user_id
   ), ranked as (
     select t.*,row_number() over(order by points desc,correct desc,1.0*correct/resolved desc,first_result,user_id)::integer pos,
       count(*) over()::integer total from totals t where resolved>=needed
   ), people as (
     select user_id from totals union select user_id from public.cam_league_members where competition=c.id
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
end $function$
;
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
end $function$
;
CREATE OR REPLACE FUNCTION public.cam_quiniela_week_games()
 RETURNS TABLE(sport text, game_id text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with nfl_season as (
    -- Temporada NFL: la del año, o la del anterior en enero y febrero.
    select coalesce(
      (select g.season from public.cam_nfl_games g
        where g.season = extract(year from now() at time zone 'UTC')::int
                         - case when extract(month from now() at time zone 'UTC') < 3 then 1 else 0 end
        limit 1),
      (select max(g.season) from public.cam_nfl_games g)) as s
  ), nfl_week as (
    -- La primera semana con algún partido sin terminar (6 h tras el inicio).
    select coalesce(
      (select min(g.week) from public.cam_nfl_games g join nfl_season ns on g.season = ns.s
        where g.kickoff + interval '6 hours' >= now()),
      (select max(g.week) from public.cam_nfl_games g join nfl_season ns on g.season = ns.s)) as w
  ), fb_season as (
    -- Temporada de fútbol: empieza en julio.
    select g.competition,
           coalesce(max(g.season) filter (where g.season = extract(year from now() at time zone 'UTC')::int
                                          - case when extract(month from now() at time zone 'UTC') < 7 then 1 else 0 end),
                    max(g.season)) as s
      from public.cam_football_games g
     group by g.competition
  ), fb_round as (
    -- La primera jornada con un partido abierto; si no, la primera sin
    -- terminar (4 h tras el inicio); si no, la última.
    select fs.competition, fs.s,
           coalesce(
             (select min(g.matchday) from public.cam_football_games g
               where g.competition = fs.competition and g.season = fs.s and g.status = 'scheduled'
                 and g.picks_open and g.kickoff > now() and g.odds_locked_at is not null),
             (select min(g.matchday) from public.cam_football_games g
               where g.competition = fs.competition and g.season = fs.s
                 and g.kickoff + interval '4 hours' >= now()),
             (select max(g.matchday) from public.cam_football_games g
               where g.competition = fs.competition and g.season = fs.s)) as md
      from fb_season fs
  )
  select 'nfl'::text, g.id
    from public.cam_nfl_games g, nfl_season ns, nfl_week nw
   where g.season = ns.s and g.week = nw.w
  union all
  select 'football'::text, g.id
    from public.cam_football_games g
    join fb_round r on r.competition = g.competition and r.s = g.season and r.md = g.matchday;
$function$
;
