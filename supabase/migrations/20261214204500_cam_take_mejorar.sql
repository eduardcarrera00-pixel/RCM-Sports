-- CAM SPORTS · «Mejorar» en «Publicar mi Take» (14 dic 2026).
-- La función cam-take-mejorar (Edge Function) propone una versión más clara de un
-- Take con los modelos gratis de Cloudflare, los mismos de la Redacción. Comparten
-- el cupo gratis diario (10.000 neuronas, se renueva a medianoche UTC), así que hay
-- dos topes: 6 mejoras por cuenta cada 24 horas y 60 en total por día UTC, para que
-- a los admins siempre les quede cupo. Solo se cuentan las mejoras que salieron bien.
-- Privado: solo la función (service_role) puede contar y anotar.

create schema if not exists cam_take_ayuda;
revoke all on schema cam_take_ayuda from public, anon, authenticated;

create table if not exists cam_take_ayuda.usos (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists cam_take_ayuda_usos_user on cam_take_ayuda.usos (user_id, created_at desc);
create index if not exists cam_take_ayuda_usos_dia on cam_take_ayuda.usos (created_at desc);
alter table cam_take_ayuda.usos enable row level security;
revoke all on cam_take_ayuda.usos from public, anon, authenticated;

-- p_anotar = false: solo pregunta si quedan; true: anota una mejora hecha.
create or replace function public.cam_take_mejorar_turno(p_user uuid, p_anotar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  por_cuenta constant int := 6;
  por_dia constant int := 60;
  mias int;
  hoy int;
begin
  if p_user is null then
    raise exception 'Falta la cuenta';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('cam_take_mejorar'));
  select count(*) into mias from cam_take_ayuda.usos
   where user_id = p_user and created_at > now() - interval '24 hours';
  select count(*) into hoy from cam_take_ayuda.usos
   where created_at >= (date_trunc('day', now() at time zone 'UTC') at time zone 'UTC');
  if not p_anotar then
    if mias >= por_cuenta then
      return jsonb_build_object('ok', false, 'motivo', 'cuenta', 'limite', por_cuenta);
    end if;
    if hoy >= por_dia then
      return jsonb_build_object('ok', false, 'motivo', 'dia');
    end if;
    return jsonb_build_object('ok', true, 'quedan', por_cuenta - mias);
  end if;
  insert into cam_take_ayuda.usos (user_id) values (p_user);
  delete from cam_take_ayuda.usos where created_at < now() - interval '30 days';
  return jsonb_build_object('ok', true, 'quedan', greatest(por_cuenta - mias - 1, 0));
end
$function$;

revoke all on function public.cam_take_mejorar_turno(uuid, boolean) from public, anon, authenticated;
grant execute on function public.cam_take_mejorar_turno(uuid, boolean) to service_role;
