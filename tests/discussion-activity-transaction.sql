-- Transactional integration test; all writes roll back.
begin;

-- Private routines: only the existing privileged editorial worker may call them.
alter table cam_editorial.automatic_activity drop constraint automatic_activity_action_check;
alter table cam_editorial.automatic_activity add constraint automatic_activity_action_check
 check(action in ('take_vote','pick_vote','article_like','article_comment','take_comment','pick_comment','article_comment_like','take_comment_like','pick_comment_like'));

create or replace function cam_editorial.enqueue_discussion_comments(p_kind text,p_target uuid,p_comments jsonb)
returns integer language plpgsql set search_path='' as $$
declare owner_id uuid; actor uuid; item jsonb; n integer:=0; present integer; wanted integer; deadline timestamptz;
begin
 if not exists(select 1 from cam_editorial.community_config where id and enabled) then raise exception 'Actividad no habilitada'; end if;

 if p_kind is null or p_kind not in ('take','pick') then raise exception 'Tipo inválido'; end if;
 if jsonb_typeof(p_comments) is distinct from 'array' then raise exception 'Se requieren 2 a 3 comentarios'; end if;
 if jsonb_array_length(p_comments) not between 2 and 3 then raise exception 'Se requieren 2 a 3 comentarios'; end if;
 if p_kind='take' then
  select user_id into owner_id from public.ae_free_takes where id=p_target and not hidden and created_at>now()-interval '24 hours';
  select count(*) into present from public.ae_take_replies where take_id=p_target and not hidden;
 else
  select user_id into owner_id from public.ae_community_picks where id=p_target and not hidden and moderation_status='approved' and created_at>now()-interval '24 hours';
  select count(*) into present from public.ae_pick_comments where pick_id=p_target and not hidden;
 end if;
 if owner_id is null then raise exception 'Publicación no elegible'; end if;
 perform pg_advisory_xact_lock(hashtext('CAM discussion:'||p_kind||':'||p_target::text));
 if exists(select 1 from cam_editorial.automatic_activity where action=p_kind||'_comment' and target_id=p_target) then return 0; end if;
 wanted:=greatest(0,jsonb_array_length(p_comments)-present);
 deadline:=((now() at time zone 'America/Toronto')::date::timestamp at time zone 'America/Toronto')+interval '36 hours';
 for item in select * from jsonb_array_elements(p_comments) limit wanted loop
  if jsonb_typeof(item) is distinct from 'string' or length(trim(item#>>'{}')) not between 30 and 900 then raise exception 'Comentario inválido'; end if;
  select e.user_id into actor from cam_editorial.authors e
   join public.ae_auth_accounts a on a.user_id=e.user_id and a.username=e.username
   join auth.users u on u.id=e.user_id and u.raw_user_meta_data->>'qa_demo'='true'
   where e.user_id<>owner_id
    and not exists(select 1 from public.ae_take_replies r where p_kind='take' and r.take_id=p_target and r.user_id=e.user_id)
    and not exists(select 1 from public.ae_pick_comments c where p_kind='pick' and c.pick_id=p_target and c.user_id=e.user_id)
   order by md5(e.user_id::text||':'||p_target::text) offset n limit 1;
  if actor is null then raise exception 'Faltan autores autorizados'; end if;
  insert into cam_editorial.automatic_activity(action,target_id,actor_id,body,due_at,expires_at)
   values(p_kind||'_comment',p_target,actor,trim(item#>>'{}'),least(now()+make_interval(mins=>n*6),deadline-interval '1 minute'),deadline)
   on conflict do nothing;
  n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function cam_editorial.enqueue_discussion_comments(text,uuid,jsonb) from public,anon,authenticated;

create or replace function cam_editorial.enqueue_comment_likes(p_kind text,p_comment uuid)
returns integer language plpgsql set search_path='' as $$
declare owner_id uuid; actor record; total integer; existing_count integer; planned integer; n integer:=0; deadline timestamptz;
begin
 if not exists(select 1 from cam_editorial.community_config where id and enabled) then return 0; end if;

 if p_kind='article' then
  select c.user_id into owner_id from public.comments c join public.articles a on a.id::text=c.article_id where c.id=p_comment and a.is_public and c.created_at>now()-interval '24 hours';
  select count(*) into existing_count from public.comment_votes where comment_id=p_comment and value=1;
 elsif p_kind='take' then
  select r.user_id into owner_id from public.ae_take_replies r join public.ae_free_takes t on t.id=r.take_id where r.id=p_comment and not r.hidden and not t.hidden and r.created_at>now()-interval '24 hours';
  select count(*) into existing_count from public.ae_take_reply_votes where reply_id=p_comment and value=1;
 elsif p_kind='pick' then
  select c.user_id into owner_id from public.ae_pick_comments c join public.ae_community_picks p on p.id=c.pick_id where c.id=p_comment and not c.hidden and not p.hidden and p.moderation_status='approved' and c.created_at>now()-interval '24 hours';
  select count(*) into existing_count from public.ae_pick_comment_votes where comment_id=p_comment and value=1;
 else raise exception 'Tipo inválido'; end if;
 if owner_id is null then return 0; end if;
 perform pg_advisory_xact_lock(hashtext('CAM comment likes:'||p_comment::text));
 total:=1+(('x'||substr(md5(p_comment::text),1,4))::bit(16)::int%5);
 select count(*) into planned from cam_editorial.automatic_activity where action=p_kind||'_comment_like' and target_id=p_comment;
 if planned>0 then return 0; end if;
 deadline:=((now() at time zone 'America/Toronto')::date::timestamp at time zone 'America/Toronto')+interval '36 hours';
 for actor in select e.user_id from cam_editorial.authors e
  join public.ae_auth_accounts a on a.user_id=e.user_id and a.username=e.username
  join auth.users u on u.id=e.user_id and u.raw_user_meta_data->>'qa_demo'='true'
  where e.user_id<>owner_id
   and not exists(select 1 from public.comment_votes v where p_kind='article' and v.comment_id=p_comment and v.user_id=e.user_id)
   and not exists(select 1 from public.ae_take_reply_votes v where p_kind='take' and v.reply_id=p_comment and v.user_id=e.user_id)
   and not exists(select 1 from public.ae_pick_comment_votes v where p_kind='pick' and v.comment_id=p_comment and v.user_id=e.user_id)
  order by md5(e.user_id::text||':'||p_comment::text) limit greatest(0,total-existing_count)
 loop
  n:=n+1;
  insert into cam_editorial.automatic_activity(action,target_id,actor_id,value,due_at,expires_at)
   values(p_kind||'_comment_like',p_comment,actor.user_id,1,least(now()+make_interval(mins=>n*2),deadline-interval '1 minute'),deadline) on conflict do nothing;
 end loop;
 return n;
end $$;
revoke all on function cam_editorial.enqueue_comment_likes(text,uuid) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION cam_editorial.dispatch_activity()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item record; existing boolean; saved uuid; done integer:=0; skipped integer:=0;
 prior_claims text:=current_setting('request.jwt.claims',true); err text; actor_name text;
begin
 if not exists(select 1 from cam_editorial.community_config where id and enabled) then return jsonb_build_object('status','disabled'); end if;
 if not pg_try_advisory_xact_lock(hashtext('CAM community dispatch v2')) then return jsonb_build_object('status','busy'); end if;
 update cam_editorial.automatic_activity set status='expired' where status='scheduled' and expires_at<=now();
 for item in select * from cam_editorial.automatic_activity where status='scheduled' and due_at<=now() and expires_at>now()
  order by due_at,id limit 100 for update skip locked loop
 begin
  if not exists(select 1 from cam_editorial.authors e
   join public.ae_auth_accounts a on a.user_id=e.user_id and a.username=e.username
   join auth.users u on u.id=e.user_id and u.raw_user_meta_data->>'qa_demo'='true' where e.user_id=item.actor_id)
   then raise exception 'Identidad automática cambió'; end if;
  saved:=null;
  select username into actor_name from cam_editorial.authors where user_id=item.actor_id;
  existing:=case item.action
   when 'take_vote' then exists(select 1 from public.ae_free_take_votes where take_id=item.target_id and user_id=item.actor_id)
   when 'pick_vote' then exists(select 1 from public.ae_pick_votes where pick_id=item.target_id and user_id=item.actor_id)
   when 'article_like' then exists(select 1 from public.article_likes where article_id=item.target_id and user_id=item.actor_id)
   when 'article_comment_like' then exists(select 1 from public.comment_votes where comment_id=item.target_id and user_id=item.actor_id)
   when 'take_comment_like' then exists(select 1 from public.ae_take_reply_votes where reply_id=item.target_id and user_id=item.actor_id)
   when 'pick_comment_like' then exists(select 1 from public.ae_pick_comment_votes where comment_id=item.target_id and user_id=item.actor_id)
   else false end;
  if existing then
   update cam_editorial.automatic_activity set status='skipped',completed_at=now() where id=item.id;skipped:=skipped+1;continue;
  end if;
  if item.action='pick_vote' and not exists(select 1 from public.ae_community_picks where id=item.target_id
   and not hidden and moderation_status in ('pending','approved') and outcome='pending'
   and event_date>=(now() at time zone 'America/Toronto')::date) then
   update cam_editorial.automatic_activity set status='skipped',completed_at=now() where id=item.id;skipped:=skipped+1;continue;
  end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',item.actor_id::text,'role','authenticated','is_anonymous',false,'user_metadata',jsonb_build_object('username',actor_name))::text,true);
  execute 'set local role authenticated';
  case item.action
   when 'take_vote' then perform public.ae_vote_free_take(item.target_id,item.value);
   when 'pick_vote' then insert into public.ae_pick_votes(pick_id,user_id,value) values(item.target_id,item.actor_id,item.value) on conflict do nothing;
   when 'article_like' then perform public.rcm_set_article_like(item.target_id,true);
   when 'article_comment' then
    if not exists(select 1 from public.articles where id=item.target_id and is_public) then raise exception 'Noticia ya no pública'; end if;
    insert into public.comments(article_id,user_id,author,body)
     values(item.target_id::text,item.actor_id,actor_name,item.body) returning id into saved;
   when 'take_comment' then saved:=public.ae_post_take_reply(item.target_id,item.body,null);
   when 'pick_comment' then
    if not exists(select 1 from public.ae_community_picks where id=item.target_id and not hidden and moderation_status='approved') then raise exception 'Pick no disponible'; end if;
    -- Pick comment inserts are restricted to the privileged worker; triggers still validate JWT and author.
    execute 'reset role';
    insert into public.ae_pick_comments(pick_id,user_id,author,body) values(item.target_id,item.actor_id,actor_name,item.body) returning id into saved;
   when 'article_comment_like' then perform public.rcm_set_comment_vote(item.target_id,1);
   when 'take_comment_like' then perform public.ae_set_take_reply_vote(item.target_id,1);
   when 'pick_comment_like' then perform public.ae_set_pick_comment_vote(item.target_id,1);
  end case;
  execute 'reset role';
  perform set_config('request.jwt.claims',coalesce(prior_claims,''),true);
  update cam_editorial.automatic_activity set status='done',completed_at=now(),attempts=attempts+1,last_error=null where id=item.id;
  if saved is not null then
   perform cam_editorial.enqueue_comment_likes(split_part(item.action,'_',1),saved);
  end if;
  done:=done+1;
 exception when others then
  get stacked diagnostics err=MESSAGE_TEXT;execute 'reset role';
  perform set_config('request.jwt.claims',coalesce(prior_claims,''),true);
  update cam_editorial.automatic_activity set attempts=attempts+1,last_error=left(err,400),
   status=case when attempts>=2 then 'failed' else 'scheduled' end where id=item.id;
 end;
 end loop;
 return jsonb_build_object('status','ok','completed',done,'skipped',skipped);
end $function$
;
CREATE OR REPLACE FUNCTION cam_editorial.prepare_reactions()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item record; actor record; total integer; positive integer; i integer;
 inserted integer:=0; added integer; today date:=(now() at time zone 'America/Toronto')::date;
 first_due timestamptz; deadline timestamptz; n integer;
begin
 if not exists(select 1 from cam_editorial.community_config where id and enabled) then raise exception 'Actividad automática no habilitada'; end if;
 perform pg_advisory_xact_lock(hashtext('CAM community reactions v2'));
 if (now() at time zone 'America/Toronto')::time<time '07:00'
  or (now() at time zone 'America/Toronto')::time>=time '12:00' then return jsonb_build_object('status','outside_window'); end if;
 first_due:=greatest(now(),(today::timestamp at time zone 'America/Toronto')+interval '7 hours');
 deadline:=(today::timestamp at time zone 'America/Toronto')+interval '36 hours';
 for item in
  select case when q.kind='take' then 'take_vote' else 'pick_vote' end action,
   q.published_id target,q.author_id owner,q.payload->>'automatic_sentiment' stance
  from cam_editorial.queue q where q.status='published' and q.payload->>'automation_revision'='20261201-2'
   and (q.publish_at at time zone 'America/Toronto')::date=today
  union all
  select 'article_like',a.id,a.created_by,'popular' from public.articles a
   where a.is_public and a.created_at>now()-interval '24 hours'
 loop
  total:=case when item.action='article_like' then 5+(('x'||substr(md5(item.target::text),1,4))::bit(16)::int%10)
   else 8+(('x'||substr(md5(item.target::text),1,4))::bit(16)::int%5) end;
  positive:=case when item.action='article_like' then total when item.stance='popular' then total-2 else 2 end;
  -- Preserve every existing reaction, including any earlier real or demo participation.
  i:=0;
  for actor in select e.user_id,e.username from cam_editorial.authors e
   join public.ae_auth_accounts a on a.user_id=e.user_id and a.username=e.username
   join auth.users u on u.id=e.user_id and u.raw_user_meta_data->>'qa_demo'='true'
   where e.user_id is distinct from item.owner
   order by md5(e.user_id::text||':'||item.target::text) limit total
  loop
   i:=i+1;
   insert into cam_editorial.automatic_activity(action,target_id,actor_id,value,due_at,expires_at)
    values(item.action,item.target,actor.user_id,case when i<=positive then 1 else -1 end,
     least(first_due+make_interval(mins=>i*2),deadline-interval '1 minute'),deadline)
    on conflict do nothing;
   get diagnostics added=ROW_COUNT;inserted:=inserted+added;
  end loop;
 end loop;

 for item in
  select 'article' kind,c.id from public.comments c join public.articles a on a.id::text=c.article_id where a.is_public and c.created_at>now()-interval '24 hours'
  union all
  select 'take',r.id from public.ae_take_replies r join public.ae_free_takes t on t.id=r.take_id where not r.hidden and not t.hidden and r.created_at>now()-interval '24 hours'
  union all
  select 'pick',c.id from public.ae_pick_comments c join public.ae_community_picks p on p.id=c.pick_id where not c.hidden and not p.hidden and p.moderation_status='approved' and c.created_at>now()-interval '24 hours'
 loop
  inserted:=inserted+cam_editorial.enqueue_comment_likes(item.kind,item.id);
 end loop;
 return jsonb_build_object('status','queued','new_actions',inserted);
end $function$
;

update cam_editorial.automatic_activity set status='skipped' where status='scheduled';
do $test$
declare target uuid; k text; planned integer; before_count integer; after_count integer;
begin
 foreach k in array array['take','pick'] loop
  if k='take' then select id into target from public.ae_free_takes where not hidden and created_at>now()-interval '24 hours' and not exists(select 1 from public.ae_take_replies r where r.take_id=ae_free_takes.id) limit 1;
  else select id into target from public.ae_community_picks where not hidden and moderation_status='approved' and created_at>now()-interval '24 hours' and not exists(select 1 from public.ae_pick_comments c where c.pick_id=ae_community_picks.id) limit 1;
  end if;
  if target is null then raise exception 'No eligible % fixture for transactional test',k; end if;
  planned:=cam_editorial.enqueue_discussion_comments(k,target,'["Comentario de prueba transaccional para verificar la entrega de la conversación.","Segunda respuesta de prueba transaccional para comprobar autores distintos."]'::jsonb);
  if planned<>2 then raise exception 'Expected two comments for %, got %',k,planned; end if;
  if cam_editorial.enqueue_discussion_comments(k,target,'["Comentario de prueba transaccional para verificar la entrega de la conversación.","Segunda respuesta de prueba transaccional para comprobar autores distintos."]'::jsonb)<>0 then raise exception 'Duplicate plans'; end if;
 end loop;
end $test$;
update cam_editorial.automatic_activity set due_at=now()-interval '1 minute' where status='scheduled';
select cam_editorial.dispatch_activity() first_delivery;
update cam_editorial.automatic_activity set due_at=now()-interval '1 minute' where status='scheduled';
select cam_editorial.dispatch_activity() likes_delivery;
do $verify$
begin
 if exists(select 1 from cam_editorial.automatic_activity where created_at>=transaction_timestamp() and status<>'done') then raise exception 'Incomplete delivery'; end if;
 if exists(select 1 from cam_editorial.automatic_activity where created_at>=transaction_timestamp() and action like '%_comment_like' group by action,target_id having count(*) not between 1 and 5) then raise exception 'Likes outside range'; end if;
 if exists(select 1 from cam_editorial.automatic_activity a join public.ae_take_replies r on r.id=a.target_id where a.created_at>=transaction_timestamp() and a.action='take_comment_like' and a.actor_id=r.user_id) then raise exception 'Self vote'; end if;
end $verify$;
select action,status,count(*),max(last_error) error from cam_editorial.automatic_activity where created_at>=transaction_timestamp() group by action,status;
rollback;