-- Takes de grupo · permisos y reglas (23 dic 2026). Solo los miembros leen,
-- votan y comentan; ni un administrador de la web que no sea miembro los lee;
-- nadie escribe directo en las tablas; los avisos llegan a quien toca y se van
-- con lo que se borra.
--
-- Todo va dentro de una transacción que se deshace (ROLLBACK): vale en local
-- (tests/parties-sql.sh) y contra la base real después de aplicar la migración:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/party-takes.sql
\set ON_ERROR_STOP 1
begin;

insert into auth.users(id, raw_user_meta_data) values
  ('7b000000-0000-4000-8000-000000000001', '{"username":"tk_ana"}'),
  ('7b000000-0000-4000-8000-000000000002', '{"username":"tk_beto"}'),
  ('7b000000-0000-4000-8000-000000000003', '{"username":"tk_carla"}'),
  ('7b000000-0000-4000-8000-000000000004', '{"username":"tk_admin"}'),
  ('7b000000-0000-4000-8000-000000000005', '{"username":"tk_fuera"}');
insert into public.editors(user_id) values ('7b000000-0000-4000-8000-000000000004');

create function pg_temp.as_user(p text) returns void language sql as $$
  select set_config('request.jwt.claims', case when p = '' then '{"role":"anon"}'
    else json_build_object('sub', '7b000000-0000-4000-8000-00000000000' || p, 'role', 'authenticated')::text end, true);
$$;
grant execute on function pg_temp.as_user(text) to anon, authenticated;
-- Espera que una orden falle (y dice cuál si no falla).
create function pg_temp.must_fail(p_sql text, p_why text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    return;
  end;
  raise exception 'FALLO: %', p_why;
end $$;
grant execute on function pg_temp.must_fail(text, text) to anon, authenticated;

-- Ana crea un grupo de Quiniela (los Takes valen en cualquier grupo); entran Beto y Carla.
set local role authenticated;
select pg_temp.as_user('1');
select set_config('test.p', public.cam_party_create('Los Compas 🏈', 'quiniela', 'all')->>'id', true);
select set_config('test.code', (select code from public.cam_parties where id = current_setting('test.p')::uuid), true);
select pg_temp.as_user('2'); select public.cam_party_join(current_setting('test.code'));
select pg_temp.as_user('3'); select public.cam_party_join(current_setting('test.code'));

-- Ana publica: texto limpio, sin caracteres invisibles, con sus saltos de línea.
select pg_temp.as_user('1');
select set_config('test.t', public.cam_party_take_post(current_setting('test.p')::uuid,
  E'  Buffalo   gana el\u202E Super Bowl 👨‍👩‍👧 ', E'Por la defensa.\r\n\r\n\r\n\r\nY por Allen.  ')->>'id', true);
do $$
declare v jsonb := public.cam_party_takes(current_setting('test.p')::uuid);
begin
  if v->'items'->0->>'title' <> 'Buffalo gana el Super Bowl 👨‍👩‍👧' then raise exception 'FALLO: título sin limpiar %', v->'items'->0->>'title'; end if;
  if v->'items'->0->>'body' <> E'Por la defensa.\n\nY por Allen.' then raise exception 'FALLO: texto sin limpiar %', v->'items'->0->>'body'; end if;
  if not (v->'items'->0->>'is_mine')::boolean or (v->>'more')::boolean then raise exception 'FALLO: %', v; end if;
  if (public.cam_party_ranking(current_setting('test.p')::uuid)->'party'->>'takes_count')::int <> 1 then raise exception 'FALLO: takes_count'; end if;
end $$;
select pg_temp.must_fail(format('select public.cam_party_take_vote(%L, 1)', current_setting('test.t')), 'vota su propio Take');
select pg_temp.must_fail(format('select public.cam_party_take_post(%L, ''abc'')', current_setting('test.p')), 'publica un Take de 3 letras');
select pg_temp.must_fail(format('select public.cam_party_take_post(%L, repeat(''a'', 161))', current_setting('test.p')), 'publica un título de 161');

-- Beto: aviso del Take, vota, cambia y retira el voto; comenta.
select pg_temp.as_user('2');
do $$
declare t uuid := current_setting('test.t')::uuid; v jsonb;
begin
  if (select count(*) from public.ae_notifications where event_key = 'group_take' and target_id = t) <> 1 then raise exception 'FALLO: Beto no recibió el aviso del Take'; end if;
  v := public.cam_party_take_vote(t, 1);  if (v->>'up')::int <> 1 or (v->>'my_vote')::int <> 1 then raise exception 'FALLO: voto %', v; end if;
  v := public.cam_party_take_vote(t, -1); if (v->>'up')::int <> 0 or (v->>'down')::int <> 1 then raise exception 'FALLO: cambio de voto %', v; end if;
  v := public.cam_party_take_vote(t, -1); if (v->>'down')::int <> 0 or (v->>'my_vote')::int <> 0 then raise exception 'FALLO: retirar voto %', v; end if;
  perform public.cam_party_take_vote(t, -1);
end $$;
select set_config('test.r', public.cam_party_take_reply(current_setting('test.t')::uuid, '  Ni de broma 😂 ')::text, true);
select pg_temp.must_fail(format('select public.cam_party_take_reply(%L, ''   '')', current_setting('test.t')), 'comenta en blanco');
select pg_temp.must_fail(format('select public.cam_party_take_reply(%L, repeat(''a'', 901))', current_setting('test.t')), 'comenta 901 letras');
select pg_temp.must_fail(format('select public.cam_party_take_remove(%L)', current_setting('test.t')), 'un miembro borra el Take de otra');

-- Carla comenta: avisa a Ana (autora) y a Beto (ya comentó), no a sí misma.
select pg_temp.as_user('3');
select public.cam_party_take_reply(current_setting('test.t')::uuid, 'Yo sí lo veo.');
select pg_temp.must_fail(format('select public.cam_party_take_reply_remove(%L)', current_setting('test.r')), 'borra el comentario de otro');
do $$
declare v jsonb := public.cam_party_take(current_setting('test.t')::uuid);
begin
  if jsonb_array_length(v->'replies') <> 2 or v->'replies'->0->>'body' <> 'Ni de broma 😂' or v->'replies'->0->>'username' <> 'tk_beto'
     or (v->'replies'->0->>'side')::int <> -1 or v->'replies'->1->'side' <> 'null'::jsonb then raise exception 'FALLO: conversación %', v; end if;
  if v->'take'->'last_reply'->>'body' <> 'Yo sí lo veo.' then raise exception 'FALLO: último comentario %', v; end if;
  -- El texto de cada respuesta, como lo leen las notificaciones.
  if (select count(*) from public.cam_party_take_replies) <> 2 then raise exception 'FALLO: un miembro no lee los comentarios'; end if;
  if exists (select 1 from public.ae_notifications where event_key = 'group_reply' and source_id <> current_setting('test.r')::uuid) then raise exception 'FALLO: Carla se avisa a sí misma'; end if;
end $$;
select pg_temp.as_user('1');
do $$ begin if (select count(*) from public.ae_notifications where event_key = 'group_reply') <> 2 then raise exception 'FALLO: la autora no recibió los dos avisos'; end if; end $$;
select pg_temp.as_user('2');
do $$ begin if (select count(*) from public.ae_notifications where event_key = 'group_reply') <> 1 then raise exception 'FALLO: quien comentó no recibió el aviso'; end if; end $$;

-- Nadie escribe ni lee directo las tablas de Takes y votos.
select pg_temp.must_fail('select * from public.cam_party_takes', 'lee cam_party_takes directo');
select pg_temp.must_fail('select * from public.cam_party_take_votes', 'lee los votos directo');
select pg_temp.must_fail(format('insert into public.cam_party_takes(party_id,user_id,title) values (%L,auth.uid(),''Entrada directa'')', current_setting('test.p')), 'escribe directo un Take');
select pg_temp.must_fail(format('insert into public.cam_party_take_replies(take_id,user_id,body) values (%L,auth.uid(),''directo'')', current_setting('test.t')), 'escribe directo un comentario');
select pg_temp.must_fail(format('delete from public.cam_party_take_replies where take_id = %L', current_setting('test.t')), 'borra directo');
select pg_temp.must_fail(format('select public.cam_party_take_json(%L)', current_setting('test.t')), 'llama a la función interna');

-- Fuera del grupo: ni una persona cualquiera, ni un administrador de la web, ni sin sesión.
do $$
declare w text; q text;
begin
  foreach w in array array['4','5'] loop
    perform pg_temp.as_user(w);
    if (select count(*) from public.cam_party_take_replies) <> 0 then raise exception 'FALLO: % lee comentarios ajenos', w; end if;
    if public.cam_party_take_visible(current_setting('test.t')::uuid) then raise exception 'FALLO: visible para %', w; end if;
    foreach q in array array[
      format('select public.cam_party_takes(%L)', current_setting('test.p')),
      format('select public.cam_party_take(%L)', current_setting('test.t')),
      format('select public.cam_party_take_post(%L, ''Me cuelo en el grupo'')', current_setting('test.p')),
      format('select public.cam_party_take_vote(%L, 1)', current_setting('test.t')),
      format('select public.cam_party_take_reply(%L, ''hola'')', current_setting('test.t')),
      format('select public.cam_party_take_remove(%L)', current_setting('test.t')),
      format('select public.cam_party_take_reply_remove(%L)', current_setting('test.r'))] loop
      perform pg_temp.must_fail(q, w || ' puede: ' || q);
    end loop;
  end loop;
  -- El administrador de la web abre el grupo para moderar, pero no ve cuántos Takes hay.
  perform pg_temp.as_user('4');
  if public.cam_party_ranking(current_setting('test.p')::uuid)->'party'->'takes_count' <> 'null'::jsonb then raise exception 'FALLO: takes_count para quien no es miembro'; end if;
end $$;
reset role;
set local role anon;
select pg_temp.as_user('');
select pg_temp.must_fail(format('select public.cam_party_takes(%L)', current_setting('test.p')), 'sin sesión lee los Takes');
select pg_temp.must_fail(format('select public.cam_party_take(%L)', current_setting('test.t')), 'sin sesión lee un Take');
select pg_temp.must_fail('select * from public.cam_party_take_replies', 'sin sesión lee comentarios');
reset role;

-- Expulsar a Beto: deja de verlo todo; lo que escribió se queda.
set local role authenticated;
select pg_temp.as_user('1');
select public.cam_party_kick(current_setting('test.p')::uuid, '7b000000-0000-4000-8000-000000000002');
do $$ begin if jsonb_array_length(public.cam_party_take(current_setting('test.t')::uuid)->'replies') <> 2 then raise exception 'FALLO: se perdió lo que escribió quien salió'; end if; end $$;
select pg_temp.as_user('2');
select pg_temp.must_fail(format('select public.cam_party_take(%L)', current_setting('test.t')), 'un expulsado sigue leyendo');
select pg_temp.must_fail(format('select public.cam_party_take_reply_remove(%L)', current_setting('test.r')), 'un expulsado borra');
do $$ begin if (select count(*) from public.cam_party_take_replies) <> 0 then raise exception 'FALLO: un expulsado lee los comentarios'; end if; end $$;

-- La creadora borra el comentario de Beto y se va su aviso.
select pg_temp.as_user('1');
select public.cam_party_take_reply_remove(current_setting('test.r')::uuid);
do $$ begin if (select count(*) from public.ae_notifications where event_key = 'group_reply') <> 1 then raise exception 'FALLO: queda el aviso de un comentario borrado'; end if; end $$;

-- Páginas: 15 Takes de Carla, de 12 en 12, sin repetir ni saltar; el tope es 20 al día.
select pg_temp.as_user('3');
do $$
declare i int; a jsonb; b jsonb; p uuid := current_setting('test.p')::uuid; l jsonb;
begin
  for i in 1..15 loop perform public.cam_party_take_post(p, 'Take número ' || i); end loop;
  a := public.cam_party_takes(p); l := a->'items'->11;
  b := public.cam_party_takes(p, (l->>'created_at')::timestamptz, (l->>'id')::uuid);
  if jsonb_array_length(a->'items') <> 12 or not (a->>'more')::boolean or jsonb_array_length(b->'items') <> 4 or (b->>'more')::boolean then
    raise exception 'FALLO: páginas % %', jsonb_array_length(a->'items'), jsonb_array_length(b->'items'); end if;
  if (select count(distinct e->>'id') from jsonb_array_elements((a->'items') || (b->'items')) e) <> 16 then raise exception 'FALLO: páginas repetidas'; end if;
  for i in 16..20 loop perform public.cam_party_take_post(p, 'Take número ' || i); end loop;
  perform pg_temp.must_fail(format('select public.cam_party_take_post(%L, ''Take número 21'')', p), 'publica 21 en un día');
end $$;

-- Borrar el grupo se lleva Takes, comentarios, votos y avisos.
select pg_temp.as_user('1');
select public.cam_party_delete(current_setting('test.p')::uuid);
reset role;
do $$ begin
  if exists (select 1 from public.cam_party_takes) or exists (select 1 from public.cam_party_take_replies)
     or exists (select 1 from public.cam_party_take_votes) or exists (select 1 from public.ae_notifications where target_kind = 'group_take') then
    raise exception 'FALLO: quedan restos del grupo borrado'; end if;
  raise notice 'party-takes: OK';
end $$;
rollback;
