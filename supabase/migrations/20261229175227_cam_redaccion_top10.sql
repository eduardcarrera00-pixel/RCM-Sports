-- CAM SPORTS · Redacción: el top 10 de jugadores de cada admin (29 dic 2026)
--
-- Pedido de Eduard: «haz que la publicación sea de los admins, cada quien va a tener su
-- top 10». Cada uno elige desde su teléfono y la publicación junta las listas.
--  · Los admins y su orden son los de la quiniela (cam_redaccion.quiniela_admins).
--  · Como en la quiniela, un admin puede poner la lista de otro (queda quién la guardó).
--  · «lista» son diez puestos en orden: null si falta, o {id, frase}; quien se añadió a mano
--    lleva además su nombre, país y club.
-- Nada de esto es público: solo sale lo que se publica desde la Redacción.

create table if not exists cam_redaccion.top10 (
  user_id uuid primary key references cam_redaccion.quiniela_admins (user_id) on delete cascade,
  lista jsonb not null check (jsonb_typeof(lista) = 'array' and jsonb_array_length(lista) = 10),
  updated_by uuid not null,
  updated_at timestamptz not null default now()
);
alter table cam_redaccion.top10 enable row level security;
revoke all on cam_redaccion.top10 from public, anon, authenticated;

-- Lo que ve la página: los admins en su orden, con su lista (o null si no ha empezado).
create or replace function public.cam_redaccion_top10()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.rcm_is_editor() then
    raise exception 'Solo para administradores';
  end if;
  return jsonb_build_object('yo', auth.uid(), 'admins', coalesce((
    select jsonb_agg(jsonb_build_object('user_id', a.user_id, 'label', a.label, 'lista', t.lista, 'cuando', t.updated_at,
             'por', case when t.user_id is null or t.updated_by = t.user_id then null else cam_redaccion.admin_label(t.updated_by) end)
           order by a.sort_order, a.label)
      from cam_redaccion.quiniela_admins a
      left join cam_redaccion.top10 t on t.user_id = a.user_id), '[]'::jsonb));
end $$;
revoke all on function public.cam_redaccion_top10() from public, anon;
grant execute on function public.cam_redaccion_top10() to authenticated;

-- Guardar la lista de un admin. Devuelve cuándo quedó.
create or replace function public.cam_redaccion_top10_guardar(p_user uuid, p_lista jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_at timestamptz := now();
begin
  if me is null or not public.rcm_is_editor() then
    raise exception 'Solo para administradores';
  end if;
  if not exists (select 1 from cam_redaccion.quiniela_admins where user_id = p_user) then
    raise exception 'Ese usuario no es uno de los administradores';
  end if;
  if p_lista is null or jsonb_typeof(p_lista) <> 'array' or jsonb_array_length(p_lista) <> 10 then
    raise exception 'La lista tiene que llevar diez puestos';
  end if;
  if exists (select 1 from jsonb_array_elements(p_lista) x
              where jsonb_typeof(x) <> 'null' and (jsonb_typeof(x) <> 'object' or coalesce(x->>'id', '') = '')) then
    raise exception 'Hay un jugador sin nombre';
  end if;
  if (select count(*) <> count(distinct x->>'id') from jsonb_array_elements(p_lista) x where jsonb_typeof(x) = 'object') then
    raise exception 'Hay un jugador repetido';
  end if;
  if octet_length(p_lista::text) > 400000 then raise exception 'Los textos son demasiado largos'; end if;
  insert into cam_redaccion.top10 (user_id, lista, updated_by, updated_at)
  values (p_user, p_lista, me, v_at)
  on conflict (user_id) do update set lista = excluded.lista, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  return v_at;
end $$;
revoke all on function public.cam_redaccion_top10_guardar(uuid, jsonb) from public, anon;
grant execute on function public.cam_redaccion_top10_guardar(uuid, jsonb) to authenticated;
