-- CAM SPORTS · La semana de una party de quiniela, para compartirla como
-- imagen (3 dic 2026): partidos × miembros, como la ficha de los admins.
--
-- Misma regla que la actividad de la party: la elección de un amigo solo se
-- ve cuando su partido ya empezó; la tuya, siempre. Antes de empezar, de los
-- demás solo se sabe que ya eligieron (candado), nunca qué.
-- Solo cuentan los partidos que empiezan después de entrar en la party.
--
-- p_board : 'nfl' | 'laliga' | 'premier' | 'ligamx' | 'champions' (según el deporte de la party)
-- p_offset: 0 = semana/jornada vigente (la de «Esta semana»), -1 = la anterior.
-- Récords por miembro (ganados-perdidos de partidos terminados, sin anulados)
-- y puntos (awarded_points, con bonus y laurel): de esa semana, de la anterior
-- y el total de esa competición desde que entró.
create or replace function public.cam_party_week_board(p_party uuid, p_board text, p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_now timestamptz := statement_timestamp();
  v_party public.cam_parties%rowtype;
  v_board text := lower(coalesce(p_board, ''));
  v_offset integer := coalesce(p_offset, 0);
  v_boards text[];
  v_season integer;
  v_round integer;
  v_prev integer;
  v_games jsonb := '[]'::jsonb;
  v_members jsonb := '[]'::jsonb;
  v_picks jsonb := '[]'::jsonb;
begin
  select * into v_party from public.cam_parties pa where pa.id = p_party;
  if not found or not (public.cam_party_is_member(p_party) or public.rcm_is_editor()) then
    raise exception 'Solo los miembros pueden ver este party.' using errcode = '42501';
  end if;
  if v_party.kind <> 'quiniela' then
    raise exception 'Solo los parties de quiniela tienen semana.' using errcode = '22023';
  end if;
  if v_offset not in (0, -1) then
    raise exception 'Semana no válida.' using errcode = '22023';
  end if;
  v_boards := case v_party.sport
                when 'nfl' then array['nfl']
                when 'football' then array['laliga','premier','ligamx','champions']
                else array['nfl','laliga','premier','ligamx','champions'] end;
  if not (v_board = any(v_boards)) then
    raise exception 'Competición no válida para este party.' using errcode = '22023';
  end if;

  -- Semana vigente: la misma que «Esta semana» de la party.
  if v_board = 'nfl' then
    select g.season, g.week into v_season, v_round
      from public.cam_quiniela_week_games() w
      join public.cam_nfl_games g on g.id = w.game_id
     where w.sport = 'nfl'
     limit 1;
    select max(g.week) into v_prev from public.cam_nfl_games g
     where g.season = v_season and g.week < v_round;
    if v_offset = -1 then
      v_round := v_prev;
      select max(g.week) into v_prev from public.cam_nfl_games g
       where g.season = v_season and g.week < v_round;
    end if;
  else
    select g.season, g.matchday into v_season, v_round
      from public.cam_quiniela_week_games() w
      join public.cam_football_games g on g.id = w.game_id
     where w.sport = 'football' and g.competition = v_board
     limit 1;
    select max(g.matchday) into v_prev from public.cam_football_games g
     where g.competition = v_board and g.season = v_season and g.matchday < v_round;
    if v_offset = -1 then
      v_round := v_prev;
      select max(g.matchday) into v_prev from public.cam_football_games g
       where g.competition = v_board and g.season = v_season and g.matchday < v_round;
    end if;
  end if;

  if v_round is not null then
    if v_board = 'nfl' then
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', g.id, 'kickoff', g.kickoff, 'status', g.status,
               'home_id', g.home_id, 'away_id', g.away_id,
               'home_score', g.home_score, 'away_score', g.away_score,
               'winner_id', g.winner_id, 'is_bonus', coalesce(g.is_bonus, false),
               'started', g.kickoff <= v_now)
             order by g.kickoff, g.id), '[]'::jsonb)
        into v_games
        from public.cam_nfl_games g
       where g.season = v_season and g.week = v_round;
    else
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', g.id, 'kickoff', g.kickoff, 'status', g.status,
               'home_id', g.home_id, 'away_id', g.away_id,
               'home_name', coalesce(nullif(th.short_name, ''), th.name, g.home_id),
               'away_name', coalesce(nullif(ta.short_name, ''), ta.name, g.away_id),
               'home_abbr', coalesce(nullif(th.abbreviation, ''), upper(left(coalesce(th.name, g.home_id), 3))),
               'away_abbr', coalesce(nullif(ta.abbreviation, ''), upper(left(coalesce(ta.name, g.away_id), 3))),
               'home_logo', th.logo, 'away_logo', ta.logo,
               'home_score', g.home_score, 'away_score', g.away_score,
               'outcome', g.outcome, 'is_bonus', coalesce(g.is_bonus, false),
               'started', g.kickoff <= v_now)
             order by g.kickoff, g.id), '[]'::jsonb)
        into v_games
        from public.cam_football_games g
        left join public.cam_football_teams th on th.id = g.home_id
        left join public.cam_football_teams ta on ta.id = g.away_id
       where g.competition = v_board and g.season = v_season and g.matchday = v_round;
    end if;
  end if;

  with mem as (
    select m.user_id, m.joined_at,
           coalesce(nullif(left(a.username, 40), ''),
                    nullif(left(u.raw_user_meta_data->>'username', 40), ''),
                    nullif(left(u.raw_user_meta_data->>'display_name', 40), ''),
                    'Aficionado')::text as username
      from public.cam_party_members m
      left join auth.users u on u.id = m.user_id
      left join public.ae_auth_accounts a on a.user_id = m.user_id
     where m.party_id = p_party
  ), picks as (
    -- Una fila por elección de un partido de esta competición que empezó
    -- después de entrar en la party.
    select p.user_id, g.id as game_id, g.season, g.week as round, g.kickoff,
           p.team_id as choice, coalesce(p.awarded_points, 0) as points,
           case when g.status = 'final' and g.winner_id is not null
                  then case when p.team_id = g.winner_id then 'won' else 'lost' end
                when g.status in ('tie', 'cancelled') then 'void' end as result
      from public.cam_nfl_picks p
      join public.cam_nfl_games g on g.id = p.game_id
      join mem on mem.user_id = p.user_id
     where v_board = 'nfl' and g.kickoff >= mem.joined_at
    union all
    select p.user_id, g.id, g.season, g.matchday, g.kickoff,
           p.pick, coalesce(p.awarded_points, 0),
           case when g.status = 'final' and g.outcome is not null
                  then case when p.pick = g.outcome then 'won' else 'lost' end
                when g.status = 'cancelled' then 'void' end
      from public.cam_football_picks p
      join public.cam_football_games g on g.id = p.game_id
      join mem on mem.user_id = p.user_id
     where v_board <> 'nfl' and g.competition = v_board and g.kickoff >= mem.joined_at
  ), totals as (
    select mem.user_id,
           count(*) filter (where pk.result = 'won' and pk.season = v_season and pk.round = v_round) as week_won,
           count(*) filter (where pk.result = 'lost' and pk.season = v_season and pk.round = v_round) as week_lost,
           coalesce(sum(pk.points) filter (where pk.result is not null and pk.season = v_season and pk.round = v_round), 0) as week_points,
           count(*) filter (where pk.result = 'won' and pk.season = v_season and pk.round = v_prev) as prev_won,
           count(*) filter (where pk.result = 'lost' and pk.season = v_season and pk.round = v_prev) as prev_lost,
           coalesce(sum(pk.points) filter (where pk.result is not null and pk.season = v_season and pk.round = v_prev), 0) as prev_points,
           count(*) filter (where pk.result = 'won') as total_won,
           count(*) filter (where pk.result = 'lost') as total_lost,
           coalesce(sum(pk.points) filter (where pk.result is not null), 0) as total_points,
           count(*) filter (where pk.season = v_season and pk.round = v_round) as week_picks
      from mem
      left join picks pk on pk.user_id = mem.user_id
     group by mem.user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'user_id', mem.user_id, 'username', mem.username, 'joined_at', mem.joined_at,
           'is_me', mem.user_id = v_user, 'is_owner', mem.user_id = v_party.owner_id,
           'week', jsonb_build_object('won', t.week_won, 'lost', t.week_lost, 'points', t.week_points, 'picks', t.week_picks),
           'prev', jsonb_build_object('won', t.prev_won, 'lost', t.prev_lost, 'points', t.prev_points),
           'total', jsonb_build_object('won', t.total_won, 'lost', t.total_lost, 'points', t.total_points))
         order by t.total_points desc, t.total_won desc, mem.joined_at, mem.user_id), '[]'::jsonb),
         coalesce((select jsonb_agg(jsonb_build_object(
                    'game_id', pk.game_id, 'user_id', pk.user_id,
                    'pick', case when pk.kickoff <= v_now or pk.user_id = v_user then pk.choice end,
                    'locked', not (pk.kickoff <= v_now or pk.user_id = v_user),
                    'result', case when pk.kickoff <= v_now or pk.user_id = v_user then pk.result end)
                    order by pk.kickoff, pk.game_id, pk.user_id)
                     from picks pk
                    where v_round is not null and pk.season = v_season and pk.round = v_round), '[]'::jsonb)
    into v_members, v_picks
    from mem join totals t on t.user_id = mem.user_id;

  return jsonb_build_object(
    'party', jsonb_build_object('id', v_party.id, 'name', v_party.name, 'sport', v_party.sport),
    'board', v_board, 'boards', to_jsonb(v_boards), 'offset', v_offset,
    'season', v_season, 'round', v_round, 'previous_round', v_prev,
    'now', v_now, 'games', v_games, 'members', v_members, 'picks', v_picks);
end;
$$;

comment on function public.cam_party_week_board(uuid, text, integer) is
  'Semana de quiniela de una party (partidos × miembros) para compartir. Las elecciones ajenas solo al empezar cada partido.';

revoke all on function public.cam_party_week_board(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.cam_party_week_board(uuid, text, integer) to authenticated;

notify pgrst, 'reload schema';
