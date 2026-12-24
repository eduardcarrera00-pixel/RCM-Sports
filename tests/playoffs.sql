-- El cuadro de playoffs de la NFL, de principio a fin, con la hora real del servidor.
\set ON_ERROR_STOP 1
insert into auth.users(id, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','{"username":"admin"}'), ('00000000-0000-0000-0000-000000000001','{"username":"ana"}'),
 ('00000000-0000-0000-0000-000000000002','{"username":"beto"}'), ('00000000-0000-0000-0000-000000000003','{"username":"nadie"}');
insert into public.editors values ('00000000-0000-0000-0000-00000000000a');
insert into public.nfl_teams(id,name) select x, x from unnest(string_to_array('ARI,ATL,BAL,BUF,CAR,CHI,CIN,CLE,DAL,DEN,DET,GB,HOU,IND,JAX,KC,LAC,LAR,LV,MIA,MIN,NE,NO,NYG,NYJ,PHI,PIT,SEA,SF,TB,TEN,WAS',',')) x;

create function pg_temp.be(p text) returns void language sql as $$
  select set_config('request.jwt.claims', case when p is null then '' else json_build_object('sub', '00000000-0000-0000-0000-00000000000'||p, 'role','authenticated')::text end, false) $$;
create function pg_temp.fails(q text, needle text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if position(needle in sqlerrm) = 0 then raise exception 'Se esperaba «%» y salió «%»', needle, sqlerrm; end if; return; end;
  raise exception 'Tenía que fallar: %', q;
end $$;
create function pg_temp.eq(got anyelement, want anyelement, what text) returns void language plpgsql as $$
begin if got is distinct from want then raise exception '%: salió % y se esperaba %', what, got, want; end if; end $$;
create temp table seeds as select conf, seed, team_id, '10-7' record from (values
 ('AFC',1,'BUF'),('AFC',2,'DEN'),('AFC',3,'JAX'),('AFC',4,'CIN'),('AFC',5,'KC'),('AFC',6,'PIT'),('AFC',7,'NE'),
 ('NFC',1,'SF'),('NFC',2,'CHI'),('NFC',3,'NYG'),('NFC',4,'CAR'),('NFC',5,'DET'),('NFC',6,'MIN'),('NFC',7,'SEA')) v(conf,seed,team_id);
grant select on seeds to authenticated, anon;

-- Nada abierto: nulo, y solo el admin puede abrir, después del último partido de la semana 18.
select pg_temp.eq(public.cam_playoffs_state(2026) is null, true, 'sin cuadro');
select pg_temp.be('1');
select pg_temp.fails($$select public.cam_playoffs_admin_table()$$, 'Solo administradores');
select pg_temp.fails($$select public.cam_playoffs_admin_open(2026,(select jsonb_agg(to_jsonb(s)) from seeds s))$$, 'Solo administradores');
select pg_temp.be('a');
select pg_temp.eq((select string_agg(t->>'team_id', ',' order by t->>'conf', (t->>'seed')::int) from jsonb_array_elements(public.cam_playoffs_admin_table()) t where (t->>'seed')::int <= 8),
 'BUF,DEN,JAX,CIN,KC,PIT,NE,CLE,SF,CHI,NYG,CAR,DET,MIN,SEA,WAS', 'tabla de ESPN');
select pg_temp.eq((select (t->>'record')||(t->>'in') from jsonb_array_elements(public.cam_playoffs_admin_table()) t where t->>'team_id'='PIT'), '8-5-1false', 'récord con empate');
insert into public.cam_nfl_games(id,season,week,home_id,away_id,kickoff,status) values ('170000',2026,17,'BUF','MIA',now()-interval '9 days','final');
select pg_temp.fails($$select public.cam_playoffs_admin_open(2026,(select jsonb_agg(to_jsonb(s)) from seeds s))$$, 'todavía no termina');
insert into public.cam_nfl_games(id,season,week,home_id,away_id,kickoff,status) values ('180000',2026,18,'BUF','MIA',now()+interval '1 day','scheduled');
select pg_temp.fails($$select public.cam_playoffs_admin_open(2026,(select jsonb_agg(to_jsonb(s)) from seeds s))$$, 'todavía no termina');
update public.cam_nfl_games set kickoff=now()-interval '2 hours' where id='180000';
select pg_temp.fails($$select public.cam_playoffs_admin_open(2026,(select jsonb_agg(to_jsonb(s)) from seeds s where team_id<>'SEA'))$$, 'los 14');
select pg_temp.fails($$select public.cam_playoffs_admin_open(2026,(select jsonb_agg(jsonb_build_object('conf',conf,'seed',seed,'team_id',case when team_id='SEA' then 'SF' else team_id end)) from seeds))$$, 'repetidos');
select pg_temp.fails($$select public.cam_playoffs_admin_open(2026,(select jsonb_agg(jsonb_build_object('conf',conf,'seed',seed,'team_id',case team_id when 'SEA' then 'NE' when 'NE' then 'SEA' else team_id end)) from seeds))$$, 'conferencia equivocada');
select public.cam_playoffs_admin_open(2026,(select jsonb_agg(to_jsonb(s)) from seeds s)) as pid \gset
-- Sin horarios: el sábado que sigue, a la 1 p. m. de Nueva York.
select pg_temp.eq(to_char(provisional_close at time zone 'America/New_York','Dy HH24:MI'), 'Sat 13:00', 'cierre provisional') from public.cam_playoffs;
select pg_temp.eq(provisional_close > now() and provisional_close <= now() + interval '8 days', true, 'cierre provisional cercano') from public.cam_playoffs;
-- Se puede rehacer mientras nadie haya guardado.
select pg_temp.eq(public.cam_playoffs_admin_open(2026,(select jsonb_agg(to_jsonb(s)) from seeds s)), :pid::bigint, 'rehacer');
-- ESPN publica la Wild Card: el cierre pasa a ser su primer partido.
insert into public.cam_nfl_games(id,season,week,home_id,away_id,kickoff) values
 ('190001',2026,19,'DEN','NE',now()+interval '5 days'),('190002',2026,19,'JAX','PIT',now()+interval '4 days'),('190003',2026,19,'CIN','KC',now()+interval '5 days'),
 ('190004',2026,19,'CHI','SEA',now()+interval '5 days'),('190005',2026,19,'NYG','MIN',now()+interval '6 days'),('190006',2026,19,'CAR','DET',now()+interval '6 days');
select pg_temp.eq((public.cam_playoffs_state(2026)#>>'{playoffs,closes_at}')::timestamptz, (select kickoff from public.cam_nfl_games where id='190002'), 'cierre real');
select pg_temp.eq(public.cam_playoffs_state(2026)#>>'{playoffs,open}', 'true', 'abierto');

-- Guardar. Visitante y anónimo, no.
select pg_temp.be(null); set role anon;
select pg_temp.fails(format('select public.cam_playoffs_save(%s,''{}'')', :pid), 'permission denied');
select pg_temp.eq(jsonb_array_length(public.cam_playoffs_state(2026)->'mine'), 0, 'visitante sin elecciones');
select pg_temp.fails('select * from public.cam_playoffs_picks', 'permission denied');
reset role; select pg_temp.be('1'); set role authenticated;
-- Ana: a medias, y luego entero. Gana el 7.º de la AFC: el 1.º juega contra él.
select pg_temp.eq(public.cam_playoffs_save(:pid,'{"wc":["NE",null,null,null,null,null],"div":[null,null,null,null],"conf":[null,null],"sb":null}'), 1, 'a medias');
select pg_temp.fails(format('select public.cam_playoffs_save(%s,%L)', :pid, '{"wc":["NE",null,null,null,null,null],"div":["BUF",null,null,null],"conf":[null,null],"sb":null}'), 'Primero elige la Wild Card');
select pg_temp.fails(format('select public.cam_playoffs_save(%s,%L)', :pid, '{"wc":["KC",null,null,null,null,null],"div":[null,null,null,null],"conf":[null,null],"sb":null}'), 'Wild Card');
select pg_temp.fails(format('select public.cam_playoffs_save(%s,%L)', :pid, '{"wc":["SF",null,null,null,null,null],"div":[null,null,null,null],"conf":[null,null],"sb":null}'), 'Wild Card');
select pg_temp.fails(format('select public.cam_playoffs_save(%s,%L)', :pid, '{"wc":["NE","JAX","KC",null,null,null],"div":["KC",null,null,null],"conf":[null,null],"sb":null}'), 'Divisional');
select pg_temp.fails(format('select public.cam_playoffs_save(%s,%L)', :pid, '{"wc":["NE","JAX","KC",null,null,null],"div":["BUF","KC",null,null],"conf":["NE",null],"sb":null}'), 'final de conferencia');
select pg_temp.fails(format('select public.cam_playoffs_save(%s,%L)', :pid, '{"wc":["NE","JAX","KC",null,null,null],"div":["BUF","KC",null,null],"conf":["BUF",null],"sb":"BUF"}'), 'Super Bowl');
select pg_temp.fails(format('select public.cam_playoffs_save(%s,%L)', :pid, '{"wc":[],"div":[],"conf":[],"sb":null}'), 'Cuadro inválido');
select pg_temp.fails(format('select public.cam_playoffs_save(%s,%L)', :pid, '[]'), 'Cuadro inválido');
select pg_temp.eq(public.cam_playoffs_save(:pid,'{"wc":["NE","JAX","KC","CHI","NYG","DET"],"div":["BUF","KC","SF","CHI"],"conf":["BUF","SF"],"sb":"SF"}'), 13, 'Ana entero');
-- Beto: cinco elecciones más prudentes, sin campeón.
reset role; select pg_temp.be('2'); set role authenticated;
select pg_temp.eq(public.cam_playoffs_save(:pid,'{"wc":["DEN","JAX","KC","SEA","NYG","DET"],"div":["BUF","DEN","SF",null],"conf":["BUF",null],"sb":null}'), 10, 'Beto');
reset role; select pg_temp.be('a');
select pg_temp.fails($$select public.cam_playoffs_admin_open(2026,(select jsonb_agg(to_jsonb(s)) from seeds s))$$, 'Ya hay cuadros guardados');
select pg_temp.fails(format('select public.cam_playoffs_admin_result(%s,''wc'',''NE'',''DEN'')', :pid), 'todavía no empieza');
select pg_temp.eq((public.cam_playoffs_state(2026)->>'players')::int, 2, 'jugadores');
-- Antes del cierre nadie ve lo de los demás.
select pg_temp.eq((select count(*) from public.cam_playoffs_leaderboard(:pid))::int, 0, 'clasificación cerrada hasta el primer partido');

-- Empieza la Wild Card.
update public.cam_nfl_games set kickoff=now()-interval '4 hours' where id='190002';
select pg_temp.be('1');
select pg_temp.fails(format('select public.cam_playoffs_save(%s,%L)', :pid, '{"wc":["DEN",null,null,null,null,null],"div":[null,null,null,null],"conf":[null,null],"sb":null}'), 'ya está cerrado');
select pg_temp.eq((select count(*) from public.cam_playoffs_leaderboard(:pid))::int, 2, 'clasificación abierta');
update public.cam_nfl_games set kickoff=now()-interval '3 hours',status='final',home_score=20,away_score=10,winner_id=home_id where id in ('190002','190005');
update public.cam_nfl_games set kickoff=now()-interval '3 hours',status='final',home_score=10,away_score=20,winner_id=away_id where id in ('190001','190004','190006');
-- NE, JAX, NYG, DET y SEA pasan; DEN y CHI, fuera. Falta CIN–KC.
select pg_temp.eq((select points||'/'||hits||'/'||alive from public.cam_playoffs_leaderboard(:pid) where username='ana'), '8/4/36', 'Ana: NE JAX NYG DET; CHI fuera en las dos rondas');
select pg_temp.eq((select points||'/'||hits||'/'||alive from public.cam_playoffs_leaderboard(:pid) where username='beto'), '8/4/16', 'Beto: JAX SEA NYG DET; DEN fuera en las dos');
select pg_temp.eq((select string_agg(m->>'team_id', ',' order by m->>'stage') from jsonb_array_elements(public.cam_playoffs_state(2026)->'mine') m where m->>'won'='false'), 'CHI,CHI', 'fallos de Ana');
-- ESPN no trae CIN–KC: lo pone el admin; si luego llega, manda ESPN.
select pg_temp.fails(format('select public.cam_playoffs_admin_result(%s,''wc'',''KC'',''CIN'')', :pid), 'Solo administradores');
select pg_temp.be('a');
select pg_temp.fails(format('select public.cam_playoffs_admin_result(%s,''wc'',''DEN'',''NE'')', :pid), 'ya tiene su resultado');
select pg_temp.fails(format('select public.cam_playoffs_admin_result(%s,''div'',''BUF'',''DEN'')', :pid), 'eliminado');
select pg_temp.fails(format('select public.cam_playoffs_admin_result(%s,''wc'',''KC'',''MIA'')', :pid), 'Equipos inválidos');
select public.cam_playoffs_admin_result(:pid,'wc','CIN','KC'); select public.cam_playoffs_admin_result(:pid,'wc','KC','CIN');
select pg_temp.eq((select points||'/'||alive from public.cam_playoffs_leaderboard(:pid) where username='ana'), '10/34', 'KC a mano');
select public.cam_playoffs_admin_result(:pid,'wc',null,'CIN');
select pg_temp.eq((select points from public.cam_playoffs_leaderboard(:pid) where username='ana'), 8::bigint, 'quitar lo puesto a mano');
select public.cam_playoffs_admin_result(:pid,'wc','CIN','KC');
update public.cam_nfl_games set kickoff=now()-interval '3 hours',status='final',home_score=10,away_score=20,winner_id='KC' where id='190003';
select pg_temp.eq((select points from public.cam_playoffs_leaderboard(:pid) where username='ana'), 10::bigint, 'manda ESPN');
select pg_temp.eq(jsonb_array_length(public.cam_playoffs_state(2026)->'results'), 6, 'seis resultados, sin repetir');
-- El resto, hasta el campeón: BUF–NE, JAX–KC · SF–SEA (el 7.º), NYG–DET · BUF–KC, SF–DET · SF–BUF.
insert into public.cam_nfl_games(id,season,week,home_id,away_id,kickoff,status,home_score,away_score,winner_id) values
 ('200001',2026,20,'BUF','NE',now()-interval '100 min','final',30,10,'BUF'),('200002',2026,20,'JAX','KC',now()-interval '100 min','final',13,20,'KC'),
 ('200003',2026,20,'SF','SEA',now()-interval '100 min','final',21,20,'SF'),('200004',2026,20,'NYG','DET',now()-interval '100 min','final',3,20,'DET'),
 ('210001',2026,21,'BUF','KC',now()-interval '60 min','final',30,10,'BUF'),('210002',2026,21,'SF','DET',now()-interval '60 min','final',30,10,'SF'),
 ('220001',2026,22,'BUF','SF',now()-interval '20 min','final',17,24,'SF');
select pg_temp.eq((select string_agg(username||points||'/'||hits||'/'||alive||'/'||coalesce(champion_id,'-'),' ' order by rank_position) from public.cam_playoffs_leaderboard(:pid)),
 'ana44/11/0/SF beto24/8/0/-', 'final: Ana 5·2 + 3·4 + 2·6 + 10; Beto 5·2 + 2·4 + 6');
-- La corrección de un marcador se nota sola.
update public.cam_nfl_games set winner_id='BUF' where id='220001';
select pg_temp.eq((select points from public.cam_playoffs_leaderboard(:pid) where username='ana'), 34::bigint, 'corrección');
update public.cam_nfl_games set winner_id='SF' where id='220001';

-- Los puntos, en la quiniela NFL: temporada, histórico, mes y grupos; no en la semana.
select pg_temp.eq((select string_agg(username||points||'/'||hits||'/'||resolved,' ' order by rank_position) from public.cam_nfl_leaderboard('season',2026,null,null)), 'ana44/11/13 beto24/8/10', 'temporada');
select pg_temp.eq((select points from public.cam_nfl_leaderboard('all',2026,null,null) where username='ana'), 44::bigint, 'histórico');
select pg_temp.eq((select sum(points) from public.cam_nfl_leaderboard('month',2026,null,to_char(now() at time zone 'America/New_York','YYYY-MM'))) > 0, true, 'mes');
select pg_temp.eq((select count(*) from public.cam_nfl_leaderboard('week',2026,19,null))::int, 0, 'no en la semana');
select pg_temp.eq((select count(*) from public.cam_nfl_leaderboard('season',2025,null,null))::int, 0, 'no en otra temporada');
select pg_temp.eq((select sum(points) from public.cam_quiniela_score_rows('all') where sport='nfl'), 68::numeric, 'grupos');
select cam_competitive.refresh_month(date_trunc('month',(now()-interval '30 min') at time zone 'America/Toronto')::date);
select pg_temp.eq((select count(*) from public.cam_league_standings where points > 0)::int, 2, 'Liga CAM');
-- Avisos y portada.
select pg_temp.eq((select revision > 1 from public.cam_live_revisions where channel='scores'), true, 'avisa a las pestañas');
select consulta q from cam_rapida.lecturas where nombre='playoffs' \gset
select pg_temp.be(null); set role anon;
create temp table portada(clave text, cuerpo text); insert into portada :q;
select pg_temp.eq((select clave from portada), 'RPC cam_playoffs_state {"p_season":2026}', 'clave de la portada');
select pg_temp.eq((select cuerpo::jsonb->'mine' from portada), '[]'::jsonb, 'la portada no lleva elecciones');
reset role;
-- Repetible: aplicarla otra vez no duplica nada.
\i supabase/migrations/20261224210000_cam_playoffs.sql
select pg_temp.eq((select points from public.cam_nfl_leaderboard('season',2026,null,null) where username='ana'), 44::bigint, 'repetible');
