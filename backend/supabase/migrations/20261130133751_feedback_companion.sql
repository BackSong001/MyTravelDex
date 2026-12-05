begin;
alter table public.profiles add column companion jsonb;

create function public.save_companion(kind text,hat text,bag text,color text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare outfit jsonb;
begin
 perform public.social_lock_people('{}');
 if kind is null or kind not in ('squirrel','otter','cat','beaver') or hat is null or hat not in ('classic','trail','cap','none')
 or bag is null or bag not in ('classic','pack','satchel','none') or color is null or color not in ('classic','tide','fern','berry')
 then raise exception 'Invalid outfit' using errcode='22023'; end if;
 outfit:=jsonb_build_object('kind',kind,'hat',hat,'bag',bag,'color',color);
 update public.profiles set companion=outfit where id=auth.uid();
 return outfit;
end$$;
revoke all on function public.save_companion(text,text,text,text) from public,anon,authenticated;
grant execute on function public.save_companion(text,text,text,text) to authenticated;

create or replace function public.social_profile(target_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.social_visible_owner(target_id) then raise exception 'Profile not found' using errcode='PT404';end if;
 return public.social_author(target_id)||jsonb_build_object('companion',(select companion from public.profiles where id=target_id),'bio',(select bio from public.profiles where id=target_id),
 'travel_count',(select count(*) from public.travel_records r where owner_id=target_id and status='complete' and (owner_id=auth.uid() or public.social_record_visible(r.id))),
 'follower_count',(select count(*) from public.follows f where f.followee_id=target_id and public.social_visible_owner(f.follower_id) and public.social_pair_allowed(f.follower_id,target_id)),
 'following_count',(select count(*) from public.follows f where f.follower_id=target_id and public.social_visible_owner(f.followee_id) and public.social_pair_allowed(f.followee_id,target_id)),
 'following',exists(select 1 from public.follows where follower_id=auth.uid() and followee_id=target_id));
end$$;
commit;
