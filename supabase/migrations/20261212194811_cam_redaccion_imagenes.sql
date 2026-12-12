-- CAM SPORTS · Redacción v2 (12 dic 2026): ilustraciones al óleo con Gemini.
-- La clave de Google (imágenes) se guarda en Vault como cam_gemini_api_key, igual
-- que las de Claude y Buffer: solo la función cam-redaccion (service_role) la lee.
-- cam_redaccion_estado() dice además si está conectada («imagenes»).

create or replace function public.cam_redaccion_secret(p_name text)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if p_name not in ('cam_anthropic_api_key', 'cam_buffer_api_key', 'cam_gemini_api_key') then raise exception 'Clave no permitida'; end if;
  return (select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1);
end $$;
revoke all on function public.cam_redaccion_secret(text) from public, anon, authenticated;
grant execute on function public.cam_redaccion_secret(text) to service_role;

create or replace function public.cam_redaccion_secret_set(p_name text, p_value text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_old int;
begin
  if p_name not in ('cam_anthropic_api_key', 'cam_buffer_api_key', 'cam_gemini_api_key') then raise exception 'Clave no permitida'; end if;
  if p_value is null or char_length(p_value) not between 20 and 400 or p_value ~ '\s' then raise exception 'Clave no válida'; end if;
  select id into v_id from vault.secrets where name = p_name;
  if v_id is null then
    perform vault.create_secret(p_value, p_name, 'Guardada desde la Redacción de CAM Sports');
  else
    perform vault.update_secret(v_id, p_value);
  end if;
  if p_name = 'cam_buffer_api_key' then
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
      'ultimo_error', (select d.error from cam_social.deliveries d where d.status = 'failed' and d.updated_at > now() - interval '7 days' order by d.updated_at desc limit 1)),
    'claude', exists (select 1 from vault.decrypted_secrets where name = 'cam_anthropic_api_key' and nullif(decrypted_secret, '') is not null),
    'imagenes', exists (select 1 from vault.decrypted_secrets where name = 'cam_gemini_api_key' and nullif(decrypted_secret, '') is not null),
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
