-- CAM SPORTS · La portada de un viaje y menos trabajo repetido (24 dic 2026).
-- Quien entra sin cuenta recibe en una llamada lo que antes eran unas 45 consultas.
-- Una tarea la prepara para todos como mucho una vez por minuto, y solo si algo cambió.
-- Es repetible. Cómo deshacerla: docs/carga-rapida.md.

create schema if not exists cam_rapida;
revoke all on schema cam_rapida from public;

-- Qué se prepara. «clave» debe ser igual que el nombre que arma assets/cam-red.js;
-- si una consulta de la web cambia y aquí no, la web la pide directamente, como siempre.
create table if not exists cam_rapida.lecturas (
  parte text not null check (parte in ('inicio', 'deportes')),
  nombre text not null,
  consulta text not null, -- devuelve (clave text, cuerpo text)
  primary key (parte, nombre)
);
-- Sin registro de recuperación: si se pierde, se rehace sola en un minuto.
create unlogged table if not exists cam_rapida.portadas (
  parte text primary key,
  cuerpo text not null,
  firma text not null,
  hecha timestamptz not null,
  avisos jsonb not null default '[]'
);
alter table cam_rapida.portadas alter column cuerpo set storage external;
alter table cam_rapida.lecturas enable row level security;
alter table cam_rapida.portadas enable row level security;

-- ---------- Lo que lleva cada parte ----------
delete from cam_rapida.lecturas;
insert into cam_rapida.lecturas (parte, nombre, consulta) values
('inicio', 'textos', $q$select 'GET cam_site_texts?select=key,content,settings', (select json_agg(t)::text from (select key,content,settings from public.cam_site_texts) t)$q$),
('inicio', 'imagenes', $q$select 'GET ae_site_images?select=key,url,focus_x,focus_y,alt', (select json_agg(t)::text from (select key,url,focus_x,focus_y,alt from public.ae_site_images) t)$q$),
('inicio', 'tamanos', $q$select 'GET cam_visual_sizes?select=key,device,theme,size_percent', (select json_agg(t)::text from (select key,device,theme,size_percent from public.cam_visual_sizes) t)$q$),
('inicio', 'secciones', $q$select 'GET ae_category_visibility?select=category,visible', (select json_agg(t)::text from (select category,visible from public.ae_category_visibility) t)$q$),
('inicio', 'banners', $q$select 'GET cam_opinions_section_banners?select=section_key,theme,image_url', (select json_agg(t)::text from (select section_key,theme,image_url from public.cam_opinions_section_banners) t)$q$),
('inicio', 'cuentas', $q$select 'GET cam_demo_accounts?select=user_id', (select json_agg(t)::text from (select user_id from public.cam_demo_accounts) t)$q$),
('inicio', 'noticias', $q$select 'GET articles?select=*&is_public=eq.true&order=created_at.desc,id.asc&offset=0&limit=1000', (select json_agg(t)::text from (select * from public.articles where is_public order by created_at desc, id limit 1000) t)$q$),
('inicio', 'noticias_totales', $q$select 'GET rcm_article_totals?select=*&order=article_id.asc&offset=0&limit=200', (select json_agg(t)::text from (select * from public.rcm_article_totals order by article_id limit 200) t)$q$),
('inicio', 'noticias_lecturas', $q$select 'GET ae_article_views?select=article_id,views', (select json_agg(t)::text from (select article_id,views from public.ae_article_views) t)$q$),
('inicio', 'noticias_comentarios', $q$select 'GET comments?select=id,article_id&article_id=in.(' || (select string_agg(id::text, ',' order by created_at desc, id) from public.articles where is_public) || ')&order=id.asc&offset=0&limit=200',
  (select json_agg(t)::text from (select id,article_id from public.comments where article_id in (select id::text from public.articles where is_public) order by id limit 200) t)$q$),
('inicio', 'comentarios', $q$with mejores as materialized (
    select id,article_id,parent_id,author,body,created_at,article_title,upvotes,downvotes,my_vote from public.rcm_comment_totals where upvotes > 0 order by upvotes desc, created_at desc, id desc limit 10
  ), peores as materialized (
    select id,article_id,parent_id,author,body,created_at,article_title,upvotes,downvotes,my_vote from public.rcm_comment_totals where downvotes > 0 order by downvotes desc, created_at desc, id desc limit 10
  ), lista as (
    select id, min(n) n from (select id, row_number() over () n from mejores union all select id, 100 + row_number() over () from peores) x group by id
  ), ids as (select string_agg(id, ',' order by n) s from lista)
  select 'GET rcm_comment_totals?select=id,article_id,parent_id,author,body,created_at,article_title,upvotes,downvotes,my_vote&upvotes=gt.0&order=upvotes.desc,created_at.desc,id.desc&limit=10', (select json_agg(t)::text from mejores t)
  union all select 'GET rcm_comment_totals?select=id,article_id,parent_id,author,body,created_at,article_title,upvotes,downvotes,my_vote&downvotes=gt.0&order=downvotes.desc,created_at.desc,id.desc&limit=10', (select json_agg(t)::text from peores t)
  union all select 'GET comments?select=parent_id&parent_id=in.(' || s || ')', (select json_agg(t)::text from (select parent_id from public.comments where parent_id::text in (select id from lista)) t) from ids
  union all select 'GET comments?select=id,user_id&id=in.(' || s || ')', (select json_agg(t)::text from (select id,user_id from public.comments where id::text in (select id from lista)) t) from ids$q$),
('inicio', 'ranking_nfl', $q$select 'GET nfl_rankings?select=*&id=eq.1', (select json_agg(t)::text from (select * from public.nfl_rankings where id = 1) t)
  union all select 'GET nfl_ranking_history?select=id,team_ids,superseded_at&order=id.desc&limit=40', (select json_agg(t)::text from (select id,team_ids,superseded_at from public.nfl_ranking_history order by id desc limit 40) t)$q$),
('inicio', 'ranking_champions', $q$select 'GET champions_rankings?select=id,edition,team_ids,published_at,season&season=eq.' || s || '&order=published_at.desc&offset=0&limit=10', (select json_agg(t)::text from (select id,edition,team_ids,published_at,season from public.champions_rankings where season = s order by published_at desc limit 10) t)
    from (select max(season) s from public.champions_clubs) x
  union all select 'GET champions_clubs?select=id,name,logo,season&season=eq.' || s, (select json_agg(t)::text from (select id,name,logo,season from public.champions_clubs where season = s) t)
    from (select max(season) s from public.champions_clubs) x$q$),
('inicio', 'takes', $q$select 'RPC ae_public_take_feed {"p_sport":"all"}', (select json_agg(t)::text from public.ae_public_take_feed('all') t)
  union all select 'RPC ae_home_take_showcase {}', (select json_agg(t)::text from public.ae_home_take_showcase() t)
  union all select 'RPC ae_public_take_verdicts {}', (select json_agg(t)::text from public.ae_public_take_verdicts() t)$q$),
-- Respuestas de cada Take: la web arma con esto cualquier lista que pida.
('inicio', 'takes_respuestas', $q$select '#respuestas', (select json_object_agg(r.take_id, r.reply_count)::text from
    public.ae_public_take_feed('all') f
    join lateral public.ae_public_take_reply_counts(array[f.id]) r on true)$q$),
('inicio', 'picks', $q$select 'GET ae_pick_feed?select=*&moderation_status=eq.approved&outcome=eq.won&result_points=gt.0&order=result_points.desc,settled_at.asc,created_at.asc,id.asc&limit=1',
    (select json_agg(t)::text from (select * from public.ae_pick_feed where moderation_status = 'approved' and outcome = 'won' and result_points > 0 order by result_points desc, settled_at, created_at, id limit 1) t)
  union all select 'GET ae_pick_feed?select=*&moderation_status=in.(pending,approved)&event_date=gte.hoy&outcome=eq.pending&order=created_at.desc,id.desc&offset=0&limit=20',
    (select json_agg(t)::text from (select * from public.ae_pick_feed where moderation_status in ('pending','approved') and event_date >= (now() at time zone 'America/Toronto')::date and outcome = 'pending' order by created_at desc, id desc limit 20) t)
  union all select 'GET ae_pick_feed?select=*&moderation_status=in.(pending,approved)&is_current_week=eq.true&score=gt.0&order=score.desc,upvotes.desc,created_at.asc,id.asc&limit=15',
    (select json_agg(t)::text from (select * from public.ae_pick_feed where moderation_status in ('pending','approved') and is_current_week and score > 0 order by score desc, upvotes desc, created_at, id limit 15) t)
  union all select 'GET ae_pick_feed?select=*&moderation_status=in.(pending,approved)&is_current_week=eq.true&score=lt.0&order=score.asc,downvotes.desc,created_at.asc,id.asc&limit=15',
    (select json_agg(t)::text from (select * from public.ae_pick_feed where moderation_status in ('pending','approved') and is_current_week and score < 0 order by score, downvotes desc, created_at, id limit 15) t)$q$),
('inicio', 'picks_historial', $q$select 'GET ae_pick_feed?select=id,event_date,outcome&moderation_status=eq.approved&outcome=in.(won,lost)&order=event_date.desc.nullslast,id.desc&limit=1000',
    (select json_agg(t)::text from (select id,event_date,outcome from public.ae_pick_feed where moderation_status = 'approved' and outcome in ('won','lost') order by event_date desc nulls last, id desc limit 1000) t)
  union all select 'GET ae_pick_feed?select=id,title,author,event_date,american_odds,decimal_odds,outcome,legs,created_at&moderation_status=eq.approved&outcome=in.(won,lost)&event_date=eq.' || d || '&order=id.desc&limit=1000',
    (select json_agg(t)::text from (select id,title,author,event_date,american_odds,decimal_odds,outcome,legs,created_at from public.ae_pick_feed where moderation_status = 'approved' and outcome in ('won','lost') and event_date = d order by id desc limit 1000) t)
    from (select max(event_date) d from public.ae_pick_feed where moderation_status = 'approved' and outcome in ('won','lost')) x$q$),
('inicio', 'picks_chefs', $q$select 'RPC cam_chef_table {"p_period":"month"}', public.cam_chef_table('month')::text$q$),
('inicio', 'pick_editor', $q$select 'GET ae_editorial_weekly_picks?select=id,title,event_name,selection,american_odds,analysis,expires_at,created_at,banner_path,image_path,banner_url,image_url,banner_focus_x,banner_focus_y,image_focus_x,image_focus_y,edited_at&is_published=eq.true&order=created_at.desc&limit=1',
    (select json_agg(t)::text from (select id,title,event_name,selection,american_odds,analysis,expires_at,created_at,banner_path,image_path,banner_url,image_url,banner_focus_x,banner_focus_y,image_focus_x,image_focus_y,edited_at from public.ae_editorial_weekly_picks where is_published order by created_at desc limit 1) t)$q$),
('inicio', 'partidos_abiertos', $q$select 'GET cam_nfl_games?select=id,kickoff,status,picks_open,odds_locked_at&status=eq.scheduled&picks_open=eq.true&odds_locked_at=not.is.null&kickoff=gt.ahora&order=kickoff.asc&limit=80',
    (select json_agg(t)::text from (select id,kickoff,status,picks_open,odds_locked_at from public.cam_nfl_games where status = 'scheduled' and picks_open and odds_locked_at is not null and kickoff > now() order by kickoff limit 80) t)
  union all select 'GET cam_football_games?select=id,kickoff,status,picks_open,odds_locked_at&status=eq.scheduled&picks_open=eq.true&odds_locked_at=not.is.null&kickoff=gt.ahora&order=kickoff.asc&limit=80',
    (select json_agg(t)::text from (select id,kickoff,status,picks_open,odds_locked_at from public.cam_football_games where status = 'scheduled' and picks_open and odds_locked_at is not null and kickoff > now() order by kickoff limit 80) t)$q$),
-- Marcadores recientes, para poner el resultado junto a cada Pick del historial.
('inicio', 'marcadores', $q$select '#marcadores cam_nfl_games', (select json_agg(t)::text from (select g.id,g.home_score,g.away_score,json_build_object('name',h.name) as home,json_build_object('name',a.name) as away from public.cam_nfl_games g join public.nfl_teams h on h.id = g.home_id join public.nfl_teams a on a.id = g.away_id where g.kickoff between now() - interval '10 days' and now()) t)
  union all select '#marcadores cam_football_games', (select json_agg(t)::text from (select g.id,g.home_score,g.away_score,json_build_object('name',h.name) as home,json_build_object('name',a.name) as away from public.cam_football_games g join public.cam_football_teams h on h.id = g.home_id join public.cam_football_teams a on a.id = g.away_id where g.kickoff between now() - interval '10 days' and now()) t)$q$),
('inicio', 'liguilla', $q$select 'RPC cam_liguilla_state {"p_season":' || s || '}', public.cam_liguilla_state(s)::text from (select max(season) s from public.cam_football_games where competition = 'ligamx') x$q$),
('inicio', 'liguilla_candidatos', $q$select 'RPC cam_liguilla_candidates {"p_season":' || s || '}', public.cam_liguilla_candidates(s)::text from (select max(season) s from public.cam_football_games where competition = 'ligamx') x$q$),

('deportes', 'equipos', $q$select 'GET nfl_teams?select=name,logo', (select json_agg(t)::text from (select name,logo from public.nfl_teams) t)
  union all select 'GET cam_football_teams?select=*&limit=500', (select json_agg(t)::text from (select * from public.cam_football_teams limit 500) t)
  union all select 'GET cam_football_teams?select=id,name,short_name,abbreviation,logo&limit=800', (select json_agg(t)::text from (select id,name,short_name,abbreviation,logo from public.cam_football_teams limit 800) t)$q$),
('deportes', 'partidos', $q$select 'GET cam_nfl_games?select=*&order=kickoff.asc&limit=500', (select json_agg(t)::text from (select * from public.cam_nfl_games order by kickoff limit 500) t)
  union all select 'GET cam_football_games?select=*&order=kickoff.asc&limit=1000', (select json_agg(t)::text from (select * from public.cam_football_games order by kickoff limit 1000) t)$q$),
('deportes', 'preguntas', $q$select 'GET ae_take_questions?select=id,competition,period,prompt,closes_at,points,status,correct_option_id,settled_at&status=neq.void&order=closes_at.asc&limit=200',
    (select json_agg(t)::text from (select id,competition,period,prompt,closes_at,points,status,correct_option_id,settled_at from public.ae_take_questions where status <> 'void' order by closes_at limit 200) t)
  union all select 'GET ae_take_options?select=id,question_id,label,points&question_id=in.(' || (select string_agg(id::text, ',' order by closes_at) from public.ae_take_questions where status <> 'void') || ')',
    (select json_agg(t)::text from (select id,question_id,label,points from public.ae_take_options where question_id in (select id from public.ae_take_questions where status <> 'void')) t)$q$),
('deportes', 'takes', $q$select 'RPC ae_public_take_feed {"p_sport":"nfl"}', (select json_agg(t)::text from public.ae_public_take_feed('nfl') t)
  union all select 'RPC ae_take_participation_yesterday {}', (select json_agg(t)::text from public.ae_take_participation_yesterday() t)
  union all select 'RPC ae_sport_take_historic {"p_sport":"' || s || '"}', (select json_agg(t)::text from public.ae_sport_take_historic(s) t) from unnest(array['nfl','football']) s$q$),
('deportes', 'quinielas', $q$select 'RPC cam_quiniela_table {"p_sport":"nfl","p_period":"all","p_competition":null}', public.cam_quiniela_table('nfl','all',null)::text
  union all select 'RPC cam_quiniela_table {"p_sport":"football","p_period":"all","p_competition":"' || c || '"}', public.cam_quiniela_table('football','all',c)::text from unnest(array['laliga','champions','ligamx','premier']) c$q$),
('deportes', 'nfl_semana', $q$select 'RPC cam_nfl_expert_picks {"p_season":' || season || ',"p_week":' || w || '}', (select json_agg(t)::text from public.cam_nfl_expert_picks(season, w) t)
    from (select season, week as w from public.cam_nfl_games where kickoff > now() - interval '36 hours' order by kickoff limit 1) x
  union all select 'RPC cam_nfl_pick_split {"p_season":' || season || ',"p_week":' || w || '}', (select json_agg(t)::text from public.cam_nfl_pick_split(season, w) t)
    from (select season, week as w from public.cam_nfl_games where kickoff > now() - interval '36 hours' order by kickoff limit 1) x
  union all select 'RPC cam_nfl_expert_duel {"p_season":' || season || ',"p_week":' || w - 1 || '}', (select json_agg(t)::text from public.cam_nfl_expert_duel(season, w - 1) t)
    from (select season, week as w from public.cam_nfl_games where kickoff > now() - interval '36 hours' order by kickoff limit 1) x$q$);

-- ---------- Preparar ----------
-- Se ejecuta como la tarea programada y lee con los permisos de un visitante sin cuenta:
-- aquí no puede entrar nada que ese visitante no pudiera leer ya por su cuenta.
create or replace function cam_rapida.preparar(p_forzar boolean default false)
returns integer language plpgsql set search_path to '' as $$
declare
  v_firma text; v_revisiones jsonb; v_lista jsonb; v_parte text; v_una jsonb; f record;
  v_datos jsonb; v_avisos jsonb; v_hechas integer := 0;
begin
  if not pg_try_advisory_xact_lock(724100, 1) then return -1; end if;
  select string_agg(channel || '=' || revision, ',' order by channel), jsonb_object_agg(channel, revision::text)
    into v_firma, v_revisiones from public.cam_live_revisions;
  if not p_forzar and (select count(*) from cam_rapida.portadas
      where firma = v_firma and hecha > now() - interval '4 minutes 30 seconds') = 2 then return 0; end if;
  select jsonb_agg(to_jsonb(l) order by l.parte, l.nombre) into v_lista from cam_rapida.lecturas l;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  foreach v_parte in array array['inicio', 'deportes'] loop
    v_datos := '{}'; v_avisos := '[]';
    perform set_config('role', 'anon', true);
    for v_una in select x from jsonb_array_elements(v_lista) x where x->>'parte' = v_parte loop
      begin
        for f in execute 'select * from (' || (v_una->>'consulta') || ') r(clave, cuerpo)' loop
          if f.clave is not null then v_datos := v_datos || jsonb_build_object(f.clave,
            coalesce(f.cuerpo, case when f.clave like 'RPC cam_%' and f.clave !~ 'cam_nfl_' then 'null' else '[]' end)); end if;
        end loop;
      exception when others then
        -- Una lectura que falla se queda fuera; la web la pide directamente.
        v_avisos := v_avisos || jsonb_build_object('nombre', v_una->>'nombre', 'error', left(sqlerrm, 200));
      end;
    end loop;
    perform set_config('role', 'none', true);
    insert into cam_rapida.portadas as p (parte, cuerpo, firma, hecha, avisos) values (v_parte,
      json_build_object('hecha', clock_timestamp(), 'hoy', (now() at time zone 'America/Toronto')::date,
        'revisiones', v_revisiones, 'datos', v_datos)::text, coalesce(v_firma, ''), clock_timestamp(), v_avisos)
    on conflict (parte) do update set cuerpo = excluded.cuerpo, firma = excluded.firma, hecha = excluded.hecha, avisos = excluded.avisos;
    v_hechas := v_hechas + 1;
  end loop;
  return v_hechas;
end $$;
revoke all on function cam_rapida.preparar(boolean) from public;

-- ---------- Leer ----------
-- Si la tarea se para, a los diez minutos deja de darse y la web vuelve a pedir todo directamente.
create or replace function public.cam_portada(p_parte text default 'inicio')
returns json language sql stable security definer set search_path to '' as $$
  select cuerpo::json from cam_rapida.portadas where parte = p_parte and hecha > now() - interval '10 minutes'
$$;
revoke all on function public.cam_portada(text) from public;
grant execute on function public.cam_portada(text) to anon, authenticated, service_role;

-- ---------- Avisar solo de cambios de verdad ----------
-- La sincronización reescribe los partidos cada 10 minutos aunque nada cambie, y cada vez todas
-- las pestañas abiertas volvían a descargar partidos y tablas (351.000 avisos en dos meses).
drop trigger if exists cam_live_revision on public.cam_nfl_games;
drop trigger if exists cam_live_revision_cambio on public.cam_nfl_games;
create trigger cam_live_revision after insert or delete on public.cam_nfl_games
  for each row execute function cam_editorial.bump_revision('scores');
create trigger cam_live_revision_cambio after update on public.cam_nfl_games
  for each row when ((to_jsonb(old) - 'last_synced_at') is distinct from (to_jsonb(new) - 'last_synced_at'))
  execute function cam_editorial.bump_revision('scores');
drop trigger if exists cam_live_revision on public.cam_football_games;
drop trigger if exists cam_live_revision_cambio on public.cam_football_games;
create trigger cam_live_revision after insert or delete on public.cam_football_games
  for each row execute function cam_editorial.bump_revision('scores');
create trigger cam_live_revision_cambio after update on public.cam_football_games
  for each row when ((to_jsonb(old) - 'last_synced_at') is distinct from (to_jsonb(new) - 'last_synced_at'))
  execute function cam_editorial.bump_revision('scores');

-- Textos, fotos y tamaños que cambian los admins: antes cada pestaña los pedía cada minuto.
insert into public.cam_live_revisions (channel, revision) values ('site', 1) on conflict do nothing;
do $$ declare t text; begin
  foreach t in array array['cam_site_texts','ae_site_images','cam_visual_sizes','ae_category_visibility','cam_opinions_section_banners','ae_editorial_weekly_picks'] loop
    execute format('drop trigger if exists cam_live_revision on public.%I', t);
    execute format('create trigger cam_live_revision after insert or update or delete on public.%I for each statement execute function cam_editorial.bump_revision(''site'')', t);
  end loop;
end $$;

-- ---------- Tareas ----------
select cam_rapida.preparar(true);
select cron.schedule('cam-portada-rapida', '* * * * *', 'select cam_rapida.preparar()');
