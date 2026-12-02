-- CAM SPORTS owner instruction, 2 December 2026: community text without public process labels.
-- Preserve private provenance, authors, reactions, scheduling and validation guards.

CREATE OR REPLACE FUNCTION cam_editorial.dispatch_activity()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item record; existing boolean; saved uuid; done integer:=0; skipped integer:=0;
 prior_claims text:=current_setting('request.jwt.claims',true); err text;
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
  existing:=case item.action
   when 'take_vote' then exists(select 1 from public.ae_free_take_votes where take_id=item.target_id and user_id=item.actor_id)
   when 'pick_vote' then exists(select 1 from public.ae_pick_votes where pick_id=item.target_id and user_id=item.actor_id)
   when 'article_like' then exists(select 1 from public.article_likes where article_id=item.target_id and user_id=item.actor_id)
   else false end;
  if existing then
   update cam_editorial.automatic_activity set status='skipped',completed_at=now() where id=item.id;skipped:=skipped+1;continue;
  end if;
  if item.action='pick_vote' and not exists(select 1 from public.ae_community_picks where id=item.target_id
   and not hidden and moderation_status in ('pending','approved') and outcome='pending'
   and event_date>=(now() at time zone 'America/Toronto')::date) then
   update cam_editorial.automatic_activity set status='skipped',completed_at=now() where id=item.id;skipped:=skipped+1;continue;
  end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',item.actor_id::text,'role','authenticated','is_anonymous',false)::text,true);
  execute 'set local role authenticated';
  case item.action
   when 'take_vote' then perform public.ae_vote_free_take(item.target_id,item.value);
   when 'pick_vote' then insert into public.ae_pick_votes(pick_id,user_id,value) values(item.target_id,item.actor_id,item.value) on conflict do nothing;
   when 'article_like' then perform public.rcm_set_article_like(item.target_id,true);
   when 'article_comment' then
    if not exists(select 1 from public.articles where id=item.target_id and is_public) then raise exception 'Noticia ya no pública'; end if;
    insert into public.comments(article_id,user_id,author,body)
     values(item.target_id::text,item.actor_id,(select username from cam_editorial.authors where user_id=item.actor_id),item.body) returning id into saved;
  end case;
  execute 'reset role';
  perform set_config('request.jwt.claims',coalesce(prior_claims,''),true);
  update cam_editorial.automatic_activity set status='done',completed_at=now(),attempts=attempts+1,last_error=null where id=item.id;
  done:=done+1;
 exception when others then
  get stacked diagnostics err=MESSAGE_TEXT;execute 'reset role';
  perform set_config('request.jwt.claims',coalesce(prior_claims,''),true);
  update cam_editorial.automatic_activity set attempts=attempts+1,last_error=left(err,400),
   status=case when attempts>=2 then 'failed' else 'scheduled' end where id=item.id;
 end;
 end loop;
 return jsonb_build_object('status','ok','completed',done,'skipped',skipped);
end $function$;

CREATE OR REPLACE FUNCTION cam_editorial.enqueue_community(p_key text, p_kind text, p_author uuid, p_payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare today date:=(now() at time zone 'America/Toronto')::date;
 expiry timestamptz; content jsonb:=p_payload; saved uuid; stance text;
begin
 if (now() at time zone 'America/Toronto')::time not between time '06:00' and time '06:50' then
  raise exception 'La tanda se prepara entre 06:00 y 06:50 Toronto';
 end if;
 if p_key !~ ('^'||today::text||':v2:(take:[1-4]|pick:[1-8])$')
  or p_kind is null or p_kind not in ('take','pick')
  or split_part(p_key,':',3)<>p_kind then raise exception 'Clave o tipo inválidos'; end if;
 stance:=content->>'automatic_sentiment';
 if stance is null or stance not in ('popular','unpopular') then raise exception 'Falta orientación editorial'; end if;
 if not exists(select 1 from cam_editorial.authors e join public.ae_auth_accounts a on a.user_id=e.user_id and a.username=e.username
  join auth.users u on u.id=e.user_id where e.user_id=p_author and u.raw_user_meta_data->>'qa_demo'='true')
 then raise exception 'Cuenta automática no autorizada'; end if;
 if p_kind='take' then
  if exists(select 1 from cam_editorial.queue where kind='take'
   and publish_at>=today::timestamp at time zone 'America/Toronto'
   and publish_at<(today+1)::timestamp at time zone 'America/Toronto'
   and payload->>'sport'=content->>'sport' and payload->>'automatic_sentiment'=stance
   and queue_key<>p_key) then raise exception 'Ya existe un Take de este deporte y orientación'; end if;
  expiry:=(today+1)::timestamp at time zone 'America/Toronto';
  if coalesce(content->>'source_game_id','')<>'' then
   select min(kickoff)-interval '1 minute' into expiry from(
    select kickoff from public.cam_nfl_games where id=content->>'source_game_id' and content->>'sport'='nfl' and status='scheduled'
    union all select kickoff from public.cam_football_games where id=content->>'source_game_id' and content->>'sport'='football' and status='scheduled'
   )games;
   expiry:=least(expiry,(today+1)::timestamp at time zone 'America/Toronto');
  end if;
 else
  if not cam_editorial.pick_is_current(content) then raise exception 'Fixture o momio no verificable'; end if;
  select min((leg->>'source_kickoff')::timestamptz)-interval '1 hour' into expiry
   from jsonb_array_elements(content->'legs') leg;
 end if;
 content:=content||jsonb_build_object('automation_revision','20261201-2');
 saved:=cam_editorial.enqueue(p_key,p_kind,p_author,content,now()+interval '1 minute',expiry);
 return saved;
end $function$;

CREATE OR REPLACE FUNCTION cam_editorial.enqueue_news_comments(p_article uuid, p_comments jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item jsonb; author uuid; n integer:=0; added integer; existing_count integer; target_count integer;
 today date:=(now() at time zone 'America/Toronto')::date; cutoff timestamptz;
begin
 if not exists(select 1 from cam_editorial.community_config where id and enabled) then raise exception 'Actividad automática no habilitada'; end if;
 if (now() at time zone 'America/Toronto')::time<time '08:00'
  or (now() at time zone 'America/Toronto')::time>=time '12:00' then raise exception 'Fuera de la tanda de comentarios'; end if;
 if not exists(select 1 from public.articles where id=p_article and is_public and created_at>now()-interval '24 hours')
 then raise exception 'Noticia no elegible'; end if;
 if jsonb_typeof(p_comments)<>'array' or jsonb_array_length(p_comments) not between 3 and 10 then raise exception 'Se requieren 3 a 10 comentarios'; end if;
 perform pg_advisory_xact_lock(hashtext('CAM automatic comments:'||p_article::text));
 if exists(select 1 from cam_editorial.automatic_activity where action='article_comment' and target_id=p_article)
 then return 0; end if;
 select count(*) into existing_count from public.comments where article_id=p_article::text;
 target_count:=least(jsonb_array_length(p_comments),greatest(0,10-existing_count));
 cutoff:=(today::timestamp at time zone 'America/Toronto')+interval '12 hours';
 for item in select * from jsonb_array_elements(p_comments) limit target_count loop
  if jsonb_typeof(item)<>'string' or length(trim(item#>>'{}')) not between 30 and 900
  then raise exception 'Comentario inválido'; end if;
  select e.user_id into author from cam_editorial.authors e
   join public.ae_auth_accounts a on a.user_id=e.user_id and a.username=e.username
   join auth.users u on u.id=e.user_id and u.raw_user_meta_data->>'qa_demo'='true'
   order by md5(e.user_id::text||':'||p_article::text) offset n limit 1;
  if author is null then raise exception 'Faltan autores autorizados'; end if;
  insert into cam_editorial.automatic_activity(action,target_id,actor_id,body,due_at,expires_at)
  values('article_comment',p_article,author,trim(item#>>'{}'),
   least(now()+make_interval(mins=>n*6),cutoff-interval '1 minute'),cutoff) on conflict do nothing;
  get diagnostics added=ROW_COUNT;n:=n+added;
 end loop;
 return n;
end $function$;

-- Strip only the exact process labels previously added by this system.
update public.comments
 set body=regexp_replace(body,'^Comentario automático CAM SPORTS: *','')
 where body like 'Comentario automático CAM SPORTS:%';

update public.comments c
 set author=a.username
 from public.ae_auth_accounts a
 where a.user_id=c.user_id and c.author='CAM SPORTS automático';

update public.ae_free_takes
 set body=replace(body,' Publicación automática CAM SPORTS.','')
 where body like '% Publicación automática CAM SPORTS.%';

update public.ae_community_picks
 set explanation=replace(explanation,'Editorial automática CAM SPORTS.','Editorial CAM SPORTS.')
 where explanation like '%Editorial automática CAM SPORTS.%';

update cam_editorial.automatic_activity
 set body=regexp_replace(body,'^Comentario automático CAM SPORTS: *','')
 where body like 'Comentario automático CAM SPORTS:%';

update cam_editorial.queue q
 set payload=q.payload||(
  select jsonb_object_agg(k,
   replace(replace(replace(q.payload->>k,
    ' Publicación automática CAM SPORTS.',''),
    'Editorial automática CAM SPORTS.','Editorial CAM SPORTS.'),
    'Comentario automático CAM SPORTS: ',''))
  from unnest(array['resolution','explanation','body']) k where q.payload ? k)
 where q.payload::text ~ '(Publicación automática CAM SPORTS|Editorial automática CAM SPORTS|Comentario automático CAM SPORTS:)' 
 and q.payload ?| array['resolution','explanation','body'];

