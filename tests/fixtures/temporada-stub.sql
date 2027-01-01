-- Lo que falta en parties-stub.sql y playoffs-stub.sql para probar 20270101011954_cam_temporada.sql en un PostgreSQL local.
create schema if not exists cam_take_records; create schema if not exists cam_playoffs_private;
alter table public.cam_nfl_games add column probability_home numeric, add column probability_away numeric, add column odds_home integer, add column odds_away integer, add column is_bonus boolean not null default false;
alter table public.cam_football_games add column probability_home numeric, add column probability_draw numeric, add column probability_away numeric,
  add column odds_home integer, add column odds_draw integer, add column odds_away integer, add column is_bonus boolean not null default false;
alter table public.ae_take_predictions alter column awarded_points set default 0;
create table public.cam_demo_accounts (user_id uuid primary key, marked_at timestamptz not null default now());
create table public.cam_nfl_laurels (user_id uuid, season integer, week integer, game_id text, updated_at timestamptz default now(), primary key (user_id, season, week));
create table public.cam_football_audit (id bigint generated always as identity primary key, game_id text, action text not null, actor_id uuid, detail jsonb not null default '{}', created_at timestamptz not null default now());
create table public.cam_league_history (competition text, season_month date, user_id uuid, points numeric not null, correct integer not null, resolved integer not null, eligible boolean not null, position integer, participants integer not null,
  rank_before integer not null, rank_after integer not null, zone text not null, awarded_at timestamptz not null default now(), primary key (competition, season_month, user_id));
alter table public.cam_league_seasons alter column closed_at set default now();
create table cam_take_records.verdicts (take_id uuid primary key references public.ae_free_takes(id) on delete cascade, outcome text not null check (outcome in ('hit','miss')), score text, decided_by uuid, decided_at timestamptz not null default now());
-- El cuadro de playoffs, vacío: aquí no se prueba (tests/playoffs-sql.sh).
create view cam_playoffs_private.ledger as select 0::bigint playoffs_id, 0 season, null::uuid user_id, ''::text stage, 0::smallint slot, ''::text team_id, null::boolean won, 0 points, now() happened, ''::text game_id where false;
create or replace view cam_football_private.ledger as
  select 'game'::text source, g.id game_id, p.user_id, g.competition, g.season, g.matchday, g.kickoff, p.awarded_points points, (p.pick = g.outcome) won
    from public.cam_football_picks p join public.cam_football_games g on g.id = p.game_id where g.status = 'final' and g.outcome is not null;
update public.cam_league_competitions set starts_on = '2026-11-01';
insert into public.cam_league_competitions values ('football', 'Quiniela Fútbol', '2026-11-01', 1), ('picks', 'Picks', '2026-11-01', 5) on conflict do nothing;
