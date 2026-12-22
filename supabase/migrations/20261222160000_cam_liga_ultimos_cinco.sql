-- Liga CAM · últimos 5 resultados de cada participante (22 dic 2026, pedido de Eduard).
--
-- La ventana «Liga CAM ›» enseña la clasificación entera con el formato del top 10
-- de Chefs, que lleva los últimos 5 bajo el nombre. cam_league_board no los trae y
-- los pronósticos ajenos no se pueden leer desde la web: esta función devuelve solo
-- acierto / fallo de lo ya terminado, con los mismos filtros que la clasificación
-- (cam_competitive.refresh_month). Solo lee; no cambia tablas ni puntos.
-- Respuesta: {"<user_id>": ["won","lost",…]}, del más antiguo al más reciente.
begin;

create or replace function public.cam_league_form(
  p_competition text,
  p_month date default (date_trunc('month', now() at time zone 'America/Toronto'))::date
) returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_from timestamptz := p_month::timestamp at time zone 'America/Toronto';
  v_to timestamptz := (p_month + interval '1 month')::timestamp at time zone 'America/Toronto';
  v_result jsonb;
begin
  if p_competition is null or p_competition not in ('picks', 'nfl', 'football')
     or p_month is null or extract(day from p_month) <> 1 then
    raise exception 'Liga inválida' using errcode = '22023';
  end if;

  if p_competition = 'picks' then
    -- Mismo orden que los últimos 5 de cam_chef_table.
    select jsonb_object_agg(f.user_id, f.form) into v_result from (
      select e.user_id, jsonb_agg(e.result order by e.n desc) as form from (
        select p.user_id, p.outcome as result,
               row_number() over (partition by p.user_id order by p.event_date desc nulls last, p.settled_at desc, p.id desc) as n
          from public.ae_community_picks p
         where not p.hidden and p.moderation_status = 'approved' and p.outcome in ('won', 'lost')
           and p.settled_at >= v_from and p.settled_at < v_to) e
       where e.n <= 5 group by e.user_id) f;
  elsif p_competition = 'nfl' then
    select jsonb_object_agg(f.user_id, f.form) into v_result from (
      select e.user_id, jsonb_agg(e.result order by e.n desc) as form from (
        select p.user_id, case when p.team_id = g.winner_id then 'won' else 'lost' end as result,
               row_number() over (partition by p.user_id order by g.kickoff desc, g.id desc) as n
          from public.cam_nfl_picks p join public.cam_nfl_games g on g.id = p.game_id
         where g.status = 'final' and g.winner_id is not null and p.awarded_points is not null
           and g.kickoff >= v_from and g.kickoff < v_to) e
       where e.n <= 5 group by e.user_id) f;
  else
    select jsonb_object_agg(f.user_id, f.form) into v_result from (
      select e.user_id, jsonb_agg(e.result order by e.n desc) as form from (
        select p.user_id, case when p.pick = g.outcome then 'won' else 'lost' end as result,
               row_number() over (partition by p.user_id order by g.kickoff desc, g.id desc) as n
          from public.cam_football_picks p join public.cam_football_games g on g.id = p.game_id
         where g.status = 'final' and g.outcome is not null and p.awarded_points is not null
           and g.kickoff >= v_from and g.kickoff < v_to) e
       where e.n <= 5 group by e.user_id) f;
  end if;
  return coalesce(v_result, '{}'::jsonb);
end;
$function$;
revoke all on function public.cam_league_form(text, date) from public;
grant execute on function public.cam_league_form(text, date) to anon, authenticated, service_role;

commit;

-- Deshacer: drop function if exists public.cam_league_form(text, date);
