-- Comprobaciones de 20270101011954_cam_temporada.sql sobre meses ya pasados (enero a junio de 2026).
create function pg_temp.igual(p_que text, a anyelement, b anyelement) returns void language plpgsql as $$
begin if a is distinct from b then raise exception '%: salió %, se esperaba %', p_que, a, b; end if; end $$;
create function pg_temp.falla(p_que text, p_sql text, p_texto text) returns void language plpgsql as $$
begin begin execute p_sql; exception when others then
  if sqlerrm not ilike '%' || p_texto || '%' then raise exception '%: falló con «%»', p_que, sqlerrm; end if; return; end;
  raise exception '%: no falló', p_que; end $$;
create function pg_temp.soy(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', case when p_user is null then '{"role":"anon"}' else jsonb_build_object('sub', p_user, 'role', 'authenticated')::text end, false) $$;
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select (lpad(n::text, 8, '0') || '-0000-4000-8000-000000000000')::uuid $$;

-- Lo que dejó la migración tal cual.
select pg_temp.igual('primera temporada', (select (id, starts_on, ends_on, best_of)::text from cam_temporada.temporadas), '(2026/27,2027-01-01,2027-06-05,3)');
select pg_temp.igual('los puntos nuevos no valen hacia atrás', cam_temporada.desde() >= '2027-01-01 00:00 America/Toronto' and cam_temporada.desde() >= now() - interval '5 minutes', true);

-- 1–3 admins · 4–7 personas · 8 y 9 cuentas de prueba
insert into auth.users (id, raw_user_meta_data) select pg_temp.u(n), jsonb_build_object('username', 'persona_' || n) from generate_series(1, 9) n;
insert into public.editors select pg_temp.u(n) from generate_series(1, 3) n;
insert into public.cam_demo_accounts select pg_temp.u(n) from generate_series(8, 9) n;
insert into public.nfl_teams select 't' || n, 'Equipo ' || n from generate_series(1, 32) n;
insert into public.cam_football_teams select 'c' || n, 'Club ' || n, 'Club ' || n from generate_series(1, 40) n;
update cam_temporada.reglas set desde = '2026-01-01 00:00 America/Toronto';
update public.cam_league_competitions set starts_on = '2026-01-01' where id <> 'picks';
update cam_temporada.temporadas set id = 'T', starts_on = '2026-01-01', ends_on = '2026-06-05', closes_on = '2026-06-30';

-- ---------- Puntos de cada partido ----------
-- Semana 17, de antes; semana 18 (10 partidos), con bonus en el 1 y sorpresa en el 2, el 3 y el 4.
insert into public.cam_nfl_games (id, season, week, home_id, away_id, kickoff, probability_home, probability_away, is_bonus)
select 'viejo', 2025, 17, 't1', 't2', timestamptz '2025-12-30 18:00-05', .5, .5, true
union all select 'n' || n, 2025, 18, 't' || (2 * n - 1), 't' || (2 * n), timestamptz '2026-01-04 18:00-05', case n when 2 then .25 when 3 then .254 when 4 then .26 else .6 end, case n when 2 then .75 when 3 then .746 when 4 then .74 else .4 end, n = 1 from generate_series(1, 10) n;
insert into public.cam_nfl_picks (game_id, user_id, team_id)
-- Antes: tres al favorito de la gente y uno al otro. Ganan los tres: sin bonus con la regla vieja.
select 'viejo', pg_temp.u(n), case when n = 4 then 't2' else 't1' end from generate_series(1, 4) n
-- Aciertan los primeros k partidos: admin 1, cinco; admin 2, cuatro; persona 4, ocho; persona 5, ocho; persona 6, tres; prueba 8, los diez.
union all select 'n' || g, pg_temp.u(k.u), case when g <= k.ok then 't' || (2 * g - 1) else 't' || (2 * g) end
  from generate_series(1, 10) g, (values (1, 5), (2, 4), (4, 8), (5, 8), (6, 3), (8, 10)) k(u, ok)
-- La persona 7 solo jugó cuatro: no llega a la mitad.
union all select 'n' || g, pg_temp.u(7), 't' || (2 * g - 1) from generate_series(1, 4) g;
insert into public.cam_nfl_laurels (user_id, season, week, game_id) values (pg_temp.u(4), 2025, 18, 'n1'), (pg_temp.u(5), 2025, 18, 'n2');
update public.cam_nfl_games set status = 'final', home_score = 20, away_score = 10, winner_id = home_id;
select pg_temp.igual('regla vieja, sin bonus para la mayoría', (select awarded_points from public.cam_nfl_picks where game_id = 'viejo' and user_id = pg_temp.u(1)), 2);
select pg_temp.igual('bonus, para todo el que acierta', (select array_agg(distinct awarded_points) from public.cam_nfl_picks where game_id = 'n1' and user_id in (pg_temp.u(1), pg_temp.u(6), pg_temp.u(8))), array[4]);
select pg_temp.igual('laurel + bonus', (select awarded_points from public.cam_nfl_picks where game_id = 'n1' and user_id = pg_temp.u(4)), 6);
select pg_temp.igual('sorpresa de 25 %', (select awarded_points from public.cam_nfl_picks where game_id = 'n2' and user_id = pg_temp.u(1)), 3);
select pg_temp.igual('laurel + sorpresa', (select awarded_points from public.cam_nfl_picks where game_id = 'n2' and user_id = pg_temp.u(5)), 5);
select pg_temp.igual('25,4 % se ve 25 %: cuenta', (select awarded_points from public.cam_nfl_picks where game_id = 'n3' and user_id = pg_temp.u(1)), 3);
select pg_temp.igual('26 % no es sorpresa', (select awarded_points from public.cam_nfl_picks where game_id = 'n4' and user_id = pg_temp.u(1)), 2);
select pg_temp.igual('fallo, 0', (select awarded_points from public.cam_nfl_picks where game_id = 'n9' and user_id = pg_temp.u(1)), 0);

-- ---------- Extras ----------
-- Persona 4: 8 aciertos, bonus, dos sorpresas y laurel = 22. Persona 5: lo mismo = 22. Empatan las dos.
select pg_temp.igual('jornadas repartidas', cam_temporada.repartir_extras(), 1);
select pg_temp.igual('no se reparte dos veces', cam_temporada.repartir_extras(), 0);
select pg_temp.igual('extras', (select string_agg(right(split_part(user_id::text, '-', 1), 1) || kind || points, ' ' order by user_id, kind) from cam_temporada.extras), '4admins2 4jornada3 5admins2 5jornada3');

-- Cinco partidos: sin extras.
insert into public.cam_nfl_games (id, season, week, home_id, away_id, kickoff) select 'd' || n, 2025, 20, 't' || (2 * n - 1), 't' || (2 * n), timestamptz '2026-01-17 18:00-05' from generate_series(1, 5) n;
insert into public.cam_nfl_picks (game_id, user_id, team_id) select 'd' || n, pg_temp.u(k), case when k > 3 then 't' || (2 * n - 1) else 't' || (2 * n) end from generate_series(1, 5) n, generate_series(1, 6) k;
update public.cam_nfl_games set status = 'final', home_score = 20, away_score = 10, winner_id = home_id where week = 20;
select cam_temporada.repartir_extras();
select pg_temp.igual('jornada corta, sin extras', (select count(*)::integer from cam_temporada.extras where week = 20), 0);

-- ---------- Fútbol: un admin que juega poco no cuenta como rival ----------
insert into public.cam_football_games (id, competition, season, matchday, home_id, away_id, kickoff, probability_home, probability_draw, probability_away)
select 'f' || n, case when n <= 6 then 'laliga' else 'premier' end, 2025, 29, 'c' || (2 * n - 1), 'c' || (2 * n), timestamptz '2026-01-10 15:00-05', .2, .3, .5 from generate_series(1, 12) n;
insert into public.cam_football_picks (game_id, user_id, pick)
select 'f' || g, pg_temp.u(k.u), case when g <= k.ok then 'home' else 'away' end from generate_series(1, 12) g, (values (4, 3), (5, 6), (6, 1)) k(u, ok)
union all select 'f1', pg_temp.u(1), 'away';
update public.cam_football_games set status = 'final', home_score = 1, away_score = 0, outcome = 'home';
select pg_temp.igual('sorpresa en fútbol', (select awarded_points from public.cam_football_picks where game_id = 'f1' and user_id = pg_temp.u(4)), 3);
select cam_temporada.repartir_extras();
select pg_temp.igual('fútbol: solo el mejor', (select string_agg(right(split_part(user_id::text, '-', 1), 1) || kind, ' ') from cam_temporada.extras where sport = 'football'), '5jornada');

-- ---------- Las tablas de siempre ----------
select pg_temp.igual('mes NFL: los extras suman y no son partidos', (select (points, hits, resolved)::text from public.cam_nfl_leaderboard('month', 2025, null, '2026-01') where user_id = pg_temp.u(4)), '(37,13,15)');
select pg_temp.igual('la semana, solo partidos', (select points::integer from public.cam_nfl_leaderboard('week', 2025, 18) where user_id = pg_temp.u(4)), 22);
select pg_temp.igual('fútbol, todas', (select (points, hits, resolved)::text from public.cam_football_leaderboard('month', 2025, null, null, '2026-01') where user_id = pg_temp.u(5)), '(21,6,12)');
select pg_temp.igual('fútbol, una liga, sin extras', (select (points, hits, resolved)::text from public.cam_football_leaderboard('month', 2025, 'laliga', null, '2026-01') where user_id = pg_temp.u(5)), '(18,6,6)');
select pg_temp.igual('la tabla dice de dónde salen', (select r->'extras' from jsonb_array_elements(public.cam_quiniela_table('nfl', 'all')->'rows') r where r->>'username' = 'persona_4'),
  '[{"kind": "admins", "week": 18, "points": 2}, {"kind": "jornada", "week": 18, "points": 3}]'::jsonb);

-- ---------- Meses: el Super Bowl solo no mueve rangos ----------
insert into public.cam_nfl_games (id, season, week, home_id, away_id, kickoff) values ('sb', 2025, 22, 't1', 't2', '2026-02-08 18:30-05');
insert into public.cam_nfl_picks (game_id, user_id, team_id) select 'sb', pg_temp.u(k), case when k in (5, 6) then 't1' else 't2' end from generate_series(1, 6) k;
update public.cam_nfl_games set status = 'final', home_score = 20, away_score = 10, winner_id = home_id where id = 'sb';
-- Fútbol: mayo (6 partidos) y la final de la Champions en junio.
insert into public.cam_football_games (id, competition, season, matchday, home_id, away_id, kickoff) select 'm' || n, 'laliga', 2025, 46, 'c' || (2 * n - 1), 'c' || (2 * n), timestamptz '2026-05-16 15:00-04' from generate_series(1, 6) n
 union all select 'final', 'champions', 2025, 49, 'c1', 'c2', timestamptz '2026-06-05 15:00-04';
insert into public.cam_football_picks (game_id, user_id, pick) select 'm' || g, pg_temp.u(k), case when g <= k - 3 then 'home' else 'away' end from generate_series(1, 6) g, generate_series(4, 5) k
 union all select 'final', pg_temp.u(k), case when k = 4 then 'home' else 'away' end from generate_series(4, 5) k;
update public.cam_football_games set status = 'final', home_score = 1, away_score = 0, outcome = 'home' where outcome is null;
select cam_competitive.tick();
select pg_temp.igual('enero NFL cerrado, con extras', (select string_agg(right(split_part(user_id::text, '-', 1), 1) || ':' || points::integer, ' ' order by position) from public.cam_league_history where competition = 'nfl' and season_month = '2026-01-01' and eligible), '4:37 5:37 6:20 1:14 2:12');
select pg_temp.igual('sin cuentas de prueba', (select count(*)::integer from public.cam_league_history where user_id in (pg_temp.u(8), pg_temp.u(9))), 0);
select pg_temp.igual('febrero no mueve rangos', (select count(*)::integer from public.cam_league_history where competition = 'nfl' and season_month = '2026-02-01' and (eligible or rank_after <> rank_before or zone <> 'pausa')), 0);
select pg_temp.igual('y no cuenta como mes sin jugar', (select max(next_inactive) from public.cam_league_standings where competition = 'nfl' and season_month = '2026-02-01' and user_id in (pg_temp.u(4), pg_temp.u(5), pg_temp.u(6))), 0);

-- ---------- La Temporada ----------
select pg_temp.igual('enero y febrero, juntos', (select string_agg(right(split_part(user_id::text, '-', 1), 1) || ':' || pos || '/' || participants || '=' || points, ' ' order by pos) from cam_temporada.resultados('T') where competition = 'nfl' and pos is not null), '5:1/5=25 4:2/5=18 6:3/5=15 1:4/5=12 2:5/5=10');
select pg_temp.igual('mayo y junio, juntos; menos de 5, la mitad', (select string_agg(right(split_part(user_id::text, '-', 1), 1) || ':' || pos || '/' || participants || '=' || points, ' ' order by pos) from cam_temporada.resultados('T') where bucket = '2026-05-01' and pos is not null), '5:1/2=13 4:2/2=9');
select pg_temp.igual('escala', (select array_agg(cam_temporada.por_puesto(n, 20) order by n) from generate_series(1, 11) n), array[25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0]);

-- Campeones: un voto de antes conserva lo suyo; uno de ahora, lo que paga ahora.
insert into public.ae_take_questions (id, competition, period, prompt, closes_at, points) values (pg_temp.u(50), 'laliga', 'season', '¿Quién será campeón?', now() + interval '1 day', 5);
insert into public.ae_take_options (id, question_id, label, points) values (pg_temp.u(51), pg_temp.u(50), 'FC Barcelona', 3), (pg_temp.u(52), pg_temp.u(50), 'Real Madrid', 6);
insert into public.ae_take_predictions (question_id, user_id, option_id, paga) values (pg_temp.u(50), pg_temp.u(4), pg_temp.u(51), 3);
update public.ae_take_options set points = 2 where id = pg_temp.u(51);
select pg_temp.soy(pg_temp.u(6));
select public.ae_submit_take(pg_temp.u(50), pg_temp.u(51));
select pg_temp.igual('el voto guarda lo que paga', (select paga::integer from public.ae_take_predictions where user_id = pg_temp.u(6)), 2);
select pg_temp.soy(pg_temp.u(1));
update public.ae_take_questions set closes_at = now() - interval '1 minute' where id = pg_temp.u(50);
select public.ae_settle_take(pg_temp.u(50), pg_temp.u(51));
select pg_temp.igual('campeón, cada uno lo suyo', (select array_agg(awarded_points order by user_id) from public.ae_take_predictions where question_id = pg_temp.u(50)), array[3, 2]);
update public.ae_take_questions set settled_at = '2026-05-20' where id = pg_temp.u(50);

select pg_temp.igual('lo máximo que paga un campeón abierto, ninguno', public.cam_temporada_state()->'champion_max', 'null'::jsonb);

-- Take del mes. La temporada de prueba se alarga para poder marcar hoy.
update cam_temporada.temporadas set ends_on = current_date + 30, closes_on = current_date + 60;
insert into public.ae_free_takes (id, user_id, sport, title, body) select pg_temp.u(60 + n), pg_temp.u(case when n = 4 then 5 else 4 end), 'nfl', 'Take ' || n, 'x' from generate_series(1, 4) n;
insert into cam_take_records.verdicts (take_id, outcome) values (pg_temp.u(63), 'hit');
select pg_temp.soy(null);
select pg_temp.falla('sin cuenta', 'select public.cam_temporada_take(pg_temp.u(61))', 'Inicia sesión');
select pg_temp.soy(pg_temp.u(8));
select pg_temp.falla('cuenta de prueba', 'select public.cam_temporada_take(pg_temp.u(61))', 'no está abierta');
select pg_temp.soy(pg_temp.u(4));
select pg_temp.igual('puede marcar, y solo los suyos sin decidir', (select (public.cam_temporada_state()->'me'->>'can_mark') || ' ' || jsonb_array_length(public.cam_temporada_state()->'me'->'candidates')), 'true 2');
select pg_temp.falla('el de otro', 'select public.cam_temporada_take(pg_temp.u(64))', 'no es tuyo');
select pg_temp.falla('ya decidido', 'select public.cam_temporada_take(pg_temp.u(63))', 'ya se decidió');
select public.cam_temporada_take(pg_temp.u(61));
select pg_temp.falla('uno al mes', 'select public.cam_temporada_take(pg_temp.u(62))', 'Ya elegiste');
select pg_temp.igual('esperando', (select public.cam_temporada_state()->'me'->'take'->>'title'), 'Take 1');
insert into cam_take_records.verdicts (take_id, outcome) values (pg_temp.u(61), 'hit');

-- Persona 4: NFL 18, Fútbol 9 de mayo y 9 de enero, campeón 3 y Take 5 = 44. Persona 5: 25 + 13 + 13 = 51.
select pg_temp.igual('tabla', (select string_agg((r->>'username') || '=' || (r->>'points'), ' ' order by (r->>'position')::integer) from jsonb_array_elements(public.cam_temporada_state()->'rows') r), 'persona_5=51 persona_4=44 persona_6=25 persona_1=12 persona_2=10');
update cam_temporada.temporadas set best_of = 2;
select pg_temp.igual('cuentan los mejores', (select string_agg((r->>'username') || '=' || (r->>'points'), ' ' order by (r->>'position')::integer) from jsonb_array_elements(public.cam_temporada_state()->'rows') r where r->>'position' <= '2'), 'persona_5=38 persona_4=35');
select pg_temp.igual('el que no cuenta, se dice', (select count(*)::integer from jsonb_array_elements(public.cam_temporada_state()->'rows') r, jsonb_array_elements(r->'results') x where r->>'username' = 'persona_5' and not (x->>'counts')::boolean), 1);
-- Borrar el Take que va mal no deja elegir otro.
delete from public.ae_free_takes where id = pg_temp.u(61);
select pg_temp.falla('borrar no devuelve el mes', 'select public.cam_temporada_take(pg_temp.u(62))', 'Ya elegiste');
select pg_temp.igual('borrado, no suma', (select (r->>'points')::integer from jsonb_array_elements(public.cam_temporada_state()->'rows') r where r->>'username' = 'persona_4'), 30);

-- ---------- Permisos ----------
select pg_temp.soy(null);
set role anon;
select public.cam_temporada_state();
do $$ begin perform 1 from cam_temporada.takes; raise exception 'anon lee los Takes del mes'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.cam_temporada_take(gen_random_uuid()); raise exception 'anon puede marcar'; exception when insufficient_privilege then null; end $$;
reset role;
select pg_temp.igual('sin sesión no hay «me»', (public.cam_temporada_state()->>'signed') || coalesce(public.cam_temporada_state()->>'me', ' nada'), 'false nada');
