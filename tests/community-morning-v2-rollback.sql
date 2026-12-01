begin;
do $test$ declare a uuid:='36bbfda8-6ec6-46e3-acff-71713103990c'; p uuid; t uuid; article uuid; expected integer:=0; actual integer;
begin
 if (select count(*) from cam_editorial.automatic_activity)<>0 then raise exception 'La prueba requiere cola vacía'; end if;
 update cam_editorial.community_config set enabled=true where id;
 select id into p from public.ae_community_picks where not hidden and outcome='pending' and user_id<>a order by created_at desc limit 1;
 select id into t from public.ae_free_takes where not hidden and user_id<>a order by created_at desc limit 1;
 select id into article from public.articles where is_public order by created_at desc limit 1;
 if p is not null then insert into cam_editorial.automatic_activity(action,target_id,actor_id,value,due_at,expires_at)
 values('pick_vote',p,a,1,now(),now()+interval '5 minutes');expected:=expected+1;end if;
 if t is not null then insert into cam_editorial.automatic_activity(action,target_id,actor_id,value,due_at,expires_at)
 values('take_vote',t,a,-1,now(),now()+interval '5 minutes');expected:=expected+1;end if;
 if article is not null then
 insert into cam_editorial.automatic_activity(action,target_id,actor_id,value,due_at,expires_at)
 values('article_like',article,a,1,now(),now()+interval '5 minutes');
 insert into cam_editorial.automatic_activity(action,target_id,actor_id,body,due_at,expires_at)
 values('article_comment',article,a,'Comentario automático CAM SPORTS: Prueba transaccional que se revierte antes de publicarse.',now(),now()+interval '5 minutes');
 expected:=expected+2;end if;
 perform cam_editorial.dispatch_activity();
 select count(*) into actual from cam_editorial.automatic_activity where status in ('done','skipped');
 if actual<>expected then raise exception 'Falló prueba: %',(select jsonb_agg(jsonb_build_object('action',action,'status',status,'error',last_error)) from cam_editorial.automatic_activity);end if;
 if (select count(*) from public.cam_automatic_activity())<1 then raise exception 'Falta divulgación pública';end if;
 perform cam_editorial.dispatch_activity();
 if (select max(attempts) from cam_editorial.automatic_activity)>1 then raise exception 'Repetición no idempotente';end if;
end $test$;
rollback;
select 'actions_and_idempotency_passed' validation,(select enabled from cam_editorial.community_config where id) enabled,
(select count(*) from cam_editorial.automatic_activity) persisted_test_actions;