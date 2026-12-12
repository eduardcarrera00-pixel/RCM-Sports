-- CAM SPORTS · Redacción: Quiniela de los admins (12 dic 2026).
-- Pedido de Eduard: en la Redacción, una sección donde los admins eligen qué equipo
-- gana cada partido de la jornada NFL y, con sus elecciones, se genera la imagen de
-- Instagram «Quiniela NFL · Pronósticos jornada N» (columnas Eduard, Adrián y Marco,
-- récord de la semana previa y récord total).
--
-- · Las elecciones son las de la quiniela de la web (cam_nfl_picks), como las semanas
--   7–9 que se cargaron el 13 nov: cuentan en la clasificación. Un admin puede
--   guardar la de cualquiera de los tres (uno arma la imagen con lo que le dicen los
--   otros), con las mismas reglas de cierre que la web y con auditoría.
-- · Récord total: los admins llevan su propia cuenta desde antes de que sus picks
--   estuvieran en la web. Lo que salga en la imagen (que pueden corregir a mano) se
--   guarda como «récord hasta la jornada N» y las jornadas siguientes se suman solas.
-- · Publicar en redes: kind «quiniela» en cam_redaccion.publicaciones (sin nota en la
--   web) y la misma cola de cam_social que el resto de la Redacción.

create table if not exists cam_redaccion.quiniela_admins (
  user_id uuid primary key,
  label text not null check (char_length(label) between 1 and 20),
  sort_order int not null default 0
);
alter table cam_redaccion.quiniela_admins enable row level security;
revoke all on cam_redaccion.quiniela_admins from public, anon, authenticated;

insert into cam_redaccion.quiniela_admins (user_id, label, sort_order)
select a.user_id, x.label, x.sort_order
  from (values ('eduardcarrera00', 'Eduard', 1), ('adrianmendozac27', 'Adrián', 2), ('marcoramireztrejo12', 'Marco', 3)) x(username, label, sort_order)
  join public.ae_auth_accounts a on a.username = x.username
on conflict (user_id) do nothing;

-- Récord total de cada admin hasta el final de una jornada (incluida).
create table if not exists cam_redaccion.quiniela_records (
  season int not null,
  week int not null,
  user_id uuid not null,
  won int not null check (won between 0 and 400),
  lost int not null check (lost between 0 and 400),
  saved_by uuid not null,
  saved_at timestamptz not null default now(),
  primary key (season, week, user_id)
);
alter table cam_redaccion.quiniela_records enable row level security;
revoke all on cam_redaccion.quiniela_records from public, anon, authenticated;

alter table cam_redaccion.publicaciones drop constraint if exists publicaciones_kind_check;
alter table cam_redaccion.publicaciones add constraint publicaciones_kind_check
  check (kind in ('power_rankings', 'noticia', 'opinion', 'quiniela'));

-- Aciertos y fallos de un usuario en un rango de jornadas (partidos con ganador).
create or replace function cam_redaccion.nfl_record(p_user uuid, p_season int, p_from int, p_to int)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'won', count(*) filter (where p.team_id = g.winner_id),
    'lost', count(*) filter (where p.team_id <> g.winner_id))
    from public.cam_nfl_picks p
    join public.cam_nfl_games g on g.id = p.game_id
   where p.user_id = p_user and g.season = p_season and g.week between p_from and p_to
     and g.status = 'final' and g.winner_id is not null;
$$;
revoke all on function cam_redaccion.nfl_record(uuid, int, int, int) from public, anon, authenticated;

-- Récord total hasta el final de la jornada p_week: el último guardado y lo que
-- vino después; sin nada guardado, todo lo de la web.
create or replace function cam_redaccion.nfl_total(p_user uuid, p_season int, p_week int)
returns jsonb language plpgsql stable set search_path = '' as $$
declare r cam_redaccion.quiniela_records; v jsonb;
begin
  if p_week < 1 then return jsonb_build_object('won', 0, 'lost', 0); end if;
  select * into r from cam_redaccion.quiniela_records
   where season = p_season and user_id = p_user and week <= p_week order by week desc limit 1;
  if not found then return cam_redaccion.nfl_record(p_user, p_season, 1, p_week); end if;
  v := cam_redaccion.nfl_record(p_user, p_season, r.week + 1, p_week);
  return jsonb_build_object('won', r.won + (v->>'won')::int, 'lost', r.lost + (v->>'lost')::int);
end $$;
revoke all on function cam_redaccion.nfl_total(uuid, int, int) from public, anon, authenticated;

-- ── La jornada para la Redacción ─────────────────────────────────────────────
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
        'open', g.status = 'scheduled' and g.picks_open and g.kickoff > statement_timestamp() and g.odds_locked_at is not null)
        order by g.kickoff, g.id), '[]'::jsonb)
        from public.cam_nfl_games g where g.season = v_season and g.week = v_week),
    'admins', (select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', a.user_id, 'label', a.label,
        'picks', (select coalesce(jsonb_object_agg(p.game_id, p.team_id), '{}'::jsonb)
                    from public.cam_nfl_picks p join public.cam_nfl_games g on g.id = p.game_id
                   where p.user_id = a.user_id and g.season = v_season and g.week = v_week),
        'prev', case when v_prev is null then jsonb_build_object('won', 0, 'lost', 0)
                     else cam_redaccion.nfl_record(a.user_id, v_season, v_prev, v_prev) end,
        'week', cam_redaccion.nfl_record(a.user_id, v_season, v_week, v_week),
        'total_before', cam_redaccion.nfl_total(a.user_id, v_season, coalesce(v_prev, 0)),
        'total_after', cam_redaccion.nfl_total(a.user_id, v_season, v_week))
        order by a.sort_order), '[]'::jsonb)
        from cam_redaccion.quiniela_admins a)
  );
end $$;
revoke all on function public.cam_redaccion_quiniela(int) from public, anon;
grant execute on function public.cam_redaccion_quiniela(int) to authenticated;

-- ── Guardar la elección de un admin ──────────────────────────────────────────
create or replace function public.cam_redaccion_quiniela_elegir(p_user uuid, p_game text, p_team text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare me uuid := auth.uid(); game public.cam_nfl_games%rowtype; v_before text;
begin
  if me is null or not public.rcm_is_editor() then raise exception 'Solo los administradores pueden usar la Redacción'; end if;
  if not exists (select 1 from cam_redaccion.quiniela_admins where user_id = p_user) then
    raise exception 'Esa cuenta no está en la quiniela de los admins';
  end if;
  select * into game from public.cam_nfl_games where id = p_game for update;
  if not found or game.status <> 'scheduled' or not game.picks_open or game.kickoff <= statement_timestamp()
     or game.odds_locked_at is null then
    raise exception 'El partido ya empezó o todavía no está abierto';
  end if;
  select team_id into v_before from public.cam_nfl_picks where game_id = game.id and user_id = p_user;
  if p_team is null then
    delete from public.cam_nfl_picks where game_id = game.id and user_id = p_user;
  else
    if p_team not in (game.home_id, game.away_id) then raise exception 'Equipo inválido'; end if;
    insert into public.cam_nfl_picks (game_id, user_id, team_id) values (game.id, p_user, p_team)
    on conflict (game_id, user_id) do update set team_id = excluded.team_id, updated_at = now();
  end if;
  if p_user <> me then
    insert into public.cam_nfl_audit (game_id, action, actor_id, detail)
    values (game.id, 'redaccion_admin_pick', me, jsonb_build_object('user_id', p_user, 'before', v_before, 'after', p_team));
  end if;
  return jsonb_build_object('game_id', game.id, 'user_id', p_user, 'team_id', p_team);
end $$;
revoke all on function public.cam_redaccion_quiniela_elegir(uuid, text, text) from public, anon;
grant execute on function public.cam_redaccion_quiniela_elegir(uuid, text, text) to authenticated;

-- ── Guardar el récord total que salió en la imagen ───────────────────────────
-- p: [{user_id, won, lost}] = récord hasta el final de la jornada p_week.
create or replace function public.cam_redaccion_quiniela_records(p_week int, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare me uuid := auth.uid(); v_season int; x jsonb; n int := 0;
begin
  if me is null or not public.rcm_is_editor() then raise exception 'Solo los administradores pueden usar la Redacción'; end if;
  if coalesce(jsonb_typeof(p), '') <> 'array' or jsonb_array_length(p) > 10 then raise exception 'Récords no válidos'; end if;
  select max(season) into v_season from public.cam_nfl_games;
  if p_week < 0 or p_week > 30 then raise exception 'Jornada no válida'; end if;
  if p_week = 0 then return jsonb_build_object('guardados', 0); end if;
  for x in select * from jsonb_array_elements(p) loop
    if not exists (select 1 from cam_redaccion.quiniela_admins where user_id = (x->>'user_id')::uuid) then continue; end if;
    insert into cam_redaccion.quiniela_records (season, week, user_id, won, lost, saved_by)
    values (v_season, p_week, (x->>'user_id')::uuid, (x->>'won')::int, (x->>'lost')::int, me)
    on conflict (season, week, user_id) do update set won = excluded.won, lost = excluded.lost,
      saved_by = excluded.saved_by, saved_at = now();
    n := n + 1;
  end loop;
  return jsonb_build_object('guardados', n);
end $$;
revoke all on function public.cam_redaccion_quiniela_records(int, jsonb) from public, anon;
grant execute on function public.cam_redaccion_quiniela_records(int, jsonb) to authenticated;

-- ── Publicar la imagen en las redes ──────────────────────────────────────────
create or replace function public.cam_redaccion_publicar_quiniela(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_title text := btrim(coalesce(p->>'title', ''));
  v_author text := left(btrim(coalesce(p->>'author', '')), 80);
  v_link text := 'https://camsports.github.io/';
  v_networks text[] := '{}';
  v_requested text[];
  v_net text;
  v_imgs jsonb := coalesce(p->'images', '{}'::jsonb);
  v_texts jsonb := coalesce(p->'texts', '{}'::jsonb);
  v_at timestamptz;
  v_enabled boolean;
  v_token_ok boolean;
  v_n int;
begin
  if me is null or not public.rcm_is_editor() then raise exception 'Solo los administradores pueden publicar desde la Redacción'; end if;
  if coalesce(jsonb_typeof(p), '') <> 'object' then raise exception 'Paquete no válido'; end if;
  if char_length(v_title) not between 5 and 160 then raise exception 'Falta el título'; end if;
  if v_author = '' then raise exception 'Falta la firma'; end if;
  if jsonb_typeof(p->'networks') = 'array' then
    select array_agg(distinct x) into v_requested from jsonb_array_elements_text(p->'networks') x
     where x in ('twitter', 'instagram', 'tiktok');
  end if;
  v_requested := coalesce(v_requested, '{}');
  if cardinality(v_requested) = 0 then raise exception 'Elige al menos una red'; end if;
  select s.enabled and s.activated_at is not null and coalesce(s.paused_until, now() - interval '1 second') < now()
    into v_enabled from cam_social.settings s where s.id;
  select exists (select 1 from vault.decrypted_secrets where name = 'cam_buffer_api_key' and nullif(decrypted_secret, '') is not null)
    into v_token_ok;
  if not coalesce(v_enabled, false) or not coalesce(v_token_ok, false) then
    raise exception 'Las redes no están conectadas. Descarga la imagen y súbela a mano.';
  end if;
  v_at := coalesce(nullif(p->>'social_at', '')::timestamptz, now() + interval '10 minutes');
  if v_at < now() + interval '2 minutes' then v_at := now() + interval '2 minutes'; end if;
  if v_at > now() + interval '30 days' then raise exception 'Solo se puede programar hasta 30 días'; end if;
  foreach v_net in array v_requested loop
    if not exists (select 1 from cam_social.channels c where c.network = v_net and nullif(c.channel_id, '') is not null) then
      continue;
    end if;
    if coalesce(jsonb_typeof(v_imgs->v_net), '') <> 'array' then raise exception 'Faltan las fotos de %', v_net; end if;
    v_n := jsonb_array_length(v_imgs->v_net);
    if v_n not between 1 and 4 then raise exception 'La quiniela lleva de 1 a 4 fotos'; end if;
    if exists (select 1 from jsonb_array_elements_text(v_imgs->v_net) u where not cam_redaccion.valid_image(u)) then
      raise exception 'Hay una foto que no es válida';
    end if;
    if char_length(btrim(coalesce(v_texts->>v_net, ''))) < 5 then raise exception 'Falta el texto para %', v_net; end if;
    if v_net = 'twitter' and char_length(replace(v_texts->>v_net, '{enlace}', repeat('x', 23))) > 280 then
      raise exception 'El texto de X pasa de 280 caracteres';
    end if;
    if char_length(v_texts->>v_net) > 2200 then raise exception 'El texto de % es demasiado largo', v_net; end if;
    v_networks := v_networks || v_net;
  end loop;
  if cardinality(v_networks) = 0 then raise exception 'Ninguna de esas redes está conectada'; end if;

  select coalesce(jsonb_object_agg(k, to_jsonb(replace(v, '{enlace}', v_link))), '{}'::jsonb) into v_texts
    from jsonb_each_text(v_texts) t(k, v);

  insert into cam_redaccion.publicaciones (id, kind, title, author, prompt, package, link, cover_url, images, texts,
      networks, social_at, created_by)
  values (v_id, 'quiniela', v_title, v_author, '',
      jsonb_build_object('sport', 'nfl', 'season', (p->>'season')::int, 'week', (p->>'week')::int, 'quiniela', p->'quiniela'),
      v_link, v_imgs->'instagram'->>0,
      (select coalesce(jsonb_object_agg(k, v_imgs->k), '{}'::jsonb) from unnest(v_networks) k),
      (select coalesce(jsonb_object_agg(k, v_texts->k), '{}'::jsonb) from unnest(v_networks) k),
      v_networks, v_at, me);

  insert into cam_social.events (event_key, source_table, source_id, edition, payload)
  values ('redaccion:' || v_id, 'redaccion', v_id::text, 'quiniela',
          jsonb_build_object('title', v_title, 'link', v_link,
            'texts', (select jsonb_object_agg(k, v_texts->k) from unnest(v_networks) k),
            'images', (select jsonb_object_agg(k, v_imgs->k) from unnest(v_networks) k),
            'image_url', coalesce(v_imgs->'instagram'->>0, v_imgs->'twitter'->>0, v_imgs->'tiktok'->>0)));
  insert into cam_social.deliveries (event_key, network, available_at)
  select 'redaccion:' || v_id, k, v_at from unnest(v_networks) k;

  return jsonb_build_object('id', v_id, 'link', v_link, 'networks', to_jsonb(v_networks), 'social_at', v_at);
end $$;
revoke all on function public.cam_redaccion_publicar_quiniela(jsonb) from public, anon;
grant execute on function public.cam_redaccion_publicar_quiniela(jsonb) to authenticated;
