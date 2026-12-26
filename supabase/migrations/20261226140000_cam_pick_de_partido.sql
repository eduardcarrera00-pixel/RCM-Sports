-- Pick sin captura (26 dic 2026, pedido de Eduard): se elige un partido de la quiniela y se firma con
-- una razón. El partido, el pronóstico y el momio los pone la base con lo que ya guarda la quiniela
-- (cam_nfl_games / cam_football_games); del navegador solo llegan el partido, el lado y el texto. Por
-- eso nace aprobado. El resultado lo pone ae-settle-picks, como en los demás Picks.
--   · Hasta que empieza el partido; un Pick por partido y cinco al día (hora de Toronto).
--   · Vale con cualquier momio: acertar suma lo que paga y fallar resta 1. El mínimo de +100 sigue
--     siendo solo de los Picks con captura (ae_pick_capture_consistency).
create or replace function public.cam_publish_game_pick(p_sport text, p_game_id text, p_pick text, p_reason text default null)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  me uuid := auth.uid();
  reason text := coalesce(btrim(p_reason), '');
  today date := (now() at time zone 'America/Toronto')::date;
  g record;
  odds integer;
  event text;
  choice text;
  new_id uuid;
begin
  if me is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then raise exception 'Inicia sesión para publicar'; end if;
  if length(reason) > 2000 then raise exception 'Tu razón es demasiado larga (máximo 2.000 caracteres)'; end if;
  if p_sport = 'nfl' then
    if p_pick is null or p_pick not in ('home', 'away') then raise exception 'Pronóstico inválido'; end if;
    select 'NFL' as sport, 'nfl' as competition, x.kickoff, x.status, x.picks_open, x.odds_locked_at, x.odds_source,
           x.odds_home, null::integer as odds_draw, x.odds_away, h.name as home, a.name as away
      into g from public.cam_nfl_games x
      join public.nfl_teams h on h.id = x.home_id join public.nfl_teams a on a.id = x.away_id where x.id = p_game_id;
  elsif p_sport = 'football' then
    if p_pick is null or p_pick not in ('home', 'draw', 'away') then raise exception 'Pronóstico inválido'; end if;
    select 'Fútbol' as sport, x.competition, x.kickoff, x.status, x.picks_open, x.odds_locked_at, x.odds_source,
           x.odds_home, x.odds_draw, x.odds_away, h.name as home, a.name as away
      into g from public.cam_football_games x
      join public.cam_football_teams h on h.id = x.home_id join public.cam_football_teams a on a.id = x.away_id where x.id = p_game_id;
  else
    raise exception 'Deporte inválido';
  end if;
  if not found or g.status <> 'scheduled' or not g.picks_open or g.odds_locked_at is null or g.kickoff <= statement_timestamp() then
    raise exception 'Ese partido ya no admite Picks';
  end if;
  odds := case p_pick when 'home' then g.odds_home when 'away' then g.odds_away else g.odds_draw end;
  if odds is null or abs(odds) < 100 then raise exception 'Ese partido todavía no tiene momio'; end if;

  -- Dos toques seguidos no publican dos veces ni se saltan los límites.
  perform pg_advisory_xact_lock(hashtextextended('cam_publish_game_pick:' || me::text, 0));
  if exists (select 1 from public.ae_community_picks p where p.user_id = me
             and p.legs @> jsonb_build_array(jsonb_build_object('source', 'quiniela', 'source_game_id', p_game_id))) then
    raise exception 'Ya firmaste un Pick de este partido';
  end if;
  if (select count(*) from public.ae_community_picks p where p.user_id = me and p.publication_day = today
      and p.legs @> '[{"source":"quiniela"}]'::jsonb) >= 5 then
    raise exception 'Ya firmaste tus 5 Picks de hoy. Mañana puedes firmar más';
  end if;

  event := g.home || ' vs. ' || g.away;
  choice := case p_pick when 'home' then 'Ganador del partido: ' || g.home when 'away' then 'Ganador del partido: ' || g.away else 'Empate' end;
  insert into public.ae_community_picks (title, explanation, event_date, legs)
  values (left(event, 160), reason, (g.kickoff at time zone 'America/Toronto')::date,
    jsonb_build_array(jsonb_build_object('sport', g.sport, 'event', event, 'market', 'moneyline', 'selection', choice, 'odds', odds,
      'source', 'quiniela', 'source_pick', p_pick, 'source_game_id', p_game_id, 'source_kickoff', g.kickoff,
      'source_competition', g.competition, 'source_odds_source', g.odds_source, 'source_odds_locked_at', g.odds_locked_at)))
  returning id into new_id;
  update public.ae_community_picks set moderation_status = 'approved', reviewed_at = now(), reviewed_by = null
   where id = new_id and moderation_status = 'pending';
  return new_id;
end
$function$;
revoke all on function public.cam_publish_game_pick(text, text, text, text) from public, anon;
grant execute on function public.cam_publish_game_pick(text, text, text, text) to authenticated;
comment on function public.cam_publish_game_pick(text, text, text, text) is 'Publica un Pick de un partido de la quiniela con el momio guardado (26 dic 2026).';
