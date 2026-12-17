-- CAM SPORTS · Redacción: récords de la quiniela de los admins (17 dic 2026).
-- Pedido de Eduard (17 dic, con la foto de la jornada 14): que los récords de las tablas
-- sean los de su cuenta y que, al hacer las elecciones y compartir la imagen, se
-- actualicen solos.
--
-- · «Semana previa» (y «Jornada N» con resultados) = total hasta esa jornada − total
--   hasta la anterior. Sin récords guardados da lo mismo que antes (lo de la web); con
--   récords guardados respeta lo que salió en la imagen, aunque las elecciones de la web
--   de esa semana no estén completas.
-- · Al guardar los récords de la imagen (Descargar / Publicar) también se guarda el total
--   hasta la jornada anterior (total − récord de la semana): así una corrección de la
--   semana también se recuerda.

create or replace function cam_redaccion.nfl_week(p_user uuid, p_season int, p_week int)
returns jsonb language plpgsql stable set search_path = '' as $$
declare a jsonb; b jsonb; w int; l int;
begin
  if p_week < 1 then return jsonb_build_object('won', 0, 'lost', 0); end if;
  a := cam_redaccion.nfl_total(p_user, p_season, p_week);
  b := cam_redaccion.nfl_total(p_user, p_season, p_week - 1);
  w := (a->>'won')::int - (b->>'won')::int;
  l := (a->>'lost')::int - (b->>'lost')::int;
  -- Un total guardado que no cuadra con el anterior: lo de la web de esa semana.
  if w < 0 or l < 0 then return cam_redaccion.nfl_record(p_user, p_season, p_week, p_week); end if;
  return jsonb_build_object('won', w, 'lost', l);
end $$;
revoke all on function cam_redaccion.nfl_week(uuid, int, int) from public, anon, authenticated;

create or replace function public.cam_redaccion_quiniela(p_week int default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_season int;
  v_week int;
  v_prev int;
begin
  if auth.uid() is null or not public.rcm_is_editor() then raise exception 'Solo para administradores'; end if;
  select max(season) into v_season from public.cam_nfl_games;
  if v_season is null then raise exception 'Todavía no hay partidos de la NFL'; end if;
  -- Por defecto, la primera jornada que no ha terminado.
  v_week := coalesce(p_week,
    (select min(week) from public.cam_nfl_games where season = v_season and status <> 'final'),
    (select max(week) from public.cam_nfl_games where season = v_season));
  if not exists (select 1 from public.cam_nfl_games where season = v_season and week = v_week) then
    raise exception 'No hay partidos en la jornada %', v_week;
  end if;
  select max(week) into v_prev from public.cam_nfl_games where season = v_season and week < v_week;
  return jsonb_build_object(
    'season', v_season,
    'week', v_week,
    'previous_week', v_prev,
    'weeks', (select jsonb_agg(w order by w) from (select distinct week w from public.cam_nfl_games where season = v_season) x),
    'games', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', g.id, 'home_id', g.home_id, 'away_id', g.away_id, 'kickoff', g.kickoff, 'status', g.status,
        'winner_id', g.winner_id,
        'favorite', case when g.probability_home is null or g.probability_away is null then null
                         when g.probability_home >= g.probability_away then g.home_id else g.away_id end,
        'open', g.status = 'scheduled' and g.picks_open and g.kickoff > statement_timestamp() and g.odds_locked_at is not null)
        order by g.kickoff, g.id), '[]'::jsonb)
        from public.cam_nfl_games g where g.season = v_season and g.week = v_week),
    'admins', (select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', a.user_id, 'label', a.label,
        'picks', (select coalesce(jsonb_object_agg(p.game_id, p.team_id), '{}'::jsonb)
                    from public.cam_nfl_picks p join public.cam_nfl_games g on g.id = p.game_id
                   where p.user_id = a.user_id and g.season = v_season and g.week = v_week),
        'prev', case when v_prev is null then jsonb_build_object('won', 0, 'lost', 0)
                     else cam_redaccion.nfl_week(a.user_id, v_season, v_prev) end,
        'week', cam_redaccion.nfl_week(a.user_id, v_season, v_week),
        'total_before', cam_redaccion.nfl_total(a.user_id, v_season, coalesce(v_prev, 0)),
        'total_after', cam_redaccion.nfl_total(a.user_id, v_season, v_week))
        order by a.sort_order), '[]'::jsonb)
        from cam_redaccion.quiniela_admins a)
  );
end $$;
revoke all on function public.cam_redaccion_quiniela(int) from public, anon;
grant execute on function public.cam_redaccion_quiniela(int) to authenticated;

-- p: [{user_id, won, lost, week_won?, week_lost?}] = récord total hasta el final de la
-- jornada p_week y, si viene, el de esa misma jornada.
create or replace function public.cam_redaccion_quiniela_records(p_week int, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare me uuid := auth.uid(); v_season int; x jsonb; n int := 0; v_user uuid; v_won int; v_lost int; ww int; wl int;
begin
  if me is null or not public.rcm_is_editor() then raise exception 'Solo los administradores pueden usar la Redacción'; end if;
  if coalesce(jsonb_typeof(p), '') <> 'array' or jsonb_array_length(p) > 10 then raise exception 'Récords no válidos'; end if;
  select max(season) into v_season from public.cam_nfl_games;
  if p_week < 0 or p_week > 30 then raise exception 'Jornada no válida'; end if;
  if p_week = 0 then return jsonb_build_object('guardados', 0); end if;
  for x in select * from jsonb_array_elements(p) loop
    v_user := (x->>'user_id')::uuid;
    if not exists (select 1 from cam_redaccion.quiniela_admins where user_id = v_user) then continue; end if;
    v_won := (x->>'won')::int; v_lost := (x->>'lost')::int;
    insert into cam_redaccion.quiniela_records (season, week, user_id, won, lost, saved_by)
    values (v_season, p_week, v_user, v_won, v_lost, me)
    on conflict (season, week, user_id) do update set won = excluded.won, lost = excluded.lost,
      saved_by = excluded.saved_by, saved_at = now();
    -- El récord de la semana: el total hasta la jornada anterior es la resta.
    if p_week > 1 and jsonb_typeof(x->'week_won') = 'number' and jsonb_typeof(x->'week_lost') = 'number' then
      ww := (x->>'week_won')::int; wl := (x->>'week_lost')::int;
      if ww >= 0 and wl >= 0 and v_won - ww >= 0 and v_lost - wl >= 0 then
        insert into cam_redaccion.quiniela_records (season, week, user_id, won, lost, saved_by)
        values (v_season, p_week - 1, v_user, v_won - ww, v_lost - wl, me)
        on conflict (season, week, user_id) do update set won = excluded.won, lost = excluded.lost,
          saved_by = excluded.saved_by, saved_at = now();
      end if;
    end if;
    n := n + 1;
  end loop;
  return jsonb_build_object('guardados', n);
end $$;
revoke all on function public.cam_redaccion_quiniela_records(int, jsonb) from public, anon;
grant execute on function public.cam_redaccion_quiniela_records(int, jsonb) to authenticated;
