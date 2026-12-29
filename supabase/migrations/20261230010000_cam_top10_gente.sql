-- CAM SPORTS · El top 10 de jugadores del mundo, de la gente y de su grupo (29 dic 2026)
--
-- Pedido de Eduard: eventos de temporada en Inicio. El primero, que cada persona arme su top 10 de
-- los mejores jugadores del mundo y, si quiere, lo haga con su grupo.
--  · Un evento abre y cierra solo, por fecha (cam_top10_events). El primero cierra el 10 ene 2027 a
--    las 23:59 de Toronto, cuando se abre el cuadro de la NFL.
--  · Cada persona tiene una lista por evento, con los diez puestos. Es opinión: no da puntos de rango.
--  · Con el grupo, cada quien arma la suya y la web las suma (10 al 1.º … 1 al 10.º), como la de los
--    admins. Sirve cualquier grupo que ya exista. Nadie recibe la lista de otro hasta guardar la
--    propia o hasta que el evento cierra.
--  · Al cerrar, durante siete días sale el top 10 de todos y el de los admins, si ya lo publicaron.
-- Todo pasa por funciones security definer; las tablas no se leen ni se escriben directamente.
begin;

create table public.cam_top10_events (
  id text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  opens_at timestamptz not null default now(),
  closes_at timestamptz not null,
  check (closes_at > opens_at)
);
comment on table public.cam_top10_events is 'Cuándo abre y cierra cada top 10 de la gente. Se lee con cam_top10_state.';

create table public.cam_top10_lists (
  event_id text not null references public.cam_top10_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  lista jsonb not null check (jsonb_typeof(lista) = 'array' and jsonb_array_length(lista) = 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
comment on table public.cam_top10_lists is
  'El top 10 de cada persona: diez {id} en orden; quien se añadió a mano (id otro-…) lleva además su nombre.';
create index cam_top10_lists_user_idx on public.cam_top10_lists(user_id);

alter table public.cam_top10_events enable row level security;
alter table public.cam_top10_lists enable row level security;
revoke all on public.cam_top10_events, public.cam_top10_lists from public, anon, authenticated;

insert into public.cam_top10_events (id, opens_at, closes_at)
values ('jugadores-2026', now(), '2027-01-11 04:59:59+00');

-- ---------------------------------------------------------------------------
-- Utilidades internas
-- ---------------------------------------------------------------------------
-- El evento que se enseña: el abierto o, siete días más, el que acaba de cerrar.
create function public.cam_top10_current()
returns public.cam_top10_events
language sql
stable
security definer
set search_path = ''
as $$
  select e.* from public.cam_top10_events e
   where e.opens_at <= statement_timestamp() and statement_timestamp() < e.closes_at + interval '7 days'
   order by (statement_timestamp() < e.closes_at) desc, e.closes_at
   limit 1;
$$;

-- Diez jugadores distintos. Solo se guarda lo que la web necesita para volver a dibujarlos.
create function public.cam_top10_clean(p_lista jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  x jsonb;
  v_id text;
  v_name text;
  v jsonb := '[]'::jsonb;
begin
  if p_lista is null or jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) <> 10 then
    raise exception 'Elige a los diez jugadores.' using errcode = '22023';
  end if;
  for x in select value from jsonb_array_elements(p_lista) with ordinality as t(value, n) order by t.n loop
    v_id := case when jsonb_typeof(x) = 'object' then x->>'id' end;
    if v_id is null or v_id !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(v_id) > 60 then
      raise exception 'Hay un jugador sin nombre.' using errcode = '22023';
    end if;
    if v_id like 'otro-%' then
      v_name := public.cam_party_clean_text(x->>'name', false);
      if char_length(v_name) < 2 or char_length(v_name) > 40 then
        raise exception 'El nombre de un jugador no es válido.' using errcode = '22023';
      end if;
      v := v || jsonb_build_array(jsonb_build_object('id', v_id, 'name', v_name));
    else
      v := v || jsonb_build_array(jsonb_build_object('id', v_id));
    end if;
  end loop;
  if (select count(distinct e->>'id') from jsonb_array_elements(v) e) <> 10 then
    raise exception 'Hay un jugador repetido.' using errcode = '22023';
  end if;
  return v;
end;
$$;

-- El top 10 de todos: con menos de tres listas no hay «todos». Los añadidos a mano no salen fuera del grupo.
create function public.cam_top10_total(p_event text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with v as (
    select x.value->>'id' as id, (11 - x.n)::integer as points
      from public.cam_top10_lists l cross join lateral jsonb_array_elements(l.lista) with ordinality as x(value, n)
     where l.event_id = p_event and x.value->>'id' not like 'otro-%'
  ), s as (
    select v.id, sum(v.points)::integer as points, count(*)::integer as lists, max(v.points) as best
      from v group by v.id
  ), t as (
    select * from s order by s.points desc, s.lists desc, s.best desc, s.id limit 10
  )
  select case when (select count(*) from public.cam_top10_lists l where l.event_id = p_event) < 3 then null
    else (select jsonb_agg(jsonb_build_object('id', t.id, 'points', t.points) order by t.points desc, t.lists desc, t.best desc, t.id) from t) end;
$$;

-- El de los admins, solo si ya está publicado en la web (y no se deshizo).
create function public.cam_top10_admins(p_since timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('article_id', p.article_id, 'list', (
           select jsonb_agg(jsonb_build_object('id', x.value->>'id', 'name', x.value->>'nombre', 'points', x.value->'puntos') order by x.n)
             from jsonb_array_elements(p.package->'slides'->'suma') with ordinality as x(value, n)))
    from cam_redaccion.publicaciones p
   where p.undone_at is null and p.article_id is not null and p.created_at >= p_since - interval '14 days'
     and jsonb_typeof(p.package->'slides') = 'object' and p.package->'slides'->>'tipo' = 'top_jugadores'
     and jsonb_typeof(p.package->'slides'->'suma') = 'array'
   order by p.created_at desc limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Lo que pide la web
-- ---------------------------------------------------------------------------
-- Sin evento, null. Con cuenta, además, tu lista y tus grupos (cuántos ya armaron la suya).
create function public.cam_top10_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  e public.cam_top10_events := public.cam_top10_current();
  me uuid := case when coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then null else auth.uid() end;
  v jsonb;
begin
  if e.id is null then return null; end if;
  v := jsonb_build_object('event', jsonb_build_object('id', e.id, 'opens_at', e.opens_at, 'closes_at', e.closes_at));
  if statement_timestamp() >= e.closes_at then
    v := v || jsonb_build_object('total', public.cam_top10_total(e.id), 'admins', public.cam_top10_admins(e.opens_at));
  end if;
  if me is null then return v; end if;
  return v || jsonb_build_object(
    'mine', (select l.lista from public.cam_top10_lists l where l.event_id = e.id and l.user_id = me),
    -- Un admin que ya empezó el suyo en la Redacción no empieza de cero.
    'draft', (select t.lista from cam_redaccion.top10 t where t.user_id = me),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'members', g.members, 'done', g.done) order by g.joined_at desc)
        from (select pa.id, pa.name, m.joined_at,
                     (select count(*) from public.cam_party_members o where o.party_id = pa.id) as members,
                     (select count(*) from public.cam_party_members o
                       join public.cam_top10_lists l on l.user_id = o.user_id and l.event_id = e.id
                      where o.party_id = pa.id) as done
                from public.cam_party_members m join public.cam_parties pa on pa.id = m.party_id
               where m.user_id = me) g), '[]'::jsonb));
end;
$$;

create function public.cam_top10_save(p_lista jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.cam_party_require_user();
  e public.cam_top10_events := public.cam_top10_current();
  v jsonb;
begin
  if e.id is null or statement_timestamp() >= e.closes_at then
    raise exception 'El top 10 ya está cerrado.' using errcode = 'P0001';
  end if;
  v := public.cam_top10_clean(p_lista);
  insert into public.cam_top10_lists (event_id, user_id, lista) values (e.id, me, v)
  on conflict (event_id, user_id) do update set lista = excluded.lista, updated_at = now();
  return v;
end;
$$;

-- Las listas de un grupo, solo para sus miembros. Sin la tuya, y mientras esté abierto, sabes quién
-- ya armó la suya pero no qué puso.
create function public.cam_top10_party(p_party uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  e public.cam_top10_events := public.cam_top10_current();
  v_open boolean;
  v_see boolean;
begin
  if me is null or not exists (select 1 from public.cam_party_members m where m.party_id = p_party and m.user_id = me) then
    raise exception 'Solo los miembros pueden ver este grupo.' using errcode = '42501';
  end if;
  if e.id is null then return null; end if;
  v_open := statement_timestamp() < e.closes_at;
  v_see := not v_open or exists (select 1 from public.cam_top10_lists l where l.event_id = e.id and l.user_id = me);
  return jsonb_build_object('closes_at', e.closes_at, 'see', v_see, 'members', (
    select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'username', public.cam_party_username(m.user_id),
             'is_me', m.user_id = me, 'done', l.user_id is not null, 'lista', case when v_see then l.lista end)
           order by (l.user_id is null), m.joined_at, m.user_id)
      from public.cam_party_members m
      left join public.cam_top10_lists l on l.user_id = m.user_id and l.event_id = e.id
     where m.party_id = p_party));
end;
$$;

revoke all on function public.cam_top10_current(), public.cam_top10_clean(jsonb), public.cam_top10_total(text),
  public.cam_top10_admins(timestamptz), public.cam_top10_state(), public.cam_top10_save(jsonb), public.cam_top10_party(uuid)
  from public, anon, authenticated;
grant execute on function public.cam_top10_state() to anon, authenticated;
grant execute on function public.cam_top10_save(jsonb), public.cam_top10_party(uuid) to authenticated;

-- ---------- Portada sin cuenta (docs/carga-rapida.md) ----------
insert into cam_rapida.lecturas (parte, nombre, consulta) values
 ('inicio', 'top10', $q$select 'RPC cam_top10_state {}', coalesce(public.cam_top10_state()::text, 'null')$q$)
on conflict (parte, nombre) do update set consulta = excluded.consulta;

notify pgrst, 'reload schema';
commit;

-- Deshacer:
--   delete from cam_rapida.lecturas where nombre = 'top10';
--   drop function public.cam_top10_party(uuid), public.cam_top10_save(jsonb), public.cam_top10_state(), public.cam_top10_admins(timestamptz),
--     public.cam_top10_total(text), public.cam_top10_clean(jsonb), public.cam_top10_current();
--   drop table public.cam_top10_lists, public.cam_top10_events;
