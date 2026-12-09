-- CAM SPORTS · Redacción (9 dic 2026)
--
-- Página solo para los administradores (redaccion/): dicen o escriben qué quieren
-- publicar y sale todo junto: la nota en la web con su foto y, en las redes, un
-- carrusel de fotos (Instagram y TikTok) y la portada con el enlace (X).
--
--  · cam_redaccion.publicaciones guarda cada paquete (quién, qué dijo, qué salió).
--  · cam_redaccion_publicar() publica la nota (y el Power Ranking, si lo es) y deja
--    las redes en la cola de siempre (cam_social → Buffer) para dentro de 10 min,
--    o a la hora que se programe. Mientras no salgan, cam_redaccion_deshacer() las
--    cancela y, si se pide, retira la nota de la web.
--  · La publicación automática de siempre (noticias y rankings → X) no se duplica:
--    durante la Redacción cam_social.capture() no crea su propio aviso.
--  · Instagram y TikTok siguen siendo manuales para lo automático (decisión del
--    9 nov); solo lo que un administrador publica desde la Redacción les llega.
--  · Las claves de Buffer y de Claude se guardan en Vault desde la función
--    cam-redaccion (solo service_role puede leerlas o cambiarlas).

create schema if not exists cam_redaccion;
revoke all on schema cam_redaccion from public, anon, authenticated;

create table if not exists cam_redaccion.publicaciones (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('power_rankings', 'noticia', 'opinion')),
  title text not null check (char_length(title) between 3 and 200),
  author text not null check (char_length(author) between 1 and 80),
  prompt text not null default '' check (char_length(prompt) <= 12000),
  package jsonb not null default '{}'::jsonb,
  article_id uuid,
  opinion_id uuid,
  champions_ranking_id uuid,
  link text not null,
  cover_url text,
  images jsonb not null default '{}'::jsonb,
  texts jsonb not null default '{}'::jsonb,
  networks text[] not null default '{}',
  social_at timestamptz,
  social_cancelled_at timestamptz,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  undone_at timestamptz,
  undone_by uuid
);
create index if not exists publicaciones_created_at_idx on cam_redaccion.publicaciones (created_at desc);
alter table cam_redaccion.publicaciones enable row level security;
revoke all on cam_redaccion.publicaciones from public, anon, authenticated;

-- Solo fotos generadas por la Redacción en el almacenamiento de la web.
create or replace function cam_redaccion.valid_image(p_url text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_url ~ '^https://zahuhmvmqvxaunqebqaa\.supabase\.co/storage/v1/object/public/article-images/redaccion/[A-Za-z0-9/_.-]+\.(jpe?g|png)$'
    and cam_social.image_url(p_url) = p_url, false);
$$;
revoke all on function cam_redaccion.valid_image(text) from public, anon, authenticated;

-- ── Publicar ────────────────────────────────────────────────────────────────
create or replace function public.cam_redaccion_publicar(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_kind text := p->>'kind';
  v_title text := btrim(coalesce(p->>'title', ''));
  v_summary text := btrim(coalesce(p->>'summary', ''));
  v_body text := btrim(coalesce(p->>'body', ''));
  v_author text := left(btrim(coalesce(p->>'author', '')), 80);
  v_cover text := nullif(p->>'cover_url', '');
  v_sport text := p->>'sport';
  v_category text;
  v_r jsonb := coalesce(p->'ranking', '{}'::jsonb);
  v_edition text;
  v_teams text[];
  v_prev jsonb;
  v_article uuid; v_opinion uuid; v_champ uuid;
  v_link text;
  v_networks text[] := '{}';
  v_requested text[];
  v_net text;
  v_imgs jsonb := coalesce(p->'images', '{}'::jsonb);
  v_texts jsonb := coalesce(p->'texts', '{}'::jsonb);
  v_at timestamptz;
  v_social_note text;
  v_token_ok boolean;
  v_enabled boolean;
  v_n int;
  categories constant text[] := array['Picks', 'Fútbol', 'Fútbol Americano Colegial', 'NFL', 'Básquetbol', 'Tenis', 'Ciclismo'];
begin
  if me is null or not public.rcm_is_editor() then
    raise exception 'Solo los administradores pueden publicar desde la Redacción';
  end if;
  if coalesce(jsonb_typeof(p), '') <> 'object' then raise exception 'Paquete no válido'; end if;
  if v_kind is null or v_kind not in ('power_rankings', 'noticia', 'opinion') then
    raise exception 'Tipo de publicación no válido';
  end if;
  if char_length(v_title) not between 5 and 160 then raise exception 'El título debe tener entre 5 y 160 caracteres'; end if;
  if char_length(v_body) not between 20 and 60000 then raise exception 'Falta el texto de la nota'; end if;
  if char_length(v_summary) > 300 then raise exception 'El resumen no puede pasar de 300 caracteres'; end if;
  if v_author = '' then raise exception 'Falta la firma'; end if;
  if v_cover is not null and not cam_redaccion.valid_image(v_cover) then raise exception 'La foto de portada no es válida'; end if;

  -- Lo que se publica aquí ya lleva sus propias redes: que la captura automática no repita.
  perform set_config('cam.redaccion', 'on', true);

  if v_kind = 'power_rankings' then
    v_edition := btrim(coalesce(v_r->>'edition', ''));
    if char_length(v_edition) not between 1 and 100 then raise exception 'Falta la semana o jornada del ranking'; end if;
    if coalesce(jsonb_typeof(v_r->'team_ids'), '') <> 'array' then raise exception 'Faltan los diez equipos'; end if;
    select array_agg(x order by o) into v_teams from jsonb_array_elements_text(v_r->'team_ids') with ordinality t(x, o);
    if cardinality(v_teams) <> 10 or (select count(distinct x) from unnest(v_teams) x) <> 10 then
      raise exception 'El ranking necesita diez equipos distintos';
    end if;
    if v_sport = 'nfl' then
      if exists (select 1 from unnest(v_teams) x where not exists (select 1 from public.nfl_teams n where n.id = x)) then
        raise exception 'Hay un equipo de la NFL que no reconozco';
      end if;
      select jsonb_build_object('edition', r.edition, 'team_ids', to_jsonb(r.team_ids)) into v_prev from public.nfl_rankings r where r.id = 1;
      begin
        perform public.rcm_publish_ranking(v_edition, v_teams, (v_r->>'expected')::timestamptz);
      exception when others then
        if sqlerrm like '%RCM_CONFLICT%' then
          raise exception 'Otro administrador publicó un ranking de la NFL mientras preparabas este. Vuelve a preparar.';
        end if;
        raise;
      end;
      v_category := 'NFL';
    elsif v_sport = 'champions' then
      select jsonb_build_object('id', r.id, 'edition', r.edition, 'team_ids', to_jsonb(r.team_ids)) into v_prev
        from public.champions_rankings r where r.season = coalesce(v_r->>'season', '2026/27')
       order by r.published_at desc, r.id desc limit 1;
      begin
        v_champ := public.ae_publish_champions_ranking(coalesce(v_r->>'season', '2026/27'), v_edition, v_teams,
                                                      nullif(v_r->>'expected', '')::uuid);
      exception when others then
        if sqlerrm like '%AE_CONFLICT%' then
          raise exception 'Otro administrador publicó un ranking de la Champions mientras preparabas este. Vuelve a preparar.';
        end if;
        raise;
      end;
      v_category := 'Fútbol';
    else
      raise exception 'El ranking debe ser de la NFL o de la Champions';
    end if;
  elsif v_kind = 'noticia' then
    v_category := coalesce(p->>'category', '');
    if not v_category = any (categories) then raise exception 'Categoría no válida'; end if;
  else
    if v_sport is null or v_sport not in ('nfl', 'futbol', 'colegial', 'ciclismo', 'tenis') then
      raise exception 'Deporte de la opinión no válido';
    end if;
  end if;

  if v_kind = 'opinion' then
    v_opinion := public.ae_publish_opinion(v_sport, v_title, v_summary, v_body, v_author, v_cover,
      coalesce((p->>'image_focus_x')::int, 50), coalesce((p->>'image_focus_y')::int, 50), false, true);
    v_link := 'https://camsports.github.io/?opinion=' || v_opinion;
  else
    insert into public.articles (title, category, author, image, summary, body, football_team, featured, is_public,
                                 image_focus_x, image_focus_y, created_by)
    values (v_title, v_category, v_author, v_cover, v_summary, v_body, null, false, true,
            coalesce((p->>'image_focus_x')::int, 50), coalesce((p->>'image_focus_y')::int, 50), me)
    returning id into v_article;
    v_link := 'https://camsports.github.io/?article=' || v_article;
  end if;

  -- ── Redes ──
  if jsonb_typeof(p->'networks') = 'array' then
    select array_agg(distinct x) into v_requested from jsonb_array_elements_text(p->'networks') x
     where x in ('twitter', 'instagram', 'tiktok');
  end if;
  v_requested := coalesce(v_requested, '{}');
  if cardinality(v_requested) > 0 then
    select s.enabled and s.activated_at is not null and coalesce(s.paused_until, now() - interval '1 second') < now()
      into v_enabled from cam_social.settings s where s.id;
    select exists (select 1 from vault.decrypted_secrets where name = 'cam_buffer_api_key' and nullif(decrypted_secret, '') is not null)
      into v_token_ok;
    if not coalesce(v_enabled, false) or not coalesce(v_token_ok, false) then
      v_social_note := 'Las redes no están conectadas: solo se publicó en la web.';
    else
      v_at := coalesce(nullif(p->>'social_at', '')::timestamptz, now() + interval '10 minutes');
      if v_at < now() + interval '2 minutes' then v_at := now() + interval '2 minutes'; end if;
      if v_at > now() + interval '30 days' then raise exception 'Solo se puede programar hasta 30 días'; end if;
      foreach v_net in array v_requested loop
        if not exists (select 1 from cam_social.channels c where c.network = v_net and nullif(c.channel_id, '') is not null) then
          continue;
        end if;
        if coalesce(jsonb_typeof(v_imgs->v_net), '') <> 'array' then raise exception 'Faltan las fotos de %', v_net; end if;
        v_n := jsonb_array_length(v_imgs->v_net);
        if v_net = 'twitter' and v_n not between 1 and 4 then raise exception 'X lleva de 1 a 4 fotos'; end if;
        if v_net in ('instagram', 'tiktok') and v_n not between 2 and 10 then raise exception 'El carrusel lleva de 2 a 10 fotos'; end if;
        if exists (select 1 from jsonb_array_elements_text(v_imgs->v_net) u where not cam_redaccion.valid_image(u)) then
          raise exception 'Hay una foto del carrusel que no es válida';
        end if;
        if char_length(btrim(coalesce(v_texts->>v_net, ''))) < 5 then raise exception 'Falta el texto para %', v_net; end if;
        -- «{enlace}» se cambia por el enlace de la nota; X lo cuenta como 23 caracteres.
        if v_net = 'twitter' and char_length(replace(v_texts->>v_net, '{enlace}', repeat('x', 23))) > 280 then
          raise exception 'El texto de X pasa de 280 caracteres';
        end if;
        if char_length(v_texts->>v_net) > 2200 then raise exception 'El texto de % es demasiado largo', v_net; end if;
        v_networks := v_networks || v_net;
      end loop;
    end if;
  end if;

  select coalesce(jsonb_object_agg(k, to_jsonb(replace(v, '{enlace}', v_link))), '{}'::jsonb) into v_texts
    from jsonb_each_text(v_texts) t(k, v);

  insert into cam_redaccion.publicaciones (id, kind, title, author, prompt, package, article_id, opinion_id,
      champions_ranking_id, link, cover_url, images, texts, networks, social_at, created_by)
  values (v_id, v_kind, v_title, v_author, left(coalesce(p->>'prompt', ''), 12000),
      jsonb_build_object('sport', v_sport, 'category', v_category, 'summary', v_summary,
                         'ranking', case when v_kind = 'power_rankings' then jsonb_build_object('edition', v_edition, 'team_ids', to_jsonb(v_teams), 'previous', v_prev) end,
                         'slides', p->'slides'),
      v_article, v_opinion, v_champ, v_link, v_cover,
      (select coalesce(jsonb_object_agg(k, v_imgs->k), '{}'::jsonb) from unnest(v_networks) k),
      (select coalesce(jsonb_object_agg(k, v_texts->k), '{}'::jsonb) from unnest(v_networks) k),
      v_networks, case when cardinality(v_networks) > 0 then v_at end, me);

  if cardinality(v_networks) > 0 then
    insert into cam_social.events (event_key, source_table, source_id, edition, payload)
    values ('redaccion:' || v_id, 'redaccion', v_id::text, v_kind,
            jsonb_build_object('title', v_title, 'link', v_link,
              'texts', (select jsonb_object_agg(k, v_texts->k) from unnest(v_networks) k),
              'images', (select jsonb_object_agg(k, v_imgs->k) from unnest(v_networks) k),
              'image_url', coalesce(v_cover, v_imgs->'twitter'->>0, v_imgs->'instagram'->>0)));
    insert into cam_social.deliveries (event_key, network, available_at)
    select 'redaccion:' || v_id, k, v_at from unnest(v_networks) k;
  end if;

  return jsonb_build_object('id', v_id, 'article_id', v_article, 'opinion_id', v_opinion, 'link', v_link,
    'networks', to_jsonb(v_networks), 'social_at', case when cardinality(v_networks) > 0 then v_at end,
    'note', v_social_note);
end $$;
revoke all on function public.cam_redaccion_publicar(jsonb) from public, anon;
grant execute on function public.cam_redaccion_publicar(jsonb) to authenticated;

-- ── Deshacer ────────────────────────────────────────────────────────────────
create or replace function public.cam_redaccion_deshacer(p_id uuid, p_quitar_web boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  r cam_redaccion.publicaciones;
  v_cancelled text[];
  v_sent text[];
  v_web text := 'sigue';
  v_prev jsonb;
  v_now_time timestamptz;
  v_now_teams text[];
begin
  if me is null or not public.rcm_is_editor() then raise exception 'Solo los administradores pueden deshacer'; end if;
  select * into r from cam_redaccion.publicaciones where id = p_id for update;
  if not found then raise exception 'No encuentro esa publicación'; end if;

  with c as (
    update cam_social.deliveries d set status = 'cancelled', error = 'Deshecho desde la Redacción', updated_at = now()
     where d.event_key = 'redaccion:' || r.id and d.status = 'queued'
    returning d.network)
  select coalesce(array_agg(network), '{}') into v_cancelled from c;
  select coalesce(array_agg(d.network), '{}') into v_sent from cam_social.deliveries d
   where d.event_key = 'redaccion:' || r.id and d.status in ('submitting', 'accepted', 'published', 'uncertain');
  if cardinality(v_cancelled) > 0 then
    update cam_redaccion.publicaciones set social_cancelled_at = now() where id = r.id;
  end if;

  if p_quitar_web and r.undone_at is null then
    perform set_config('cam.redaccion', 'on', true);
    if r.article_id is not null then update public.articles set is_public = false where id = r.article_id; end if;
    if r.opinion_id is not null then update public.ae_opinions set is_published = false where id = r.opinion_id; end if;
    v_web := 'retirada';
    -- El ranking vuelve al anterior solo si nadie lo cambió después.
    if r.kind = 'power_rankings' then
      v_prev := r.package->'ranking'->'previous';
      if r.package->>'sport' = 'nfl' and v_prev ? 'team_ids' then
        select updated_at, team_ids into v_now_time, v_now_teams from public.nfl_rankings where id = 1;
        if to_jsonb(v_now_teams) = r.package->'ranking'->'team_ids' then
          perform public.rcm_publish_ranking(v_prev->>'edition',
            (select array_agg(x order by o) from jsonb_array_elements_text(v_prev->'team_ids') with ordinality t(x, o)), v_now_time);
          v_web := 'retirada_y_ranking_anterior';
        end if;
      elsif r.champions_ranking_id is not null and not exists (
          select 1 from public.champions_rankings c2 where c2.season = (select season from public.champions_rankings where id = r.champions_ranking_id)
             and c2.published_at > (select published_at from public.champions_rankings where id = r.champions_ranking_id)) then
        delete from public.champions_rankings where id = r.champions_ranking_id;
        v_web := 'retirada_y_ranking_anterior';
      end if;
    end if;
    update cam_redaccion.publicaciones set undone_at = now(), undone_by = me where id = r.id;
  end if;

  return jsonb_build_object('id', r.id, 'canceladas', to_jsonb(v_cancelled), 'ya_salieron', to_jsonb(v_sent), 'web', v_web);
end $$;
revoke all on function public.cam_redaccion_deshacer(uuid, boolean) from public, anon;
grant execute on function public.cam_redaccion_deshacer(uuid, boolean) to authenticated;

-- ── Estado para la página ──────────────────────────────────────────────────
create or replace function public.cam_redaccion_estado()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare s cam_social.settings;
begin
  if auth.uid() is null or not public.rcm_is_editor() then raise exception 'Solo para administradores'; end if;
  select * into s from cam_social.settings where id;
  return jsonb_build_object(
    'redes', jsonb_build_object(
      'activas', coalesce(s.enabled, false) and s.activated_at is not null,
      'pausa_hasta', s.paused_until,
      'clave_buffer', exists (select 1 from vault.decrypted_secrets where name = 'cam_buffer_api_key' and nullif(decrypted_secret, '') is not null),
      'canales', (select coalesce(jsonb_agg(jsonb_build_object('network', c.network, 'conectado', nullif(c.channel_id, '') is not null) order by c.network), '[]'::jsonb) from cam_social.channels c),
      'ultimo_error', (select d.error from cam_social.deliveries d where d.status = 'failed' order by d.updated_at desc limit 1)),
    'claude', exists (select 1 from vault.decrypted_secrets where name = 'cam_anthropic_api_key' and nullif(decrypted_secret, '') is not null),
    'nfl', (select jsonb_build_object('edition', r.edition, 'team_ids', to_jsonb(r.team_ids), 'updated_at', r.updated_at) from public.nfl_rankings r where r.id = 1),
    'champions', (select jsonb_build_object('id', r.id, 'season', r.season, 'edition', r.edition, 'team_ids', to_jsonb(r.team_ids))
                    from public.champions_rankings r order by r.published_at desc, r.id desc limit 1),
    'publicaciones', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (
        select p.id, p.kind, p.title, p.author, p.link, p.created_at, p.social_at, p.networks, p.undone_at, p.social_cancelled_at,
               (select coalesce(jsonb_object_agg(d.network, jsonb_build_object('status', d.status, 'url', d.external_url, 'error', d.error)), '{}'::jsonb)
                  from cam_social.deliveries d where d.event_key = 'redaccion:' || p.id) as redes
          from cam_redaccion.publicaciones p order by p.created_at desc limit 15) x)
  );
end $$;
revoke all on function public.cam_redaccion_estado() from public, anon;
grant execute on function public.cam_redaccion_estado() to authenticated;

-- ── Claves (solo la función cam-redaccion, con la clave secreta) ────────────
create or replace function public.cam_redaccion_secret(p_name text)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if p_name not in ('cam_anthropic_api_key', 'cam_buffer_api_key') then raise exception 'Clave no permitida'; end if;
  return (select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1);
end $$;
revoke all on function public.cam_redaccion_secret(text) from public, anon, authenticated;
grant execute on function public.cam_redaccion_secret(text) to service_role;

create or replace function public.cam_redaccion_secret_set(p_name text, p_value text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_old int;
begin
  if p_name not in ('cam_anthropic_api_key', 'cam_buffer_api_key') then raise exception 'Clave no permitida'; end if;
  if p_value is null or char_length(p_value) not between 20 and 400 or p_value ~ '\s' then raise exception 'Clave no válida'; end if;
  select id into v_id from vault.secrets where name = p_name;
  if v_id is null then
    perform vault.create_secret(p_value, p_name, 'Guardada desde la Redacción de CAM Sports');
  else
    perform vault.update_secret(v_id, p_value);
  end if;
  if p_name = 'cam_buffer_api_key' then
    -- Lo que quedó en cola con la clave vieja ya no es actual: no sale de golpe.
    update cam_social.deliveries set status = 'cancelled', error = 'Caducada mientras Buffer estaba desconectado.', updated_at = now()
     where status = 'queued' and available_at < now() - interval '6 hours';
    get diagnostics v_old = row_count;
    update cam_social.settings set enabled = true, paused_until = null,
           activated_at = coalesce(activated_at, now()) where id;
    return jsonb_build_object('ok', true, 'caducadas', v_old);
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.cam_redaccion_secret_set(text, text) from public, anon, authenticated;
grant execute on function public.cam_redaccion_secret_set(text, text) to service_role;

-- ── La cola de redes entiende los paquetes de la Redacción ──────────────────
-- 1) Instagram y TikTok siguen fuera de lo automático, salvo la Redacción.
create or replace function cam_social.x_only_delivery()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.network <> 'twitter' and new.event_key not like 'redaccion:%' then return null; end if;
  return new;
end $$;
revoke all on function cam_social.x_only_delivery() from public, anon, authenticated;

-- 2) Una publicación de la Redacción se ve mientras no se haya retirado.
create or replace function cam_social.source_visible(p_event cam_social.events)
returns boolean language plpgsql stable set search_path = '' as $$
begin
 case p_event.source_table
 when 'articles' then return exists(select 1 from public.articles where id::text=p_event.source_id and is_public);
 when 'ae_editorial_weekly_picks' then return exists(select 1 from public.ae_editorial_weekly_picks
   where id::text=p_event.source_id and is_published and expires_at>now());
 when 'ae_editorial_weekly_pick_results' then return exists(select 1 from cam_social.weekly_results
   where pick_id::text=p_event.source_id and outcome='won');
 when 'nfl_rankings' then return exists(select 1 from public.nfl_rankings where id::text=p_event.source_id and edition=p_event.edition);
 when 'champions_rankings' then return exists(select 1 from public.champions_rankings where id::text=p_event.source_id and edition=p_event.edition);
 when 'promo' then return exists(select 1 from cam_social.promos where id=p_event.source_id and active);
 when 'daily_plate' then return
   p_event.edition in ('best','worst')
   and (p_event.created_at at time zone 'America/Toronto')::date
       = (now() at time zone 'America/Toronto')::date
   and exists(select 1 from public.ae_community_picks p
     where p.id::text=p_event.source_id and not p.hidden
       and p.moderation_status in ('pending','approved'));
 when 'redaccion' then return exists(select 1 from cam_redaccion.publicaciones r
   where r.id::text=p_event.source_id and r.undone_at is null and r.social_cancelled_at is null);
 else return false;
 end case;
end $$;

-- 3) La captura automática no duplica lo que la Redacción ya comparte.
do $migration$
declare definition text;
begin
  definition := pg_get_functiondef('cam_social.capture()'::regprocedure);
  if strpos(definition, 'cam.redaccion') = 0 then
    if strpos(definition, E'\n if tg_op=''UPDATE'' then prev:=to_jsonb(old); end if;') = 0 then
      raise exception 'Captura inesperada; revisar antes de aplicar la Redacción';
    end if;
    execute replace(definition, E'\n if tg_op=''UPDATE'' then prev:=to_jsonb(old); end if;',
      E'\n if current_setting(''cam.redaccion'',true)=''on'' then return new; end if;\n if tg_op=''UPDATE'' then prev:=to_jsonb(old); end if;');
  end if;
end $migration$;

-- 4) El despachador envía el carrusel (fotos en orden) y la portada a X.
do $migration$
declare definition text; patched text;
begin
  definition := pg_get_functiondef('cam_social.dispatch()'::regprocedure);
  if strpos(definition, 'redaccion') > 0 then return; end if;
  patched := definition;
  if strpos(patched, $n$q.available_at<=now() and c.enabled and q.network='twitter'$n$) = 0
     or strpos(patched, E'if d.network in (''tiktok'',''instagram'') then\n     -- Never publish legacy') = 0
     or strpos(patched, E'\n   request_body:=jsonb_build_object(''query'',') = 0 then
    raise exception 'Despachador inesperado; revisar antes de aplicar la Redacción';
  end if;
  patched := replace(patched, $n$q.available_at<=now() and c.enabled and q.network='twitter'$n$,
    $n$q.available_at<=now() and ((c.enabled and q.network='twitter') or (e.source_table='redaccion' and nullif(c.channel_id,'') is not null))$n$);
  patched := replace(patched, E'if d.network in (''tiktok'',''instagram'') then\n     -- Never publish legacy',
    E'if d.network in (''tiktok'',''instagram'') and d.source_table<>''redaccion'' then\n     -- Never publish legacy');
  patched := replace(patched, E'\n   request_body:=jsonb_build_object(''query'',',
    $n$
   -- Redacción: carrusel de fotos en orden (Instagram/TikTok) o portada (X).
   if d.source_table='redaccion' then
     input:=jsonb_build_object('channelId',d.channel_id,'schedulingType','automatic','mode','shareNow',
       'text',d.payload->'texts'->>d.network,
       'assets',(select coalesce(jsonb_agg(jsonb_build_object('image',jsonb_build_object('url',u)) order by o),'[]'::jsonb)
                   from jsonb_array_elements_text(d.payload->'images'->d.network) with ordinality t(u,o)));
     if d.network='instagram' then
       input:=input||jsonb_build_object('metadata',jsonb_build_object('instagram',
         jsonb_build_object('type','post','shouldShareToFeed',true)));
     elsif d.network='tiktok' then
       input:=input||jsonb_build_object('metadata',jsonb_build_object('tiktok',
         jsonb_build_object('title',left(d.payload->>'title',80))));
     end if;
   end if;
   request_body:=jsonb_build_object('query',$n$);
  execute patched;
end $migration$;
revoke all on function cam_social.dispatch() from public, anon, authenticated;
