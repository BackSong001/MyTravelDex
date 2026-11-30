begin;
create table private.voice_notes (
  id uuid primary key,
  record_id uuid references public.travel_records(id) on delete set null,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  object_path text not null unique,
  state text not null default 'uploading' check(state in ('uploading','queued','processing','complete','failed','cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '24 hours',
  draft_version timestamptz not null,
  attempts smallint not null default 0,
  lease uuid,
  lease_until timestamptz
);
alter table private.voice_notes enable row level security;
revoke all on private.voice_notes from public,anon,authenticated;
create unique index voice_one_active_record on private.voice_notes(record_id) where state in ('uploading','queued','processing');
create index voice_owner_created on private.voice_notes(owner_id,created_at desc);
create index voice_work_order on private.voice_notes(created_at) where state in ('queued','processing');

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('travel-voice','travel-voice',false,2097152,array['audio/webm','audio/mp4','audio/ogg','audio/wav']);

create function public.voice_prepare(record_key uuid,clip_key uuid) returns text
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); trip public.travel_records; prior private.voice_notes; path text;
begin
 if actor is null or clip_key is null then raise exception 'Authentication required' using errcode='42501'; end if;
 perform 1 from public.profiles where id=actor for update;
 select * into trip from public.travel_records where id=record_key and owner_id=actor for update;
 if not found then raise exception 'Draft unavailable' using errcode='PT404'; end if;
 select * into prior from private.voice_notes where id=clip_key;
 if found then
   if prior.owner_id<>actor or prior.record_id is distinct from record_key then raise exception 'Clip unavailable' using errcode='PT409'; end if;
   return prior.object_path;
 end if;
 if trip.status<>'draft' or trip.visibility<>'private' or not exists(select 1 from public.photos where travel_record_id=record_key and owner_id=actor)
 then raise exception 'Private draft photo required' using errcode='23514'; end if;
 if (select count(*) from private.voice_notes where owner_id=actor and created_at>now()-interval '1 hour')>=12
 or (select count(*) from private.voice_notes where owner_id=actor and record_id is not null and state in ('uploading','queued','processing') and expires_at>now())>=3
 then raise exception 'Voice limit reached' using errcode='PT429'; end if;
 path:=actor::text||'/'||record_key::text||'/'||gen_random_uuid()::text;
 insert into private.voice_notes(id,record_id,owner_id,object_path,draft_version) values(clip_key,record_key,actor,path,trip.updated_at);
 return path;
end$$;

create function private.voice_writable(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.voice_notes where owner_id=auth.uid() and record_id is not null and object_path=path and state='uploading' and expires_at>now());
$$;
revoke all on function private.voice_writable(text) from public,anon;
grant execute on function private.voice_writable(text) to authenticated;
create policy voice_upload_own on storage.objects for insert to authenticated
 with check(bucket_id='travel-voice' and private.voice_writable(name));

create function public.voice_submit(clip_key uuid) returns text language plpgsql security definer set search_path='' as $$
declare n private.voice_notes;
begin
 select * into n from private.voice_notes where id=clip_key and owner_id=auth.uid() for update;
 if not found or n.record_id is null then raise exception 'Clip unavailable' using errcode='PT404'; end if;
 if n.state<>'uploading' then return n.state; end if;
 if n.expires_at<=now() or not exists(select 1 from storage.objects where bucket_id='travel-voice' and name=n.object_path and (metadata->>'size')::bigint between 1 and 2097152)
 then raise exception 'Recording not ready' using errcode='PT409'; end if;
 update private.voice_notes set state='queued' where id=n.id;
 return 'queued';
end$$;

create function public.voice_cancel(clip_key uuid) returns text language plpgsql security definer set search_path='' as $$
declare outcome text;
begin
 update private.voice_notes set state=case when state in ('uploading','queued','processing') then 'cancelled' else state end
 where id=clip_key and owner_id=auth.uid() returning state into outcome;
 if not found then raise exception 'Clip unavailable' using errcode='PT404'; end if;
 return outcome;
end$$;

create function public.voice_status() returns table(clip_key uuid,record_id uuid,state text) language sql stable security definer set search_path='' as $$
 select n.id,n.record_id,n.state from private.voice_notes n where n.owner_id=auth.uid() and n.record_id is not null and n.created_at>now()-interval '24 hours'
 order by n.created_at desc limit 12;
$$;

create function public.voice_claim() returns jsonb language plpgsql security definer set search_path='' as $$
declare n private.voice_notes;
begin
 -- 하나의 작은 CPU 워커를 위해 재시작이 겹쳐도 유효한 임대는 한 건만 둔다.
 perform pg_advisory_xact_lock(1881627335);
 if exists(select 1 from private.voice_notes where record_id is not null and state='processing' and lease_until>now() and expires_at>now()) then return null; end if;
 select * into n from private.voice_notes where record_id is not null and (state='queued' or (state='processing' and lease_until<=now())) and attempts<3 and expires_at>now()
 order by created_at,id limit 1 for update skip locked;
 if not found then return null; end if;
 update private.voice_notes set state='processing',lease=gen_random_uuid(),lease_until=now()+interval '8 minutes',attempts=attempts+1
 where id=n.id returning * into n;
 return jsonb_build_object('clip_key',n.id,'lease_key',n.lease,'path',n.object_path);
end$$;

create function public.voice_finish(clip_key uuid,lease_key uuid,heading text,review text,failure text) returns text
language plpgsql security definer set search_path='' as $$
declare n private.voice_notes; trip public.travel_records; previous_sub text:=current_setting('request.jwt.claim.sub',true);
begin
 select r.* into trip from public.travel_records r join private.voice_notes j on j.record_id=r.id where j.id=clip_key for update of r;
 select * into n from private.voice_notes where id=clip_key for update;
 if not found or lease_key is null or n.lease is distinct from lease_key then raise exception 'Lease unavailable' using errcode='PT409'; end if;
 if n.state='complete' then return n.state; end if;
 if n.state<>'processing' or n.lease_until<=now() or n.expires_at<=now() then raise exception 'Lease unavailable' using errcode='PT409'; end if;
 if trip.owner_id is distinct from n.owner_id or trip.status<>'draft' or trip.visibility<>'private' or trip.updated_at<>n.draft_version then
   update private.voice_notes set state='cancelled' where id=n.id; return 'cancelled';
 end if;
 if failure is not null then
   update private.voice_notes set state=case when failure='temporary' and attempts<3 then 'queued' else 'failed' end where id=n.id returning * into n;
   return n.state;
 end if;
 if review is null or length(trim(review)) not between 1 and 5000 or length(heading)>100 then raise exception 'Invalid text' using errcode='22023'; end if;
 -- 검증된 작업의 소유자만 기존 사진/대표사진/파일 검사로 완료한다.
 perform set_config('request.jwt.claim.sub',n.owner_id::text,true);
 update public.travel_records set title=nullif(trim(heading),''),content=trim(review) where id=n.record_id;
 perform public.finalize_travel_record(n.record_id);
 perform set_config('request.jwt.claim.sub',coalesce(previous_sub,''),true);
 update private.voice_notes set state='complete' where id=n.id;
 return 'complete';
end$$;

create function public.voice_sweep() returns setof text language plpgsql security definer set search_path='' as $$
begin
 update private.voice_notes set state='failed' where state in ('uploading','queued','processing') and
 (record_id is null or expires_at<=now() or (state='processing' and lease_until<=now() and attempts>=3));
 delete from private.voice_notes where state in ('complete','failed','cancelled') and expires_at<now()-interval '7 days';
 return query select o.name from storage.objects o left join private.voice_notes n on n.object_path=o.name
 where o.bucket_id='travel-voice' and (n.id is null or n.state in ('complete','failed','cancelled')) order by o.created_at limit 100;
end$$;

revoke all on function public.voice_prepare(uuid,uuid),public.voice_submit(uuid),public.voice_cancel(uuid),public.voice_status(),
 public.voice_claim(),public.voice_finish(uuid,uuid,text,text,text),public.voice_sweep() from public,anon,authenticated;
grant execute on function public.voice_prepare(uuid,uuid),public.voice_submit(uuid),public.voice_cancel(uuid),public.voice_status() to authenticated;
grant execute on function public.voice_claim(),public.voice_finish(uuid,uuid,text,text,text),public.voice_sweep() to service_role;
commit;
