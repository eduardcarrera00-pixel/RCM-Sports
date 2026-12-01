
create table if not exists cam_editorial.community_config(
 id boolean primary key default true check(id), enabled boolean not null default false,
 revision text not null default '20261201-2'
);
insert into cam_editorial.community_config(id) values(true) on conflict do nothing;
create table if not exists cam_editorial.automatic_activity(
 id uuid primary key default gen_random_uuid(),
 action text not null check(action in ('take_vote','pick_vote','article_like','article_comment')),
 target_id uuid not null, actor_id uuid not null references auth.users(id),
 value smallint check(value in (-1,1)), body text,
 due_at timestamptz not null, expires_at timestamptz not null,
 status text not null default 'scheduled' check(status in ('scheduled','done','skipped','failed','expired')),
 created_at timestamptz not null default now(), completed_at timestamptz,
 attempts integer not null default 0, last_error text,
 unique(action,target_id,actor_id),
 check(expires_at>due_at)
);
alter table cam_editorial.community_config enable row level security;
alter table cam_editorial.automatic_activity enable row level security;
revoke all on cam_editorial.community_config,cam_editorial.automatic_activity from public,anon,authenticated;
create index if not exists automatic_activity_due on cam_editorial.automatic_activity(due_at)
 where status='scheduled';
CREATE OR REPLACE FUNCTION cam_editorial.enqueue(p_key text, p_kind text, p_author uuid, p_payload jsonb, p_publish_at timestamp with time zone, p_expires_at timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare saved uuid; field text; body_text text;
begin
  perform pg_advisory_xact_lock(hashtext('CAM SPORTS editorial queue v1'));
  -- Repeated requests never overwrite an already scheduled or published item.
  select id into saved from cam_editorial.queue where queue_key=p_key;
  if saved is not null then return saved; end if;
  if p_key is null or length(p_key) not between 8 and 160
    or p_kind is null or p_kind not in ('take','pick')
    or p_payload is null or jsonb_typeof(p_payload)<>'object'
    or p_publish_at is null or p_expires_at is null
    or p_publish_at>now()+interval '3 days' or p_publish_at<now()-interval '1 hour'
    or p_expires_at<=greatest(p_publish_at,now())
    or p_expires_at>p_publish_at+interval '7 days' then
    raise exception 'Revisa la clave, contenido y ventana de publicación';
  end if;
  if not exists(select 1 from cam_editorial.authors e join public.ae_auth_accounts a
    on a.user_id=e.user_id and a.username=e.username where e.user_id=p_author) then
    raise exception 'Autor editorial no autorizado';
  end if;
  if coalesce(length(trim(p_payload->>'title')),0) not between 5 and 160
    or coalesce(jsonb_typeof(p_payload->'sources'),'null')<>'array' then
    raise exception 'Faltan título o fuentes';
  end if;
  if jsonb_array_length(p_payload->'sources')=0 or exists(
    select 1 from jsonb_array_elements(p_payload->'sources') source
    where coalesce(source->>'url','') !~ '^https://[^ /]+'
      or coalesce(source->>'checked_at','')=''
  ) then raise exception 'Se requieren fuentes HTTPS consultadas y fechadas'; end if;
  if exists(select 1 from jsonb_array_elements(p_payload->'sources') source
    where (source->>'checked_at')::timestamptz>now()+interval '5 minutes'
      or (source->>'checked_at')::timestamptz<now()-interval '24 hours') then
    raise exception 'Las fuentes requieren una consulta reciente';
  end if;
  if (select count(*) from cam_editorial.queue where kind=p_kind
      and (publish_at at time zone 'America/Toronto')::date=(p_publish_at at time zone 'America/Toronto')::date)
      >=(case when p_kind='take' then 4 else 8 end) then
    raise exception 'Tanda diaria completa';
  end if;
  if p_kind='take' then
    if coalesce(p_payload->>'sport','') not in ('nfl','football') then raise exception 'Deporte inválido'; end if;
    foreach field in array array['thesis','evidence','reasoning','counterargument','resolution'] loop
      if coalesce(length(trim(p_payload->>field)),0)<20 then
        raise exception 'Falta desarrollar %',field;
      end if;
    end loop;
    body_text:=concat_ws(E'\n\n',p_payload->>'thesis',p_payload->>'evidence',p_payload->>'reasoning',
      p_payload->>'counterargument',p_payload->>'resolution','Editorial CAM SPORTS.');
    if length(body_text)>1800 then raise exception 'Take demasiado largo'; end if;
    p_payload:=p_payload||jsonb_build_object('body',body_text);
  else
    if coalesce(jsonb_typeof(p_payload->'legs'),'null')<>'array' then raise exception 'Selecciones inválidas'; end if;
    if jsonb_array_length(p_payload->'legs') not between 1 and 2
      or coalesce(length(trim(p_payload->>'explanation')),0) not between 20 and 1900
      or coalesce(p_payload->>'event_date','')='' then raise exception 'Pick incompleto'; end if;
  end if;
  insert into cam_editorial.queue(queue_key,kind,author_id,payload,publish_at,expires_at)
    values(p_key,p_kind,p_author,p_payload,p_publish_at,p_expires_at) returning id into saved;
  return saved;
end;
$function$;

create or replace function cam_editorial.enqueue_community(
 p_key text,p_kind text,p_author uuid,p_payload jsonb
) returns uuid language plpgsql set search_path='' as $f$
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
  content:=content||jsonb_build_object('resolution',(content->>'resolution')||' Publicación automática CAM SPORTS.');
 else
  if not cam_editorial.pick_is_current(content) then raise exception 'Fixture o momio no verificable'; end if;
  select min((leg->>'source_kickoff')::timestamptz)-interval '1 hour' into expiry
   from jsonb_array_elements(content->'legs') leg;
  content:=content||jsonb_build_object('explanation',regexp_replace(content->>'explanation','Editorial CAM SPORTS\.$','')||' Editorial automática CAM SPORTS.');
 end if;
 content:=content||jsonb_build_object('automation_revision','20261201-2');
 saved:=cam_editorial.enqueue(p_key,p_kind,p_author,content,now()+interval '1 minute',expiry);
 return saved;
end $f$;
create or replace function cam_editorial.prepare_reactions()
 returns jsonb language plpgsql set search_path='' as $f$
declare item record; actor record; total integer; positive integer; i integer;
 inserted integer:=0; added integer; today date:=(now() at time zone 'America/Toronto')::date;
 first_due timestamptz; deadline timestamptz; n integer;
begin
 if not exists(select 1 from cam_editorial.community_config where id and enabled) then raise exception 'Actividad automática no habilitada'; end if;
 perform pg_advisory_xact_lock(hashtext('CAM community reactions v2'));
 if (now() at time zone 'America/Toronto')::time<time '07:00'
  or (now() at time zone 'America/Toronto')::time>=time '12:00' then return jsonb_build_object('status','outside_window'); end if;
 first_due:=greatest(now(),(today::timestamp at time zone 'America/Toronto')+interval '7 hours');
 deadline:=(today::timestamp at time zone 'America/Toronto')+interval '12 hours';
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
 return jsonb_build_object('status','queued','new_actions',inserted);
end $f$;
create or replace function cam_editorial.enqueue_news_comments(p_article uuid,p_comments jsonb)
 returns integer language plpgsql set search_path='' as $f$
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
  values('article_comment',p_article,author,'Comentario automático CAM SPORTS: '||(item#>>'{}'),
   least(now()+make_interval(mins=>n*6),cutoff-interval '1 minute'),cutoff) on conflict do nothing;
  get diagnostics added=ROW_COUNT;n:=n+added;
 end loop;
 return n;
end $f$;
create or replace function cam_editorial.dispatch_activity()
 returns jsonb language plpgsql set search_path='' as $f$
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
     values(item.target_id::text,item.actor_id,'CAM SPORTS automático',item.body) returning id into saved;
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
end $f$;
create or replace function public.cam_automatic_activity()
 returns table(kind text,target_id uuid,upvotes bigint,downvotes bigint,comments_count bigint)
 language sql stable security definer set search_path='' as $f$
 select case when a.action='take_vote' then 'take' when a.action='pick_vote' then 'pick' else 'article' end,
 a.target_id,count(*) filter(where a.status='done' and a.action<>'article_comment' and a.value=1),
 count(*) filter(where a.status='done' and a.value=-1),
 count(*) filter(where a.status='done' and a.action='article_comment')
 from cam_editorial.automatic_activity a where a.created_at>now()-interval '7 days'
 and case when a.action='take_vote' then exists(select 1 from public.ae_free_takes t where t.id=a.target_id and not t.hidden)
 when a.action='pick_vote' then exists(select 1 from public.ae_community_picks p where p.id=a.target_id and not p.hidden and p.moderation_status in ('pending','approved'))
 else exists(select 1 from public.articles r where r.id=a.target_id and r.is_public) end
 group by 1,a.target_id limit 500;
$f$;
revoke all on function public.cam_automatic_activity() from public;
grant execute on function public.cam_automatic_activity() to anon,authenticated;
revoke all on function cam_editorial.enqueue_community(text,text,uuid,jsonb),
 cam_editorial.prepare_reactions(),cam_editorial.enqueue_news_comments(uuid,jsonb),cam_editorial.dispatch_activity()
 from public,anon,authenticated;

CREATE OR REPLACE FUNCTION cam_editorial.tick()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare item record; saved uuid; published integer:=0; expired integer:=0;
  prior_claims text:=current_setting('request.jwt.claims',true); err text;
begin
  if not pg_try_advisory_xact_lock(hashtext('CAM SPORTS editorial queue v1')) then
    return jsonb_build_object('status','busy');
  end if;
  update cam_editorial.queue set status='expired'
    where status='scheduled' and expires_at<=statement_timestamp();
  get diagnostics expired=ROW_COUNT;
  for item in select * from cam_editorial.queue
    where status='scheduled' and publish_at<=statement_timestamp()
      and expires_at>statement_timestamp() order by publish_at,id limit 7 for update skip locked
  loop
    begin
      if not exists(select 1 from cam_editorial.authors e join public.ae_auth_accounts a
        on a.user_id=e.user_id and a.username=e.username where e.user_id=item.author_id) then
        raise exception 'La identidad editorial cambió';
      end if;
      if item.kind='pick' then
        -- Normal publication must still validate the current fixture and locked odds.
        if not cam_editorial.pick_is_current(item.payload) then
          update cam_editorial.queue set status='expired',last_error='Fixture, horario o cuota ya no vigentes' where id=item.id;
          expired:=expired+1; continue;
        end if;
      elsif coalesce(item.payload->>'source_game_id','')<>'' then
        if not exists(
          select 1 from public.cam_nfl_games where id=item.payload->>'source_game_id'
            and item.payload->>'sport'='nfl' and status='scheduled' and kickoff>statement_timestamp()
          union all
          select 1 from public.cam_football_games where id=item.payload->>'source_game_id'
            and item.payload->>'sport'='football' and status='scheduled' and kickoff>statement_timestamp()
        ) then
          update cam_editorial.queue set status='expired',last_error='El encuentro ya no admite una previa' where id=item.id;
          expired:=expired+1; continue;
        end if;
      end if;
      perform set_config('request.jwt.claims',jsonb_build_object('sub',item.author_id::text,
        'role','authenticated','is_anonymous',false)::text,true);
      execute 'set local role authenticated';
      if item.kind='take' then
        saved:=public.ae_post_free_take(item.payload->>'sport',item.payload->>'title',
          item.payload->>'body',item.payload->>'competition');
      else
        insert into public.ae_community_picks(title,explanation,legs,event_date)
          values(item.payload->>'title',item.payload->>'explanation',item.payload->'legs',
            (item.payload->>'event_date')::date) returning id into saved;
      end if;
      execute 'reset role';
      perform set_config('request.jwt.claims',coalesce(prior_claims,''),true);
      update cam_editorial.queue set status='published',published_id=saved,published_at=statement_timestamp(),
        attempts=attempts+1,last_error=null where id=item.id;
      published:=published+1;
    exception when others then
      get stacked diagnostics err=MESSAGE_TEXT;
      execute 'reset role';
      perform set_config('request.jwt.claims',coalesce(prior_claims,''),true);
      update cam_editorial.queue set attempts=attempts+1,last_error=left(err,400),
        status=case when attempts>=2 then 'failed' else 'scheduled' end where id=item.id;
    end;
  end loop;
  perform cam_editorial.dispatch_activity();
  return jsonb_build_object('status','ok','published',published,'expired',expired);
end;
$function$
;

-- Restore normal Pick voting; existing RLS enforces ownership, no self-votes and active fixtures.
do $g$ begin
 if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relname='ae_pick_votes' and c.relrowsecurity)
 or not exists(select 1 from pg_policies where schemaname='public' and tablename='ae_pick_votes'
   and policyname='ae_vote_insert' and with_check like '%auth.uid()%')
 or not exists(select 1 from pg_policies where schemaname='public' and tablename='ae_pick_votes'
   and policyname='ae_vote_update' and qual like '%auth.uid()%') then raise exception 'Verificar RLS antes de restaurar el guardado de votos'; end if;
end $g$;
grant insert(pick_id,user_id,value),update(value) on public.ae_pick_votes to authenticated;
