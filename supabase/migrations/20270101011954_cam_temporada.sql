-- CAM SPORTS | La Temporada y los puntos nuevos (31 dic 2026, pedido de Eduard).
--
-- 1. Puntos de cada partido, para los que empiecen después de aplicar esta migración:
--      acierto 2 · partido bonus +2 para todo el que lo acierta (antes +5 a lo menos elegido, que
--      decidían las cuentas de prueba) · sorpresa +1 si le daban 25 % o menos · laurel NFL, doble.
-- 2. Extras de la jornada, en el mes de siempre: ganarles a los admins +2, mejor de la jornada +3.
-- 3. ¿Quién será campeón?: cada voto guarda lo que pagaba ese día (ae_take_predictions.paga). Las tres
--    votaciones reabiertas pagan la mitad desde hoy; los votos de octubre conservan lo suyo.
-- 4. Un mes con menos de 5 partidos en una quiniela queda en pausa y no mueve rangos (febrero de la NFL: solo el Super Bowl).
-- 5. La Temporada: todos en 0 el 1 de enero; termina con la final de la Champions. El puesto de cada mes en
--    cada quiniela da puntos y cuentan los mejores; encima, los campeones y el Take del mes.
--
-- No cambia ningún punto ya repartido ni ningún mes cerrado. El mes sigue decidiendo los rangos.
-- Deshacer: ver el bloque del final.
begin;
select pg_advisory_xact_lock(hashtext('cam-monthly-leagues'));

create schema if not exists cam_temporada;
revoke all on schema cam_temporada from public, anon, authenticated;

-- Cómo están ahora las clasificaciones: al final se comprueba que no cambió ni un punto ni un puesto.
create temp table temporada_antes on commit drop as
 select 'nfl' as liga, p.scope, b.* from (values ('season'), ('all'), ('month')) p(scope), lateral public.cam_nfl_leaderboard(p.scope, 2026, null, '2026-12') b
 union all
 select 'football', p.scope, b.* from (values ('season'), ('all'), ('month')) p(scope), lateral public.cam_football_leaderboard(p.scope, 2026, null, null, '2026-12') b;

-- Desde cuándo valen los puntos nuevos: los partidos que empiecen a partir de aquí.
create table cam_temporada.reglas (unica boolean primary key default true check (unica), desde timestamptz not null);
insert into cam_temporada.reglas (desde) values (greatest(now(), timestamptz '2027-01-01 00:00 America/Toronto'));

-- ends_on: el último partido. closes_on: hasta cuándo se pueden validar campeones y Takes.
create table cam_temporada.temporadas (
 id text primary key,
 starts_on date not null,
 ends_on date not null,
 closes_on date not null,
 best_of smallint not null check (best_of between 1 and 12),
 check (starts_on < ends_on and ends_on <= closes_on)
);
insert into cam_temporada.temporadas values ('2026/27', '2027-01-01', '2027-06-05', '2027-06-30', 3);

create table cam_temporada.extras (
 sport text not null check (sport in ('nfl', 'football')),
 season integer not null,
 week integer not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check (kind in ('admins', 'jornada')),
 points smallint not null,
 happened timestamptz not null,
 primary key (sport, season, week, user_id, kind)
);
create table cam_temporada.jornadas (
 sport text not null, season integer not null, week integer not null,
 closed_at timestamptz not null default now(),
 primary key (sport, season, week)
);
-- Un Take por persona y mes. Si el Take se borra, el mes queda usado: no se cambia uno que va mal por otro.
create table cam_temporada.takes (
 user_id uuid not null references auth.users(id) on delete cascade,
 month date not null check (extract(day from month) = 1),
 take_id uuid unique references public.ae_free_takes(id) on delete set null,
 marked_at timestamptz not null default now(),
 primary key (user_id, month)
);
alter table cam_temporada.reglas enable row level security;
alter table cam_temporada.temporadas enable row level security;
alter table cam_temporada.extras enable row level security;
alter table cam_temporada.jornadas enable row level security;
alter table cam_temporada.takes enable row level security;
revoke all on all tables in schema cam_temporada from public, anon, authenticated;

create function cam_temporada.desde() returns timestamptz language sql stable set search_path to '' as
$$ select coalesce((select r.desde from cam_temporada.reglas r), 'infinity'::timestamptz) $$;
-- El porcentaje, redondeado como se ve en la web: 25 % o menos.
create function cam_temporada.sorpresa(p_chance numeric) returns integer language sql immutable set search_path to '' as
$$ select case when round(p_chance, 2) <= .25 then 1 else 0 end $$;
-- Puntos del puesto en un mes. Con menos de 5 clasificados, la mitad.
create function cam_temporada.por_puesto(p_position integer, p_participants integer) returns integer language sql immutable set search_path to '' as
$$ select coalesce(case when p_participants < 5 then ceil(e.v / 2.0)::integer else e.v end, 0)
     from (select (array[25, 18, 15, 12, 10, 8, 6, 4, 2, 1])[p_position] as v) e $$;

-- ---------- 1. Puntos de cada partido ----------
create or replace function public.cam_nfl_settlement_trigger()
 returns trigger language plpgsql security definer set search_path to ''
as $function$
declare v_home integer := 0; v_away integer := 0; v_bonus integer := 0; v_sorpresa integer := 0;
  v_nuevas boolean := new.kickoff >= cam_temporada.desde();
begin
  if (new.status,new.home_score,new.away_score,new.winner_id)
     is not distinct from (old.status,old.home_score,old.away_score,old.winner_id) then return new; end if;
  if new.status='final' and new.winner_id is not null then
    if new.is_bonus then
      select count(*) filter (where p.team_id=new.home_id), count(*) filter (where p.team_id=new.away_id)
        into v_home, v_away from public.cam_nfl_picks p where p.game_id=new.id;
      v_bonus := case when v_nuevas then 2
        when public.cam_quiniela_bonus_applies(
          case when new.winner_id=new.home_id then v_home else v_away end, array[v_home, v_away]) then 5 else 0 end;
    end if;
    if v_nuevas then
      v_sorpresa := cam_temporada.sorpresa(case when new.winner_id=new.home_id then new.probability_home else new.probability_away end);
    end if;
  end if;
  update public.cam_nfl_picks p
  set awarded_points=case when new.status='final' and new.winner_id is not null and p.team_id=new.winner_id then
        2 * case when exists(select 1 from public.cam_nfl_laurels l where l.user_id=p.user_id and l.game_id=new.id)
                 then 2 else 1 end
        + v_bonus + v_sorpresa
        else 0 end,
      settled_at=case when (new.status='final' and new.winner_id is not null) or new.status in ('tie','cancelled') then now() else null end
  where p.game_id=new.id;
  insert into public.cam_nfl_audit(game_id,action,actor_id,detail)
  values(new.id,'result_changed',auth.uid(),jsonb_build_object(
  'old_status',old.status,'new_status',new.status,'old_winner',old.winner_id,'new_winner',new.winner_id,
  'old_home_score',old.home_score,'new_home_score',new.home_score,'old_away_score',old.away_score,'new_away_score',new.away_score,
  'is_bonus',new.is_bonus,'bonus_paid',v_bonus>0,'bonus_points',v_bonus,'surprise_points',v_sorpresa,'picks_home',v_home,'picks_away',v_away));
  return new;
end $function$;

create or replace function public.cam_football_settlement_trigger()
 returns trigger language plpgsql security definer set search_path to ''
as $function$
declare v_home integer := 0; v_draw integer := 0; v_away integer := 0; v_bonus integer := 0; v_sorpresa integer := 0;
  v_nuevas boolean := new.kickoff >= cam_temporada.desde();
begin
  if (new.status,new.home_score,new.away_score,new.outcome)
     is not distinct from (old.status,old.home_score,old.away_score,old.outcome) then return new; end if;
  if new.status='final' and new.outcome is not null then
    if new.is_bonus then
      select count(*) filter (where p.pick='home'), count(*) filter (where p.pick='draw'), count(*) filter (where p.pick='away')
        into v_home, v_draw, v_away from public.cam_football_picks p where p.game_id=new.id;
      v_bonus := case when v_nuevas then 2
        when public.cam_quiniela_bonus_applies(
          case new.outcome when 'home' then v_home when 'draw' then v_draw else v_away end,
          array[v_home, v_draw, v_away]) then 5 else 0 end;
    end if;
    if v_nuevas then
      v_sorpresa := cam_temporada.sorpresa(case new.outcome when 'home' then new.probability_home when 'draw' then new.probability_draw else new.probability_away end);
    end if;
  end if;
  update public.cam_football_picks p
  set awarded_points=case when new.status='final' and new.outcome is not null and p.pick=new.outcome
        then 2 + v_bonus + v_sorpresa else 0 end,
      settled_at=case when (new.status='final' and new.outcome is not null) or new.status='cancelled' then now() else null end
  where p.game_id=new.id;
  insert into public.cam_football_audit(game_id,action,actor_id,detail)
  values(new.id,'result_changed',auth.uid(),jsonb_build_object(
  'old_status',old.status,'new_status',new.status,'old_outcome',old.outcome,'new_outcome',new.outcome,
  'old_home_score',old.home_score,'new_home_score',new.home_score,'old_away_score',old.away_score,'new_away_score',new.away_score,
  'is_bonus',new.is_bonus,'bonus_paid',v_bonus>0,'bonus_points',v_bonus,'surprise_points',v_sorpresa,'picks_home',v_home,'picks_draw',v_draw,'picks_away',v_away));
  return new;
end $function$;

-- ---------- 2. Extras de la jornada ----------
-- Una jornada se reparte una vez, cuando ya no le queda nada por jugar (o 36 h después del último partido, por si
-- alguno se aplazó). En Fútbol la jornada es la semana, con las cuatro ligas juntas. Con menos de 6 partidos no hay
-- extras. Para entrar: la mitad de los partidos, con tope de 10 (el mínimo de la Liga CAM). Sin cuentas de prueba.
create function cam_temporada.repartir_extras() returns integer
 language plpgsql security definer set search_path to ''
as $function$
declare j record; v_hechas integer := 0;
begin
  for j in
    with partidos as (
      select 'nfl'::text as sport, g.season, g.week, g.kickoff, g.status, g.winner_id is not null as hay from public.cam_nfl_games g
      union all
      select 'football', g.season, g.matchday, g.kickoff, g.status, g.outcome is not null from public.cam_football_games g
    )
    select p.sport, p.season, p.week, max(p.kickoff) as ultimo,
           (count(*) filter (where p.status = 'final' and p.hay))::integer as jugados
      from partidos p
     where not exists (select 1 from cam_temporada.jornadas h where h.sport = p.sport and h.season = p.season and h.week = p.week)
     group by p.sport, p.season, p.week
    having min(p.kickoff) >= cam_temporada.desde() and max(p.kickoff) < now()
       and (bool_and(p.status in ('final', 'tie', 'cancelled')) or max(p.kickoff) < now() - interval '36 hours')
     order by 4
  loop
    if j.jugados >= 6 then
      with elegidos as (
        select p.user_id, p.awarded_points from public.cam_nfl_picks p join public.cam_nfl_games g on g.id = p.game_id
         where j.sport = 'nfl' and g.season = j.season and g.week = j.week and g.status = 'final' and g.winner_id is not null
        union all
        select p.user_id, p.awarded_points from public.cam_football_picks p join public.cam_football_games g on g.id = p.game_id
         where j.sport = 'football' and g.season = j.season and g.matchday = j.week and g.status = 'final' and g.outcome is not null
      ), tabla as (
        select e.user_id, sum(e.awarded_points)::integer as pts,
               exists (select 1 from public.editors a where a.user_id = e.user_id) as es_admin
          from elegidos e
         where not exists (select 1 from public.cam_demo_accounts d where d.user_id = e.user_id)
         group by e.user_id
        having count(*) >= least(10, ceil(j.jugados * .5))
      )
      insert into cam_temporada.extras (sport, season, week, user_id, kind, points, happened)
      select j.sport, j.season, j.week, t.user_id, 'admins', 2, j.ultimo from tabla t
       where not t.es_admin and t.pts > (select max(a.pts) from tabla a where a.es_admin)
      union all
      -- El mejor: con tres o más en la tabla y alguien por debajo. Si empatan, los dos.
      select j.sport, j.season, j.week, t.user_id, 'jornada', 3, j.ultimo from tabla t
       where t.pts = (select max(x.pts) from tabla x) and t.pts > (select min(x.pts) from tabla x)
         and (select count(*) from tabla) >= 3;
    end if;
    insert into cam_temporada.jornadas (sport, season, week) values (j.sport, j.season, j.week);
    v_hechas := v_hechas + 1;
  end loop;
  return v_hechas;
end $function$;

-- Las funciones que ya existen se cambian por trozos, comprobando que cada trozo está exactamente una vez.
create function cam_temporada.cambiar(p_funcion regprocedure, p_cambios text[]) returns void
 language plpgsql set search_path to ''
as $function$
declare v_def text := pg_get_functiondef(p_funcion); i integer;
begin
  for i in 1 .. array_length(p_cambios, 1) loop
    if (length(v_def) - length(replace(v_def, p_cambios[i][1], ''))) / length(p_cambios[i][1]) <> 1 then
      raise exception '% no es la esperada (cambio %): revisar antes de aplicar', p_funcion, i;
    end if;
    v_def := replace(v_def, p_cambios[i][1], p_cambios[i][2]);
  end loop;
  execute v_def;
end $function$;

select cam_temporada.cambiar('public.cam_nfl_leaderboard(text,integer,integer,text)', array[[
$a$ ), totals as ($a$,
$b$  union all
  -- Extras de la jornada: ganarles a los admins y mejor de la jornada (cam_temporada).
  select x.user_id, x.points::bigint, 0::bigint, 0::bigint, null::timestamptz
  from cam_temporada.extras x
  where x.sport='nfl' and p_scope<>'week' and (p_scope='all' or x.season=p_season)
  and (p_scope<>'month' or to_char(x.happened at time zone 'America/New_York','YYYY-MM')=p_month)
 ), totals as ($b$]]);

select cam_temporada.cambiar('public.cam_football_leaderboard(text,integer,text,integer,text)', array[[
$a$ ), totals as ($a$,
$b$ union all
 -- Extras de la jornada (cam_temporada): juntan las cuatro ligas, así que solo salen en «Todas».
 select x.user_id, x.points::bigint, null::boolean, null::timestamptz
 from cam_temporada.extras x
 where x.sport='football' and p_competition is null and p_scope<>'matchday' and (p_scope='all' or x.season=p_season)
 and (p_scope<>'month' or to_char(x.happened at time zone 'America/Toronto','YYYY-MM')=p_month)
 ), totals as ($b$],
[$a$count(*)::bigint total, min(b.happened)$a$, $b$count(b.won)::bigint total, min(b.happened)$b$]]);

select cam_temporada.cambiar('cam_competitive.refresh_month(date)', array[
 -- Extras, en el mes del último partido de la jornada. No son un partido: ni acierto ni jugado.
 [$a$   ), totals as ($a$,
$b$     union all
     select x.user_id,x.points::numeric,null::integer,x.happened
     from cam_temporada.extras x
     where x.sport=c.id and x.happened>=start_at and x.happened<end_at
   ), totals as ($b$],
 [$a$sum(hit)::integer correct,count(*)::integer resolved$a$, $b$coalesce(sum(hit),0)::integer correct,count(hit)::integer resolved$b$],
 -- Con menos de 5 partidos el mes queda en pausa: no mueve rangos ni cuenta como mes sin jugar.
 [$a$   delete from public.cam_league_standings where competition=c.id and season_month=p_month;$a$,
$b$   if c.id<>'picks' and n<5 then n:=0; needed:=5; end if;
   delete from public.cam_league_standings where competition=c.id and season_month=p_month;$b$]]);

select cam_temporada.cambiar('cam_competitive.tick()', array[[
$a$ for m in select generate_series$a$,
$b$ -- Antes de cerrar el mes, los extras de las jornadas que ya terminaron.
 perform cam_temporada.repartir_extras();
 for m in select generate_series$b$]]);

-- La tabla de la quiniela dice de dónde sale cada extra.
select cam_temporada.cambiar('public.cam_quiniela_table(text,text,text)', array[[
$a$      'best', best.line,$a$,
$b$      'extras', case when p_competition is null then (
          select jsonb_agg(jsonb_build_object('kind', x.kind, 'week', x.week, 'points', x.points) order by x.happened desc, x.kind)
            from cam_temporada.extras x
           where x.sport = p_sport and x.user_id = b.user_id
             and (p_period = 'all' or date_trunc('month', x.happened at time zone 'America/Toronto')::date = v_month)) end,
      'best', best.line,$b$]]);

-- ---------- 3. ¿Quién será campeón? ----------
alter table public.ae_take_predictions add column paga smallint;
comment on column public.ae_take_predictions.paga is 'Lo que pagaba esa opción el día que se votó.';
update public.ae_take_predictions p set paga = coalesce(o.points, q.points)
  from public.ae_take_options o, public.ae_take_questions q
 where o.id = p.option_id and q.id = p.question_id and q.status = 'open';
update public.ae_take_options o set points = ceil(o.points / 2.0)
  from public.ae_take_questions q
 where q.id = o.question_id and q.status = 'open' and q.closes_at > now() and q.period = 'season'
   and q.season = '2026/27' and q.competition in ('laliga', 'premier', 'champions') and o.points is not null;

select cam_temporada.cambiar('public.ae_submit_take(uuid,uuid)', array[[
$a$insert into public.ae_take_predictions(question_id,user_id,option_id) values(p_question_id,me,p_option_id)$a$,
$b$insert into public.ae_take_predictions(question_id,user_id,option_id,paga)
 select p_question_id,me,p_option_id,coalesce(o.points,q.points)
   from public.ae_take_options o join public.ae_take_questions q on q.id=o.question_id where o.id=p_option_id$b$]]);
select cam_temporada.cambiar('public.ae_settle_take(uuid,uuid)', array[[
$a$case when option_id = p_option_id then pay else 0 end$a$,
$b$case when option_id = p_option_id then coalesce(paga, pay) else 0 end$b$]]);
select cam_temporada.cambiar('public.ae_user_champion_picks(uuid)', array[[
$a$coalesce(o.points, q.points)::integer$a$, $b$coalesce(p.paga, o.points, q.points)::integer$b$]]);

-- ---------- 5. La Temporada ----------
-- Lo que hizo cada quien en cada mes y quiniela. Enero y febrero de la NFL van juntos (playoffs), y mayo y junio de
-- Fútbol también (en junio solo queda la final de la Champions). Los meses cerrados salen del historial de la Liga CAM;
-- el abierto, de su tabla de ahora, así que es provisional.
create function cam_temporada.resultados(p_season text)
 returns table(user_id uuid, competition text, bucket date, resolved integer, required integer, available integer,
               pos integer, participants integer, points integer, closed boolean)
 language sql stable security definer set search_path to ''
as $function$
  with t as (select * from cam_temporada.temporadas where id = p_season
  ), meses as (
    select h.competition, h.season_month, h.user_id, h.points, h.correct, h.resolved, h.position
      from public.cam_league_history h, t where h.competition in ('nfl', 'football') and h.season_month between date_trunc('month', t.starts_on)::date and t.ends_on
    union all
    select s.competition, s.season_month, s.user_id, s.points, s.correct, s.resolved, s.position
      from public.cam_league_standings s, t where s.competition in ('nfl', 'football') and s.season_month between date_trunc('month', t.starts_on)::date and t.ends_on
       and not exists (select 1 from public.cam_league_seasons c where c.competition = s.competition and c.season_month = s.season_month)
  ), bloques as (
    select m.*, (m.season_month - case when (m.competition = 'nfl' and extract(month from m.season_month) = 2)
                                         or (m.competition = 'football' and extract(month from m.season_month) = 6)
                                       then interval '1 month' else interval '0' end)::date as bucket
      from meses m where not exists (select 1 from public.cam_demo_accounts d where d.user_id = m.user_id)
  ), partidos as (
    select 'nfl'::text as competition, date_trunc('month', g.kickoff at time zone 'America/Toronto')::date as mes
      from public.cam_nfl_games g where g.status = 'final' and g.winner_id is not null
    union all
    select 'football', date_trunc('month', g.kickoff at time zone 'America/Toronto')::date
      from public.cam_football_games g where g.status = 'final' and g.outcome is not null
  ), fechas as (
    select b.competition, b.bucket,
           (b.bucket + case when (b.competition = 'nfl' and extract(month from b.bucket) = 1)
                              or (b.competition = 'football' and extract(month from b.bucket) = 5)
                            then interval '1 month' else interval '0' end)::date as ultimo
      from (select distinct x.competition, x.bucket from bloques x) b
  ), cupo as (
    select f.*, (select count(*)::integer from partidos p where p.competition = f.competition and p.mes between f.bucket and f.ultimo) as jugados,
           exists (select 1 from public.cam_league_seasons c where c.competition = f.competition and c.season_month = f.ultimo) as cerrado
      from fechas f
  ), sumas as (
    select b.competition, b.bucket, b.user_id, sum(b.points) as pts, sum(b.correct)::integer as bien,
           sum(b.resolved)::integer as hechos, min(b.position) as antes
      from bloques b group by 1, 2, 3
  ), entran as (
    select s.*, c.jugados, c.cerrado, case when c.jugados < 5 then 5 else least(10, ceil(c.jugados * .5))::integer end as hacen_falta
      from sumas s join cupo c using (competition, bucket)
  ), puestos as (
    select e.user_id, e.competition, e.bucket,
           row_number() over (partition by e.competition, e.bucket order by e.pts desc, e.bien desc, 1.0 * e.bien / e.hechos desc, e.antes nulls last, e.user_id)::integer as pos,
           (count(*) over (partition by e.competition, e.bucket))::integer as total
      from entran e where e.hechos >= e.hacen_falta
  )
  select e.user_id, e.competition, e.bucket, e.hechos, e.hacen_falta, e.jugados, p.pos, p.total,
         case when p.pos is null then 0 else cam_temporada.por_puesto(p.pos, p.total) end, e.cerrado
    from entran e left join puestos p using (user_id, competition, bucket)
$function$;

create function public.cam_temporada_state() returns jsonb
 language plpgsql stable security definer set search_path to ''
as $function$
declare
  v_viewer uuid := auth.uid();
  v_hoy date := (now() at time zone 'America/Toronto')::date;
  v_mes date := date_trunc('month', (now() at time zone 'America/Toronto'))::date;
  t cam_temporada.temporadas%rowtype;
  v_estado text; v_filas jsonb; v_yo jsonb; v_total integer;
begin
  -- La de ahora; si no hay, la última que terminó.
  select * into t from cam_temporada.temporadas x order by (v_hoy >= x.starts_on) desc, case when v_hoy >= x.starts_on then x.starts_on end desc, x.starts_on limit 1;
  if not found then return null; end if;
  v_estado := case when v_hoy < t.starts_on then 'soon' when v_hoy <= t.ends_on then 'open' when v_hoy <= t.closes_on then 'closing' else 'closed' end;

  with res as (
    select r.*, row_number() over (partition by r.user_id order by r.points desc, r.bucket, r.competition) <= t.best_of as cuenta
      from cam_temporada.resultados(t.id) r where r.pos is not null
  ), camp as (
    select p.user_id, q.competition, o.label as team, p.awarded_points as points, q.settled_at
      from public.ae_take_predictions p join public.ae_take_questions q on q.id = p.question_id join public.ae_take_options o on o.id = p.option_id
     where q.status = 'settled' and p.awarded_points > 0 and q.competition in ('nfl', 'laliga', 'premier', 'ligamx', 'champions')
       and (q.settled_at at time zone 'America/Toronto')::date between t.starts_on and t.closes_on
  ), takes as (
    select k.user_id, k.month, f.id, f.title, 5 as points
      from cam_temporada.takes k join public.ae_free_takes f on f.id = k.take_id and not f.hidden
      join cam_take_records.verdicts v on v.take_id = f.id and v.outcome = 'hit'
     where k.month between date_trunc('month', t.starts_on)::date and t.ends_on
       and (v.decided_at at time zone 'America/Toronto')::date <= t.closes_on
  ), todo as (
    select r.user_id, r.points, r.pos from res r where r.cuenta
    union all select c.user_id, c.points, null from camp c
    union all select k.user_id, k.points, null from takes k
  ), sumas as (
    select x.user_id, sum(x.points)::integer as points, min(x.pos) as mejor
      from todo x where not exists (select 1 from public.cam_demo_accounts d where d.user_id = x.user_id)
     group by x.user_id having sum(x.points) > 0
  ), tabla as (
    select s.*, row_number() over (order by s.points desc, s.mejor nulls last, lower(n.username), s.user_id)::integer as pos, n.username
      from sumas s cross join lateral (
        select coalesce(nullif(left(a.username, 40), ''), nullif(left(u.raw_user_meta_data->>'username', 40), ''), 'Aficionado') as username
          from auth.users u left join public.ae_auth_accounts a on a.user_id = u.id where u.id = s.user_id) n
  )
  select count(*)::integer, coalesce(jsonb_agg(jsonb_build_object(
      'position', b.pos, 'user_id', b.user_id, 'username', b.username, 'points', b.points, 'mine', coalesce(b.user_id = v_viewer, false),
      'results', coalesce((select jsonb_agg(jsonb_build_object('competition', r.competition, 'month', r.bucket, 'position', r.pos,
                  'participants', r.participants, 'points', r.points, 'counts', r.cuenta, 'open', not r.closed) order by r.cuenta desc, r.points desc, r.bucket, r.competition)
                  from res r where r.user_id = b.user_id), '[]'::jsonb),
      'champions', coalesce((select jsonb_agg(jsonb_build_object('competition', c.competition, 'team', c.team, 'points', c.points) order by c.settled_at, c.competition)
                  from camp c where c.user_id = b.user_id), '[]'::jsonb),
      'takes', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'title', k.title, 'month', k.month, 'points', k.points) order by k.month)
                  from takes k where k.user_id = b.user_id), '[]'::jsonb)
    ) order by b.pos) filter (where b.pos <= 200 or b.user_id = v_viewer), '[]'::jsonb)
    into v_total, v_filas from tabla b;

  if v_viewer is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    v_yo := jsonb_build_object(
      -- Cuánto lleva este mes en cada quiniela y cuánto hace falta para entrar.
      'progress', coalesce((select jsonb_agg(jsonb_build_object('competition', r.competition, 'month', r.bucket, 'resolved', r.resolved, 'required', r.required, 'position', r.pos) order by r.competition desc)
                    from cam_temporada.resultados(t.id) r where r.user_id = v_viewer and not r.closed), '[]'::jsonb),
      'month', v_mes,
      'can_mark', v_estado = 'open' and not exists (select 1 from cam_temporada.takes k where k.user_id = v_viewer and k.month = v_mes)
                    and not exists (select 1 from public.cam_demo_accounts d where d.user_id = v_viewer),
      'take', (select jsonb_build_object('id', k.take_id, 'title', f.title, 'outcome', v.outcome)
                 from cam_temporada.takes k left join public.ae_free_takes f on f.id = k.take_id and not f.hidden
                 left join cam_take_records.verdicts v on v.take_id = f.id where k.user_id = v_viewer and k.month = v_mes),
      'candidates', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'sport', c.sport, 'competition', c.competition) order by c.created_at desc)
                 from (select f.id, f.title, f.sport, f.competition, f.created_at from public.ae_free_takes f
                        where f.user_id = v_viewer and not f.hidden
                          and not exists (select 1 from cam_take_records.verdicts v where v.take_id = f.id)
                          and not exists (select 1 from cam_temporada.takes k where k.take_id = f.id)
                        order by f.created_at desc limit 20) c), '[]'::jsonb));
  end if;

  return jsonb_build_object('season', t.id, 'starts_on', t.starts_on, 'ends_on', t.ends_on, 'best_of', t.best_of, 'state', v_estado,
    -- Lo máximo que paga ahora un campeón que todavía se puede elegir.
    'champion_max', (select max(o.points) from public.ae_take_questions q join public.ae_take_options o on o.question_id = q.id
                      where q.status = 'open' and q.period = 'season' and q.closes_at > now() and q.competition in ('nfl', 'laliga', 'premier', 'ligamx', 'champions')),
    'total', v_total, 'rows', v_filas, 'signed', v_yo is not null, 'me', v_yo);
end $function$;

create function public.cam_temporada_take(p_take_id uuid) returns jsonb
 language plpgsql security definer set search_path to ''
as $function$
declare
  v_me uuid := auth.uid();
  v_hoy date := (now() at time zone 'America/Toronto')::date;
begin
  if v_me is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then raise exception 'Inicia sesión'; end if;
  if exists (select 1 from public.cam_demo_accounts d where d.user_id = v_me)
     or not exists (select 1 from cam_temporada.temporadas t where v_hoy between t.starts_on and t.ends_on) then
    raise exception 'La temporada no está abierta';
  end if;
  if not exists (select 1 from public.ae_free_takes f where f.id = p_take_id and f.user_id = v_me and not f.hidden) then
    raise exception 'Ese Take no es tuyo';
  end if;
  if exists (select 1 from cam_take_records.verdicts v where v.take_id = p_take_id) then raise exception 'Ese Take ya se decidió'; end if;
  if exists (select 1 from cam_temporada.takes k where k.take_id = p_take_id) then raise exception 'Ese Take ya fue tu Take del mes'; end if;
  insert into cam_temporada.takes (user_id, month, take_id) values (v_me, date_trunc('month', v_hoy)::date, p_take_id)
  on conflict (user_id, month) do nothing;
  if not found then raise exception 'Ya elegiste tu Take del mes'; end if;
  return public.cam_temporada_state();
end $function$;

revoke all on all functions in schema cam_temporada from public, anon, authenticated;
revoke all on function public.cam_temporada_state(), public.cam_temporada_take(uuid) from public, anon, authenticated;
grant execute on function public.cam_temporada_state() to anon, authenticated;
grant execute on function public.cam_temporada_take(uuid) to authenticated;
drop function cam_temporada.cambiar(regprocedure, text[]);

-- ---------- Portada sin cuenta (docs/carga-rapida.md) ----------
insert into cam_rapida.lecturas (parte, nombre, consulta) values
 ('deportes', 'temporada', $q$select 'RPC cam_temporada_state {}', coalesce(public.cam_temporada_state()::text, 'null')$q$)
on conflict (parte, nombre) do update set consulta = excluded.consulta;

do $comprobar$
begin
  if exists (
    (select * from temporada_antes except
     (select 'nfl', p.scope, b.* from (values ('season'), ('all'), ('month')) p(scope), lateral public.cam_nfl_leaderboard(p.scope, 2026, null, '2026-12') b
      union all
      select 'football', p.scope, b.* from (values ('season'), ('all'), ('month')) p(scope), lateral public.cam_football_leaderboard(p.scope, 2026, null, null, '2026-12') b))
  ) then raise exception 'Cambió una clasificación: no se aplica'; end if;
  if public.cam_temporada_state()->>'season' is distinct from '2026/27' then raise exception 'La Temporada no responde: no se aplica'; end if;
end
$comprobar$;

notify pgrst, 'reload schema';
commit;

-- Deshacer:
--   · Puntos de cada partido: reponer cam_nfl_settlement_trigger y cam_football_settlement_trigger de
--     20261112170000_cam_quiniela_fixed_points_bonus.sql. Lo ya repartido no cambia solo.
--   · Extras: quitar de cam_nfl_leaderboard, cam_football_leaderboard, cam_competitive.refresh_month, cam_competitive.tick y
--     cam_quiniela_table los trozos que nombran cam_temporada (están en los cambios de arriba).
--   · Campeones: update public.ae_take_options con los puntos de 20261230191321 (Barcelona 3, Arsenal 5…); paga puede quedarse.
--   · La Temporada: delete from cam_rapida.lecturas where nombre = 'temporada';
--     drop function public.cam_temporada_state(), public.cam_temporada_take(uuid); y, al final, drop schema cam_temporada cascade;
