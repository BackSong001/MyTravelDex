-- 수동 전체 정리와 별도로 운영 스케줄은 퇴역한 R2 파일만 처리한다.
create function public.travel_claim_r2_cleanup()
returns setof public.storage_cleanup_jobs
language plpgsql security definer set search_path='' as $$
begin
 perform public.travel_queue_r2_orphans();
 return query
 update public.storage_cleanup_jobs j set locked_until=now()+interval '5 minutes'
 where j.id in (
   select q.id from public.storage_cleanup_jobs q
   join public.travel_r2_objects o on o.path=q.object_path and o.retired_at is not null
   where q.next_attempt_at<=now() and (q.locked_until is null or q.locked_until<now())
   order by q.created_at,q.id limit 100 for update of q skip locked
 ) returning j.*;
end;
$$;
revoke all on function public.travel_claim_r2_cleanup() from public,anon,authenticated;
grant execute on function public.travel_claim_r2_cleanup() to service_role;
