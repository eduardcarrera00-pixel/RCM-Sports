-- CAM SPORTS | El cuadro de los playoffs de la NFL (24 dic 2026, pedido de Eduard).
-- Un admin trae los 14 clasificados de ESPN y abre el cuadro. Cada persona elige quién pasa, de la
-- Wild Card al campeón (13 elecciones), hasta el primer partido de la Wild Card: el cierre es solo.
--
-- Qué se guarda y qué se calcula:
--   · Se guardan los 14 (cam_playoffs_seeds) y lo que elige cada uno (cam_playoffs_picks).
--   · Los resultados salen de los partidos de siempre (cam_nfl_games, semanas 19 a 22). Los aciertos y
--     los puntos se calculan al leer: si ESPN corrige un marcador, el cuadro se corrige con él.
--   · Si ESPN no trae un resultado, un admin lo pone a mano (cam_playoffs_results).
-- Puntos por acierto: Wild Card 2, Divisional 4, final de conferencia 6, Super Bowl 10. Fallar no resta.
-- Suman a la quiniela NFL (temporada, mes y grupos), como el cuadro de la liguilla.
--
-- Deshacer: ver el bloque del final.
begin;

create schema if not exists cam_playoffs_private;
revoke all on schema cam_playoffs_private from public, anon, authenticated;

create table if not exists public.cam_playoffs (
 id bigint generated always as identity primary key,
 season integer not null unique check (season between 2020 and 2100),
 -- Cierre mientras ESPN no publica los horarios de la Wild Card; después manda el primer partido.
 provisional_close timestamptz not null,
 opened_at timestamptz not null default now(),
 opened_by uuid
);
create table if not exists public.cam_playoffs_seeds (
 playoffs_id bigint not null references public.cam_playoffs(id) on delete cascade,
 conf text not null check (conf in ('AFC','NFC')),
 seed smallint not null check (seed between 1 and 7),
 team_id text not null references public.nfl_teams(id),
 record text not null default '' check (record ~ '^([0-9]{1,2}-[0-9]{1,2}(-[0-9]{1,2})?)?$'),
 primary key (playoffs_id, conf, seed),
 unique (playoffs_id, team_id)
);
-- Una fila por elección. stage = la ronda que gana ese equipo. slot: su sitio en la ronda
-- (0–5 Wild Card, 0–3 Divisional, 0–1 finales de conferencia, 0 Super Bowl; la AFC va primero).
create table if not exists public.cam_playoffs_picks (
 playoffs_id bigint not null references public.cam_playoffs(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 stage text not null check (stage in ('wc','div','conf','sb')),
 slot smallint not null check (slot between 0 and 5),
 team_id text not null references public.nfl_teams(id),
 updated_at timestamptz not null default now(),
 primary key (playoffs_id, user_id, stage, slot),
 unique (playoffs_id, user_id, stage, team_id)
);
create index if not exists cam_playoffs_picks_user_idx on public.cam_playoffs_picks(user_id);
-- Solo lo que un admin pone a mano cuando ESPN no lo trae.
create table if not exists public.cam_playoffs_results (
 playoffs_id bigint not null references public.cam_playoffs(id) on delete cascade,
 stage text not null check (stage in ('wc','div','conf','sb')),
 winner_id text not null references public.nfl_teams(id),
 loser_id text not null references public.nfl_teams(id),
 set_by uuid,
 created_at timestamptz not null default now(),
 primary key (playoffs_id, stage, winner_id),
 unique (playoffs_id, loser_id),
 check (winner_id <> loser_id)
);

alter table public.cam_playoffs enable row level security;
alter table public.cam_playoffs_seeds enable row level security;
alter table public.cam_playoffs_picks enable row level security;
alter table public.cam_playoffs_results enable row level security;
revoke all on public.cam_playoffs, public.cam_playoffs_seeds, public.cam_playoffs_picks, public.cam_playoffs_results
 from public, anon, authenticated;
-- Sin políticas a propósito: todo se lee y se escribe con las funciones de abajo.

-- ---------- Piezas ----------
create or replace function cam_playoffs_private.stage_week(p_stage text)
returns integer language sql immutable set search_path = '' as $$
 select case p_stage when 'wc' then 19 when 'div' then 20 when 'conf' then 21 when 'sb' then 22 end $$;
create or replace function cam_playoffs_private.stage_points(p_stage text)
returns integer language sql immutable set search_path = '' as $$
 select case p_stage when 'wc' then 2 when 'div' then 4 when 'conf' then 6 when 'sb' then 10 end $$;
-- El cuadro se cierra en el primer partido de la Wild Card que ESPN tenga confirmado.
create or replace function cam_playoffs_private.closes_at(p_season integer, p_provisional timestamptz)
returns timestamptz language sql stable set search_path = '' as $$
 select coalesce((select min(g.kickoff) from public.cam_nfl_games g
   where g.season = p_season and g.week = 19 and g.status not in ('cancelled','postponed')), p_provisional) $$;

-- Quién ha ganado cada ronda: los partidos terminados y, donde falten, lo que puso un admin.
create or replace view cam_playoffs_private.results as
with played as (
 select p.id as playoffs_id, case g.week when 19 then 'wc' when 20 then 'div' when 21 then 'conf' else 'sb' end as stage,
   g.winner_id, case g.winner_id when g.home_id then g.away_id else g.home_id end as loser_id,
   g.id as game_id, g.kickoff as happened
 from public.cam_playoffs p
 join public.cam_nfl_games g on g.season = p.season and g.week between 19 and 22 and g.status = 'final' and g.winner_id is not null
)
select x.playoffs_id, x.stage, x.winner_id, x.loser_id, x.game_id, x.happened, false as by_hand from played x
union all
select r.playoffs_id, r.stage, r.winner_id, r.loser_id, null::text, r.created_at, true
 from public.cam_playoffs_results r
 where not exists (select 1 from played x where x.playoffs_id = r.playoffs_id and x.stage = r.stage
   and (r.winner_id in (x.winner_id, x.loser_id) or r.loser_id in (x.winner_id, x.loser_id)));

-- Cada elección y cómo va: won = null mientras el equipo siga vivo y no haya jugado esa ronda.
create or replace view cam_playoffs_private.ledger as
select k.playoffs_id, p.season, k.user_id, k.stage, k.slot, k.team_id,
 case when w.winner_id is not null then true when l.loser_id is not null then false end as won,
 case when w.winner_id is not null then cam_playoffs_private.stage_points(k.stage) else 0 end as points,
 coalesce(w.happened, l.happened) as happened, coalesce(w.game_id, l.game_id) as game_id
from public.cam_playoffs_picks k
join public.cam_playoffs p on p.id = k.playoffs_id
left join cam_playoffs_private.results w on w.playoffs_id = k.playoffs_id and w.stage = k.stage and w.winner_id = k.team_id
left join cam_playoffs_private.results l on l.playoffs_id = k.playoffs_id and l.loser_id = k.team_id
 and cam_playoffs_private.stage_week(l.stage) <= cam_playoffs_private.stage_week(k.stage);
revoke all on cam_playoffs_private.results, cam_playoffs_private.ledger from public, anon, authenticated;
revoke all on all functions in schema cam_playoffs_private from public, anon, authenticated;

-- ---------- Leer ----------
create or replace function public.cam_playoffs_state(p_season integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare p public.cam_playoffs%rowtype; closes timestamptz;
begin
 select * into p from public.cam_playoffs where season = p_season;
 if not found then return null; end if;
 closes := cam_playoffs_private.closes_at(p.season, p.provisional_close);
 return jsonb_build_object(
  'playoffs', jsonb_build_object('id', p.id, 'season', p.season, 'opened_at', p.opened_at, 'closes_at', closes,
    'open', statement_timestamp() < closes),
  'points', (select jsonb_object_agg(s, cam_playoffs_private.stage_points(s)) from unnest(array['wc','div','conf','sb']) s),
  'seeds', (select jsonb_agg(jsonb_build_object('conf', s.conf, 'seed', s.seed, 'team_id', s.team_id, 'record', s.record)
      order by s.conf, s.seed) from public.cam_playoffs_seeds s where s.playoffs_id = p.id),
  'games', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'week', g.week, 'home_id', g.home_id, 'away_id', g.away_id,
      'kickoff', g.kickoff, 'status', g.status, 'home_score', g.home_score, 'away_score', g.away_score, 'winner_id', g.winner_id)
      order by g.kickoff, g.id), '[]'::jsonb)
    from public.cam_nfl_games g where g.season = p.season and g.week between 19 and 22 and g.status <> 'cancelled'),
  'results', (select coalesce(jsonb_agg(jsonb_build_object('stage', r.stage, 'winner_id', r.winner_id, 'loser_id', r.loser_id,
      'happened', r.happened, 'by_hand', r.by_hand) order by cam_playoffs_private.stage_week(r.stage), r.winner_id), '[]'::jsonb)
    from cam_playoffs_private.results r where r.playoffs_id = p.id),
  'mine', case when auth.uid() is null then '[]'::jsonb else
    (select coalesce(jsonb_agg(jsonb_build_object('stage', l.stage, 'slot', l.slot, 'team_id', l.team_id, 'won', l.won)
      order by cam_playoffs_private.stage_week(l.stage), l.slot), '[]'::jsonb)
    from cam_playoffs_private.ledger l where l.playoffs_id = p.id and l.user_id = auth.uid()) end,
  'players', (select count(distinct k.user_id) from public.cam_playoffs_picks k where k.playoffs_id = p.id));
end $$;

-- La clasificación del cuadro. Hasta que se cierra no enseña nada: nadie ve lo que elige otro.
create or replace function public.cam_playoffs_leaderboard(p_playoffs bigint)
returns table(rank_position bigint, user_id uuid, username text, points bigint, hits bigint, alive bigint, champion_id text)
language sql stable security definer set search_path = '' as $$
 with totals as (
  select l.user_id, sum(l.points)::bigint pts, count(*) filter (where l.won)::bigint wins,
   coalesce(sum(cam_playoffs_private.stage_points(l.stage)) filter (where l.won is null), 0)::bigint alive,
   max(l.team_id) filter (where l.stage = 'sb') champ
  from cam_playoffs_private.ledger l join public.cam_playoffs p on p.id = l.playoffs_id
  where l.playoffs_id = p_playoffs and statement_timestamp() >= cam_playoffs_private.closes_at(p.season, p.provisional_close)
  group by l.user_id
 )
 select rank() over (order by t.pts desc, t.wins desc, t.alive desc)::bigint, t.user_id,
  coalesce(nullif(left(a.username,40),''), nullif(left(u.raw_user_meta_data->>'username',40),''), 'Aficionado')::text,
  t.pts, t.wins, t.alive, t.champ
 from totals t join auth.users u on u.id = t.user_id left join public.ae_auth_accounts a on a.user_id = t.user_id
 order by 1, t.user_id limit 100 $$;

-- ---------- Guardar ----------
-- El cuadro llega entero cada vez: {"wc":[6],"div":[4],"conf":[2],"sb":"SF"}, con null en lo que falte.
-- Wild Card: 2.º–7.º, 3.º–6.º y 4.º–5.º de cada conferencia. Divisional: el 1.º contra el peor que siga
-- vivo (primer hueco) y los otros dos (segundo).
create or replace function public.cam_playoffs_save(p_playoffs bigint, p_picks jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); p public.cam_playoffs%rowtype;
 wc text[]; dv text[]; cf text[]; champ text; c integer; i integer; k integer; base integer;
 conf_name text; w integer[]; pair integer[]; s integer; total integer;
begin
 if me is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then raise exception 'Inicia sesión'; end if;
 select * into p from public.cam_playoffs where id = p_playoffs;
 if not found then raise exception 'El cuadro no está abierto'; end if;
 if statement_timestamp() >= cam_playoffs_private.closes_at(p.season, p.provisional_close) then
  raise exception 'El cuadro ya está cerrado: empezó la Wild Card'; end if;
 if jsonb_typeof(p_picks) is distinct from 'object' or jsonb_typeof(p_picks->'wc') is distinct from 'array'
  or jsonb_typeof(p_picks->'div') is distinct from 'array' or jsonb_typeof(p_picks->'conf') is distinct from 'array'
  or jsonb_array_length(p_picks->'wc') <> 6 or jsonb_array_length(p_picks->'div') <> 4 or jsonb_array_length(p_picks->'conf') <> 2
 then raise exception 'Cuadro inválido'; end if;
 select array_agg(nullif(x, '') order by n) into wc from jsonb_array_elements_text(p_picks->'wc') with ordinality t(x, n);
 select array_agg(nullif(x, '') order by n) into dv from jsonb_array_elements_text(p_picks->'div') with ordinality t(x, n);
 select array_agg(nullif(x, '') order by n) into cf from jsonb_array_elements_text(p_picks->'conf') with ordinality t(x, n);
 champ := nullif(p_picks->>'sb', '');

 for c in 0..1 loop
  conf_name := (array['AFC','NFC'])[c + 1];
  w := '{}';
  for i in 1..3 loop
   if wc[c * 3 + i] is null then continue; end if;
   select x.seed into s from public.cam_playoffs_seeds x where x.playoffs_id = p.id and x.conf = conf_name and x.team_id = wc[c * 3 + i];
   if s is null or s not in (i + 1, 8 - i) then raise exception 'Cuadro inválido en la Wild Card'; end if;
   w := w || s;
  end loop;
  select coalesce(array_agg(x order by x), '{}') into w from unnest(w) x;
  for k in 1..2 loop
   base := c * 2 + k;
   if dv[base] is null then continue; end if;
   if cardinality(w) <> 3 then raise exception 'Primero elige la Wild Card'; end if;
   pair := case k when 1 then array[1, w[3]] else array[w[1], w[2]] end;
   select x.seed into s from public.cam_playoffs_seeds x where x.playoffs_id = p.id and x.conf = conf_name and x.team_id = dv[base];
   if s is null or not (s = any(pair)) then raise exception 'Cuadro inválido en la Divisional'; end if;
  end loop;
  if cf[c + 1] is not null and (dv[c * 2 + 1] is null or dv[c * 2 + 2] is null
    or cf[c + 1] not in (dv[c * 2 + 1], dv[c * 2 + 2])) then raise exception 'Cuadro inválido en la final de conferencia'; end if;
 end loop;
 if champ is not null and (cf[1] is null or cf[2] is null or champ not in (cf[1], cf[2])) then
  raise exception 'Cuadro inválido en el Super Bowl'; end if;

 -- Dos toques seguidos de la misma persona se guardan uno detrás de otro.
 perform pg_advisory_xact_lock(hashtextextended('cam_playoffs:' || me::text, p.id));
 delete from public.cam_playoffs_picks where playoffs_id = p.id and user_id = me;
 insert into public.cam_playoffs_picks(playoffs_id, user_id, stage, slot, team_id)
 select p.id, me, q.stage, q.slot, q.team_id from (
  select 'wc' stage, (n - 1)::smallint slot, x team_id from unnest(wc) with ordinality t(x, n)
  union all select 'div', (n - 1)::smallint, x from unnest(dv) with ordinality t(x, n)
  union all select 'conf', (n - 1)::smallint, x from unnest(cf) with ordinality t(x, n)
  union all select 'sb', 0::smallint, champ) q where q.team_id is not null;
 get diagnostics total = row_count;
 return total;
end $$;

-- ---------- Administración ----------
-- La clasificación de ESPN con la siembra de cada equipo y si ya tiene su sitio asegurado.
create or replace function public.cam_playoffs_admin_table()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare response extensions.http_response; j jsonb;
begin
 if auth.uid() is null or not public.rcm_is_editor() then raise exception 'Solo administradores'; end if;
 response := extensions.http_get('https://site.api.espn.com/apis/v2/sports/football/nfl/standings');
 if response.status <> 200 then raise exception 'ESPN no respondió (HTTP %)', response.status; end if;
 j := response.content::jsonb;
 return (
  select coalesce(jsonb_agg(jsonb_build_object('conf', q.conf, 'seed', q.seed, 'team_id', q.team_id, 'record', q.record,
     'in', q.clincher in ('*','x','y','z')) order by q.conf, q.seed), '[]'::jsonb)
  from (
   select c->>'abbreviation' conf, (v->>'playoffSeed')::numeric::integer seed,
    case e#>>'{team,abbreviation}' when 'WSH' then 'WAS' when 'JAC' then 'JAX' when 'LA' then 'LAR' else e#>>'{team,abbreviation}' end team_id,
    (v->>'wins')::numeric::integer || '-' || (v->>'losses')::numeric::integer
     || case when (v->>'ties')::numeric > 0 then '-' || (v->>'ties')::numeric::integer else '' end record,
    coalesce(d->>'clincher', '') clincher
   from jsonb_array_elements(j->'children') c
   cross join lateral jsonb_array_elements(c#>'{standings,entries}') e
   cross join lateral (select jsonb_object_agg(s->>'name', s->'value') v, jsonb_object_agg(s->>'name', s->>'displayValue') d
     from jsonb_array_elements(e->'stats') s where s ? 'name') x
  ) q join public.nfl_teams t on t.id = q.team_id);
end $$;

-- p_teams: [{"conf":"AFC","seed":1,"team_id":"BUF","record":"14-3"}, …], los 14.
create or replace function public.cam_playoffs_admin_open(p_season integer, p_teams jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
 afc constant text[] := array['BAL','BUF','CIN','CLE','DEN','HOU','IND','JAX','KC','LAC','LV','MIA','NE','NYJ','PIT','TEN'];
 last_week integer; last_game timestamptz; closing timestamptz; pid bigint;
begin
 if auth.uid() is null or not public.rcm_is_editor() then raise exception 'Solo administradores'; end if;
 if jsonb_typeof(p_teams) is distinct from 'array' or jsonb_array_length(p_teams) <> 14 then raise exception 'Hacen falta los 14 equipos'; end if;
 if (select count(distinct (t->>'conf', t->>'seed')) from jsonb_array_elements(p_teams) t
      where t->>'conf' in ('AFC','NFC') and t->>'seed' in ('1','2','3','4','5','6','7')) <> 14
  or (select count(distinct t->>'team_id') from jsonb_array_elements(p_teams) t join public.nfl_teams n on n.id = t->>'team_id') <> 14
 then raise exception 'Hay equipos repetidos o puestos sin equipo'; end if;
 if exists (select 1 from jsonb_array_elements(p_teams) t where (t->>'conf' = 'AFC') <> (t->>'team_id' = any(afc)))
 then raise exception 'Hay un equipo en la conferencia equivocada'; end if;

 -- Sin horarios todavía: sábado siguiente al último partido de la temporada regular, a la 1 p. m. de Nueva York.
 select max(g.week), max(g.kickoff) into last_week, last_game from public.cam_nfl_games g where g.season = p_season and g.week <= 18;
 if last_week is distinct from 18 or last_game > statement_timestamp() then
  raise exception 'La temporada regular todavía no termina: el cuadro se abre después del último partido de la semana 18'; end if;
 closing := cam_playoffs_private.closes_at(p_season, (
   ((last_game at time zone 'America/New_York')::date
     + ((6 - extract(dow from last_game at time zone 'America/New_York')::integer + 6) % 7 + 1)) + time '13:00') at time zone 'America/New_York');
 if statement_timestamp() >= closing then raise exception 'La Wild Card ya empezó: el cuadro no se puede abrir'; end if;

 select id into pid from public.cam_playoffs where season = p_season for update;
 if pid is not null then
  if exists (select 1 from public.cam_playoffs_picks where playoffs_id = pid) then
   raise exception 'Ya hay cuadros guardados: los equipos no se pueden cambiar'; end if;
  update public.cam_playoffs set provisional_close = closing, opened_at = now(), opened_by = auth.uid() where id = pid;
  delete from public.cam_playoffs_seeds where playoffs_id = pid;
 else
  insert into public.cam_playoffs(season, provisional_close, opened_by) values (p_season, closing, auth.uid()) returning id into pid;
 end if;
 insert into public.cam_playoffs_seeds(playoffs_id, conf, seed, team_id, record)
 select pid, t->>'conf', (t->>'seed')::smallint, t->>'team_id', coalesce(t->>'record', '') from jsonb_array_elements(p_teams) t;
 insert into public.cam_nfl_audit(action, actor_id, detail) values
  ('playoffs_open', auth.uid(), jsonb_build_object('season', p_season, 'closes_at', closing, 'teams', p_teams));
 return pid;
end $$;

-- Un resultado a mano (solo si ESPN no lo trajo). p_winner nulo quita lo que se puso.
create or replace function public.cam_playoffs_admin_result(p_playoffs bigint, p_stage text, p_winner text, p_loser text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare p public.cam_playoffs%rowtype;
begin
 if auth.uid() is null or not public.rcm_is_editor() then raise exception 'Solo administradores'; end if;
 select * into p from public.cam_playoffs where id = p_playoffs for update;
 if not found or cam_playoffs_private.stage_week(p_stage) is null then raise exception 'Cuadro o ronda inválidos'; end if;
 if statement_timestamp() < cam_playoffs_private.closes_at(p.season, p.provisional_close) then raise exception 'La Wild Card todavía no empieza'; end if;
 if p_winner is null then
  delete from public.cam_playoffs_results where playoffs_id = p.id and stage = p_stage and p_loser in (winner_id, loser_id);
 else
  if p_winner = p_loser or (select count(*) from public.cam_playoffs_seeds s where s.playoffs_id = p.id and s.team_id in (p_winner, p_loser)) <> 2
  then raise exception 'Equipos inválidos'; end if;
  if exists (select 1 from cam_playoffs_private.results r where r.playoffs_id = p.id and not r.by_hand and r.stage = p_stage
     and (r.winner_id in (p_winner, p_loser) or r.loser_id in (p_winner, p_loser))) then raise exception 'Ese partido ya tiene su resultado'; end if;
  -- Los dos siguen vivos y ganaron la ronda anterior (o descansaron, en la Wild Card).
  if exists (select 1 from cam_playoffs_private.results r where r.playoffs_id = p.id and r.loser_id in (p_winner, p_loser)
     and cam_playoffs_private.stage_week(r.stage) < cam_playoffs_private.stage_week(p_stage)) then raise exception 'Uno de los dos ya estaba eliminado'; end if;
  delete from public.cam_playoffs_results where playoffs_id = p.id and stage = p_stage
   and (winner_id in (p_winner, p_loser) or loser_id in (p_winner, p_loser));
  insert into public.cam_playoffs_results(playoffs_id, stage, winner_id, loser_id, set_by) values (p.id, p_stage, p_winner, p_loser, auth.uid());
 end if;
 insert into public.cam_nfl_audit(action, actor_id, detail) values
  ('playoffs_result', auth.uid(), jsonb_build_object('season', p.season, 'stage', p_stage, 'winner', p_winner, 'loser', p_loser));
 return true;
end $$;

revoke all on function public.cam_playoffs_state(integer), public.cam_playoffs_leaderboard(bigint), public.cam_playoffs_save(bigint, jsonb),
 public.cam_playoffs_admin_table(), public.cam_playoffs_admin_open(integer, jsonb), public.cam_playoffs_admin_result(bigint, text, text, text)
 from public, anon, authenticated;
grant execute on function public.cam_playoffs_state(integer), public.cam_playoffs_leaderboard(bigint) to anon, authenticated;
grant execute on function public.cam_playoffs_save(bigint, jsonb), public.cam_playoffs_admin_table(),
 public.cam_playoffs_admin_open(integer, jsonb), public.cam_playoffs_admin_result(bigint, text, text, text) to authenticated;

-- ---------- Los puntos del cuadro, en la quiniela NFL ----------
-- Se añade una línea a cada función tal como esté en la base, para no pisar cambios de otros días.
-- Repetible: si ya la lleva, no la toca. Si el punto de anclaje cambió, se para sin tocar nada.
do $patch$
declare item record; before text; after text;
begin
 for item in select * from (values
  -- Clasificación de temporada, histórica y del mes (no por semana).
  ('public.cam_nfl_leaderboard(text,integer,integer,text)', E'\n ), totals as (', $add$
  union all
  -- El cuadro de playoffs, el día en que se decide cada elección (cam_playoffs).
  select l.user_id, l.points::bigint, l.won::int::bigint, 1::bigint, l.happened
  from cam_playoffs_private.ledger l
  where l.won is not null and p_scope<>'week' and (p_scope='all' or l.season=p_season)
  and (p_scope<>'month' or to_char(l.happened at time zone 'America/New_York','YYYY-MM')=p_month)$add$),
  -- Grupos de quiniela (mes y siempre; no en la semana).
  ('public.cam_quiniela_score_rows(text)', E'\n  union all\n  select ''football''::text', $add$
  union all
  select 'nfl'::text, l.game_id, l.user_id, l.happened, l.points::numeric, l.won
    from cam_playoffs_private.ledger l
   where l.won is not null
     and (p_period = 'all'
          or (p_period = 'month'
              and date_trunc('month', l.happened at time zone 'America/Toronto')
                  = date_trunc('month', now() at time zone 'America/Toronto')))$add$),
  -- Liga CAM del mes.
  ('cam_competitive.refresh_month(date)', E'\n   ), totals as (', $add$
     union all
     -- NFL: el cuadro de playoffs, el día en que se decide cada elección.
     select l.user_id,l.points::numeric,l.won::integer,l.happened
     from cam_playoffs_private.ledger l
     where c.id='nfl' and l.won is not null and l.happened>=start_at and l.happened<end_at$add$)
 ) v(fn, anchor, addition) loop
  before := pg_get_functiondef(item.fn::regprocedure);
  if position('cam_playoffs_private.ledger' in before) > 0 then continue; end if;
  if (length(before) - length(replace(before, item.anchor, ''))) / length(item.anchor) <> 1 then
   raise exception 'cam_playoffs: % ya no tiene el punto donde sumar el cuadro', item.fn; end if;
  after := replace(before, item.anchor, item.addition || item.anchor);
  execute after;
 end loop;
end $patch$;

-- ---------- Portada sin cuenta (docs/carga-rapida.md) ----------
-- En temporada de playoffs la web pregunta por el cuadro: va dentro de la portada, no como petición aparte.
insert into cam_rapida.lecturas (parte, nombre, consulta) values
 ('inicio', 'playoffs', $q$select 'RPC cam_playoffs_state {"p_season":' || s || '}', public.cam_playoffs_state(s)::text from (select max(season) s from public.cam_nfl_games) x$q$)
on conflict (parte, nombre) do update set consulta = excluded.consulta;
-- Abrir el cuadro o poner un resultado a mano avisa a las pestañas abiertas y rehace la portada.
do $$ declare t text; begin
 foreach t in array array['cam_playoffs','cam_playoffs_seeds','cam_playoffs_results'] loop
  execute format('drop trigger if exists cam_live_revision on public.%I', t);
  execute format('create trigger cam_live_revision after insert or update or delete on public.%I for each statement execute function cam_editorial.bump_revision(''scores'')', t);
 end loop;
end $$;

notify pgrst, 'reload schema';
commit;

-- Deshacer (los tres rankings hay que devolverlos a como estaban ANTES de borrar el esquema):
--   quitar de cam_nfl_leaderboard, cam_quiniela_score_rows y refresh_month el bloque con cam_playoffs_private.ledger;
--   delete from cam_rapida.lecturas where nombre = 'playoffs';
--   drop function public.cam_playoffs_state(integer), public.cam_playoffs_leaderboard(bigint), public.cam_playoffs_save(bigint, jsonb),
--    public.cam_playoffs_admin_table(), public.cam_playoffs_admin_open(integer, jsonb), public.cam_playoffs_admin_result(bigint, text, text, text);
--   drop schema cam_playoffs_private cascade;
--   drop table public.cam_playoffs_results, public.cam_playoffs_picks, public.cam_playoffs_seeds, public.cam_playoffs;
