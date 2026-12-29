-- El top 10 de la gente, de principio a fin: guardar, el grupo sin poder copiar, el cierre y la suma.
\set ON_ERROR_STOP 1
insert into auth.users(id, raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, json_build_object('username', u)::jsonb
  from (values ('a','admin'),('1','ana'),('2','beto'),('3','caro'),('4','fuera')) v(n,u);
insert into public.editors values ('00000000-0000-0000-0000-00000000000a');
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
create function pg_temp.l(ids text) returns jsonb language sql as $$ select jsonb_agg(jsonb_build_object('id', x) order by n) from unnest(string_to_array(ids, ',')) with ordinality t(x, n) $$;
create function pg_temp.member(p jsonb, who text) returns jsonb language sql as $$ select m from jsonb_array_elements(p->'members') m where m->>'username' = who $$;
-- Las fechas de verdad pasan: la prueba abre el evento hoy y lo cierra dentro de una semana.
update public.cam_top10_events set opens_at = now() - interval '1 day', closes_at = now() + interval '7 days';

-- La portada pide exactamente lo mismo que un visitante sin cuenta.
create function pg_temp.portada() returns table(clave text, cuerpo text) language plpgsql as $$ begin return query execute (select consulta from cam_rapida.lecturas where nombre = 'top10'); end $$;
select pg_temp.eq((select clave from pg_temp.portada()), 'RPC cam_top10_state {}', 'nombre en la portada');
select pg_temp.eq((select cuerpo::jsonb ? 'event' and not cuerpo::jsonb ? 'mine' and not cuerpo::jsonb ? 'total' from pg_temp.portada()), true, 'visitante, abierto');

-- Permisos: las tablas y las piezas internas no se tocan desde fuera; sin cuenta no se guarda.
set role anon;
select pg_temp.eq(public.cam_top10_state()->'event'->>'id', 'jugadores-2026', 'sin cuenta se ve el evento');
select pg_temp.fails($$select public.cam_top10_save('[]')$$, 'permission denied');
select pg_temp.fails($$select public.cam_top10_party(gen_random_uuid())$$, 'permission denied');
reset role; set role authenticated;
select pg_temp.fails($$select * from public.cam_top10_lists$$, 'permission denied');
select pg_temp.fails($$insert into public.cam_top10_lists values ('jugadores-2026','00000000-0000-0000-0000-000000000001','[]')$$, 'permission denied');
select pg_temp.fails($$select public.cam_top10_total('jugadores-2026')$$, 'permission denied');
select pg_temp.fails($$select public.cam_top10_admins(now())$$, 'permission denied');
select pg_temp.fails($$select public.cam_top10_save('[]')$$, 'Inicia sesión');

-- Guardar: diez, distintos y con nombre.
select pg_temp.be('1');
select pg_temp.eq(jsonb_typeof(public.cam_top10_state()->'mine'), 'null', 'todavía sin lista');
select pg_temp.fails($$select public.cam_top10_save(pg_temp.l('a,b,c'))$$, 'diez');
select pg_temp.fails($$select public.cam_top10_save(null)$$, 'diez');
select pg_temp.fails($$select public.cam_top10_save('{"a":1}')$$, 'diez');
select pg_temp.fails($$select public.cam_top10_save(pg_temp.l('p1,p2,p3,p4,p5,p6,p7,p8,p9,p1'))$$, 'repetido');
select pg_temp.fails($$select public.cam_top10_save(pg_temp.l('p1,p2,p3,p4,p5,p6,p7,p8,p9,<b>'))$$, 'sin nombre');
select pg_temp.fails($$select public.cam_top10_save(jsonb_set(pg_temp.l('p1,p2,p3,p4,p5,p6,p7,p8,p9,p10'), '{3}', 'null'))$$, 'sin nombre');
select pg_temp.fails($$select public.cam_top10_save(pg_temp.l('p1,p2,p3,p4,p5,p6,p7,p8,p9,otro-x'))$$, 'no es válido');
select pg_temp.eq(public.cam_top10_save(jsonb_set(pg_temp.l('p1,p2,p3,p4,p5,p6,p7,p8,p9,x'), '{9}', '{"id":"otro-neymar","name":"  Neymar\n","club":"Santos","sobra":1}'))->9,
  '{"id":"otro-neymar","name":"Neymar"}'::jsonb, 'añadido a mano, limpio');
select pg_temp.eq(jsonb_array_length(public.cam_top10_state()->'mine'), 10, 'mi lista vuelve');
select pg_temp.eq(public.cam_top10_state()->'groups', '[]'::jsonb, 'sin grupos');

-- El grupo: se ve quién ya armó la suya; qué puso, solo cuando tú guardas la tuya.
create temp table g as select (public.cam_party_create('Los del domingo','quiniela','all')->>'id')::uuid id;
select pg_temp.eq(public.cam_top10_state()->'groups'->0->>'done', '1', 'uno de uno');
reset role; insert into public.cam_party_members(party_id, user_id) select id, ('00000000-0000-0000-0000-00000000000'||n)::uuid from g, unnest(array['2','3']) n; grant select on g to authenticated; set role authenticated;
select pg_temp.be('2');
select pg_temp.eq((public.cam_top10_state()->'groups'->0) - 'id', '{"name":"Los del domingo","members":3,"done":1}'::jsonb, 'cuántos van');
select pg_temp.eq((public.cam_top10_party((select id from g))->>'see')::boolean, false, 'aún no ve');
select pg_temp.eq(pg_temp.member(public.cam_top10_party((select id from g)), 'ana')->'lista', 'null'::jsonb, 'la de Ana, tapada');
select pg_temp.eq((pg_temp.member(public.cam_top10_party((select id from g)), 'ana')->>'done')::boolean, true, 'pero ya la hizo');
select public.cam_top10_save(pg_temp.l('p2,p1,p3,p4,p5,p6,p7,p8,p9,p10'));
select pg_temp.eq(jsonb_array_length(pg_temp.member(public.cam_top10_party((select id from g)), 'ana')->'lista'), 10, 'con la suya, ya la ve');
select pg_temp.eq((pg_temp.member(public.cam_top10_party((select id from g)), 'caro')->>'done')::boolean, false, 'Caro falta');
select pg_temp.eq(public.cam_top10_party((select id from g))->'members'->2->>'username', 'caro', 'los que faltan, al final');
-- Quien no es del grupo no entra, tampoco un administrador de la web.
select pg_temp.be('4'); select pg_temp.fails($$select public.cam_top10_party((select id from g))$$, 'Solo los miembros');
select pg_temp.be('a'); select pg_temp.fails($$select public.cam_top10_party((select id from g))$$, 'Solo los miembros');
-- El admin que ya empezó la suya en la Redacción la encuentra; los demás no ven nada de eso.
reset role; insert into cam_redaccion.top10(user_id, lista, updated_by) values ('00000000-0000-0000-0000-00000000000a', '[{"id":"p1"},null,null,null,null,null,null,null,null,null]', '00000000-0000-0000-0000-00000000000a'); set role authenticated;
select pg_temp.eq(public.cam_top10_state()->'draft'->0->>'id', 'p1', 'borrador del admin');
select pg_temp.be('4'); select pg_temp.eq(jsonb_typeof(public.cam_top10_state()->'draft'), 'null', 'nadie más lo ve');

-- El cierre: no se guarda más, sale la suma de todos (desde tres listas) y la de los admins si está publicada.
reset role; update public.cam_top10_events set closes_at = now() - interval '1 minute'; set role authenticated;
select pg_temp.fails($$select public.cam_top10_save(pg_temp.l('p1,p2,p3,p4,p5,p6,p7,p8,p9,p10'))$$, 'cerrado');
select pg_temp.eq(jsonb_typeof(public.cam_top10_state()->'total'), 'null', 'con dos listas no hay «todos»');
select pg_temp.be('3'); select pg_temp.eq((public.cam_top10_party((select id from g))->>'see')::boolean, true, 'cerrado, se ven aunque no hiciera la suya');
reset role; insert into public.cam_top10_lists(event_id, user_id, lista) values ('jugadores-2026','00000000-0000-0000-0000-000000000003', pg_temp.l('p1,p2,p4,p3,p5,p6,p7,p8,p9,p10'));
insert into cam_redaccion.publicaciones(package, article_id, undone_at) values
 ('{"slides":[{"frase":"no"}]}', gen_random_uuid(), null),
 ('{"slides":{"tipo":"top_jugadores","suma":[{"puesto":1,"id":"deshecha","nombre":"No","puntos":30,"votos":[10]}]}}', gen_random_uuid(), now());
set role anon; select pg_temp.be(null);
select pg_temp.eq((select string_agg((t->>'id')||':'||(t->>'points'), ' ') from jsonb_array_elements(public.cam_top10_state()->'total') t), 'p1:29 p2:28 p3:23 p4:22 p5:18 p6:15 p7:12 p8:9 p9:6 p10:2', 'la suma de todos, sin los añadidos a mano');
select pg_temp.eq(jsonb_typeof(public.cam_top10_state()->'admins'), 'null', 'la de los admins, sin publicar o deshecha, no sale');
reset role; insert into cam_redaccion.publicaciones(package, article_id) values ('{"slides":{"tipo":"top_jugadores","suma":[{"puesto":1,"id":"p1","nombre":"Uno","puntos":30,"votos":[10,10,10]},{"puesto":2,"id":"p2","nombre":"Dos","puntos":27,"votos":[9,9,9]}]}}', '00000000-0000-0000-0000-0000000000ff'); set role anon;
select pg_temp.eq(public.cam_top10_state()->'admins'->'list'->1, '{"id":"p2","name":"Dos","points":27}'::jsonb, 'la de los admins, publicada');
reset role; update public.cam_top10_events set opens_at = now() - interval '30 days', closes_at = now() - interval '8 days'; set role anon;
select pg_temp.eq(public.cam_top10_state() is null, true, 'a los siete días se va solo');
reset role;
-- Al borrar una cuenta se va su lista; al borrar un grupo, no.
delete from public.cam_parties; select pg_temp.eq((select count(*)::int from public.cam_top10_lists), 3, 'el grupo no arrastra listas');
delete from auth.users where id = '00000000-0000-0000-0000-000000000001'; select pg_temp.eq((select count(*)::int from public.cam_top10_lists), 2, 'la cuenta sí');
