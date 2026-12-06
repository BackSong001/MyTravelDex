-- FR-TERMS-CONSENT-01: 최초 로그인 및 미동의 전체 계정의 필수 약관(이용약관·개인정보·위치·사진) 동의를 서버에 기록한다.
begin;

alter table public.profiles
  add column if not exists terms_version text,
  add column if not exists terms_accepted_at timestamptz;

create or replace function public.profile_setup_status()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare profile public.profiles;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into profile from public.profiles where id=auth.uid();
  if not found then raise exception 'Profile not found' using errcode='P0002'; end if;
  return jsonb_build_object(
    'profile_setup_complete', profile.profile_setup_complete,
    'terms_version', profile.terms_version,
    'terms_accepted_at', profile.terms_accepted_at
  );
end;
$$;

create or replace function public.accept_terms(version text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  profile public.profiles;
  chosen text := regexp_replace(coalesce(version, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g');
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if char_length(chosen) not between 1 and 32 or chosen !~ '[^[:space:]]' then
    raise exception 'A valid terms version is required' using errcode='22023';
  end if;
  update public.profiles
    set terms_version = chosen, terms_accepted_at = now()
    where id = auth.uid()
    returning * into profile;
  if not found then raise exception 'Profile not found' using errcode='P0002'; end if;
  return jsonb_build_object(
    'terms_version', profile.terms_version,
    'terms_accepted_at', profile.terms_accepted_at
  );
end;
$$;

revoke all on function public.profile_setup_status() from public, anon, authenticated;
grant execute on function public.profile_setup_status() to authenticated;
revoke all on function public.accept_terms(text) from public, anon, authenticated;
grant execute on function public.accept_terms(text) to authenticated;

notify pgrst, 'reload schema';
commit;
