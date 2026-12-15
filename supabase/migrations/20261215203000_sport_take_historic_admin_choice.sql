-- 15 dic 2026 · El Take histórico de NFL y de Fútbol lo eligen los admins.
-- Pedido de Eduard: sin clasificación de Takes, los admins (public.editors)
-- eligen el mejor Take de cada deporte. Uno por deporte; elegir otro lo
-- sustituye y elegir «ninguno» lo quita. La tabla vive fuera del esquema
-- expuesto y solo se escribe con la función de abajo.
create table if not exists cam_take_records.featured (
  sport text primary key check (sport in ('nfl','football')),
  take_id uuid not null references public.ae_free_takes(id) on delete cascade,
  chosen_by uuid references auth.users(id) on delete set null,
  chosen_at timestamptz not null default now()
);
alter table cam_take_records.featured enable row level security;
revoke all on table cam_take_records.featured from public, anon, authenticated;
comment on table cam_take_records.featured is
  'Take histórico de cada deporte (nfl, football), elegido por un admin. Solo ae_set_sport_take_historic escribe aquí.';

create or replace function public.ae_set_sport_take_historic(p_sport text, p_take_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_sport text;
begin
  if auth.uid() is null or not public.rcm_is_editor() then
    raise exception 'Solo administradores';
  end if;
  if p_sport is null or p_sport not in ('nfl','football') then
    raise exception 'Deporte no válido';
  end if;
  if p_take_id is null then
    delete from cam_take_records.featured where sport = p_sport;
    return null;
  end if;
  select case when t.sport = 'nfl' then 'nfl'
              when t.sport in ('football','laliga','premier','ligamx','champions') then 'football' end
    into v_sport
  from public.ae_free_takes t
  where t.id = p_take_id and not t.hidden;
  if v_sport is null then
    raise exception 'Ese Take no existe, está oculto o no es de NFL ni de Fútbol';
  end if;
  if v_sport <> p_sport then
    raise exception 'Ese Take es de otro deporte';
  end if;
  insert into cam_take_records.featured (sport, take_id, chosen_by, chosen_at)
  values (p_sport, p_take_id, auth.uid(), now())
  on conflict (sport) do update
    set take_id = excluded.take_id, chosen_by = excluded.chosen_by, chosen_at = excluded.chosen_at;
  return p_take_id;
end
$function$;
revoke all on function public.ae_set_sport_take_historic(text, uuid) from public, anon;
grant execute on function public.ae_set_sport_take_historic(text, uuid) to authenticated;
comment on function public.ae_set_sport_take_historic(text, uuid) is
  'Admins: elige (o quita con NULL) el Take histórico de nfl o football.';

-- El Take histórico público pasa a ser el elegido por los admins (antes: el acierto con más puntos).
-- Misma forma de respuesta; points son los del acierto si lo hubo, si no 0.
create or replace function cam_take_records.sport_historic(p_sport text)
returns table (
  id uuid, author_id uuid, author text, sport text, competition text,
  title text, body text, created_at timestamptz,
  upvotes bigint, downvotes bigint, points integer
)
language sql stable security definer
set search_path = ''
as $function$
  with winner as materialized (
    select t.id, t.user_id, t.sport, t.competition, t.title, t.body, t.created_at,
           coalesce((select r.points::integer from public.ae_take_results r
                     where r.take_id = t.id and r.outcome = 'won'), 0) as points
    from cam_take_records.featured f
    join public.ae_free_takes t on t.id = f.take_id
    where f.sport = p_sport and not t.hidden
    limit 1
  )
  select w.id, w.user_id,
         coalesce(nullif(left(a.username,40),''),
                  nullif(left(u.raw_user_meta_data->>'username',40),''),
                  nullif(left(u.raw_user_meta_data->>'display_name',40),''),'Aficionado')::text,
         w.sport,
         coalesce(nullif(trim(w.competition),''),
           case w.sport when 'nfl' then 'NFL' when 'laliga' then 'LaLiga'
             when 'premier' then 'Premier League' when 'ligamx' then 'Liga MX'
             when 'champions' then 'Champions League' else 'Fútbol' end)::text,
         w.title, w.body, w.created_at,
         (select count(*) from public.ae_free_take_votes v where v.take_id = w.id and v.value = 1),
         (select count(*) from public.ae_free_take_votes v where v.take_id = w.id and v.value = -1),
         w.points
  from winner w
  join auth.users u on u.id = w.user_id
  left join public.ae_auth_accounts a on a.user_id = w.user_id;
$function$;
revoke all on function cam_take_records.sport_historic(text) from public;
grant execute on function cam_take_records.sport_historic(text) to anon, authenticated;

comment on function public.ae_sport_take_historic(text) is
  'Take histórico de NFL o Fútbol elegido por los admins (cam_take_records.featured); lectura pública.';
