-- 23 dic 2026 (pedido de Eduard): las notificaciones también dicen qué acertaste:
-- la quiniela (NFL y Fútbol, sumada por jornada), tus Takes que se cumplieron y tus Picks ganados.
-- Se lee en el momento de las tablas de siempre: si un marcador o un sello se corrige, el
-- aviso se corrige solo. No toca cómo se resuelven partidos, Picks ni Takes.
-- Cada persona ve solo lo suyo. Lo único que se guarda es hasta cuándo los ha visto.

create table if not exists ae_private.hits_seen (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seen_at timestamptz not null
);
alter table ae_private.hits_seen enable row level security;
revoke all on table ae_private.hits_seen from public, anon, authenticated;

create or replace function public.cam_my_hits()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  with me as (
    select u.id, coalesce((select s.seen_at from ae_private.hits_seen s where s.user_id = u.id),
                          now() - interval '7 days') as seen_at,
           now() - interval '90 days' as since
    from (select auth.uid() as id) u
    where u.id is not null
  ), nfl as (
    -- Los empates y los partidos cancelados no cuentan, igual que en «Tus jornadas».
    -- El tope de 36 horas evita que volver a repartir puntos de una jornada vieja la anuncie como nueva.
    select 'nfl|' || g.season || '|' || g.week as key, g.season, g.week as round,
      count(*) filter (where p.settled_at is not null and p.awarded_points > 0) as hits,
      count(*) filter (where p.settled_at is not null) as resolved,
      count(*) as total,
      coalesce(sum(p.awarded_points) filter (where p.settled_at is not null), 0) as points,
      max(least(p.settled_at, g.kickoff + interval '36 hours')) filter (where p.awarded_points > 0) as at
    from me
    join public.cam_nfl_picks p on p.user_id = me.id
    join public.cam_nfl_games g on g.id = p.game_id
    where g.status not in ('tie', 'cancelled') and g.kickoff > me.since
    group by g.season, g.week
  ), football as (
    select 'football|' || g.competition || '|' || g.season || '|' || g.matchday as key,
      g.competition, g.season, g.matchday as round,
      count(*) filter (where p.settled_at is not null and p.awarded_points > 0) as hits,
      count(*) filter (where p.settled_at is not null) as resolved,
      count(*) as total,
      coalesce(sum(p.awarded_points) filter (where p.settled_at is not null), 0) as points,
      max(least(p.settled_at, g.kickoff + interval '36 hours')) filter (where p.awarded_points > 0) as at,
      min(g.kickoff) as first_game, max(g.kickoff) as last_game
    from me
    join public.cam_football_picks p on p.user_id = me.id
    join public.cam_football_games g on g.id = p.game_id
    where g.status <> 'cancelled' and g.kickoff > me.since
    group by g.competition, g.season, g.matchday
  ), hits as (
    select n.at, jsonb_build_object('key', n.key, 'kind', 'quiniela', 'sport', 'nfl', 'round', n.round,
      'hits', n.hits, 'resolved', n.resolved, 'total', n.total, 'points', n.points) as item
    from nfl n where n.hits > 0
    union all
    select f.at, jsonb_build_object('key', f.key, 'kind', 'quiniela', 'sport', 'football',
      'competition', f.competition, 'round', f.round, 'first', f.first_game, 'last', f.last_game,
      'hits', f.hits, 'resolved', f.resolved, 'total', f.total, 'points', f.points)
    from football f where f.hits > 0
    union all
    select v.decided_at, jsonb_build_object('key', 'take|' || t.id, 'kind', 'take', 'target', t.id,
      'title', t.title, 'score', v.score,
      'believers', (select count(*) from public.ae_free_take_votes x where x.take_id = t.id and x.value = 1),
      'votes', (select count(*) from public.ae_free_take_votes x where x.take_id = t.id))
    from me
    join public.ae_free_takes t on t.user_id = me.id and not t.hidden
    join cam_take_records.verdicts v on v.take_id = t.id and v.outcome = 'hit'
    where v.decided_at > me.since
    union all
    select p.settled_at, jsonb_build_object('key', 'pick|' || p.id, 'kind', 'pick', 'target', p.id,
      'title', p.title, 'odds', p.american_odds, 'points', p.result_points)
    from me
    join public.ae_community_picks p on p.user_id = me.id and p.outcome = 'won'
      and not p.hidden and p.moderation_status = 'approved'
    where p.settled_at > me.since
  ), latest as (
    select h.at, h.item from hits h order by h.at desc limit 12
  )
  select coalesce(jsonb_agg(l.item || jsonb_build_object('at', l.at, 'fresh', l.at > me.seen_at)
           order by l.at desc), '[]'::jsonb)
  from latest l cross join me;
$$;

comment on function public.cam_my_hits() is
  'Aciertos de quien pregunta (quiniela por jornada, Takes cumplidos y Picks ganados) de los últimos 90 días. Lo usan las notificaciones.';

create or replace function public.cam_mark_hits_seen(p_until timestamptz)
returns void
language sql
security definer
set search_path to ''
as $$
  insert into ae_private.hits_seen as s (user_id, seen_at)
  select auth.uid(), least(p_until, now())
  where auth.uid() is not null and p_until is not null
  on conflict (user_id) do update set seen_at = greatest(s.seen_at, excluded.seen_at);
$$;

comment on function public.cam_mark_hits_seen(timestamptz) is
  'Marca como vistos los aciertos propios hasta ese momento. Lo usan las notificaciones.';

revoke all on function public.cam_my_hits() from public, anon;
revoke all on function public.cam_mark_hits_seen(timestamptz) from public, anon;
grant execute on function public.cam_my_hits() to authenticated;
grant execute on function public.cam_mark_hits_seen(timestamptz) to authenticated;
