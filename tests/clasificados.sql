-- Comprobaciones de 20261231160230_cam_clasificados.sql. Cualquier fallo corta la prueba.
create function pg_temp.ok(p boolean, m text) returns void language plpgsql as $$ begin if p is not true then raise exception 'FALLA: %', m; end if; end $$;
create function pg_temp.como(p uuid, extra jsonb default '{}') returns void language sql as $$ select set_config('request.jwt.claims', case when p is null then '' else (jsonb_build_object('sub', p, 'role', 'authenticated') || extra)::text end, false) $$;
create function pg_temp.falla(q text, espera text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then perform pg_temp.ok(sqlerrm like espera, q || ' → ' || sqlerrm); return; end; raise exception 'FALLA: % debía dar «%»', q, espera; end $$;
create function pg_temp.marca(p text, m text) returns void language plpgsql as $$ begin update public.espn set c = m where abbr = any(string_to_array(p, ',')); perform cam_sport_tables_private.refresh('nfl', true); end $$;
create function pg_temp.st(p text) returns text language sql as $$ select x->>'st' from jsonb_array_elements(public.cam_clasificados_state()->'teams') x where x->>'id' = p $$;
create function pg_temp.lista(k text) returns text language sql as $$ select string_agg(x, ',' order by n) from jsonb_array_elements_text(public.cam_clasificados_state()->'mine'->k) with ordinality t(x, n) $$;
insert into auth.users(id) values ('a0000000-0000-4000-8000-000000000001'), ('a0000000-0000-4000-8000-000000000002');
insert into public.nfl_teams(id, name) values ('AAA', 'Uno'), ('BBB', 'Dos') on conflict do nothing;

-- ---------- la ventana ----------
select pg_temp.ok(public.cam_clasificados_state() is null, 'sin partidos no hay nada');
insert into public.cam_nfl_games(id, season, week, home_id, away_id, kickoff) values ('g17', 2026, 17, 'AAA', 'BBB', now() + interval '8 days'), ('g18', 2026, 18, 'AAA', 'BBB', now() + interval '16 days'), ('g18b', 2026, 18, 'BBB', 'AAA', now() + interval '17 days');
select pg_temp.marca('BUF', 'z');
select pg_temp.ok(public.cam_clasificados_state() is null, 'más de una semana antes de la 17, tampoco');
select pg_temp.como('a0000000-0000-4000-8000-000000000001');
select pg_temp.falla($$select public.cam_clasificados_save(array['KC'])$$, 'Todavía no está abierto');
update public.cam_nfl_games set kickoff = kickoff - interval '8 days';

-- ---------- lo que se ve sin cuenta ----------
select pg_temp.como(null);
set role anon;
select pg_temp.ok((public.cam_clasificados_state()->>'open')::boolean and jsonb_array_length(public.cam_clasificados_state()->'teams') = 32 and not public.cam_clasificados_state() ? 'mine', 'sin cuenta: los 32 y nada más');
select pg_temp.ok(pg_temp.st('BUF') = 'in' and pg_temp.st('DEN') = 'in' and pg_temp.st('NYJ') = 'out' and pg_temp.st('KC') is null and pg_temp.st('WAS') is null, 'dentro, fuera y en la pelea; WSH es WAS');
select pg_temp.falla($$select public.cam_clasificados_save(array['KC'])$$, 'permission denied%');
select pg_temp.falla($$select * from public.cam_clasificados$$, 'permission denied%');
reset role;
select pg_temp.ok((select x->>'rec' from jsonb_array_elements(public.cam_clasificados_state()->'teams') x where x->>'id' = 'PIT') = '8-6-1', 'el récord con empates');
select pg_temp.ok((public.cam_clasificados_state()->>'closes_at')::timestamptz = (select min(kickoff) from public.cam_nfl_games where week = 18), 'se cierra con el primero de la 18');

-- ---------- guardar ----------
select pg_temp.como('a0000000-0000-4000-8000-000000000001', '{"is_anonymous": true}'); select pg_temp.falla($$select public.cam_clasificados_save(array['KC'])$$, 'Inicia sesión');
select pg_temp.como('a0000000-0000-4000-8000-000000000001');
set role authenticated;
select pg_temp.falla($$select * from public.cam_clasificados$$, 'permission denied%');
select pg_temp.falla($$select public.cam_clasificados_save(array['XXX'])$$, 'Hay un equipo%'); select pg_temp.falla($$select public.cam_clasificados_save(null)$$, 'Hay un equipo%'); select pg_temp.falla($$select public.cam_clasificados_save(array['KC', null])$$, 'Hay un equipo%');
select pg_temp.falla($$select public.cam_clasificados_save(array['CIN','KC','PIT','NE','CLE'])$$, 'Solo entran siete de la AFC');
select pg_temp.ok(public.cam_clasificados_save(array['KC','KC','BUF','NYJ']) = '{"base":["BUF","DEN","JAX","SF","CHI","CAR","DET"],"picks":["KC"]}', 'repetidos y decididos no entran');
select public.cam_clasificados_save(array['CIN','KC','PIT','NE','MIN','LAR','NYG']);
select pg_temp.ok(pg_temp.lista('picks') = 'CIN,KC,PIT,NE,MIN,LAR,NYG' and pg_temp.lista('base') = 'BUF,DEN,JAX,SF,CHI,CAR,DET', 'los catorce');
reset role;
select pg_temp.como('a0000000-0000-4000-8000-000000000002');
select pg_temp.ok(public.cam_clasificados_state()->'mine' = 'null', 'nadie ve lo de otro');
select public.cam_clasificados_save(array['CIN','SEA']);

-- ---------- se va decidiendo ----------
select pg_temp.marca('KC,MIN', 'x'); select pg_temp.marca('LAR', 'e');
select pg_temp.como('a0000000-0000-4000-8000-000000000001');
select pg_temp.ok(pg_temp.lista('picks') = 'CIN,KC,PIT,NE,MIN,LAR,NYG' and pg_temp.lista('base') = 'BUF,DEN,JAX,SF,CHI,CAR,DET', 'lleno: lo decidido no mueve nada');
select pg_temp.falla($$select public.cam_clasificados_save(array['CIN','PIT','NE','NYG','SEA'])$$, 'Solo entran siete de la NFC');
select public.cam_clasificados_save(array['CIN','PIT','CLE','WAS']);
select pg_temp.ok(pg_temp.lista('picks') = 'KC,MIN,LAR,CIN,PIT,CLE,WAS', 'KC, MIN y LAR ya no se pueden quitar: ' || pg_temp.lista('picks'));
select pg_temp.como('a0000000-0000-4000-8000-000000000002');
select pg_temp.ok(pg_temp.lista('picks') = 'CIN,SEA' and pg_temp.lista('base') = 'BUF,DEN,JAX,KC,SF,CHI,CAR,DET,MIN', 'los que entraron ocupan sus sitios vacíos: ' || pg_temp.lista('base'));
select public.cam_clasificados_save('{}');
select pg_temp.ok(public.cam_clasificados_state()->'mine' = 'null' and (select count(*) from public.cam_clasificados) = 1, 'quitarlos todos borra la lista');

-- ---------- cerrado ----------
update public.cam_nfl_games set kickoff = kickoff - interval '9 days';
select pg_temp.falla($$select public.cam_clasificados_save(array['CIN'])$$, 'Ya está cerrado%');
select pg_temp.como('a0000000-0000-4000-8000-000000000001');
select pg_temp.ok(not (public.cam_clasificados_state()->>'open')::boolean and pg_temp.lista('picks') is not null, 'cerrado se sigue viendo');
update public.cam_nfl_games set kickoff = kickoff - interval '7 days';
select pg_temp.ok(public.cam_clasificados_state() is null, 'una semana después se acaba');
-- La portada sin cuenta.
select pg_temp.ok((select count(*) from cam_rapida.lecturas where parte = 'deportes' and nombre = 'clasificados') = 1, 'en la portada');
