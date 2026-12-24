-- La quiniela de los admins sale sola los jueves a las 6 p. m. de Toronto (24 dic 2026).
-- Pedido de Eduard: «Haz que las quinielas se publiquen a las 6pm los jueves en las redes».
-- Las imágenes las dibuja GitHub Actions (.github/workflows/cam-quiniela-jueves.yml) con el
-- mismo código de la Redacción; la función Edge cam-quiniela-jueves las sube y llama aquí.
-- Son las dos publicaciones de siempre: la quiniela (18:00) y «¿Ya creaste tu grupo?» (18:05).

create table if not exists cam_redaccion.quiniela_jueves (
  season integer not null,
  week integer not null,
  sale timestamptz not null,
  huella text not null,
  quiniela_id uuid not null references cam_redaccion.publicaciones(id) on delete cascade,
  grupo_id uuid not null references cam_redaccion.publicaciones(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (season, week)
);
alter table cam_redaccion.quiniela_jueves enable row level security;
revoke all on cam_redaccion.quiniela_jueves from public, anon, authenticated;

-- Lo que toca este jueves. «estado»: no_es_jueves, sin_jornada, faltan (alguien no ha
-- terminado de elegir), lista, programada, publicada_a_mano, cancelada, salio o cerrada.
create or replace function cam_redaccion.quiniela_jueves_datos(p_ahora timestamptz default now())
returns jsonb language plpgsql stable set search_path to '' as $function$
declare
  v_local timestamp := p_ahora at time zone 'America/Toronto';
  v_sale timestamptz := (v_local::date + time '18:00') at time zone 'America/Toronto';
  v_cierra timestamptz;
  v_season int; v_week int; v_prev int;
  v_games jsonb; v_admins jsonb; v_faltan jsonb; v_huella text; v_estado text;
  r cam_redaccion.quiniela_jueves;
begin
  if extract(isodow from v_local) <> 4 then return jsonb_build_object('estado', 'no_es_jueves', 'sale', v_sale); end if;
  select max(season) into v_season from public.cam_nfl_games;
  select min(week) into v_week from public.cam_nfl_games
   where season = v_season and kickoff >= v_sale and kickoff < v_sale + interval '6 days' and status not in ('cancelled', 'postponed');
  if v_week is null then return jsonb_build_object('estado', 'sin_jornada', 'sale', v_sale); end if;
  -- Después del primer partido (o de las 9 p. m.) ya no tiene sentido publicarla.
  select least(min(kickoff), v_sale + interval '3 hours') into v_cierra from public.cam_nfl_games
   where season = v_season and week = v_week and kickoff >= v_sale and status not in ('cancelled', 'postponed');
  select max(week) into v_prev from public.cam_nfl_games where season = v_season and week < v_week;

  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'home_id', g.home_id, 'away_id', g.away_id, 'kickoff', g.kickoff,
           'status', g.status, 'winner_id', g.winner_id) order by g.kickoff, g.id), '[]'::jsonb)
    into v_games from public.cam_nfl_games g where g.season = v_season and g.week = v_week;

  select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'label', a.label,
           'picks', (select coalesce(jsonb_object_agg(p.game_id, p.team_id), '{}'::jsonb)
                       from public.cam_nfl_picks p join public.cam_nfl_games g on g.id = p.game_id
                      where p.user_id = a.user_id and g.season = v_season and g.week = v_week),
           'prev', case when v_prev is null then jsonb_build_object('won', 0, 'lost', 0)
                        else cam_redaccion.nfl_week(a.user_id, v_season, v_prev) end,
           'total_before', cam_redaccion.nfl_total(a.user_id, v_season, coalesce(v_prev, 0))) order by a.sort_order), '[]'::jsonb)
    into v_admins from cam_redaccion.quiniela_admins a;

  -- Solo cuentan los partidos que todavía se pueden elegir.
  select coalesce(jsonb_object_agg(x.label, x.n), '{}'::jsonb) into v_faltan from (
    select a.label, count(*) n
      from cam_redaccion.quiniela_admins a cross join public.cam_nfl_games g
     where g.season = v_season and g.week = v_week and g.status = 'scheduled' and g.kickoff > p_ahora
       and not exists (select 1 from public.cam_nfl_picks p where p.user_id = a.user_id and p.game_id = g.id)
     group by a.label) x;

  v_huella := md5(v_season || ':' || v_week || ':' || v_admins::text);
  select * into r from cam_redaccion.quiniela_jueves where season = v_season and week = v_week;

  v_estado := case
    when exists (select 1 from cam_redaccion.publicaciones p
                  where p.kind = 'quiniela' and p.undone_at is null and p.social_cancelled_at is null
                    and (p.package->>'season')::int = v_season and (p.package->>'week')::int = v_week
                    and coalesce(p.package->>'automatica', '') <> 'true' and coalesce(p.package->'quiniela'->>'grupo', '') <> 'true'
                    and p.title not like '%Resultados%') then 'publicada_a_mano'
    when r.quiniela_id is not null and exists (select 1 from cam_redaccion.publicaciones p
                  where p.id = r.quiniela_id and (p.undone_at is not null or p.social_cancelled_at is not null)) then 'cancelada'
    when r.quiniela_id is not null and not exists (select 1 from cam_social.deliveries d
                  where d.event_key = 'redaccion:' || r.quiniela_id and d.status = 'queued') then 'salio'
    when p_ahora >= v_cierra then 'cerrada'
    when v_faltan <> '{}'::jsonb then 'faltan'
    when r.quiniela_id is not null then 'programada'
    else 'lista' end;

  return jsonb_build_object('estado', v_estado, 'season', v_season, 'week', v_week, 'sale', v_sale, 'cierra', v_cierra,
    'faltan', v_faltan, 'huella', v_huella, 'huella_programada', r.huella, 'games', v_games, 'admins', v_admins,
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'logo', t.logo) order by t.id), '[]'::jsonb) from public.nfl_teams t));
end $function$;

-- Guarda una de las dos publicaciones en la cola de redes (las mismas tablas que la Redacción).
create or replace function cam_redaccion.quiniela_jueves_poner(p_titulo text, p_textos jsonb, p_imagenes jsonb,
  p_redes text[], p_sale timestamptz, p_datos jsonb, p_quiniela jsonb)
returns uuid language plpgsql set search_path to '' as $function$
declare
  v_id uuid := gen_random_uuid();
  v_link text := 'https://camsports.github.io/';
  v_textos jsonb; v_imagenes jsonb;
begin
  select jsonb_object_agg(n, replace(p_textos->>n, '{enlace}', v_link)), jsonb_object_agg(n, p_imagenes->n)
    into v_textos, v_imagenes from unnest(p_redes) n;
  insert into cam_redaccion.publicaciones (id, kind, title, author, prompt, package, link, cover_url, images, texts, networks, social_at, created_by)
  values (v_id, 'quiniela', p_titulo, 'CAM Sports', '',
    jsonb_build_object('sport', 'nfl', 'aviso', '[]'::jsonb, 'season', p_datos->'season', 'week', p_datos->'week', 'automatica', true, 'quiniela', p_quiniela),
    v_link, coalesce(v_imagenes->'instagram'->>0, v_imagenes->'twitter'->>0, v_imagenes->'tiktok'->>0), v_imagenes, v_textos, p_redes, p_sale,
    (select a.user_id from cam_redaccion.quiniela_admins a order by a.sort_order limit 1));
  insert into cam_social.events (event_key, source_table, source_id, edition, payload)
  values ('redaccion:' || v_id, 'redaccion', v_id::text, 'quiniela',
    jsonb_build_object('title', p_titulo, 'link', v_link, 'aviso', '[]'::jsonb, 'texts', v_textos, 'images', v_imagenes,
      'image_url', coalesce(v_imagenes->'instagram'->>0, v_imagenes->'twitter'->>0, v_imagenes->'tiktok'->>0)));
  insert into cam_social.deliveries (event_key, network, available_at)
  select 'redaccion:' || v_id, n, p_sale from unnest(p_redes) n;
  return v_id;
end $function$;

create or replace function cam_redaccion.quiniela_jueves_cambiar(p_id uuid, p_imagenes jsonb, p_quiniela jsonb)
returns void language plpgsql set search_path to '' as $function$
declare v_imagenes jsonb;
begin
  if not exists (select 1 from cam_social.deliveries d where d.event_key = 'redaccion:' || p_id and d.status = 'queued') then return; end if;
  select jsonb_object_agg(n, p_imagenes->n) into v_imagenes from cam_redaccion.publicaciones p, unnest(p.networks) n where p.id = p_id;
  update cam_redaccion.publicaciones set images = v_imagenes,
      cover_url = coalesce(v_imagenes->'instagram'->>0, v_imagenes->'twitter'->>0, v_imagenes->'tiktok'->>0),
      package = jsonb_set(package, '{quiniela}', p_quiniela)
   where id = p_id;
  update cam_social.events set payload = payload || jsonb_build_object('images', v_imagenes,
      'image_url', coalesce(v_imagenes->'instagram'->>0, v_imagenes->'twitter'->>0, v_imagenes->'tiktok'->>0))
   where event_key = 'redaccion:' || p_id;
end $function$;

-- p: {huella, quiniela: {titulo, textos, imagenes}, grupo: {titulo, textos, imagenes}}
create or replace function cam_redaccion.quiniela_jueves_programar(p jsonb)
returns jsonb language plpgsql set search_path to '' as $function$
declare
  d jsonb; r cam_redaccion.quiniela_jueves;
  v_redes text[]; v_net text; v_parte text; x jsonb; v_sale timestamptz; v_quiniela jsonb; q uuid; g uuid;
begin
  perform pg_advisory_xact_lock(20261224, 18);
  d := cam_redaccion.quiniela_jueves_datos();
  if d->>'estado' not in ('lista', 'programada') then return jsonb_build_object('hecho', false, 'estado', d->>'estado'); end if;
  if p->>'huella' is distinct from d->>'huella' then return jsonb_build_object('hecho', false, 'estado', 'cambio'); end if;
  if d->>'huella_programada' = d->>'huella' then return jsonb_build_object('hecho', true, 'estado', 'programada', 'sale', d->'sale'); end if;
  if not exists (select 1 from cam_social.settings s where s.id and s.enabled and s.activated_at is not null) then
    raise exception 'Las redes están apagadas';
  end if;
  select array_agg(c.network order by c.network) into v_redes from cam_social.channels c
   where c.network in ('instagram', 'tiktok', 'twitter') and nullif(c.channel_id, '') is not null;
  if v_redes is null then raise exception 'No hay redes conectadas'; end if;
  foreach v_parte in array array['quiniela', 'grupo'] loop
    x := p->v_parte;
    if char_length(coalesce(x->>'titulo', '')) not between 5 and 160 then raise exception 'Falta el título (%)', v_parte; end if;
    foreach v_net in array v_redes loop
      if coalesce(jsonb_typeof(x->'imagenes'->v_net), '') <> 'array' or jsonb_array_length(x->'imagenes'->v_net) not between 1 and 4
         or exists (select 1 from jsonb_array_elements_text(x->'imagenes'->v_net) u where not cam_redaccion.valid_image(u)) then
        raise exception 'Fotos no válidas (%, %)', v_parte, v_net;
      end if;
      if char_length(coalesce(x->'textos'->>v_net, '')) not between 5 and 2200
         or (v_net = 'twitter' and char_length(replace(x->'textos'->>v_net, '{enlace}', repeat('x', 23))) > 280) then
        raise exception 'Texto no válido (%, %)', v_parte, v_net;
      end if;
    end loop;
  end loop;

  select jsonb_object_agg(a->>'label', jsonb_build_object('picks', a->'picks', 'records', jsonb_build_array(
           (a->'prev'->>'won') || '-' || (a->'prev'->>'lost'), (a->'total_before'->>'won') || '-' || (a->'total_before'->>'lost'))))
    into v_quiniela from jsonb_array_elements(d->'admins') a;

  select * into r from cam_redaccion.quiniela_jueves where season = (d->>'season')::int and week = (d->>'week')::int for update;
  if found then
    -- Alguien cambió una elección antes de las 6: se cambian las fotos, no la hora.
    perform cam_redaccion.quiniela_jueves_cambiar(r.quiniela_id, p->'quiniela'->'imagenes', v_quiniela);
    perform cam_redaccion.quiniela_jueves_cambiar(r.grupo_id, p->'grupo'->'imagenes', '{"grupo": true}'::jsonb);
    update cam_redaccion.quiniela_jueves set huella = d->>'huella', updated_at = now() where season = r.season and week = r.week;
    return jsonb_build_object('hecho', true, 'estado', 'actualizada', 'sale', r.sale, 'quiniela_id', r.quiniela_id, 'grupo_id', r.grupo_id);
  end if;
  v_sale := greatest((d->>'sale')::timestamptz, now());
  q := cam_redaccion.quiniela_jueves_poner(p->'quiniela'->>'titulo', p->'quiniela'->'textos', p->'quiniela'->'imagenes', v_redes, v_sale, d, v_quiniela);
  g := cam_redaccion.quiniela_jueves_poner(p->'grupo'->>'titulo', p->'grupo'->'textos', p->'grupo'->'imagenes', v_redes, v_sale + interval '5 minutes', d, '{"grupo": true}'::jsonb);
  insert into cam_redaccion.quiniela_jueves (season, week, sale, huella, quiniela_id, grupo_id)
  values ((d->>'season')::int, (d->>'week')::int, v_sale, d->>'huella', q, g);
  return jsonb_build_object('hecho', true, 'estado', 'programada', 'sale', v_sale, 'redes', to_jsonb(v_redes), 'quiniela_id', q, 'grupo_id', g);
end $function$;

-- Si un admin la publica a mano antes de las 6, la automática de esa jornada ya no sale.
create or replace function cam_redaccion.quiniela_jueves_a_mano()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare v_ids uuid[];
begin
  select array[j.quiniela_id, j.grupo_id] into v_ids from cam_redaccion.quiniela_jueves j
   where j.season = (new.package->>'season')::int and j.week = (new.package->>'week')::int;
  if v_ids is null then return null; end if;
  with c as (
    update cam_social.deliveries d set status = 'cancelled', error = 'Un admin la publicó a mano antes', updated_at = now()
     where d.event_key in (select 'redaccion:' || i from unnest(v_ids) i) and d.status = 'queued'
    returning d.event_key)
  update cam_redaccion.publicaciones p set social_cancelled_at = now()
   where p.id = any(v_ids) and 'redaccion:' || p.id in (select event_key from c);
  return null;
end $function$;
drop trigger if exists cam_quiniela_jueves_a_mano on cam_redaccion.publicaciones;
create trigger cam_quiniela_jueves_a_mano after insert on cam_redaccion.publicaciones for each row
  when (new.kind = 'quiniela' and coalesce(new.package->>'automatica', '') <> 'true'
        and coalesce(new.package->'quiniela'->>'grupo', '') <> 'true' and new.title not like '%Resultados%')
  execute function cam_redaccion.quiniela_jueves_a_mano();

-- Puertas para la función Edge (solo la clave de servidor).
create or replace function public.cam_quiniela_jueves_datos()
returns jsonb language sql stable security definer set search_path to '' as $$ select cam_redaccion.quiniela_jueves_datos(now()) $$;
create or replace function public.cam_quiniela_jueves_programar(p jsonb)
returns jsonb language sql security definer set search_path to '' as $$ select cam_redaccion.quiniela_jueves_programar(p) $$;
revoke all on function public.cam_quiniela_jueves_datos() from public, anon, authenticated;
revoke all on function public.cam_quiniela_jueves_programar(jsonb) from public, anon, authenticated;
grant execute on function public.cam_quiniela_jueves_datos() to service_role;
grant execute on function public.cam_quiniela_jueves_programar(jsonb) to service_role;
revoke all on function cam_redaccion.quiniela_jueves_datos(timestamptz) from public, anon, authenticated;
revoke all on function cam_redaccion.quiniela_jueves_programar(jsonb) from public, anon, authenticated;
revoke all on function cam_redaccion.quiniela_jueves_poner(text, jsonb, jsonb, text[], timestamptz, jsonb, jsonb) from public, anon, authenticated;
revoke all on function cam_redaccion.quiniela_jueves_cambiar(uuid, jsonb, jsonb) from public, anon, authenticated;
revoke all on function cam_redaccion.quiniela_jueves_a_mano() from public, anon, authenticated;
