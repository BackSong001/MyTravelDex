import {afterAll, beforeAll, expect, test, vi} from 'vitest';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {TravelApi} from '../../frontend/src/api';
import {silenceClock} from '../../frontend/src/voice/types';

const cfg = JSON.parse(
  execFileSync(
    'node_modules/.bin/supabase',
    ['status', '-o', 'json', '--workdir', '/tmp/mytraveldex-sns-local'],
    {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']},
  ),
);
if (cfg.API_URL !== 'http://127.0.0.1:55321') throw Error('Requires isolated database');
const admin = new TravelApi(cfg.API_URL, cfg.SERVICE_ROLE_KEY),
  guest = new TravelApi(cfg.API_URL, cfg.ANON_KEY);
admin.token = cfg.SERVICE_ROLE_KEY;
const actors: {id: string; api: TravelApi}[] = [];
beforeAll(async () => {
  for (let i = 0; i < 2; i++) {
    const email = randomUUID() + '@example.test',
      password = randomUUID() + 'Ab!';
    const {id} = await admin.request('/auth/v1/admin/users', 'POST', {email, password, email_confirm: true});
    const api = new TravelApi(cfg.API_URL, cfg.ANON_KEY, id);
    actors.push({id, api});
    await api.login(email, password);
  }
});
afterAll(async () => {
  for (const {id, api} of actors) {
    const records = await api.request('/rest/v1/travel_records?select=id&owner_id=eq.' + id);
    for (const r of records) {
      const photos = await api.request(
        '/rest/v1/photos?select=original_path,thumbnail_path&travel_record_id=eq.' + r.id,
      );
      await api.rpc('delete_travel_record', {record_id: r.id});
      if (photos.length)
        await admin.request('/storage/v1/object/travel-photos', 'DELETE', {
          prefixes: photos.flatMap((p: any) => [p.original_path, p.thumbnail_path]),
        });
      const prefix = id + '/' + r.id;
      const clips = await admin.request('/storage/v1/object/list/travel-voice', 'POST', {prefix});
      if (clips.length)
        await admin.request('/storage/v1/object/travel-voice', 'DELETE', {
          prefixes: clips.map((x: {name: string}) => prefix + '/' + x.name),
        });
    }
    await admin.request('/rest/v1/locations?owner_id=eq.' + id, 'DELETE');
    await admin.request('/auth/v1/admin/users/' + id, 'DELETE');
  }
});

test('outfits are owner-only writes and inherit profile visibility', async () => {
  const [owner, other] = actors,
    outfit = {kind: 'beaver', hat: 'cap', bag: 'satchel', color: 'tide'};
  expect(await owner.api.rpc('save_companion', outfit)).toEqual(outfit);
  expect((await other.api.rpc('social_profile', {target_id: owner.id})).companion).toEqual(outfit);
  await expect(guest.rpc('save_companion', outfit)).rejects.toThrow();
  await expect(owner.api.rpc('save_companion', {...outfit, color: 'invalid'})).rejects.toThrow();
  await owner.api.rpc('social_set_block', {target_id: other.id, enabled: true});
  await expect(other.api.rpc('social_profile', {target_id: owner.id})).rejects.toThrow();
  await owner.api.rpc('social_set_block', {target_id: other.id, enabled: false});
});

const bytes = readFileSync('frontend/e2e/fixtures/social-thumbnail.jpg');
async function photoDraft({api, id}: (typeof actors)[number]) {
  const place = (
    await api.request('/rest/v1/locations', 'POST', {
      owner_id: id,
      latitude: 37,
      longitude: 127,
      source: 'manual',
    })
  )[0];
  const record = (
    await api.request('/rest/v1/travel_records', 'POST', {
      owner_id: id,
      location_id: place.id,
      start_date: '2026-10-01',
      end_date: '2026-10-01',
    })
  )[0].id;
  const photo = randomUUID(),
    root = id + '/' + record + '/' + photo + '/';
  for (const name of ['original.jpg', 'thumbnail.jpg'])
    await api.request('/storage/v1/object/travel-photos/' + root + name, 'POST', bytes, 'image/jpeg');
  await api.request('/rest/v1/photos', 'POST', {
    id: photo,
    owner_id: id,
    travel_record_id: record,
    original_path: root + 'original.jpg',
    thumbnail_path: root + 'thumbnail.jpg',
    mime_type: 'image/jpeg',
    width: 512,
    height: 341,
    file_size_bytes: bytes.length,
    display_order: 0,
  });
  return record;
}
test('voice job owns its clip, checks lease and completes one private record', async () => {
  const [owner, other] = actors,
    {api} = owner;
  const record = await photoDraft(owner);
  const clip = randomUUID(),
    args = {record_key: record, clip_key: clip};
  await expect(other.api.rpc('voice_prepare', args)).rejects.toThrow();
  const path = await api.rpc('voice_prepare', args);
  expect(await api.rpc('voice_prepare', args)).toBe(path);
  await expect(api.rpc('voice_submit', {clip_key: clip})).rejects.toThrow();
  await expect(
    other.api.request('/storage/v1/object/travel-voice/' + path, 'POST', bytes, 'audio/webm'),
  ).rejects.toThrow();
  await api.request('/storage/v1/object/travel-voice/' + path, 'POST', bytes, 'audio/webm');
  await expect(
    guest.request('/storage/v1/object/sign/travel-voice/' + path, 'POST', {expiresIn: 30}),
  ).rejects.toThrow();
  for (let i = 0; i < 2; i++) expect(await api.rpc('voice_submit', {clip_key: clip})).toBe('queued');
  await expect(api.rpc('voice_claim', {})).rejects.toThrow();
  const job = await admin.rpc('voice_claim', {});
  expect(job.clip_key).toBe(clip);
  expect(await admin.rpc('voice_claim', {})).toBeNull();
  const result = {
    clip_key: clip,
    lease_key: job.lease_key,
    heading: '공원',
    review: '바람이 시원했다.',
    failure: null,
  };
  await expect(admin.rpc('voice_finish', {...result, lease_key: randomUUID()})).rejects.toThrow();
  expect(await admin.rpc('voice_finish', result)).toBe('complete');
  expect(await admin.rpc('voice_finish', result)).toBe('complete');
  expect(await guest.request('/rest/v1/travel_records?id=eq.' + record)).toEqual([]);
  expect(await api.request('/rest/v1/travel_records?id=eq.' + record)).toMatchObject([
    {status: 'complete', visibility: 'private', content: result.review},
  ]);
  expect((await other.api.rpc('voice_status', {})).some((r: any) => r.clip_key === clip)).toBe(false);
  expect(await admin.rpc('voice_sweep', {})).toContain(path);
  await admin.request('/storage/v1/object/travel-voice', 'DELETE', {prefixes: [path]});
});

test('voice cancellation, edited drafts and expired leases leave the manual draft intact', async () => {
  const [owner] = actors,
    {api} = owner,
    record = await photoDraft(owner);
  const prepare = async () => {
    const clip = randomUUID(),
      path = await api.rpc('voice_prepare', {record_key: record, clip_key: clip});
    await api.request('/storage/v1/object/travel-voice/' + path, 'POST', bytes, 'audio/webm');
    await api.rpc('voice_submit', {clip_key: clip});
    const job = await admin.rpc('voice_claim', {});
    expect(job.clip_key).toBe(clip);
    return {clip_key: clip, lease_key: job.lease_key, heading: '전사', review: '바람 소리', failure: null};
  };
  const cancel = await prepare();
  expect(await api.rpc('voice_cancel', {clip_key: cancel.clip_key})).toBe('cancelled');
  await expect(admin.rpc('voice_finish', cancel)).rejects.toThrow();
  const edited = await prepare();
  await api.request('/rest/v1/travel_records?id=eq.' + record, 'PATCH', {content: '직접 남긴 여행평'});
  expect(await admin.rpc('voice_finish', edited)).toBe('cancelled');
  const expiring = await prepare();
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_mytraveldex-sns-test',
      'psql',
      '-X',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-d',
      'postgres',
    ],
    {
      input:
        "update private.voice_notes set lease_until=now()-interval '1 second' where id='" +
        expiring.clip_key +
        "';",
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  );
  await expect(admin.rpc('voice_finish', expiring)).rejects.toThrow();
  const second = await admin.rpc('voice_claim', {});
  expect(second.lease_key).not.toBe(expiring.lease_key);
  expect(
    await admin.rpc('voice_finish', {...expiring, lease_key: second.lease_key, failure: 'temporary'}),
  ).toBe('queued');
  const third = await admin.rpc('voice_claim', {});
  expect(
    await admin.rpc('voice_finish', {...expiring, lease_key: third.lease_key, failure: 'temporary'}),
  ).toBe('failed');
  expect(await api.request('/rest/v1/travel_records?id=eq.' + record)).toMatchObject([
    {content: '직접 남긴 여행평', visibility: 'private', status: 'draft'},
  ]);
});

test('deleting a draft removes the audio and keeps its account submission limit', async () => {
  const owner = actors[1],
    record = await photoDraft(owner);
  const photoPaths = await owner.api.request(
    '/rest/v1/photos?select=original_path,thumbnail_path&travel_record_id=eq.' + record,
  );
  let lastPath = '';
  for (let i = 0; i < 12; i++) {
    const clip = randomUUID();
    lastPath = await owner.api.rpc('voice_prepare', {record_key: record, clip_key: clip});
    if (i === 11)
      await owner.api.request('/storage/v1/object/travel-voice/' + lastPath, 'POST', bytes, 'audio/webm');
    else await owner.api.rpc('voice_cancel', {clip_key: clip});
  }
  await owner.api.rpc('delete_travel_record', {record_id: record});
  await admin.request('/storage/v1/object/travel-photos', 'DELETE', {
    prefixes: photoPaths.flatMap((p: any) => [p.original_path, p.thumbnail_path]),
  });
  expect(await owner.api.rpc('voice_status', {})).toEqual([]);
  expect(await admin.rpc('voice_sweep', {})).toContain(lastPath);
  await admin.request('/storage/v1/object/travel-voice', 'DELETE', {prefixes: [lastPath]});
  const next = await photoDraft(owner);
  await expect(
    owner.api.rpc('voice_prepare', {record_key: next, clip_key: randomUUID()}),
  ).rejects.toMatchObject({status: 429});
});

test('recording ends two seconds after speech or at the thirty-second limit', () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-11-01T00:00:00Z'));
    const tick = silenceClock();
    vi.advanceTimersByTime(2200);
    expect(tick(false)).toEqual({heard: false, end: false});
    expect(tick(true).end).toBe(false);
    vi.advanceTimersByTime(1999);
    expect(tick(false).end).toBe(false);
    vi.advanceTimersByTime(1);
    expect(tick(false)).toEqual({heard: true, end: true});
    const continuous = silenceClock();
    vi.advanceTimersByTime(29999);
    expect(continuous(true).end).toBe(false);
    vi.advanceTimersByTime(1);
    expect(continuous(true).end).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

test('실시간 텍스트는 본인의 원래 비공개 초안에 한 번만 저장한다', async () => {
  const [owner, other] = actors;
  const record = await photoDraft(owner);
  const [draft] = await owner.api.request('/rest/v1/travel_records?id=eq.' + record);
  const args = {record_key: record, clip_key: randomUUID(), expected_version: draft.updated_at, review: '제주도에서 걸었다.'};
  await expect(other.api.rpc('voice_live_save', args)).rejects.toThrow();
  await expect(owner.api.rpc('voice_live_save', {...args, expected_version: '2000-01-01T00:00:00Z'})).rejects.toThrow();
  expect(await owner.api.rpc('voice_live_save', args)).toBe('complete');
  expect(await owner.api.rpc('voice_live_save', args)).toBe('complete');
  const [saved] = await owner.api.request('/rest/v1/travel_records?id=eq.' + record);
  expect([saved.content, saved.status, saved.visibility]).toEqual([args.review, 'complete', 'private']);
});

test('앞 문장의 늦은 정돈은 다음 문장을 보존하고 저장에서 임시 전사를 제외한다', async () => {
  const {liveVoice} = await import('../../frontend/src/voice/live');
  let socket: Socket;
  class Socket {
    onopen?: () => void;
    onmessage?: (e: {data: string}) => void;
    send = vi.fn(); close = vi.fn();
    constructor() { socket = this; }
    emit(event: object) { this.onmessage?.({data: JSON.stringify(event)}); }
  }
  vi.stubGlobal('WebSocket', Socket);
  try {
    const display = vi.fn(), fallback = vi.fn();
    const voice = liveVoice('wss://example.test/voice/live', 'test-token', 'owner', 'clip', {journal:true, display, fallback});
    voice.prepare(); socket!.onopen?.(); socket!.emit({type:'ready', mode:'journal'});
    socket!.emit({type:'final', segment:0, text:'제주에 갔다'});
    socket!.emit({type:'partial', segment:1, text:'바다'});
    socket!.emit({type:'polished', segment:0, text:'제주에 갔다.', source:'qwen'});
    expect(display).toHaveBeenLastCalledWith({raw:'제주에 갔다 바다', journal:'제주에 갔다.', text:'제주에 갔다. 바다'});
    const saved = voice.finish();
    socket!.emit({type:'done', count:1});
    expect(await saved).toBe('제주에 갔다.');
    expect(fallback).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

test.skipIf(!process.env.VOICE_LIVE_AUTH_TEST)('실시간 서버는 다른 소유자와 만료된 세션의 오디오 전송을 허용하지 않는다', async () => {
  const [owner, other] = actors;
  for (const [token, id] of [[owner.api.token, other.id], ['invalid-session-token', owner.id]]) {
    const events: string[] = [];
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(process.env.VOICE_LIVE_AUTH_TEST!);
      ws.onopen = () => ws.send(JSON.stringify({token, owner: id, clip: randomUUID()}));
      ws.onmessage = e => events.push(JSON.parse(String(e.data)).type);
      ws.onerror = () => reject(Error('Trial socket unavailable'));
      ws.onclose = () => resolve();
    });
    expect(events).not.toContain('ready');
  }
});
