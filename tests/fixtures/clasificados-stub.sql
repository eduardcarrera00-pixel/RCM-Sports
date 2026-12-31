-- Lo que falta en parties-stub.sql para probar 20261231160230_cam_clasificados.sql en un PostgreSQL local.
create schema if not exists extensions; create schema if not exists cam_rapida; create schema if not exists cron;
create table cam_rapida.lecturas (parte text not null check (parte in ('inicio','deportes')), nombre text not null, consulta text not null, primary key (parte, nombre));
create table cron.job (jobid bigint generated always as identity primary key, jobname text, schedule text, command text);
create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ insert into cron.job(jobname, schedule, command) values (a, b, c) returning jobid $$;
create function cron.unschedule(a bigint) returns boolean language sql as $$ delete from cron.job where jobid = a returning true $$;
-- ESPN de mentira: la tabla del 31 dic 2026, por divisiones, con los campos que se leen. c: su marca (x, y, z, *, e o nada).
create table public.espn (conf text, div text, abbr text primary key, w int, l int, t int, seed int, c text);
insert into public.espn
select split_part(d, ' ', 1), d, split_part(x, ' ', 1), split_part(split_part(x, ' ', 2), '-', 1)::int, split_part(split_part(x, ' ', 2), '-', 2)::int,
       coalesce(nullif(split_part(split_part(x, ' ', 2), '-', 3), '')::int, 0), split_part(x, ' ', 3)::int, nullif(split_part(x, ' ', 4), '')
from (values ('AFC East', 'BUF 13-2 1 z,NE 8-7 7,NYJ 6-9 9 e,MIA 1-14 16 e'), ('AFC North', 'CIN 10-5 4,PIT 8-6-1 6,CLE 8-7 8,BAL 5-9-1 12 e'),
  ('AFC South', 'JAX 11-4 3 z,HOU 6-9 11 e,IND 4-11 13 e,TEN 3-12 15 e'), ('AFC West', 'DEN 11-4 2 x,KC 10-5 5,LV 6-9 10 e,LAC 3-12 14 e'),
  ('NFC East', 'NYG 8-6-1 4,WSH 7-7-1 10,DAL 5-10 13 e,PHI 4-11 16 e'), ('NFC North', 'CHI 12-3 2 x,DET 12-3 5 x,MIN 10-5 6,GB 8-7 9'),
  ('NFC South', 'CAR 9-6 3 z,TB 6-9 11 e,NO 5-10 12 e,ATL 4-11 14 e'), ('NFC West', 'SF 13-2 1 z,SEA 10-5 7,LAR 8-7 8,ARI 4-11 15 e')) v(d, xs), unnest(string_to_array(xs, ',')) x;
create type extensions.http_response as (status integer, content_type varchar, headers text[], content varchar);
create function extensions.http_set_curlopt(a varchar, b varchar) returns boolean language sql as 'select true';
create function extensions.http_get(uri varchar) returns extensions.http_response language sql as $$
  select row(200, 'application/json', null, (case when uri like '%/nfl/standings%' then jsonb_build_object('children', (select jsonb_agg(jsonb_build_object('abbreviation', conf, 'children', divs) order by conf) from (
    select conf, jsonb_agg(jsonb_build_object('name', div, 'standings', jsonb_build_object('entries', entries)) order by div) divs from (
      select conf, div, jsonb_agg(jsonb_build_object('team', jsonb_build_object('abbreviation', abbr), 'stats', jsonb_build_array(
        jsonb_build_object('name', 'wins', 'value', w::numeric), jsonb_build_object('name', 'losses', 'value', l::numeric), jsonb_build_object('name', 'ties', 'value', t::numeric),
        jsonb_build_object('name', 'playoffSeed', 'value', seed::numeric), jsonb_build_object('name', 'winPercent', 'value', w / 17.0), jsonb_build_object('name', 'differential', 'value', 0),
        jsonb_build_object('name', 'clincher', 'value', 1, 'displayValue', c)))) entries from public.espn group by conf, div) a group by conf) b)) else '{}'::jsonb end)::text)::extensions.http_response $$;
