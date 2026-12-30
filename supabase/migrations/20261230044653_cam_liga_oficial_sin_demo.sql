-- CAM SPORTS · Liga mensual oficial: excluir cuentas de prueba (autorizado 29 dic 2026).
-- No se borran pronósticos, Picks, Takes, resultados, puntos ni meses cerrados.
-- La liga conserva las reglas y los mínimos de quiniela; sólo los usuarios reales
-- cuentan para posiciones, percentiles, ascensos, descensos y actividad de Picks.
-- El registro administrativo cam_demo_accounts es la única fuente de exclusión.
begin;
select pg_advisory_xact_lock(hashtext('cam-monthly-leagues'));

do $migration$
declare
  v_def text := pg_get_functiondef('cam_competitive.refresh_month(date)'::regprocedure);
  v_old1 constant text := $old$and p.outcome in ('won','lost') and p.settled_at>=start_at and p.settled_at<end_at;
     needed:=c.minimum;$old$;
  v_new1 constant text := $new$and p.outcome in ('won','lost') and p.settled_at>=start_at and p.settled_at<end_at
       and not exists(select 1 from public.cam_demo_accounts d where d.user_id=p.user_id);
     needed:=c.minimum;$new$;
  v_old2 constant text := $old$from events group by user_id$old$;
  v_new2 constant text := $new$from events e where not exists(select 1 from public.cam_demo_accounts d where d.user_id=e.user_id) group by user_id$new$;
  v_old3 constant text := $old$select user_id from totals union select user_id from public.cam_league_members where competition=c.id$old$;
  v_new3 constant text := $new$select user_id from totals union select m.user_id from public.cam_league_members m where m.competition=c.id and not exists(select 1 from public.cam_demo_accounts d where d.user_id=m.user_id)$new$;
begin
  if (length(v_def) - length(replace(v_def, v_old1, ''))) / length(v_old1) <> 1 then
    raise exception 'refresh_month no es la esperada (paso 1): revisar antes de aplicar';
  end if;
  v_def := replace(v_def, v_old1, v_new1);
  if (length(v_def) - length(replace(v_def, v_old2, ''))) / length(v_old2) <> 1 then
    raise exception 'refresh_month no es la esperada (paso 2): revisar antes de aplicar';
  end if;
  v_def := replace(v_def, v_old2, v_new2);
  if (length(v_def) - length(replace(v_def, v_old3, ''))) / length(v_old3) <> 1 then
    raise exception 'refresh_month no es la esperada (paso 3): revisar antes de aplicar';
  end if;
  v_def := replace(v_def, v_old3, v_new3);
  execute v_def;
end
$migration$;

-- refresh_month omite competiciones ya cerradas. No llamar a close_month.
select cam_competitive.refresh_month(date_trunc('month', now() at time zone 'America/Toronto')::date);

do $verify$
begin
  if exists (
    select 1 from public.cam_league_standings s
    join public.cam_demo_accounts d on d.user_id=s.user_id
    where s.season_month=date_trunc('month',now() at time zone 'America/Toronto')::date
      and not exists(select 1 from public.cam_league_seasons c where c.competition=s.competition and c.season_month=s.season_month)
  ) then
    raise exception 'La liga abierta aún contiene cuentas de prueba';
  end if;
end
$verify$;
commit;
