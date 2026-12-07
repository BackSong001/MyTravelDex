-- FR-PUSH-NOTIF-01: Firebase FCM 푸시 토큰·알림 설정·발송 큐(private.push_jobs) 및 자동 적재 트리거.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  token text not null check (char_length(token) between 10 and 4096),
  platform text not null check (platform in ('android', 'ios', 'web')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, token)
);
create index if not exists push_tokens_owner_idx on public.push_tokens(owner_id);
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from public, anon, authenticated;
grant select, insert, update, delete on public.push_tokens to authenticated;
create policy push_tokens_select_own on public.push_tokens for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy push_tokens_insert_own on public.push_tokens for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy push_tokens_update_own on public.push_tokens for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy push_tokens_delete_own on public.push_tokens for delete to authenticated
  using ((select auth.uid()) = owner_id);

create table if not exists public.notification_preferences (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  push_enabled boolean not null default true,
  likes boolean not null default true,
  comments boolean not null default true,
  follows boolean not null default true,
  friend_posts boolean not null default true,
  events boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.notification_preferences enable row level security;
revoke all on public.notification_preferences from public, anon, authenticated;
grant select, insert, update on public.notification_preferences to authenticated;
create policy notification_preferences_select_own on public.notification_preferences for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy notification_preferences_insert_own on public.notification_preferences for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy notification_preferences_update_own on public.notification_preferences for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create table if not exists private.push_jobs (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('like', 'comment', 'reply', 'follow', 'friend_post', 'benefit_event')),
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  dedupe_key text unique,
  status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'failed')),
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists push_jobs_pending_idx on private.push_jobs(created_at) where status = 'pending';
alter table private.push_jobs enable row level security;
revoke all on private.push_jobs from public, anon, authenticated;

-- 소셜 알림(좋아요·댓글·답글·팔로우) INSERT 시 설정·차단을 확인해 푸시 큐에 적재한다.
create or replace function private.enqueue_social_push()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  actor_name text;
  prefs public.notification_preferences;
  allowed boolean;
  push_title text;
  push_body text;
  push_path text;
begin
  if exists (
    select 1 from public.account_blocks b
    where (b.blocker_id = new.recipient_id and b.blocked_id = new.actor_id)
       or (b.blocker_id = new.actor_id and b.blocked_id = new.recipient_id)
  ) then
    return new;
  end if;

  select * into prefs from public.notification_preferences where owner_id = new.recipient_id;
  allowed := coalesce(prefs.push_enabled, true) and case new.kind
    when 'like' then coalesce(prefs.likes, true)
    when 'comment' then coalesce(prefs.comments, true)
    when 'reply' then coalesce(prefs.comments, true)
    when 'follow' then coalesce(prefs.follows, true)
    else false
  end;
  if not allowed then
    return new;
  end if;

  select coalesce(nullif(btrim(display_name), ''), '여행자') into actor_name
    from public.profiles where id = new.actor_id;

  if new.kind = 'like' then
    push_title := '새 좋아요';
    push_body := actor_name || '님이 내 여행 기록에 좋아요를 눌렀어요.';
    push_path := '/record/' || coalesce(new.record_id::text, '');
  elsif new.kind = 'comment' then
    push_title := '새 댓글';
    push_body := actor_name || '님이 내 여행 기록에 댓글을 남겼어요.';
    push_path := '/record/' || coalesce(new.record_id::text, '');
  elsif new.kind = 'reply' then
    push_title := '새 답글';
    push_body := actor_name || '님이 내 댓글에 답글을 남겼어요.';
    push_path := '/record/' || coalesce(new.record_id::text, '');
  else
    push_title := '새 팔로워';
    push_body := actor_name || '님이 나를 팔로우하기 시작했어요.';
    push_path := '/feed';
  end if;

  insert into private.push_jobs (recipient_id, kind, title, body, data, dedupe_key)
  values (
    new.recipient_id,
    new.kind,
    push_title,
    push_body,
    jsonb_strip_nulls(jsonb_build_object(
      'kind', new.kind,
      'record_id', new.record_id,
      'comment_id', new.comment_id,
      'actor_id', new.actor_id,
      'path', push_path
    )),
    'social:' || new.id::text
  )
  on conflict (dedupe_key) do nothing;

  return new;
end;
$$;
revoke all on function private.enqueue_social_push() from public, anon, authenticated;

drop trigger if exists social_notifications_enqueue_push on public.social_notifications;
create trigger social_notifications_enqueue_push
  after insert on public.social_notifications
  for each row execute function private.enqueue_social_push();

-- 팔로우한 친구가 새 공개 여행 기록을 처음 완료(draft -> complete)할 때만 팔로워에게 푸시 적재한다.
create or replace function private.enqueue_friend_post_push()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  author_name text;
  trip_title text;
begin
  if not (old.status = 'draft' and new.status = 'complete' and new.visibility = 'public') then
    return new;
  end if;

  select coalesce(nullif(btrim(display_name), ''), '여행자') into author_name
    from public.profiles where id = new.owner_id;
  trip_title := coalesce(nullif(btrim(new.title), ''), '새 여행 기록');

  insert into private.push_jobs (recipient_id, kind, title, body, data, dedupe_key)
  select
    f.follower_id,
    'friend_post',
    author_name || '님의 새 여행 기록',
    trip_title,
    jsonb_build_object(
      'kind', 'friend_post',
      'record_id', new.id,
      'actor_id', new.owner_id,
      'path', '/record/' || new.id::text
    ),
    'friend_post:' || f.follower_id::text || ':' || new.id::text
  from public.follows f
  left join public.notification_preferences np on np.owner_id = f.follower_id
  where f.followee_id = new.owner_id
    and f.follower_id <> new.owner_id
    and coalesce(np.push_enabled, true)
    and coalesce(np.friend_posts, true)
    and not exists (
      select 1 from public.account_blocks b
      where (b.blocker_id = f.follower_id and b.blocked_id = new.owner_id)
         or (b.blocker_id = new.owner_id and b.blocked_id = f.follower_id)
    )
  on conflict (dedupe_key) do nothing;

  return new;
end;
$$;
revoke all on function private.enqueue_friend_post_push() from public, anon, authenticated;

drop trigger if exists travel_records_enqueue_friend_post_push on public.travel_records;
create trigger travel_records_enqueue_friend_post_push
  after update of status on public.travel_records
  for each row execute function private.enqueue_friend_post_push();

-- 클라이언트 RPC: 기기 푸시 토큰 등록·삭제 및 항목별 알림 설정 조회·수정
create or replace function public.upsert_push_token(p_token text, p_platform text default 'android')
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  cleaned text := btrim(coalesce(p_token, ''));
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if char_length(cleaned) not between 10 and 4096 then raise exception 'Invalid push token' using errcode = '22023'; end if;
  if p_platform not in ('android', 'ios', 'web') then raise exception 'Invalid platform' using errcode = '22023'; end if;
  -- 같은 기기 토큰이 이전 계정에 묶여 있었다면 현재 계정으로 소유권을 옮긴다.
  delete from public.push_tokens where token = cleaned and owner_id <> auth.uid();
  insert into public.push_tokens (owner_id, token, platform, updated_at)
  values (auth.uid(), cleaned, p_platform, now())
  on conflict (owner_id, token) do update set platform = excluded.platform, updated_at = now();
end;
$$;

create or replace function public.delete_push_token(p_token text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  delete from public.push_tokens where owner_id = auth.uid() and token = btrim(coalesce(p_token, ''));
end;
$$;

create or replace function public.get_notification_preferences()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  prefs public.notification_preferences;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into prefs from public.notification_preferences where owner_id = auth.uid();
  return jsonb_build_object(
    'push_enabled', coalesce(prefs.push_enabled, true),
    'likes', coalesce(prefs.likes, true),
    'comments', coalesce(prefs.comments, true),
    'follows', coalesce(prefs.follows, true),
    'friend_posts', coalesce(prefs.friend_posts, true),
    'events', coalesce(prefs.events, true)
  );
end;
$$;

create or replace function public.update_notification_preferences(p_prefs jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  cur public.notification_preferences;
  next_push boolean;
  next_likes boolean;
  next_comments boolean;
  next_follows boolean;
  next_friend_posts boolean;
  next_events boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_prefs is null or jsonb_typeof(p_prefs) <> 'object' then
    raise exception 'Preferences object required' using errcode = '22023';
  end if;
  select * into cur from public.notification_preferences where owner_id = auth.uid();
  next_push := coalesce((p_prefs->>'push_enabled')::boolean, cur.push_enabled, true);
  next_likes := coalesce((p_prefs->>'likes')::boolean, cur.likes, true);
  next_comments := coalesce((p_prefs->>'comments')::boolean, cur.comments, true);
  next_follows := coalesce((p_prefs->>'follows')::boolean, cur.follows, true);
  next_friend_posts := coalesce((p_prefs->>'friend_posts')::boolean, cur.friend_posts, true);
  next_events := coalesce((p_prefs->>'events')::boolean, cur.events, true);

  insert into public.notification_preferences (
    owner_id, push_enabled, likes, comments, follows, friend_posts, events, updated_at
  )
  values (
    auth.uid(), next_push, next_likes, next_comments, next_follows, next_friend_posts, next_events, now()
  )
  on conflict (owner_id) do update set
    push_enabled = excluded.push_enabled,
    likes = excluded.likes,
    comments = excluded.comments,
    follows = excluded.follows,
    friend_posts = excluded.friend_posts,
    events = excluded.events,
    updated_at = now()
  returning * into cur;

  return jsonb_build_object(
    'push_enabled', cur.push_enabled,
    'likes', cur.likes,
    'comments', cur.comments,
    'follows', cur.follows,
    'friend_posts', cur.friend_posts,
    'events', cur.events
  );
end;
$$;

-- 서버(service_role) 전용 RPC: 큐 잠금 조회·결과 기록·지역 이벤트 일괄 적재·무효 토큰 정리
create or replace function public.push_claim_jobs(p_limit integer default 50)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  lim integer := greatest(1, least(coalesce(p_limit, 50), 100));
  claimed jsonb;
begin
  with picked as (
    select id from private.push_jobs
    where status = 'pending' and attempts < 5
    order by created_at asc
    limit lim
    for update skip locked
  ), updated as (
    update private.push_jobs j
    set status = 'processing', attempts = j.attempts + 1
    from picked p
    where j.id = p.id
    returning j.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', u.id,
    'recipient_id', u.recipient_id,
    'kind', u.kind,
    'title', u.title,
    'body', u.body,
    'data', u.data,
    'tokens', coalesce((
      select jsonb_agg(jsonb_build_object('token', t.token, 'platform', t.platform))
      from public.push_tokens t where t.owner_id = u.recipient_id
    ), '[]'::jsonb)
  )), '[]'::jsonb) into claimed
  from updated u;
  return claimed;
end;
$$;

create or replace function public.push_finish_job(p_job_id uuid, p_status text, p_error text default null, p_invalid_tokens text[] default '{}')
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_status not in ('sent', 'pending', 'failed') then
    raise exception 'Invalid job status' using errcode = '22023';
  end if;
  update private.push_jobs
    set status = p_status,
        last_error = p_error,
        sent_at = case when p_status = 'sent' then now() else sent_at end
    where id = p_job_id;
  if coalesce(array_length(p_invalid_tokens, 1), 0) > 0 then
    delete from public.push_tokens where token = any(p_invalid_tokens);
  end if;
end;
$$;

create or replace function public.push_enqueue_event(p_campaign_id text, p_title text, p_body text, p_region_name text default null)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  inserted integer;
begin
  if btrim(coalesce(p_campaign_id, '')) = '' or btrim(coalesce(p_title, '')) = '' or btrim(coalesce(p_body, '')) = '' then
    raise exception 'campaign_id, title and body are required' using errcode = '22023';
  end if;
  insert into private.push_jobs (recipient_id, kind, title, body, data, dedupe_key)
  select distinct
    t.owner_id,
    'benefit_event',
    btrim(p_title),
    btrim(p_body),
    jsonb_strip_nulls(jsonb_build_object(
      'kind', 'benefit_event',
      'event_id', btrim(p_campaign_id),
      'region_name', nullif(btrim(coalesce(p_region_name, '')), ''),
      'path', '/map'
    )),
    'benefit_event:' || t.owner_id::text || ':' || btrim(p_campaign_id)
  from public.push_tokens t
  left join public.notification_preferences np on np.owner_id = t.owner_id
  where coalesce(np.push_enabled, true) and coalesce(np.events, true)
  on conflict (dedupe_key) do nothing;
  get diagnostics inserted = row_count;
  return inserted;
end;
$$;

revoke all on function public.upsert_push_token(text, text) from public, anon, authenticated;
grant execute on function public.upsert_push_token(text, text) to authenticated;
revoke all on function public.delete_push_token(text) from public, anon, authenticated;
grant execute on function public.delete_push_token(text) to authenticated;
revoke all on function public.get_notification_preferences() from public, anon, authenticated;
grant execute on function public.get_notification_preferences() to authenticated;
revoke all on function public.update_notification_preferences(jsonb) from public, anon, authenticated;
grant execute on function public.update_notification_preferences(jsonb) to authenticated;

revoke all on function public.push_claim_jobs(integer) from public, anon, authenticated;
grant execute on function public.push_claim_jobs(integer) to service_role;
revoke all on function public.push_finish_job(uuid, text, text, text[]) from public, anon, authenticated;
grant execute on function public.push_finish_job(uuid, text, text, text[]) to service_role;
revoke all on function public.push_enqueue_event(text, text, text, text) from public, anon, authenticated;
grant execute on function public.push_enqueue_event(text, text, text, text) to service_role;

-- pg_net 자동 발송 트리거 (원격 환경에서 push_dispatch_config 설정 시 즉시 push-dispatch 호출)
create extension if not exists pg_net;

create table if not exists private.push_dispatch_config (
  id boolean primary key default true check (id),
  dispatch_url text not null,
  dispatch_secret text not null,
  updated_at timestamptz not null default now()
);

revoke all on table private.push_dispatch_config from public, anon, authenticated;

create or replace function public.push_set_dispatch_config(p_url text, p_secret text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if btrim(coalesce(p_url, '')) = '' or btrim(coalesce(p_secret, '')) = '' then
    raise exception 'url and secret are required' using errcode = '22023';
  end if;
  insert into private.push_dispatch_config (id, dispatch_url, dispatch_secret, updated_at)
  values (true, btrim(p_url), btrim(p_secret), now())
  on conflict (id) do update set
    dispatch_url = excluded.dispatch_url,
    dispatch_secret = excluded.dispatch_secret,
    updated_at = now();
end;
$$;

revoke all on function public.push_set_dispatch_config(text, text) from public, anon, authenticated;
grant execute on function public.push_set_dispatch_config(text, text) to service_role;

create or replace function private.push_jobs_trigger_dispatch()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  cfg private.push_dispatch_config;
begin
  if to_regnamespace('net') is null then
    return null;
  end if;
  select * into cfg from private.push_dispatch_config where id = true;
  if not found or btrim(cfg.dispatch_url) = '' or btrim(cfg.dispatch_secret) = '' then
    return null;
  end if;
  perform net.http_post(
    url := cfg.dispatch_url,
    body := jsonb_build_object('mode', 'drain'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || cfg.dispatch_secret
    ),
    timeout_milliseconds := 5000
  );
  return null;
exception when others then
  return null;
end;
$$;

drop trigger if exists push_jobs_notify_dispatch on private.push_jobs;
create trigger push_jobs_notify_dispatch
  after insert on private.push_jobs
  for each statement execute function private.push_jobs_trigger_dispatch();

notify pgrst, 'reload schema';
commit;
