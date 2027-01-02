-- Lo justo para probar cam_redaccion_publicar y dispatch sin Supabase. Las dos funciones son las de
-- producción el 2 ene 2027, antes de 20270102150000_cam_compartir_notas.sql.
create schema auth; create schema vault; create schema cam_social; create schema cam_redaccion; create schema net;
create function auth.uid() returns uuid language sql as $$ select '00000000-0000-4000-8000-0000000000aa'::uuid $$;
create function public.rcm_is_editor() returns boolean language sql as $$ select true $$;
create table public.articles (id uuid primary key default gen_random_uuid(), title text, category text, author text, image text, summary text, body text,
  football_team text, featured boolean, is_public boolean, image_focus_x int, image_focus_y int, created_by uuid, created_at timestamptz default now());
create function cam_redaccion.valid_image(text) returns boolean language sql as $$ select true $$;
create function cam_redaccion.texto_a_html(text) returns text language sql as $$ select $1 $$;
create function cam_redaccion.aviso(jsonb, text[]) returns jsonb language sql as $$ select '[]'::jsonb $$;
create table cam_redaccion.publicaciones (id uuid, kind text, title text, author text, prompt text, package jsonb, article_id uuid, opinion_id uuid, champions_ranking_id uuid,
  link text, cover_url text, images jsonb, texts jsonb, networks text[], social_at timestamptz, created_by uuid);
create table cam_social.settings (id boolean primary key default true, enabled boolean default true, activated_at timestamptz default now() - interval '1 day', paused_until timestamptz, daily_request_limit int default 90);
insert into cam_social.settings default values;
create table cam_social.channels (network text, channel_id text, enabled boolean);
insert into cam_social.channels values ('twitter','x',true),('instagram','i',false),('tiktok','t',false);
create table vault.decrypted_secrets (name text, decrypted_secret text); insert into vault.decrypted_secrets values ('cam_buffer_api_key','prueba');
create table cam_social.events (event_key text, source_table text, source_id text, edition text, payload jsonb, created_at timestamptz default now());
create table cam_social.deliveries (id bigserial, event_key text, network text, status text default 'queued', available_at timestamptz, request_id bigint, attempts int default 0, submitted_at timestamptz,
  updated_at timestamptz, error text, buffer_post_id text, external_url text, music_track_slug text, video_check_request_id bigint, video_check_at timestamptz);
create table cam_social.requests (id bigint, created_at timestamptz default now());
create table cam_social.music_tracks (slug text, enabled boolean, license text);
create function cam_social.source_visible(cam_social.events) returns boolean language sql as $$ select true $$;
create function cam_social.ready_pick_video_url(text, jsonb, text) returns text language sql as $$ select null::text $$;
create table net._http_response (id bigint, status_code int, content text, timed_out boolean, error_msg text, headers jsonb, content_type text);
create table net.enviado (id bigserial, url text, body jsonb, espera int);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint
  language sql as $$ insert into net.enviado (url, body, espera) values (url, body, timeout_milliseconds) returning id $$;
create function net.http_get(url text, params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language sql as $$ select 1::bigint $$;

CREATE OR REPLACE FUNCTION public.cam_redaccion_publicar(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if char_length(v_title) < 5 then raise exception 'El título necesita al menos 5 caracteres'; end if;
  if char_length(v_body) < 20 then raise exception 'Falta el texto de la nota'; end if;

  if v_author = '' then raise exception 'Falta la firma'; end if;
  if v_cover is not null and not cam_redaccion.valid_image(v_cover) then raise exception 'La foto de portada no es válida'; end if;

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
    -- 15 dic: la opinión sale como una noticia más de su deporte (Me gusta, Compartir,
    -- Copiar enlace, Comentarios y «Sigue leyendo»), con la firma del admin.
    v_category := case v_sport when 'nfl' then 'NFL' when 'futbol' then 'Fútbol'
      when 'colegial' then 'Fútbol Americano Colegial' when 'ciclismo' then 'Ciclismo' else 'Tenis' end;
    v_body := cam_redaccion.texto_a_html(v_body);
  end if;

  begin
    insert into public.articles (title, category, author, image, summary, body, football_team, featured, is_public,
                                 image_focus_x, image_focus_y, created_by)
    values (v_title, v_category, v_author, v_cover, v_summary, v_body, null, false, true,
            coalesce((p->>'image_focus_x')::int, 50), coalesce((p->>'image_focus_y')::int, 50), me)
    returning id into v_article;
    v_link := 'https://camsports.github.io/?article=' || v_article;
  end;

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
      v_at := coalesce(nullif(p->>'social_at', '')::timestamptz, now());
      if v_at < now() then v_at := now(); end if;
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
  values (v_id, v_kind, v_title, v_author, coalesce(p->>'prompt', ''),
      jsonb_build_object('sport', v_sport, 'category', v_category, 'summary', v_summary, 'aviso', cam_redaccion.aviso(p->'aviso', v_networks),
                         'ranking', case when v_kind = 'power_rankings' then jsonb_build_object('edition', v_edition, 'team_ids', to_jsonb(v_teams), 'previous', v_prev) end,
                         'slides', p->'slides'),
      v_article, v_opinion, v_champ, v_link, v_cover,
      (select coalesce(jsonb_object_agg(k, v_imgs->k), '{}'::jsonb) from unnest(v_networks) k),
      (select coalesce(jsonb_object_agg(k, v_texts->k), '{}'::jsonb) from unnest(v_networks) k),
      v_networks, case when cardinality(v_networks) > 0 then v_at end, me);

  if cardinality(v_networks) > 0 then
    insert into cam_social.events (event_key, source_table, source_id, edition, payload)
    values ('redaccion:' || v_id, 'redaccion', v_id::text, v_kind,
            jsonb_build_object('title', v_title, 'link', v_link, 'aviso', cam_redaccion.aviso(p->'aviso', v_networks),
              'texts', (select jsonb_object_agg(k, v_texts->k) from unnest(v_networks) k),
              'images', (select jsonb_object_agg(k, v_imgs->k) from unnest(v_networks) k),
              'image_url', coalesce(v_cover, v_imgs->'twitter'->>0, v_imgs->'instagram'->>0)));
    insert into cam_social.deliveries (event_key, network, available_at)
    select 'redaccion:' || v_id, k, v_at from unnest(v_networks) k;
  end if;

  return jsonb_build_object('id', v_id, 'article_id', v_article, 'opinion_id', v_opinion, 'link', v_link,
    'networks', to_jsonb(v_networks), 'social_at', case when cardinality(v_networks) > 0 then v_at end,
    'note', v_social_note);
end $function$;

CREATE OR REPLACE FUNCTION cam_social.dispatch()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 s cam_social.settings; d record; h record; v record; j jsonb; result jsonb; video_url text;
 token text; request_body jsonb; input jsonb; rid bigint; sent int:=0;
 used_day int; used_burst int;
begin
 if not pg_try_advisory_xact_lock(20261020,19) then return '{"busy":true}'::jsonb; end if;
 -- Responses are collected even when the operator pauses new deliveries.
 for d in select * from cam_social.deliveries where status='submitting' order by id limit 100 loop
   select * into h from net._http_response where id=d.request_id;
   if not found then
     if d.submitted_at<now()-interval '10 minutes' then
       update cam_social.deliveries set status='uncertain',error='No se recibió confirmación. Revisar Buffer antes de reenviar.',updated_at=now() where id=d.id;
     end if;
     continue;
   end if;
   if h.status_code=429 then
     update cam_social.settings set paused_until=now()+interval '24 hours' where id;
     update cam_social.deliveries set status='queued',request_id=null,available_at=now()+interval '24 hours',error='Límite de Buffer; reintento aplazado.',updated_at=now() where id=d.id;
     continue;
   end if;
   if coalesce(h.timed_out,false) or h.error_msg is not null or h.status_code>=500 or h.status_code is null then
     update cam_social.deliveries set status='uncertain',error='Respuesta incierta. Revisar Buffer antes de reenviar.',updated_at=now() where id=d.id;
     continue;
   end if;
   begin j:=h.content::jsonb; exception when others then j:='{}'::jsonb; end;
   result:=j#>'{data,createPost,post}';
   if h.status_code between 200 and 299 and nullif(result->>'id','') is not null then
     update cam_social.deliveries set
       status=case when result->>'status'='sent' then 'published' when result->>'status'='error' then 'failed' else 'accepted' end,
       buffer_post_id=result->>'id',external_url=result->>'externalLink',
       error=case when result->>'status'='error' then 'Buffer no pudo publicar. Revisar el canal en Buffer.' end,updated_at=now() where id=d.id;
   elsif j#>>'{data,createPost,__typename}'='UnexpectedError' then
     update cam_social.deliveries set status='uncertain',error='Error interno de Buffer; comprobar si creó la publicación.',updated_at=now() where id=d.id;
   else
     update cam_social.deliveries set status='failed',error=left(coalesce(j#>>'{data,createPost,message}',j#>>'{errors,0,message}','Buffer rechazó la solicitud.'),400),updated_at=now() where id=d.id;
     if h.status_code in (401,403) then update cam_social.settings set enabled=false where id; end if;
   end if;
 end loop;

 select * into s from cam_social.settings where id;
 if not s.enabled or s.activated_at is null then return '{"paused":true}'::jsonb; end if;
 if s.paused_until>now() then return '{"rate_limited":true}'::jsonb; end if;
 select decrypted_secret into token from vault.decrypted_secrets where name='cam_buffer_api_key' limit 1;
 if nullif(token,'') is null then return '{"missing_buffer_key":true}'::jsonb; end if;
 select count(*) into used_day from cam_social.requests where created_at>now()-interval '24 hours';
 select count(*) into used_burst from cam_social.requests where created_at>now()-interval '15 minutes';
 for d in select q.*,e.payload,e.created_at as event_created_at,e.source_table,e.source_id,e.edition,c.channel_id
   from cam_social.deliveries q join cam_social.events e using(event_key)
   join cam_social.channels c using(network)
   where q.status='queued' and q.available_at<=now() and ((c.enabled and q.network='twitter') or (e.source_table='redaccion' and nullif(c.channel_id,'') is not null))
   order by q.id limit 10 for update of q skip locked
 loop
   exit when used_day>=s.daily_request_limit or used_burst>=80;
   if d.event_created_at<s.activated_at or not cam_social.source_visible(
      row(d.event_key,d.source_table,d.source_id,d.edition,d.payload,d.event_created_at)::cam_social.events) then
     update cam_social.deliveries set status='cancelled',error='Contenido retirado, vencido o anterior a la activación.',updated_at=now() where id=d.id;
     continue;
   end if;
   -- TikTok and Instagram must wait for the MP4 with embedded audio. The public
   -- video is rendered by the scheduled GitHub worker. A one-byte HTTP range
   -- request verifies the deployed MP4 before Buffer is asked to publish.
   if d.network in ('tiktok','instagram') and d.source_table<>'redaccion' then
     -- Never publish legacy synthesized audio or an unassigned/unlicensed clip.
     if d.music_track_slug is null or not exists (
       select 1 from cam_social.music_tracks mt
       where mt.slug=d.music_track_slug and mt.enabled and mt.license='CC0'
     ) then
       update cam_social.deliveries set available_at=now()+interval '5 minutes',
         error='Sin pista musical autorizada; publicación de vídeo en espera.',
         updated_at=now() where id=d.id;
       continue;
     end if;
     video_url:=coalesce(cam_social.ready_pick_video_url(d.source_table,d.payload,d.music_track_slug),
       'https://camsports.github.io/assets/social-videos/'||case when d.payload->>'video_version'='pick-v2' then 'pick-v2-' else 'safe-v2-' end||md5(d.event_key||':'||d.network)||'.mp4');
     if d.video_check_request_id is null then
       rid:=net.http_get(url:=video_url,headers:='{"Range":"bytes=0-0"}'::jsonb,timeout_milliseconds:=15000);
       update cam_social.deliveries set video_check_request_id=rid,video_check_at=now(),
         available_at=now()+interval '1 minute',error='Esperando el vídeo con música de CAM Sports',
         updated_at=now() where id=d.id;
       continue;
     end if;
     select * into v from net._http_response where id=d.video_check_request_id;
     if not found and d.video_check_at>now()-interval '3 minutes' then continue; end if;
     if not found or coalesce(v.status_code,0) not in (200,206)
       or coalesce(lower(v.headers->>'content-type'),lower(v.headers->>'Content-Type'),lower(v.content_type),'') not like 'video/mp4%' then
       update cam_social.deliveries set video_check_request_id=null,video_check_at=null,
         available_at=now()+interval '4 minutes',error='Esperando archivo MP4 público con música',
         updated_at=now() where id=d.id;
       continue;
     end if;
   end if;
   input:=jsonb_build_object('channelId',d.channel_id,'schedulingType','automatic','mode','shareNow',
     'text',case when d.network='twitter' then d.payload->>'x_text'
       when d.network='instagram' then coalesce(d.payload->>'instagram_text',d.payload->>'tiktok_text')
       else d.payload->>'tiktok_text' end,
     'assets',jsonb_build_array(jsonb_build_object('image',jsonb_build_object('url',d.payload->>'image_url'))));
   if d.network in ('tiktok','instagram') then
     input:=input||jsonb_build_object('assets',jsonb_build_array(
       jsonb_build_object('video',jsonb_build_object('url',video_url,
         'metadata',jsonb_build_object('thumbnailOffset',2000)))));
     if d.network='instagram' then
       input:=input||jsonb_build_object('metadata',jsonb_build_object('instagram',
         jsonb_build_object('type','reel','shouldShareToFeed',true)));
     else
       input:=input||jsonb_build_object('metadata',jsonb_build_object('tiktok',
         jsonb_build_object('title',left(d.payload->>'title',80))));
     end if;
   end if;
   -- Redacción: carrusel de fotos en orden (Instagram/TikTok) o portada (X).
   if d.source_table='redaccion' then
     input:=jsonb_build_object('channelId',d.channel_id,
       'schedulingType',case when coalesce(d.payload->'aviso','[]'::jsonb) ? d.network then 'notification' else 'automatic' end,
       'mode','shareNow',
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
   request_body:=jsonb_build_object('query',
     'mutation CamPublish($input: CreatePostInput!) { createPost(input: $input) { __typename ... on PostActionSuccess { post { id status externalLink } } ... on MutationError { message } } }',
     'variables',jsonb_build_object('input',input));
   rid:=net.http_post(url:='https://api.buffer.com',body:=request_body,
     headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||token),timeout_milliseconds:=15000);
   insert into cam_social.requests(id) values(rid);
   update cam_social.deliveries set status='submitting',request_id=rid,attempts=attempts+1,submitted_at=now(),updated_at=now(),error=null where id=d.id;
   used_day:=used_day+1; used_burst:=used_burst+1; sent:=sent+1;
 end loop;
 delete from cam_social.requests where created_at<now()-interval '31 days';
 return jsonb_build_object('submitted',sent);
end $function$;
