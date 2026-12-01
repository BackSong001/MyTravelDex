-- 기존 클라이언트는 계속 Supabase로 쓰며 신규 업로드의 기본값은 검증 전까지 꺼 둔다.
create table public.travel_media_settings (
 singleton boolean primary key default true check (singleton),
 r2_enabled boolean not null default false
);
insert into public.travel_media_settings default values;
create table public.travel_r2_objects (
 path text primary key, owner_id uuid not null, record_id uuid not null, photo_id uuid not null,
 size integer not null check(size between 1 and 5242880), mime text not null,
 sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now(), ready boolean not null default false,
 retired_at timestamptz, next_sweep timestamptz
);
create index travel_r2_record_photo on public.travel_r2_objects(record_id,photo_id);
create index travel_r2_sweep on public.travel_r2_objects(next_sweep) where retired_at is not null;
alter table public.travel_media_settings enable row level security;
alter table public.travel_r2_objects enable row level security;
revoke all on public.travel_media_settings,public.travel_r2_objects from public,anon,authenticated;
grant select,update on public.travel_media_settings to service_role;
grant select on public.travel_r2_objects to service_role;

create function public.travel_photo_upload_plan(record_id uuid,photo_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare legacy jsonb; external jsonb; reserved boolean;
begin
 if not exists(select 1 from public.travel_records r where r.id=record_id and r.owner_id=auth.uid()) then
  raise exception 'Record not found' using errcode='P0002';
 end if;
 legacy:=public.travel_photo_upload_state(record_id,photo_id);
 select count(*)>0, coalesce(jsonb_object_agg(replace(split_part(o.path,'/',4),'.r2.','.'),o.size)
   filter(where o.ready and o.retired_at is null),'{}'::jsonb) into reserved,external
 from public.travel_r2_objects o where o.record_id=$1 and o.photo_id=$2 and o.owner_id=auth.uid();
 if reserved and legacy<>'{}' then raise exception 'Conflicting upload state';end if;
 if reserved or (legacy='{}' and (select r2_enabled from public.travel_media_settings)) then
  return jsonb_build_object('provider','r2','files',external);
 end if;
 return jsonb_build_object('provider','supabase','files',legacy);
end;
$$;
revoke all on function public.travel_photo_upload_plan(uuid,uuid) from public,anon;
grant execute on function public.travel_photo_upload_plan(uuid,uuid) to authenticated;

create function public.travel_r2_reserve(actor uuid,record_key uuid,photo_key uuid,filename text,byte_size integer,digest_hex text)
returns text language plpgsql security definer set search_path='' as $$
declare target text; matched public.travel_r2_objects; media_type text;
begin
 if filename not in ('original.r2.webp','thumbnail.r2.webp','original.r2.jpg','thumbnail.r2.jpg')
    or byte_size not between 1 and (case when filename like 'thumbnail.%' then 524288 else 5242880 end)
    or digest_hex !~ '^[0-9a-f]{64}$' then raise exception 'Invalid upload' using errcode='22023';end if;
 perform 1 from public.travel_records r where r.id=record_key and r.owner_id=actor and r.updated_at>now()-interval '24 hours' for update;
 if not found then raise exception 'Record not found' using errcode='P0002';end if;
 target:=actor::text||'/'||record_key::text||'/'||photo_key::text||'/'||filename;
 media_type:=case when filename like '%.webp' then 'image/webp' else 'image/jpeg' end;
 select * into matched from public.travel_r2_objects where path=target for update;
 if found then
  if matched.retired_at is not null or matched.sha256<>digest_hex or matched.size<>byte_size then
   raise exception 'Upload conflicts with reserved file' using errcode='23505';
  end if;
  return target;
 end if;
 if exists(select 1 from public.photos where id=photo_key)
 or exists(select 1 from public.travel_r2_objects where record_id=record_key and photo_id=photo_key and
    (retired_at is not null or mime<>media_type))
 or exists(select 1 from storage.objects where bucket_id='travel-photos' and
    name like actor::text||'/'||record_key::text||'/'||photo_key::text||'/%') then
  raise exception 'Upload conflicts with existing file' using errcode='23505';
 end if;
 if not exists(select 1 from public.travel_r2_objects where record_id=record_key and photo_id=photo_key) then
  if not (select r2_enabled from public.travel_media_settings) then raise exception 'R2 uploads disabled';end if;
  if (select count(*) from (select p.id from public.photos p where p.travel_record_id=record_key union
      select o.photo_id from public.travel_r2_objects o where o.record_id=record_key and o.retired_at is null) ids)>=20 then
   raise exception 'Photo limit exceeded' using errcode='23514';end if;
 end if;
 insert into public.travel_r2_objects(path,owner_id,record_id,photo_id,size,mime,sha256) values(target,actor,record_key,photo_key,byte_size,media_type,digest_hex);
 return target;
end;
$$;
revoke all on function public.travel_r2_reserve(uuid,uuid,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.travel_r2_reserve(uuid,uuid,uuid,text,integer,text) to service_role;

create function public.travel_r2_verify(object_key text,digest_hex text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.travel_r2_objects set ready=true where path=object_key and sha256=digest_hex and retired_at is null;
 return found;
end;
$$;
revoke all on function public.travel_r2_verify(text,text) from public,anon,authenticated;
grant execute on function public.travel_r2_verify(text,text) to service_role;

-- 이 뷰의 메타데이터는 검증된 각 저장소의 서버만 작성한다.
create schema if not exists private;
create view private.travel_photo_files as
 select name,owner_id,metadata,created_at from storage.objects where bucket_id='travel-photos' and name not like '%.r2.%'
 union all select path,owner_id::text,jsonb_build_object('size',size,'mimetype',mime),created_at
 from public.travel_r2_objects where ready and retired_at is null;
revoke all on private.travel_photo_files from public,anon,authenticated;

create or replace function public.validate_photo_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r public.travel_records; o private.travel_photo_files; t private.travel_photo_files; prefix text;
begin
  select * into r from public.travel_records where id = new.travel_record_id for update;
  if not found or r.owner_id <> new.owner_id or new.owner_id <> auth.uid() then
    raise exception 'Photo ownership mismatch' using errcode = '42501';
  end if;
  prefix := new.owner_id::text || '/' || r.id::text || '/' || new.id::text || '/';
  if split_part(new.original_path,'/',4) like 'original.r2.%' then
   if new.original_path<>prefix||'original.r2.'||(case when new.mime_type='image/webp' then 'webp' else 'jpg' end)
    or new.thumbnail_path<>replace(new.original_path,'/original.r2.','/thumbnail.r2.') or new.is_cover then
    raise exception 'Invalid R2 photo paths' using errcode='23514';end if;
   perform 1 from public.travel_r2_objects where path in (new.original_path,new.thumbnail_path) order by path for share;
  else
  if new.original_path not in (prefix || 'original.jpg', prefix || 'original.png', prefix || 'original.webp')
    or new.thumbnail_path <> prefix || (case when new.mime_type = 'image/webp' then 'thumbnail.webp' else 'thumbnail.jpg' end) or new.is_cover then
    raise exception 'Invalid photo paths or cover' using errcode = '23514';
  end if;
   perform 1 from storage.objects where bucket_id='travel-photos' and name in (new.original_path,new.thumbnail_path) order by name for share;
  end if;
  select * into o from private.travel_photo_files where name = new.original_path;
  select * into t from private.travel_photo_files where name = new.thumbnail_path;
  if (new.original_path in (prefix||'original.webp',prefix||'original.r2.webp')) <> (new.mime_type = 'image/webp')
    or (new.mime_type = 'image/webp' and (new.width > 1080 or new.file_size_bytes > 5242880))
    or o.name is null or t.name is null or o.owner_id is distinct from new.owner_id::text or t.owner_id is distinct from new.owner_id::text
    or (o.metadata->>'size')::bigint is distinct from new.file_size_bytes
    or o.metadata->>'mimetype' is distinct from new.mime_type
    or t.metadata->>'mimetype' is distinct from (case when new.mime_type = 'image/webp' then 'image/webp' else 'image/jpeg' end)
    or (t.metadata->>'size')::bigint > 524288 then
    raise exception 'Invalid storage objects or metadata' using errcode = '23514';
  end if;
  if new.width is null or new.height is null or new.width < 1 or new.height < 1
    or new.width::bigint * new.height > 40000000 then
    raise exception 'Invalid image dimensions' using errcode = '23514';
  end if;
  if (select count(*) from public.photos where travel_record_id = r.id) >= 20 then
    raise exception 'Photo limit exceeded' using errcode = '23514';
  end if;
  update public.travel_records set updated_at = now() where id = r.id;
  return new;
end;
$$;
create or replace function public.finalize_travel_record(record_id uuid)
returns public.travel_records language plpgsql security definer set search_path = '' as $$
declare
  record_row public.travel_records;
  photo_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into record_row from public.travel_records
    where id = record_id and owner_id = auth.uid() for update;
  if not found then
    raise exception 'Record not found' using errcode = 'P0002';
  end if;
  if record_row.status = 'complete' then
    return record_row;
  end if;
  select count(*) into photo_count from public.photos where travel_record_id = record_id;
  if photo_count < 1 or photo_count > 20 then
    raise exception 'A record must contain 1 to 20 photos' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.photos p
    where p.travel_record_id = record_id and (
      p.owner_id <> record_row.owner_id
      or p.original_path not like p.owner_id::text || '/' || record_id::text || '/' || p.id::text || '/original.%'
      or p.thumbnail_path <> p.owner_id::text || '/' || record_id::text || '/' || p.id::text || case when p.original_path like '%.r2.%' then '/thumbnail.r2.' else '/thumbnail.' end || case when p.mime_type='image/webp' then 'webp' else 'jpg' end
      or not exists (select 1 from private.travel_photo_files o where o.name = p.original_path)
      or not exists (select 1 from private.travel_photo_files o where o.name = p.thumbnail_path)
    )
  ) then
    raise exception 'Invalid photo ownership or missing storage object' using errcode = '23514';
  end if;
  if not exists (select 1 from public.photos where travel_record_id = record_id and is_cover) then
    update public.photos set is_cover = true where id = (
      select id from public.photos where travel_record_id = record_id order by display_order limit 1
    );
  end if;
  update public.travel_records set status = 'complete' where id = record_id returning * into record_row;
  return record_row;
end;
$$;
create or replace function public.travel_draft_files(record_id uuid)
returns table(photo_id uuid, object_path text)
language sql stable security definer set search_path='' as $$
 select split_part(o.name,'/',3)::uuid, o.name
 from public.travel_records r join private.travel_photo_files o on
 o.owner_id=r.owner_id::text and
 o.name like r.owner_id::text||'/'||r.id::text||'/%'
 where r.id=record_id and r.owner_id=auth.uid() and r.status='draft'
 and split_part(o.name,'/',3) ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
 and split_part(o.name,'/',4) in ('original.jpg','original.webp','original.r2.jpg','original.r2.webp') and array_length(string_to_array(o.name,'/'),1)=4
 and not exists(select 1 from public.photos p where p.id::text=split_part(o.name,'/',3))
 order by o.created_at,o.name limit 21;
$$;

create function public.travel_retire_r2_file() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.travel_r2_objects set retired_at=now(),next_sweep=now()+interval '1 day'
 where path=new.object_path and retired_at is null;
 return new;
end;
$$;
revoke all on function public.travel_retire_r2_file() from public,anon,authenticated;
create trigger travel_retire_r2_file after insert on public.storage_cleanup_jobs
 for each row when(new.object_path like '%.r2.%') execute function public.travel_retire_r2_file();

create function public.travel_queue_r2_orphans() returns void language plpgsql security definer set search_path='' as $$
declare item record;
begin
 for item in select o.path,o.record_id from public.travel_r2_objects o
  where (o.next_sweep<=now() or (o.retired_at is null and o.created_at<now()-interval '24 hours'
   and not exists(select 1 from public.photos p where o.path in (p.original_path,p.thumbnail_path))
   and not exists(select 1 from public.travel_records r where r.id=o.record_id and r.updated_at>now()-interval '24 hours')))
  order by o.record_id,o.path limit 100
 loop
  perform 1 from public.travel_records r where r.id=item.record_id for update;
  if exists(select 1 from public.travel_r2_objects o where o.path=item.path and (o.next_sweep<=now()
    or (o.retired_at is null and not exists(select 1 from public.photos p where o.path in (p.original_path,p.thumbnail_path))
      and not exists(select 1 from public.travel_records r where r.id=o.record_id and r.updated_at>now()-interval '24 hours')))) then
   update public.travel_r2_objects set next_sweep=null where path=item.path and next_sweep<=now();
   insert into public.storage_cleanup_jobs(object_path) values(item.path) on conflict(object_path) do nothing;
  end if;
 end loop;
end;
$$;
revoke all on function public.travel_queue_r2_orphans() from public,anon,authenticated;
grant execute on function public.travel_queue_r2_orphans() to service_role;

-- 원본 경로나 EXIF를 반환하지 않고 기존 공개 뷰와 같은 가시성 판정을 적용한다.
create function public.travel_thumbnail_paths(photo_ids uuid[]) returns table(photo_id uuid,object_path text)
language sql stable security definer set search_path='' as $$
 select p.id,p.thumbnail_path from public.photos p where p.id=any(photo_ids) and cardinality(photo_ids)<=20
 and (p.owner_id=auth.uid() or public.social_record_visible(p.travel_record_id));
$$;
revoke all on function public.travel_thumbnail_paths(uuid[]) from public;
grant execute on function public.travel_thumbnail_paths(uuid[]) to anon,authenticated;
