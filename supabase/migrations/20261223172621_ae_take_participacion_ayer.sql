-- 23 dic 2026 (pedido de Eduard): «Jala la cuerda» pone delante los Takes en los que más
-- participó la gente el día anterior, no los más recientes.
-- Devuelve solo el puesto de cada Take con votos o respuestas de ayer (día de Toronto).
-- El día de cada voto sale de su aviso (ae_notifications), que se borra si el voto se retira.
-- No cuenta lo que el autor responde en su propio Take. Solo lectura.

create or replace function public.ae_take_participation_yesterday()
returns table(take_id uuid, place bigint)
language sql
stable
security definer
set search_path to ''
as $$
  with today as (
    select (now() at time zone 'America/Toronto')::date as d
  ), span as (
    select (d - 1)::timestamp at time zone 'America/Toronto' as since,
           d::timestamp at time zone 'America/Toronto' as until
    from today
  ), activity as (
    select v.take_id, v.user_id
    from span
    join public.ae_notifications n
      on n.event_key = 'take_vote' and n.created_at >= span.since and n.created_at < span.until
    join public.ae_free_take_votes v on v.take_id = n.source_id and v.user_id = n.actor_id
    union all
    select r.take_id, r.user_id
    from span
    join public.ae_take_replies r
      on not r.hidden and r.created_at >= span.since and r.created_at < span.until
  ), totals as (
    select a.take_id,
      count(distinct a.user_id) filter (where x.user_id is null) as people,
      count(*) as actions
    from activity a
    join public.ae_free_takes t on t.id = a.take_id and not t.hidden and t.user_id <> a.user_id
    left join public.cam_demo_accounts x on x.user_id = a.user_id
    group by a.take_id
  )
  select s.take_id, rank() over (order by s.people desc, s.actions desc)
  from totals s;
$$;

comment on function public.ae_take_participation_yesterday() is
  'Puesto de cada Take por la participación (votos y respuestas) del día anterior, hora de Toronto. Lo usa «Jala la cuerda».';

revoke all on function public.ae_take_participation_yesterday() from public;
grant execute on function public.ae_take_participation_yesterday() to anon, authenticated;
