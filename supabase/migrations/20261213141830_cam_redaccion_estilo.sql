-- CAM SPORTS · Redacción: estilo de escritura (13 dic 2026)
--
-- Pedido de Eduard: «¿Podemos darle un prompt o algo para que siga cierto tipo de
-- escritura?». Dos estilos, los dos opcionales:
--  · «casa»: el de CAM Sports, para todos los admins (cualquiera lo cambia y queda
--    quién y cuándo).
--  · el de cada admin (alcance = su user_id): se usa cuando prepara él.
-- La función cam-redaccion los añade a lo que pide a los modelos (escribir y
-- «Mejorar texto»); nunca pueden saltarse la regla de no inventar datos.

create table if not exists cam_redaccion.estilos (
  alcance text primary key check (alcance = 'casa' or alcance ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  texto text not null check (char_length(texto) between 1 and 2000),
  updated_by uuid not null,
  updated_at timestamptz not null default now()
);
alter table cam_redaccion.estilos enable row level security;
revoke all on cam_redaccion.estilos from public, anon, authenticated;

-- Nombre corto de un admin («Eduard», «Adrián», «Marco»).
create or replace function cam_redaccion.admin_label(p_user uuid)
returns text language sql stable set search_path = '' as $$
  select coalesce(
    (select q.label from cam_redaccion.quiniela_admins q where q.user_id = p_user),
    (select coalesce(u.raw_user_meta_data->>'display_name', u.raw_user_meta_data->>'username', split_part(u.email, '@', 1)) from auth.users u where u.id = p_user),
    'un administrador');
$$;
revoke all on function cam_redaccion.admin_label(uuid) from public, anon, authenticated;

-- Lo que ve la página: el estilo de CAM Sports y el del admin que entra.
create or replace function public.cam_redaccion_estilo()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  casa cam_redaccion.estilos;
  mio cam_redaccion.estilos;
begin
  if me is null or not public.rcm_is_editor() then
    raise exception 'Solo los administradores pueden ver el estilo de la Redacción';
  end if;
  select * into casa from cam_redaccion.estilos where alcance = 'casa';
  select * into mio from cam_redaccion.estilos where alcance = me::text;
  return jsonb_build_object(
    'casa', case when casa.alcance is null then null else jsonb_build_object(
      'texto', casa.texto, 'cuando', casa.updated_at,
      'por', case when casa.updated_by = me then 'ti' else cam_redaccion.admin_label(casa.updated_by) end) end,
    'mio', case when mio.alcance is null then null else jsonb_build_object('texto', mio.texto, 'cuando', mio.updated_at) end);
end $$;
revoke all on function public.cam_redaccion_estilo() from public, anon;
grant execute on function public.cam_redaccion_estilo() to authenticated;

-- Guardar (o borrar, con texto vacío) el de CAM Sports («casa») o el propio («mio»).
create or replace function public.cam_redaccion_estilo_guardar(p_alcance text, p_texto text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_alcance text;
  v_texto text := btrim(regexp_replace(coalesce(p_texto, ''), '[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]', '', 'g'));
begin
  if me is null or not public.rcm_is_editor() then
    raise exception 'Solo los administradores pueden cambiar el estilo de la Redacción';
  end if;
  if p_alcance = 'casa' then v_alcance := 'casa';
  elsif p_alcance = 'mio' then v_alcance := me::text;
  else raise exception 'Estilo no válido';
  end if;
  if char_length(v_texto) > 2000 then raise exception 'El estilo puede tener hasta 2.000 caracteres'; end if;
  if v_texto = '' then
    delete from cam_redaccion.estilos where alcance = v_alcance;
  else
    insert into cam_redaccion.estilos (alcance, texto, updated_by, updated_at)
    values (v_alcance, v_texto, me, now())
    on conflict (alcance) do update set texto = excluded.texto, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  end if;
  return public.cam_redaccion_estilo();
end $$;
revoke all on function public.cam_redaccion_estilo_guardar(text, text) from public, anon;
grant execute on function public.cam_redaccion_estilo_guardar(text, text) to authenticated;

-- Para la función cam-redaccion (solo service_role): los dos textos para quien prepara.
create or replace function public.cam_redaccion_estilo_para(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'casa', (select texto from cam_redaccion.estilos where alcance = 'casa'),
    'mio', (select texto from cam_redaccion.estilos where alcance = p_user::text),
    'nombre', cam_redaccion.admin_label(p_user));
$$;
revoke all on function public.cam_redaccion_estilo_para(uuid) from public, anon, authenticated;
grant execute on function public.cam_redaccion_estilo_para(uuid) to service_role;
