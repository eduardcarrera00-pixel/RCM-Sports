-- CAM SPORTS · ¿Quiénes llegan a los playoffs? (31 dic 2026, pedido de Eduard)
--
-- En NFL › Takes, entre «Jala la cuerda» y «Te faltan por votar»: cada persona completa los siete de la
-- AFC y los siete de la NFC con los equipos que siguen en la pelea.
--  · Quién está dentro o fuera lo dice ESPN: la tabla de posiciones que la web ya trae cada hora
--    (cam_sport_tables) guarda desde hoy, en cada equipo, st = 'in' | 'out' | null.
--  · Sale solo, sin que un admin lo abra: desde una semana antes de la semana 17 hasta siete días después
--    del primer partido de la semana 18, que es cuando se cierra. Vale para las temporadas que vienen.
--  · Se guardan dos listas: picks, los que eligió; base, los que ya estaban dentro sin que los eligiera.
--    Lo que ya se decidió no se cambia. El acierto se calcula al leer: no hay puntos ni clasificación.
-- Todo pasa por funciones security definer; la tabla no se lee ni se escribe directamente.
begin;

-- ---------- ESPN: dentro, fuera o en la pelea ----------
-- Se añade un campo a la función tal como esté en la base. Repetible; si cambió el anclaje, se para.
do $patch$
declare
  v_def text := pg_get_functiondef('cam_sport_tables_private.nfl_standings(jsonb)'::regprocedure);
  v_anchor constant text := $a$'seed', round(cam_sport_tables_private.num(st->'playoffSeed')),$a$;
begin
  if position('clincher' in v_def) > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, v_anchor, ''))) / length(v_anchor) <> 1 then
    raise exception 'nfl_standings no es la esperada: revisar antes de aplicar';
  end if;
  execute replace(v_def, v_anchor, v_anchor || $b$
       'st', (select case when s->>'displayValue' in ('*', 'x', 'y', 'z') then 'in' when s->>'displayValue' = 'e' then 'out' end
                from jsonb_array_elements(e->'stats') s where s->>'name' = 'clincher' limit 1),$b$);
end
$patch$;

-- ---------- Lo que elige cada quien ----------
create table public.cam_clasificados (
  season integer not null check (season between 2020 and 2100),
  user_id uuid not null references auth.users(id) on delete cascade,
  base text[] not null default '{}' check (cardinality(base) <= 14),
  picks text[] not null check (cardinality(picks) between 1 and 14),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (season, user_id)
);
comment on table public.cam_clasificados is
  'Quiénes llegan a los playoffs de la NFL según cada persona. picks: los suyos; base: los que ya estaban dentro. Se lee con cam_clasificados_state.';
create index cam_clasificados_user_idx on public.cam_clasificados(user_id);
alter table public.cam_clasificados enable row level security;
revoke all on public.cam_clasificados from public, anon, authenticated;

-- ---------- Piezas ----------
create schema if not exists cam_clasificados_private;
revoke all on schema cam_clasificados_private from public, anon, authenticated;

-- Los 32, con su conferencia, su división, su récord, su siembra y cómo van.
create function cam_clasificados_private.teams()
returns table(team_id text, conf text, division text, record text, seed integer, st text)
language sql stable set search_path = '' as $$
  select t->>'id', c->>'name', d->>'name',
         (t->>'w') || '-' || (t->>'l') || case when (t->>'t')::numeric > 0 then '-' || (t->>'t') else '' end,
         coalesce((t->>'seed')::numeric::integer, 99), t->>'st'
    from public.cam_sport_tables s
    cross join lateral jsonb_array_elements(s.standings->'conferences') c
    cross join lateral jsonb_array_elements(c->'divisions') d
    cross join lateral jsonb_array_elements(d->'teams') t
   where s.competition = 'nfl';
$$;

-- La temporada en curso y su ventana. Sin los partidos de las semanas 17 y 18, no hay nada que enseñar.
create function cam_clasificados_private.ventana(out season integer, out opens_at timestamptz, out closes_at timestamptz)
language sql stable set search_path = '' as $$
  select g.season, min(g.kickoff) filter (where g.week = 17) - interval '7 days', min(g.kickoff) filter (where g.week = 18)
    from public.cam_nfl_games g
   where g.season = (select max(x.season) from public.cam_nfl_games x) and g.week in (17, 18) and g.status not in ('cancelled', 'postponed')
   group by g.season;
$$;

-- Si entra un equipo que la persona no eligió y le queda un sitio vacío en su conferencia, lo ocupa él.
create function cam_clasificados_private.completar(p_base text[], p_picks text[])
returns text[]
language sql stable set search_path = '' as $$
  with t as (select * from cam_clasificados_private.teams()),
  b as (select t.team_id, t.conf, t.seed from t where t.st = 'in' and t.team_id = any(p_base) and not t.team_id = any(p_picks)),
  n as (
    select t.team_id, t.conf, t.seed, row_number() over (partition by t.conf order by t.seed, t.team_id) as turno,
           7 - (select count(*) from t o where o.conf = t.conf and (o.team_id = any(p_picks) or o.team_id in (select b.team_id from b))) as libres
      from t where t.st = 'in' and not t.team_id = any(p_picks) and t.team_id not in (select b.team_id from b)
  ), todo as (
    select team_id, conf, seed from b union all select team_id, conf, seed from n where turno <= libres
  )
  select coalesce(array_agg(team_id order by conf, seed, team_id), '{}') from todo;
$$;
revoke all on all functions in schema cam_clasificados_private from public, anon, authenticated;

-- ---------- Lo que pide la web ----------
create function public.cam_clasificados_state()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v record;
  me uuid := case when coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then null else auth.uid() end;
  v_out jsonb;
begin
  select * into v from cam_clasificados_private.ventana();
  if v.closes_at is null or v.opens_at is null or statement_timestamp() < v.opens_at
     or statement_timestamp() >= v.closes_at + interval '7 days' then return null; end if;
  if (select count(*) from cam_clasificados_private.teams()) <> 32 then return null; end if;
  v_out := jsonb_build_object('season', v.season, 'closes_at', v.closes_at, 'open', statement_timestamp() < v.closes_at,
    'teams', (select jsonb_agg(jsonb_build_object('id', t.team_id, 'conf', t.conf, 'div', t.division, 'rec', t.record, 'seed', t.seed, 'st', t.st)
                order by t.conf, t.seed, t.team_id) from cam_clasificados_private.teams() t));
  if me is null then return v_out; end if;
  return v_out || jsonb_build_object('mine', (
    select jsonb_build_object('base', cam_clasificados_private.completar(k.base, k.picks), 'picks', k.picks)
      from public.cam_clasificados k where k.season = v.season and k.user_id = me));
end;
$$;

-- La lista llega entera cada vez. Solo se pueden poner o quitar los que siguen en la pelea: los tuyos que ya
-- se decidieron se quedan, y uno decidido que no tenías no entra.
create function public.cam_clasificados_save(p_teams text[])
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v record;
  old public.cam_clasificados%rowtype;
  v_base text[];
  v_picks text[];
  v_conf text;
begin
  if me is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then raise exception 'Inicia sesión' using errcode = '42501'; end if;
  select * into v from cam_clasificados_private.ventana();
  if v.closes_at is null or v.opens_at is null or statement_timestamp() < v.opens_at then raise exception 'Todavía no está abierto'; end if;
  if statement_timestamp() >= v.closes_at then raise exception 'Ya está cerrado: empezó la semana 18'; end if;
  if p_teams is null or cardinality(p_teams) > 14 or array_ndims(p_teams) > 1
     or exists (select 1 from unnest(p_teams) x where x is null or not exists (select 1 from cam_clasificados_private.teams() t where t.team_id = x))
  then raise exception 'Hay un equipo que no es válido' using errcode = '22023'; end if;

  -- Dos toques seguidos de la misma persona se guardan uno detrás de otro.
  perform pg_advisory_xact_lock(hashtextextended('cam_clasificados:' || me::text, v.season));
  select * into old from public.cam_clasificados where season = v.season and user_id = me;
  v_base := cam_clasificados_private.completar(coalesce(old.base, '{}'), coalesce(old.picks, '{}'));

  select coalesce(array_agg(q.team_id order by q.grupo, q.n), '{}') into v_picks from (
    select t.team_id, 0 as grupo, k.n from unnest(old.picks) with ordinality k(id, n)
      join cam_clasificados_private.teams() t on t.team_id = k.id where t.st is not null
    union all
    select t.team_id, 1, min(k.n) from unnest(p_teams) with ordinality k(id, n)
      join cam_clasificados_private.teams() t on t.team_id = k.id where t.st is null group by t.team_id) q;

  select t.conf into v_conf from cam_clasificados_private.teams() t
   where t.team_id = any(v_picks) or t.team_id = any(v_base) group by t.conf having count(*) > 7 limit 1;
  if v_conf is not null then raise exception 'Solo entran siete de la %', v_conf using errcode = '22023'; end if;

  if cardinality(v_picks) = 0 then
    delete from public.cam_clasificados where season = v.season and user_id = me;
    return null;
  end if;
  insert into public.cam_clasificados as k (season, user_id, base, picks) values (v.season, me, v_base, v_picks)
  on conflict (season, user_id) do update set base = excluded.base, picks = excluded.picks, updated_at = now();
  return jsonb_build_object('base', cam_clasificados_private.completar(v_base, v_picks), 'picks', v_picks);
end;
$$;

revoke all on function public.cam_clasificados_state(), public.cam_clasificados_save(text[]) from public, anon, authenticated;
grant execute on function public.cam_clasificados_state() to anon, authenticated;
grant execute on function public.cam_clasificados_save(text[]) to authenticated;

-- ---------- Portada sin cuenta (docs/carga-rapida.md) ----------
insert into cam_rapida.lecturas (parte, nombre, consulta) values
 ('deportes', 'clasificados', $q$select 'RPC cam_clasificados_state {}', coalesce(public.cam_clasificados_state()::text, 'null')$q$)
on conflict (parte, nombre) do update set consulta = excluded.consulta;

notify pgrst, 'reload schema';
commit;

-- Después de aplicarla, traer la tabla ya con el campo nuevo, sin esperar a la próxima hora:
--   select cam_sport_tables_private.refresh('nfl', true);
--
-- Deshacer (el campo st de nfl_standings puede quedarse: nadie más lo lee):
--   delete from cam_rapida.lecturas where nombre = 'clasificados';
--   drop function public.cam_clasificados_save(text[]), public.cam_clasificados_state();
--   drop schema cam_clasificados_private cascade;
--   drop table public.cam_clasificados;
