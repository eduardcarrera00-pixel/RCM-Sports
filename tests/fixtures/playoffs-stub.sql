-- Lo que falta en parties-stub.sql para probar 20261224225623_cam_playoffs.sql en un PostgreSQL local.
create schema if not exists extensions; create schema if not exists cam_rapida; create schema if not exists cam_editorial;
create schema if not exists cam_competitive; create schema if not exists cam_football_private;
grant usage on schema extensions to anon, authenticated;
create table public.cam_nfl_audit (id bigint generated always as identity primary key, game_id text, action text not null, actor_id uuid, detail jsonb not null default '{}', created_at timestamptz not null default now());
create table public.cam_nfl_adjustments (id uuid primary key default gen_random_uuid(), user_id uuid not null, season integer not null, week integer not null, hits integer not null, total integer not null, points integer not null, note text, created_at timestamptz default now());
create table public.cam_live_revisions (channel text primary key, revision bigint not null);
insert into public.cam_live_revisions values ('scores', 1);
create function cam_editorial.bump_revision() returns trigger language plpgsql security definer set search_path to '' as $$
begin update public.cam_live_revisions set revision = revision + 1 where channel = tg_argv[0]; return null; end $$;
create table cam_rapida.lecturas (parte text not null check (parte in ('inicio','deportes')), nombre text not null, consulta text not null, primary key (parte, nombre));
create table public.cam_league_competitions (id text primary key, label text not null, starts_on date not null, minimum integer not null);
create table public.cam_league_seasons (competition text, season_month date, available integer not null, closed_at timestamptz not null, primary key (competition, season_month));
create table public.cam_league_members (user_id uuid, competition text, rank_level integer not null, best_rank integer not null, inactive_months integer not null, elite_streak integer not null, last_month date not null, primary key (user_id, competition));
create table public.cam_league_standings (competition text, season_month date, user_id uuid, username text not null, points numeric not null, correct integer not null, resolved integer not null, required integer not null, available integer not null, eligible boolean not null, position integer, participants integer not null, rank_before integer not null, rank_after integer not null, zone text not null, next_inactive integer not null, next_streak integer not null, updated_at timestamptz not null default now(), primary key (competition, season_month, user_id));
insert into public.cam_league_competitions values ('nfl', 'NFL', '2020-01-01', 1);
create view cam_football_private.ledger as select 'game'::text source, ''::text game_id, null::uuid user_id, ''::text competition, 0 season, 0 matchday, now() kickoff, 0 points, false won where false;
-- ESPN de mentira: lo que contestó el 24 dic 2026, con los campos que se leen.
create type extensions.http_response as (status integer, content_type varchar, headers text[], content varchar);
create function extensions.http_get(uri varchar) returns extensions.http_response language sql as $$
  select row(200, 'application/json', null, jsonb_build_object('children', (select jsonb_agg(jsonb_build_object('abbreviation', conf, 'standings', jsonb_build_object('entries', entries))) from (
    select conf, jsonb_agg(jsonb_build_object('team', jsonb_build_object('abbreviation', abbr), 'stats', jsonb_build_array(
      jsonb_build_object('name','playoffSeed','value',seed::numeric,'displayValue',seed::text), jsonb_build_object('name','wins','value',w::numeric), jsonb_build_object('name','losses','value',l::numeric), jsonb_build_object('name','ties','value',t::numeric),
      jsonb_build_object('name','clincher','displayValue',cl), jsonb_build_object('type','sin nombre')))) entries
    from (values ('AFC','BUF',1,12,2,0,'z'),('AFC','DEN',2,11,3,0,null),('AFC','JAX',3,10,4,0,'z'),('AFC','CIN',4,9,5,0,null),('AFC','KC',5,9,5,0,null),('AFC','PIT',6,8,5,1,null),('AFC','NE',7,8,6,0,null),('AFC','CLE',8,8,6,0,null),
      ('NFC','SF',1,13,1,0,'z'),('NFC','CHI',2,11,3,0,null),('NFC','NYG',3,8,5,1,null),('NFC','CAR',4,8,6,0,'z'),('NFC','DET',5,11,3,0,null),('NFC','MIN',6,10,4,0,null),('NFC','SEA',7,9,5,0,null),('NFC','WSH',8,6,7,1,'e')) v(conf,abbr,seed,w,l,t,cl)
    group by conf) q))::text)::extensions.http_response $$;
