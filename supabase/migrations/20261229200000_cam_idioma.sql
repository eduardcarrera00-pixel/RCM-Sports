-- CAM SPORTS · Inglés: traducciones de lo que se publica (29 dic 2026). Guía: docs/idiomas.md
-- La interfaz se traduce en la web (assets/cam-idioma-en.js). Aquí va el contenido nuevo: notas, Takes,
-- respuestas, comentarios y Picks. Una tarea avisa a la función «cam-traducir», que usa la IA gratis de
-- Cloudflare con un tope diario. Solo entra lo que ya es público: lo de los grupos privados, nunca.
-- Es repetible. Quitarlo: select cron.unschedule('cam-traducir'); drop function public.cam_textos_en(text[]),
-- public.cam_idioma_pendientes(int), public.cam_idioma_guardar(jsonb); drop schema cam_idioma cascade;

create schema if not exists cam_idioma;
revoke all on schema cam_idioma from public;

create table if not exists cam_idioma.textos (
  original_md5 text primary key,        -- md5 del texto tal cual está en su tabla
  huella text,                          -- la de cam-idioma.js; con ella pregunta la web
  en text,                              -- null: sin traducir todavía (o se rindió, ver intentos)
  origen text not null,
  coste numeric not null default 0,     -- neuronas estimadas de Cloudflare
  intentos smallint not null default 0,
  aviso text,
  cuando timestamptz not null default now()
);
create index if not exists textos_huella on cam_idioma.textos (huella) where en is not null;
create index if not exists textos_cuando on cam_idioma.textos (cuando);
alter table cam_idioma.textos enable row level security;

create table if not exists cam_idioma.ajustes (
  unico boolean primary key default true check (unico),
  activo boolean not null default true,
  tope_diario numeric not null default 4500  -- de las 10.000 neuronas gratis al día; el resto, para la Redacción
);
insert into cam_idioma.ajustes default values on conflict do nothing;
alter table cam_idioma.ajustes enable row level security;

-- Lo público que se puede leer en la web, por orden: titulares, notas y Takes, y después lo demás.
create or replace view cam_idioma.publico as
  select title as texto, 'nota' as origen, 1 as orden, created_at from public.articles where is_public
  union all select summary, 'nota', 1, created_at from public.articles where is_public
  union all select title, 'take', 1, created_at from public.ae_free_takes where not hidden
  union all select body, 'take', 2, created_at from public.ae_free_takes where not hidden
  union all select body, 'nota', 2, created_at from public.articles where is_public
  union all select title, 'pick', 3, created_at from public.ae_community_picks where moderation_status in ('pending', 'approved') and not hidden
  union all select explanation, 'pick', 3, created_at from public.ae_community_picks where moderation_status in ('pending', 'approved') and not hidden
  union all select title, 'pick', 3, created_at from public.ae_editorial_weekly_picks where is_published
  union all select analysis, 'pick', 3, created_at from public.ae_editorial_weekly_picks where is_published
  union all select body, 'respuesta', 4, created_at from public.ae_take_replies where not hidden
  union all select c.body, 'comentario', 4, c.created_at from public.comments c where not exists (select 1 from public.articles a
    where (a.id::text = c.article_id or a.legacy_id = c.article_id) and not a.is_public)
  union all select body, 'comentario', 5, created_at from public.ae_pick_comments where not hidden;
revoke all on cam_idioma.publico from public, anon, authenticated;

-- El cupo gratis de Cloudflare se renueva a las 00:00 UTC (7 p. m. en Toronto).
create or replace function cam_idioma.queda() returns numeric language sql stable set search_path to '' as $$
  select case when a.activo then greatest(0, a.tope_diario - coalesce((select sum(t.coste) from cam_idioma.textos t
    where t.cuando >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'), 0)) else 0 end
  from cam_idioma.ajustes a
$$;

create or replace function public.cam_idioma_pendientes(p_max integer default 40)
returns table (texto text, origen text, intentos smallint, queda numeric)
language sql stable security definer set search_path to '' as $$
  with cupo as (select cam_idioma.queda() q),
  nuevos as (
    select distinct on (md5(p.texto)) p.texto, p.origen, p.orden, p.created_at, coalesce(t.intentos, 0::smallint) intentos
    from cam_idioma.publico p left join cam_idioma.textos t on t.original_md5 = md5(p.texto)
    where length(btrim(p.texto)) > 2 and p.texto ~ '[[:alpha:]]{3}' and t.en is null and coalesce(t.intentos, 0) < 3
    order by md5(p.texto), p.orden, p.created_at desc)
  select n.texto, n.origen, n.intentos, c.q from nuevos n, cupo c where c.q > 0
  order by n.intentos, n.orden, n.created_at desc limit least(greatest(p_max, 1), 100)
$$;
revoke all on function public.cam_idioma_pendientes(integer) from public, anon, authenticated;
grant execute on function public.cam_idioma_pendientes(integer) to service_role;

-- [{texto, huella, en, origen, coste, aviso}]. Sin «en» cuenta como intento fallido; al tercero no se insiste.
create or replace function public.cam_idioma_guardar(p_lista jsonb)
returns integer language sql security definer set search_path to '' as $$
  with entra as (
    select distinct on (md5(x.texto)) md5(x.texto) m, x.* from jsonb_to_recordset(p_lista)
      as x(texto text, huella text, en text, origen text, coste numeric, aviso text) where x.texto is not null order by md5(x.texto)),
  hecho as (
    insert into cam_idioma.textos as t (original_md5, huella, en, origen, coste, intentos, aviso)
    select m, huella, nullif(btrim(en), ''), coalesce(origen, 'otro'), coalesce(coste, 0), case when nullif(btrim(en), '') is null then 1 else 0 end, left(aviso, 200) from entra
    on conflict (original_md5) do update set huella = excluded.huella, en = coalesce(excluded.en, t.en), coste = case when t.cuando >= date_trunc('day', now() at time zone 'utc') at time zone 'utc' then t.coste else 0 end + excluded.coste,
      intentos = t.intentos + excluded.intentos, aviso = excluded.aviso, cuando = now()
    returning 1)
  select count(*)::integer from hecho
$$;
revoke all on function public.cam_idioma_guardar(jsonb) from public, anon, authenticated;
grant execute on function public.cam_idioma_guardar(jsonb) to service_role;

-- Lo que pide la web en inglés: huellas → textos. Solo devuelve traducciones de textos públicos.
create or replace function public.cam_textos_en(p_huellas text[])
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_object_agg(t.huella, t.en), '{}'::jsonb) from cam_idioma.textos t
  where t.en is not null and t.huella = any (p_huellas[1:600])
$$;
revoke all on function public.cam_textos_en(text[]) from public;
grant execute on function public.cam_textos_en(text[]) to anon, authenticated, service_role;

-- Cada cinco minutos, y solo si hay algo que traducir y queda cupo. La función no recibe nada: lo peor que puede
-- hacer quien la llame desde fuera es adelantar un trabajo que ya estaba pendiente y con tope.
create or replace function cam_idioma.avisar() returns bigint language plpgsql set search_path to '' as $$
begin
  if not exists (select 1 from public.cam_idioma_pendientes(1)) then return null; end if;
  return net.http_post(url := 'https://zahuhmvmqvxaunqebqaa.supabase.co/functions/v1/cam-traducir',
    headers := '{"Content-Type": "application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 100000);
end $$;
revoke all on function cam_idioma.avisar() from public;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'cam-traducir';
    perform cron.schedule('cam-traducir', '3-59/5 * * * *', 'select cam_idioma.avisar()');
  end if;
end $$;
