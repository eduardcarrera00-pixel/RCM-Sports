-- Approve only source-validated editorial Picks in their publication transaction.
-- The private publisher retains current fixture/odds checks, role lowering and retry guards.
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
      -- Only the private publisher can reach this after current-source validation.
      if item.kind='pick' then
        update public.ae_community_picks
          set moderation_status='approved',reviewed_at=statement_timestamp(),reviewed_by=null
          where id=saved and user_id=item.author_id and moderation_status='pending';
        if not exists(select 1 from public.ae_community_picks
          where id=saved and user_id=item.author_id and moderation_status='approved') then
          raise exception 'El Pick no superó la verificación de publicación';
        end if;
      end if;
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
$function$;

