-- CAM SPORTS · Redacción (12 dic 2026, tarde): canción en la app y quiniela rápida.
--
-- 1) «Elegir la canción en la app» (pedido de Eduard: canciones de moda). La API de
--    Buffer no deja poner música de TikTok ni de Instagram, así que esas redes se
--    mandan como aviso de Buffer (schedulingType = notification): llega al teléfono y
--    el admin termina la publicación en la app eligiendo la canción. Por publicación
--    y por red: payload «aviso» = ['instagram', 'tiktok'] (X siempre sale sola).
-- 2) Quiniela: el favorito de cada partido (para «Elegir los favoritos») y guardar
--    muchas elecciones de una vez (texto o dictado «Eduard: Chiefs, Packers…»).

-- Redes que van como aviso: solo Instagram/TikTok y solo las que se publican.
create or replace function cam_redaccion.aviso(p jsonb, p_networks text[])
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(distinct x), '[]'::jsonb)
    from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) x
   where x in ('instagram', 'tiktok') and x = any (p_networks);
$$;
revoke all on function cam_redaccion.aviso(jsonb, text[]) from public, anon, authenticated;

-- Publicar (nota/ranking y quiniela): el aviso va en el evento y en el paquete.
do $migration$
declare definition text; fn text;
begin
  foreach fn in array array['public.cam_redaccion_publicar(jsonb)', 'public.cam_redaccion_publicar_quiniela(jsonb)'] loop
    definition := pg_get_functiondef(fn::regprocedure);
    if strpos(definition, 'cam_redaccion.aviso') > 0 then continue; end if;
    if strpos(definition, $s$jsonb_build_object('title', v_title, 'link', v_link,$s$) = 0 then
      raise exception 'Publicar inesperado en %; revisar antes de aplicar', fn;
    end if;
    definition := replace(definition, $s$jsonb_build_object('title', v_title, 'link', v_link,$s$,
      $s$jsonb_build_object('title', v_title, 'link', v_link, 'aviso', cam_redaccion.aviso(p->'aviso', v_networks),$s$);
    if strpos(definition, $s$jsonb_build_object('sport', v_sport, 'category', v_category, 'summary', v_summary,$s$) > 0 then
      definition := replace(definition, $s$jsonb_build_object('sport', v_sport, 'category', v_category, 'summary', v_summary,$s$,
        $s$jsonb_build_object('sport', v_sport, 'category', v_category, 'summary', v_summary, 'aviso', cam_redaccion.aviso(p->'aviso', v_networks),$s$);
    elsif strpos(definition, $s$jsonb_build_object('sport', 'nfl', 'season', (p->>'season')::int,$s$) > 0 then
      definition := replace(definition, $s$jsonb_build_object('sport', 'nfl', 'season', (p->>'season')::int,$s$,
        $s$jsonb_build_object('sport', 'nfl', 'aviso', cam_redaccion.aviso(p->'aviso', v_networks), 'season', (p->>'season')::int,$s$);
    else
      raise exception 'Paquete inesperado en %', fn;
    end if;
    execute definition;
  end loop;
end $migration$;

-- Envío a Buffer: las redes con aviso salen como notificación.
do $migration$
declare definition text;
  old_text text := $s$input:=jsonb_build_object('channelId',d.channel_id,'schedulingType','automatic','mode','shareNow',
       'text',d.payload->'texts'->>d.network,$s$;
  new_text text := $s$input:=jsonb_build_object('channelId',d.channel_id,
       'schedulingType',case when coalesce(d.payload->'aviso','[]'::jsonb) ? d.network then 'notification' else 'automatic' end,
       'mode','shareNow',
       'text',d.payload->'texts'->>d.network,$s$;
begin
  definition := pg_get_functiondef('cam_social.dispatch()'::regprocedure);
  if strpos(definition, $s$d.payload->'aviso'$s$) = 0 then
    if strpos(definition, old_text) = 0 then raise exception 'Envío inesperado; revisar antes de aplicar'; end if;
    execute replace(definition, old_text, new_text);
  end if;
end $migration$;

-- Confirmación: un aviso sin terminar no es un error de Buffer.
do $migration$
declare definition text;
  old_text text := $s$     error='Buffer la aceptó pero nunca confirmó la publicación. Revisar el canal en Buffer.',$s$;
  new_text text := $s$     error=case when exists (select 1 from cam_social.events e where e.event_key=cam_social.deliveries.event_key
                              and coalesce(e.payload->'aviso','[]'::jsonb) ? cam_social.deliveries.network)
                then 'Aviso de Buffer sin terminar: ábrelo en la app de Buffer, elige la canción y publica.'
                else 'Buffer la aceptó pero nunca confirmó la publicación. Revisar el canal en Buffer.' end,$s$;
begin
  definition := pg_get_functiondef('cam_social.confirm_deliveries()'::regprocedure);
  if strpos(definition, 'Aviso de Buffer sin terminar') = 0 then
    if strpos(definition, old_text) = 0 then raise exception 'Confirmación inesperada; revisar antes de aplicar'; end if;
    execute replace(definition, old_text, new_text);
  end if;
end $migration$;

-- Estado: cada publicación dice qué redes fueron como aviso.
do $migration$
declare definition text;
  old_text text := $s$select p.id, p.kind, p.title, p.author, p.link, p.created_at, p.social_at, p.networks, p.undone_at, p.social_cancelled_at,$s$;
  new_text text := $s$select p.id, p.kind, p.title, p.author, p.link, p.created_at, p.social_at, p.networks, p.undone_at, p.social_cancelled_at,
               coalesce(p.package->'aviso', '[]'::jsonb) as aviso,$s$;
begin
  definition := pg_get_functiondef('public.cam_redaccion_estado()'::regprocedure);
  if strpos(definition, $s$p.package->'aviso'$s$) = 0 then
    if strpos(definition, old_text) = 0 then raise exception 'Estado inesperado; revisar antes de aplicar'; end if;
    execute replace(definition, old_text, new_text);
  end if;
end $migration$;

-- Quiniela: el favorito de cada partido.
do $migration$
declare definition text;
  old_text text := $s$'winner_id', g.winner_id,$s$;
  new_text text := $s$'winner_id', g.winner_id,
        'favorite', case when g.probability_home is null or g.probability_away is null then null
                         when g.probability_home >= g.probability_away then g.home_id else g.away_id end,$s$;
begin
  definition := pg_get_functiondef('public.cam_redaccion_quiniela(integer)'::regprocedure);
  if strpos(definition, $s$'favorite'$s$) = 0 then
    if strpos(definition, old_text) = 0 then raise exception 'Quiniela inesperada; revisar antes de aplicar'; end if;
    execute replace(definition, old_text, new_text);
  end if;
end $migration$;

-- Quiniela: muchas elecciones de una vez. p: [{user_id, game_id, team_id}].
-- Las de partidos cerrados se saltan y se devuelven aparte.
create or replace function public.cam_redaccion_quiniela_elegir_varias(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare me uuid := auth.uid(); x jsonb; ok jsonb := '[]'::jsonb; skipped jsonb := '[]'::jsonb;
begin
  if me is null or not public.rcm_is_editor() then raise exception 'Solo los administradores pueden usar la Redacción'; end if;
  if coalesce(jsonb_typeof(p), '') <> 'array' or jsonb_array_length(p) > 120 then raise exception 'Elecciones no válidas'; end if;
  for x in select * from jsonb_array_elements(p) loop
    begin
      perform public.cam_redaccion_quiniela_elegir((x->>'user_id')::uuid, x->>'game_id', nullif(x->>'team_id', ''));
      ok := ok || jsonb_build_array(x);
    exception when others then
      skipped := skipped || jsonb_build_array(x || jsonb_build_object('error', sqlerrm));
    end;
  end loop;
  return jsonb_build_object('guardadas', ok, 'saltadas', skipped);
end $$;
revoke all on function public.cam_redaccion_quiniela_elegir_varias(jsonb) from public, anon;
grant execute on function public.cam_redaccion_quiniela_elegir_varias(jsonb) to authenticated;