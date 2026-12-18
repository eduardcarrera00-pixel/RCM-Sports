-- CAM SPORTS · Sello de Takes (18 dic 2026, pedido de Eduard: sección Takes «El Oráculo»).
-- Un Take queda sellado como «se cumplió» (hit) o «no se cumplió» (miss), con el marcador.
-- Lo sella un admin; antes, la afición puede votar «¿Se cumplió?» para ayudar.
-- Una vez sellado, ya no se puede apoyar ni cuestionar: el porcentaje queda como estaba.
-- No es una puntuación: solo dice si pasó o no.

create schema if not exists cam_take_records;

create table if not exists cam_take_records.verdicts (
  take_id uuid primary key references public.ae_free_takes(id) on delete cascade,
  outcome text not null check (outcome in ('hit', 'miss')),
  score text check (score is null or char_length(score) between 1 and 80),
  decided_by uuid not null,
  decided_at timestamptz not null default now()
);

create table if not exists cam_take_records.verdict_votes (
  take_id uuid not null references public.ae_free_takes(id) on delete cascade,
  user_id uuid not null,
  value boolean not null,
  created_at timestamptz not null default now(),
  primary key (take_id, user_id)
);

alter table cam_take_records.verdicts enable row level security;
alter table cam_take_records.verdict_votes enable row level security;
revoke all on cam_take_records.verdicts from anon, authenticated;
revoke all on cam_take_records.verdict_votes from anon, authenticated;

-- Lectura pública: sellos y votos de la afición por Take (y el tuyo, si votaste).
create or replace function public.ae_public_take_verdicts()
returns table(take_id uuid, outcome text, score text, decided_at timestamptz,
              yes_votes bigint, no_votes bigint, my_verdict boolean)
language sql
stable security definer
set search_path to ''
as $$
  with ids as (
    select v.take_id from cam_take_records.verdicts v
    union
    select w.take_id from cam_take_records.verdict_votes w
  )
  select i.take_id, v.outcome, v.score, v.decided_at,
    (select count(*) from cam_take_records.verdict_votes w where w.take_id = i.take_id and w.value)::bigint,
    (select count(*) from cam_take_records.verdict_votes w where w.take_id = i.take_id and not w.value)::bigint,
    (select w.value from cam_take_records.verdict_votes w where w.take_id = i.take_id and w.user_id = auth.uid())
  from ids i
  join public.ae_free_takes t on t.id = i.take_id and not t.hidden
  left join cam_take_records.verdicts v on v.take_id = i.take_id;
$$;

-- Admins: sellar (hit/miss + marcador) o quitar el sello (p_outcome null).
create or replace function public.ae_set_take_verdict(p_take_id uuid, p_outcome text, p_score text default null)
returns text
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_score text := nullif(btrim(coalesce(p_score, '')), '');
begin
  if auth.uid() is null or not public.rcm_is_editor() then
    raise exception 'Solo administradores';
  end if;
  if not exists (select 1 from public.ae_free_takes t where t.id = p_take_id and not t.hidden) then
    raise exception 'Ese Take no existe o está oculto';
  end if;
  if p_outcome is null then
    delete from cam_take_records.verdicts where take_id = p_take_id;
    return null;
  end if;
  if p_outcome not in ('hit', 'miss') then
    raise exception 'Veredicto no válido';
  end if;
  if v_score is not null and char_length(v_score) > 80 then
    raise exception 'El marcador es demasiado largo';
  end if;
  insert into cam_take_records.verdicts (take_id, outcome, score, decided_by, decided_at)
  values (p_take_id, p_outcome, v_score, auth.uid(), now())
  on conflict (take_id) do update
    set outcome = excluded.outcome, score = excluded.score,
        decided_by = excluded.decided_by, decided_at = excluded.decided_at;
  return p_outcome;
end
$$;

-- La afición: «¿Se cumplió?» sí/no. Votar lo mismo otra vez lo retira. No en Takes ya sellados
-- ni en los propios.
create or replace function public.ae_vote_take_verdict(p_take_id uuid, p_value boolean)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare me uuid := auth.uid(); present boolean;
begin
  if me is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then raise exception 'Inicia sesión'; end if;
  if p_value is null then raise exception 'Voto inválido'; end if;
  if not exists (select 1 from public.ae_free_takes where id = p_take_id and not hidden and user_id <> me)
    then raise exception 'No puedes votar este Take'; end if;
  if exists (select 1 from cam_take_records.verdicts where take_id = p_take_id)
    then raise exception 'Este Take ya está sellado'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('verdict:' || me::text || ':' || p_take_id::text));
  select value into present from cam_take_records.verdict_votes where take_id = p_take_id and user_id = me;
  if present = p_value then
    delete from cam_take_records.verdict_votes where take_id = p_take_id and user_id = me;
    return null;
  end if;
  insert into cam_take_records.verdict_votes (take_id, user_id, value) values (p_take_id, me, p_value)
  on conflict (take_id, user_id) do update set value = excluded.value, created_at = now();
  return p_value;
end
$$;

-- Apoyar/cuestionar: igual que antes, pero un Take sellado ya no admite votos.
create or replace function public.ae_vote_free_take(p_take_id uuid, p_value smallint)
returns smallint
language plpgsql
security definer
set search_path to ''
as $$
declare me uuid := auth.uid(); present smallint;
begin
 if me is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Inicia sesión'; end if;
 if p_value is null or p_value not in (-1,1) then raise exception 'Voto inválido'; end if;
 if not exists(select 1 from public.ae_free_takes where id=p_take_id and not hidden and user_id<>me)
 then raise exception 'No puedes votar este Take'; end if;
 if exists(select 1 from cam_take_records.verdicts where take_id=p_take_id)
 then raise exception 'Este Take ya está sellado'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(me::text||':'||p_take_id::text));
 select value into present from public.ae_free_take_votes where take_id=p_take_id and user_id=me;
 if present=p_value then
  delete from public.ae_free_take_votes where take_id=p_take_id and user_id=me;
  return 0;
 end if;
 insert into public.ae_free_take_votes(take_id,user_id,value) values(p_take_id,me,p_value)
 on conflict(take_id,user_id) do update set value=excluded.value;
 return p_value;
end $$;

revoke all on function public.ae_public_take_verdicts() from public;
revoke all on function public.ae_set_take_verdict(uuid, text, text) from public, anon;
revoke all on function public.ae_vote_take_verdict(uuid, boolean) from public, anon;
grant execute on function public.ae_public_take_verdicts() to anon, authenticated;
grant execute on function public.ae_set_take_verdict(uuid, text, text) to authenticated;
grant execute on function public.ae_vote_take_verdict(uuid, boolean) to authenticated;
