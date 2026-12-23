-- CAM SPORTS · Takes de grupo (23 dic 2026).
--
-- Pedido de Eduard: grupos donde los Takes se queden entre los del grupo y todos
-- los puedan comentar. Cualquier grupo (Quiniela, Picks o Takes) tiene los suyos.
--
-- Van en tablas propias, no en ae_free_takes: así ninguna lista, clasificación,
-- perfil o buscador de Takes públicos puede enseñarlos por descuido.
-- Solo los leen los miembros. Los administradores de la web tampoco entran a
-- leerlos si no son miembros; sí pueden borrar un grupo entero (cam_party_delete).
-- Sin puntos: no cuentan en ninguna clasificación.
-- Al salir o ser expulsado, lo que esa persona escribió se queda en el grupo.
-- Todo pasa por funciones security definer; ninguna escritura va directa.

create table public.cam_party_takes (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.cam_parties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  created_at timestamptz not null default clock_timestamp(),
  constraint cam_party_takes_title_check check (title = btrim(title) and char_length(title) between 5 and 160),
  constraint cam_party_takes_body_check check (char_length(body) <= 2000)
);
comment on table public.cam_party_takes is
  'Takes que solo ven los miembros de un grupo. Lectura y escritura solo por RPC cam_party_take*.';
create index cam_party_takes_latest_idx on public.cam_party_takes(party_id, created_at desc, id desc);
create index cam_party_takes_user_idx on public.cam_party_takes(user_id, created_at desc);

create table public.cam_party_take_votes (
  take_id uuid not null references public.cam_party_takes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  value smallint not null,
  created_at timestamptz not null default now(),
  primary key (take_id, user_id),
  constraint cam_party_take_votes_value_check check (value in (-1, 1))
);
create index cam_party_take_votes_user_idx on public.cam_party_take_votes(user_id);

create table public.cam_party_take_replies (
  id uuid primary key default gen_random_uuid(),
  take_id uuid not null references public.cam_party_takes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default clock_timestamp(),
  constraint cam_party_take_replies_body_check check (char_length(btrim(body)) between 1 and 900)
);
comment on table public.cam_party_take_replies is
  'Comentarios de los Takes de grupo. Los miembros los leen; se escriben solo por RPC.';
create index cam_party_take_replies_take_idx on public.cam_party_take_replies(take_id, created_at, id);
create index cam_party_take_replies_user_idx on public.cam_party_take_replies(user_id, created_at desc);

-- ¿Es quien mira miembro del grupo de este Take? Security definer para que la
-- política de los comentarios no necesite leer la tabla de Takes.
create function public.cam_party_take_visible(p_take uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists(
    select 1 from public.cam_party_takes t
      join public.cam_party_members m on m.party_id = t.party_id
     where t.id = p_take and m.user_id = (select auth.uid())
  );
$$;

alter table public.cam_party_takes enable row level security;
alter table public.cam_party_take_votes enable row level security;
alter table public.cam_party_take_replies enable row level security;

revoke all on public.cam_party_takes from anon, authenticated;
revoke all on public.cam_party_take_votes from anon, authenticated;
revoke all on public.cam_party_take_replies from anon, authenticated;

-- Las notificaciones leen el texto de cada respuesta directamente (ae-notifications.js).
grant select on public.cam_party_take_replies to authenticated;
create policy cam_party_take_replies_member_read on public.cam_party_take_replies
  for select to authenticated
  using (public.cam_party_take_visible(take_id));

-- ---------------------------------------------------------------------------
-- Avisos: «publicó un Take en tu grupo» y «te respondió en un Take del grupo».
-- ---------------------------------------------------------------------------
alter table public.ae_notifications drop constraint ae_notifications_event_key_check;
alter table public.ae_notifications add constraint ae_notifications_event_key_check
  check (event_key = any (array['take_reply','pick_reply','article_reply','take_vote','pick_vote',
                                'comment_vote','article_like','welcome','group_take','group_reply']));
alter table public.ae_notifications drop constraint ae_notifications_target_kind_check;
alter table public.ae_notifications add constraint ae_notifications_target_kind_check
  check (target_kind = any (array['take','pick','article','account','group_take']));

-- Al borrar un Take, un comentario o un grupo entero, sus avisos se van también.
create function public.cam_party_take_clear_alerts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'cam_party_takes' then
    delete from public.ae_notifications n using gone g
     where n.target_kind = 'group_take' and n.target_id = g.id;
  else
    delete from public.ae_notifications n using gone g
     where n.event_key = 'group_reply' and n.source_id = g.id;
  end if;
  return null;
end;
$$;
create trigger cam_party_takes_clear_alerts
  after delete on public.cam_party_takes
  referencing old table as gone
  for each statement execute function public.cam_party_take_clear_alerts();
create trigger cam_party_take_replies_clear_alerts
  after delete on public.cam_party_take_replies
  referencing old table as gone
  for each statement execute function public.cam_party_take_clear_alerts();

-- ---------------------------------------------------------------------------
-- Utilidades internas
-- ---------------------------------------------------------------------------
create function public.cam_party_username(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select nullif(left(a.username, 40), '') from public.ae_auth_accounts a where a.user_id = p_user limit 1),
    (select coalesce(nullif(left(u.raw_user_meta_data->>'username', 40), ''),
                     nullif(left(u.raw_user_meta_data->>'display_name', 40), ''))
       from auth.users u where u.id = p_user),
    'Aficionado');
$$;

-- Texto limpio: sin caracteres de control ni marcas invisibles de dirección.
-- p_lines conserva los saltos de línea (dos seguidos como mucho).
create function public.cam_party_clean_text(p_text text, p_lines boolean)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := replace(coalesce(p_text, ''), E'\r', '');
begin
  if p_lines then
    v := regexp_replace(v, '[\u0001-\u0009\u000B-\u001F\u007F\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]', ' ', 'g');
    v := regexp_replace(v, '[ ]*\n[ ]*', E'\n', 'g');
    return btrim(regexp_replace(v, '\n{3,}', E'\n\n', 'g'), E' \n');
  end if;
  v := regexp_replace(v, '[[:cntrl:]\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]', ' ', 'g');
  return btrim(regexp_replace(v, '\s+', ' ', 'g'));
end;
$$;

-- El Take, con sus votos y comentarios, tal como lo ve quien pregunta.
create function public.cam_party_take_json(p_take uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', t.id, 'party_id', t.party_id, 'user_id', t.user_id,
    'username', public.cam_party_username(t.user_id),
    'title', t.title, 'body', t.body, 'created_at', t.created_at,
    'up', v.up, 'down', v.down, 'my_vote', coalesce(v.mine, 0),
    'replies', (select count(*) from public.cam_party_take_replies r where r.take_id = t.id),
    'last_reply', (select jsonb_build_object('user_id', r.user_id, 'username', public.cam_party_username(r.user_id),
                                             'body', left(r.body, 200), 'created_at', r.created_at)
                     from public.cam_party_take_replies r where r.take_id = t.id
                    order by r.created_at desc, r.id desc limit 1),
    'is_mine', t.user_id = (select auth.uid()),
    'can_remove', t.user_id = (select auth.uid()) or pa.owner_id = (select auth.uid()))
    from public.cam_party_takes t
    join public.cam_parties pa on pa.id = t.party_id
    cross join lateral (
      select count(*) filter (where vo.value = 1) as up,
             count(*) filter (where vo.value = -1) as down,
             max(vo.value) filter (where vo.user_id = (select auth.uid())) as mine
        from public.cam_party_take_votes vo where vo.take_id = t.id) v
   where t.id = p_take;
$$;

-- ---------------------------------------------------------------------------
-- Leer (RPC)
-- ---------------------------------------------------------------------------
create function public.cam_party_takes(p_party uuid, p_before timestamptz default null,
  p_before_id uuid default null, p_limit integer default 12)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 12), 1), 40);
  v_items jsonb;
  v_more boolean;
begin
  if not public.cam_party_is_member(p_party) then
    raise exception 'Solo los miembros pueden ver los Takes de este grupo.' using errcode = '42501';
  end if;
  with page as (
    select t.id, row_number() over (order by t.created_at desc, t.id desc) as rn
      from public.cam_party_takes t
     where t.party_id = p_party
       and (p_before is null
            or (t.created_at, t.id) < (p_before, coalesce(p_before_id, '00000000-0000-0000-0000-000000000000'::uuid)))
     order by t.created_at desc, t.id desc
     limit v_limit + 1
  )
  select coalesce(jsonb_agg(public.cam_party_take_json(pg.id) order by pg.rn) filter (where pg.rn <= v_limit), '[]'::jsonb),
         count(*) > v_limit
    into v_items, v_more
    from page pg;
  return jsonb_build_object('items', v_items, 'more', coalesce(v_more, false));
end;
$$;

-- Un Take con toda su conversación, de la más vieja a la más nueva (las 300 últimas).
create function public.cam_party_take(p_take uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_party public.cam_parties%rowtype;
begin
  if not public.cam_party_take_visible(p_take) then
    raise exception 'Este Take ya no está disponible.' using errcode = '42501';
  end if;
  select pa.* into v_party from public.cam_parties pa
    join public.cam_party_takes t on t.party_id = pa.id where t.id = p_take;
  return jsonb_build_object(
    'party', jsonb_build_object('id', v_party.id, 'name', v_party.name, 'kind', v_party.kind),
    'take', public.cam_party_take_json(p_take),
    'replies', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', r.id, 'user_id', r.user_id, 'username', public.cam_party_username(r.user_id),
               'body', r.body, 'created_at', r.created_at, 'is_mine', r.user_id = v_user,
               'side', (select vo.value from public.cam_party_take_votes vo
                         where vo.take_id = p_take and vo.user_id = r.user_id),
               'can_remove', r.user_id = v_user or v_party.owner_id = v_user)
               order by r.created_at, r.id), '[]'::jsonb)
        from (select x.* from public.cam_party_take_replies x where x.take_id = p_take
               order by x.created_at desc, x.id desc limit 300) r));
end;
$$;

-- ---------------------------------------------------------------------------
-- Publicar, votar, comentar y borrar (RPC)
-- ---------------------------------------------------------------------------
create function public.cam_party_take_post(p_party uuid, p_title text, p_body text default '')
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.cam_party_require_user();
  v_title text := public.cam_party_clean_text(p_title, false);
  v_body text := public.cam_party_clean_text(p_body, true);
  v_id uuid;
begin
  if not public.cam_party_is_member(p_party) then
    raise exception 'Solo los miembros pueden publicar en este grupo.' using errcode = '42501';
  end if;
  if char_length(v_title) < 5 or char_length(v_title) > 160 then
    raise exception 'Tu Take debe tener entre 5 y 160 caracteres.' using errcode = '22023';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'El porqué puede tener hasta 2000 caracteres.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('cam_party_take:' || v_user::text, 0));
  if (select count(*) from public.cam_party_takes t
       where t.user_id = v_user and t.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'Llevas 20 Takes de grupo en 24 horas. Vuelve mañana.' using errcode = 'P0001';
  end if;
  insert into public.cam_party_takes(party_id, user_id, title, body)
  values (p_party, v_user, v_title, v_body)
  returning id into v_id;

  insert into public.ae_notifications(recipient_id, actor_id, event_key, target_kind, target_id, source_id,
                                      actor_name, context_title)
  select m.user_id, v_user, 'group_take', 'group_take', v_id, v_id,
         left(public.cam_party_username(v_user), 30), v_title
    from public.cam_party_members m
   where m.party_id = p_party and m.user_id <> v_user
  on conflict (recipient_id, event_key, source_id, actor_id) do nothing;

  return public.cam_party_take_json(v_id);
end;
$$;

-- Votar lo mismo dos veces retira el voto, como en los Takes públicos.
create function public.cam_party_take_vote(p_take uuid, p_value integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.cam_party_require_user();
begin
  if not public.cam_party_take_visible(p_take) then
    raise exception 'Este Take ya no está disponible.' using errcode = '42501';
  end if;
  if p_value is null or p_value not in (-1, 1) then
    raise exception 'Voto no válido.' using errcode = '22023';
  end if;
  if exists (select 1 from public.cam_party_takes t where t.id = p_take and t.user_id = v_user) then
    raise exception 'Es tu Take: votan los demás.' using errcode = '22023';
  end if;
  delete from public.cam_party_take_votes v
   where v.take_id = p_take and v.user_id = v_user and v.value = p_value;
  if not found then
    insert into public.cam_party_take_votes(take_id, user_id, value) values (p_take, v_user, p_value)
    on conflict (take_id, user_id) do update set value = excluded.value, created_at = now();
  end if;
  return public.cam_party_take_json(p_take);
end;
$$;

create function public.cam_party_take_reply(p_take uuid, p_body text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.cam_party_require_user();
  v_body text := public.cam_party_clean_text(p_body, true);
  v_take public.cam_party_takes%rowtype;
  v_id uuid;
begin
  if not public.cam_party_take_visible(p_take) then
    raise exception 'Este Take ya no está disponible.' using errcode = '42501';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 900 then
    raise exception 'Tu comentario puede tener hasta 900 caracteres.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('cam_party_take:' || v_user::text, 0));
  if (select count(*) from public.cam_party_take_replies r
       where r.user_id = v_user and r.created_at > now() - interval '1 hour') >= 120 then
    raise exception 'Vas muy rápido. Vuelve a comentar en un rato.' using errcode = 'P0001';
  end if;
  select t.* into v_take from public.cam_party_takes t where t.id = p_take;
  insert into public.cam_party_take_replies(take_id, user_id, body)
  values (p_take, v_user, v_body)
  returning id into v_id;

  -- A quien escribió el Take y a quienes ya comentaron, si siguen en el grupo.
  insert into public.ae_notifications(recipient_id, actor_id, event_key, target_kind, target_id, source_id,
                                      actor_name, context_title)
  select m.user_id, v_user, 'group_reply', 'group_take', p_take, v_id,
         left(public.cam_party_username(v_user), 30), v_take.title
    from public.cam_party_members m
   where m.party_id = v_take.party_id and m.user_id <> v_user
     and (m.user_id = v_take.user_id
          or exists (select 1 from public.cam_party_take_replies r
                      where r.take_id = p_take and r.user_id = m.user_id))
  on conflict (recipient_id, event_key, source_id, actor_id) do nothing;
  return v_id;
end;
$$;

-- Borra quien lo escribió o quien administra el grupo, mientras siga en él.
create function public.cam_party_take_remove(p_take uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.cam_party_require_user();
begin
  delete from public.cam_party_takes t using public.cam_parties pa
   where t.id = p_take and pa.id = t.party_id
     and public.cam_party_is_member(t.party_id)
     and (t.user_id = v_user or pa.owner_id = v_user);
  if not found then
    raise exception 'Solo quien lo escribió o quien administra el grupo puede borrarlo.' using errcode = '42501';
  end if;
  return jsonb_build_object('removed', true);
end;
$$;

create function public.cam_party_take_reply_remove(p_reply uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.cam_party_require_user();
begin
  delete from public.cam_party_take_replies r using public.cam_party_takes t, public.cam_parties pa
   where r.id = p_reply and t.id = r.take_id and pa.id = t.party_id
     and public.cam_party_is_member(t.party_id)
     and (r.user_id = v_user or pa.owner_id = v_user);
  if not found then
    raise exception 'Solo quien lo escribió o quien administra el grupo puede borrarlo.' using errcode = '42501';
  end if;
  return jsonb_build_object('removed', true);
end;
$$;

-- La cabecera del grupo dice cuántos Takes guarda (solo a sus miembros).
create or replace function public.cam_party_header(p_party uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', pa.id, 'name', pa.name, 'kind', pa.kind, 'sport', pa.sport, 'code', pa.code,
    'owner_id', pa.owner_id, 'created_at', pa.created_at,
    'member_count', (select count(*) from public.cam_party_members m where m.party_id = pa.id),
    'max_members', 50,
    'is_owner', pa.owner_id = (select auth.uid()),
    'is_member', public.cam_party_is_member(pa.id),
    'is_admin', public.rcm_is_editor(),
    'takes_count', case when public.cam_party_is_member(pa.id)
                        then (select count(*) from public.cam_party_takes t where t.party_id = pa.id) end,
    'show_on_profile', (select m.show_on_profile from public.cam_party_members m
                         where m.party_id = pa.id and m.user_id = (select auth.uid())))
  from public.cam_parties pa where pa.id = p_party;
$$;

-- ---------------------------------------------------------------------------
-- Permisos: las internas no se llaman desde la web; las demás, solo con sesión.
-- ---------------------------------------------------------------------------
revoke all on function public.cam_party_take_clear_alerts() from public, anon, authenticated;
revoke all on function public.cam_party_username(uuid) from public, anon, authenticated;
revoke all on function public.cam_party_clean_text(text, boolean) from public, anon, authenticated;
revoke all on function public.cam_party_take_json(uuid) from public, anon, authenticated;
revoke all on function public.cam_party_header(uuid) from public, anon, authenticated;

revoke all on function public.cam_party_take_visible(uuid) from public, anon;
revoke all on function public.cam_party_takes(uuid, timestamptz, uuid, integer) from public, anon;
revoke all on function public.cam_party_take(uuid) from public, anon;
revoke all on function public.cam_party_take_post(uuid, text, text) from public, anon;
revoke all on function public.cam_party_take_vote(uuid, integer) from public, anon;
revoke all on function public.cam_party_take_reply(uuid, text) from public, anon;
revoke all on function public.cam_party_take_remove(uuid) from public, anon;
revoke all on function public.cam_party_take_reply_remove(uuid) from public, anon;
grant execute on function public.cam_party_take_visible(uuid) to authenticated;
grant execute on function public.cam_party_takes(uuid, timestamptz, uuid, integer) to authenticated;
grant execute on function public.cam_party_take(uuid) to authenticated;
grant execute on function public.cam_party_take_post(uuid, text, text) to authenticated;
grant execute on function public.cam_party_take_vote(uuid, integer) to authenticated;
grant execute on function public.cam_party_take_reply(uuid, text) to authenticated;
grant execute on function public.cam_party_take_remove(uuid) to authenticated;
grant execute on function public.cam_party_take_reply_remove(uuid) to authenticated;
