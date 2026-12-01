-- 쓰기 전에 실제 저장 바이트를 예약하고, R2 삭제 확인 뒤에만 공간을 돌려준다.
alter table public.travel_media_settings
  add column r2_reserved_bytes bigint not null default 0 check (r2_reserved_bytes >= 0);
revoke update on public.travel_media_settings from service_role;
grant update (r2_enabled) on public.travel_media_settings to service_role;

create table private.r2_photo_reservations (
  path text primary key,
  size integer not null check (size between 1 and 5242880),
  last_write_at timestamptz not null default clock_timestamp()
);
revoke all on private.r2_photo_reservations from public, anon, authenticated, service_role;
alter table private.r2_photo_reservations enable row level security;

-- 이미 삭제했을 수도 있는 퇴역 파일도 실물 삭제가 재확인될 때까지 계산한다.
insert into private.r2_photo_reservations(path, size, last_write_at)
  select path, size, created_at from public.travel_r2_objects;
update public.travel_media_settings set r2_reserved_bytes =
  (select coalesce(sum(size), 0) from private.r2_photo_reservations);
insert into public.storage_cleanup_jobs(object_path)
  select path from public.travel_r2_objects where retired_at is not null
  on conflict (object_path) do nothing;

create function private.reserve_r2_photo(object_key text, byte_size integer)
returns void language plpgsql set search_path = '' as $$
begin
  insert into private.r2_photo_reservations(path, size) values (object_key, byte_size)
    on conflict (path) do nothing;
  if found then
    update public.travel_media_settings set r2_reserved_bytes = r2_reserved_bytes + byte_size
      where singleton and r2_reserved_bytes + byte_size <= 9000000000;
    if not found then raise exception 'Photo storage full' using errcode = 'PT507'; end if;
  else
    update private.r2_photo_reservations set last_write_at = clock_timestamp()
      where path = object_key and size = byte_size;
    if not found then raise exception 'Upload size conflict' using errcode = '23505'; end if;
  end if;
end;
$$;
revoke all on function private.reserve_r2_photo(text,integer) from public, anon, authenticated, service_role;

alter function public.travel_r2_reserve(uuid,uuid,uuid,text,integer,text) set schema private;
revoke all on function private.travel_r2_reserve(uuid,uuid,uuid,text,integer,text) from public, anon, authenticated, service_role;
create function public.travel_r2_reserve(actor uuid, record_key uuid, photo_key uuid, filename text, byte_size integer, digest_hex text)
returns text language plpgsql security definer set search_path = '' as $$
declare object_key text;
begin
  object_key := private.travel_r2_reserve(actor,record_key,photo_key,filename,byte_size,digest_hex);
  perform private.reserve_r2_photo(object_key,byte_size);
  return object_key;
end;
$$;
revoke all on function public.travel_r2_reserve(uuid,uuid,uuid,text,integer,text) from public, anon, authenticated;
grant execute on function public.travel_r2_reserve(uuid,uuid,uuid,text,integer,text) to service_role;

drop function public.social_avatar_reserve(uuid,uuid,text);
create function public.social_avatar_reserve(actor uuid, asset uuid, digest text, byte_size integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare avatar public.profile_avatar_assets; target text;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  perform 1 from public.profiles where id=actor and not social_suspended for update;
  if not found then raise exception 'Account unavailable' using errcode='42501'; end if;
  if asset is null or digest is null or digest !~ '^[a-f0-9]{64}$' then raise exception 'Invalid asset' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(asset::text,0));
  select * into avatar from public.profile_avatar_assets where id=asset for update;
  if found then
    if avatar.owner_id<>actor or avatar.sha256<>digest or avatar.retired_at is not null then
      raise exception 'Avatar UUID payload conflict' using errcode='22023';
    end if;
  else
    target := case when (select r2_enabled from public.travel_media_settings where singleton)
      then 'avatars/'||actor::text||'/'||asset::text||'.r2.jpg' else actor::text||'/'||asset::text||'.jpg' end;
    insert into public.profile_avatar_assets(id,owner_id,object_path,sha256)
      values(asset,actor,target,digest) returning * into avatar;
  end if;
  if avatar.object_path like 'avatars/%' and not avatar.verified then
    if byte_size is null or byte_size not between 1 and 524288 then raise exception 'Invalid avatar size' using errcode='22023'; end if;
    perform private.reserve_r2_photo(avatar.object_path,byte_size);
  end if;
  return jsonb_build_object('path',avatar.object_path,'verified',avatar.verified);
end;
$$;
revoke all on function public.social_avatar_reserve(uuid,uuid,text,integer) from public, anon, authenticated;
grant execute on function public.social_avatar_reserve(uuid,uuid,text,integer) to service_role;

create or replace function public.can_upload_photo(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.travel_records r
    where r.owner_id = auth.uid() and r.id::text = split_part(object_name, '/', 2)
      and split_part(object_name, '/', 1) = auth.uid()::text
      and r.updated_at > now() - interval '24 hours'
      and object_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/(original\.(jpg|png|webp)|thumbnail\.(jpg|webp))$'
      and ((select not r2_enabled from public.travel_media_settings where singleton) or exists (
        select 1 from storage.objects o where o.bucket_id='travel-photos' and o.owner_id=r.owner_id::text
          and o.name<>object_name and o.name like r.owner_id::text||'/'||r.id::text||'/'||split_part(object_name,'/',3)||'/%'
      ))
  );
$$;

-- 계정 삭제로 아바타 행이 없어져도 기존 R2 정리 작업에 파일 경로가 남는다.
create function private.queue_r2_avatar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.storage_cleanup_jobs(object_path) values (new.object_path) on conflict do nothing;
  return null;
end;
$$;
revoke all on function private.queue_r2_avatar() from public, anon, authenticated, service_role;
create trigger queue_r2_avatar before insert on public.avatar_cleanup_jobs
  for each row when (new.object_path like 'avatars/%') execute function private.queue_r2_avatar();

create or replace function public.travel_claim_r2_cleanup()
returns setof public.storage_cleanup_jobs language plpgsql security definer set search_path='' as $$
begin
  perform public.travel_queue_r2_orphans();
  perform public.social_avatar_cleanup();
  return query
    update public.storage_cleanup_jobs j set locked_until=now()+interval '5 minutes'
    where j.id in (
      select q.id from public.storage_cleanup_jobs q
      where (q.object_path like 'avatars/%' or exists (
        select 1 from public.travel_r2_objects o where o.path=q.object_path and o.retired_at is not null))
        and q.next_attempt_at<=now() and (q.locked_until is null or q.locked_until<now())
      order by q.created_at,q.id limit 100 for update of q skip locked
    ) returning j.*;
end;
$$;

create function private.release_r2_photo() returns trigger language plpgsql security definer set search_path='' as $$
declare reservation private.r2_photo_reservations; safe_after timestamptz;
begin
  select * into reservation from private.r2_photo_reservations where path=old.object_path for update;
  if not found then return null; end if;
  -- 이미 허가된 Edge PUT이 늦게 끝날 수 있어 실행 수명보다 긴 간격 뒤 DELETE를 한 번 더 확인한다.
  safe_after := reservation.last_write_at + interval '15 minutes';
  if safe_after > clock_timestamp() then
    insert into public.storage_cleanup_jobs(object_path,next_attempt_at) values(old.object_path,safe_after)
      on conflict(object_path) do nothing;
  else
    delete from private.r2_photo_reservations where path=old.object_path;
    update public.travel_media_settings set r2_reserved_bytes=r2_reserved_bytes-reservation.size where singleton;
  end if;
  return null;
end;
$$;
revoke all on function private.release_r2_photo() from public, anon, authenticated, service_role;
create trigger release_r2_photo after delete on public.storage_cleanup_jobs
  for each row when (old.object_path like '%.r2.%') execute function private.release_r2_photo();
notify pgrst, 'reload schema';
