// 실제 격리 Auth·DB·Edge 호출과 인메모리 R2 객체 응답을 분리해 검증한다.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import { Image } from 'imagescript';
import { encodeAvatar } from '../supabase/functions/_shared/avatar';
import { TravelApi } from '../../frontend/src/api';

vi.mock('https://deno.land/x/imagescript@1.3.0/mod.ts', () => import('imagescript'));
const failedDeletes = vi.hoisted(() => new Set<string>());

const objects = vi.hoisted(() => new Map<string, { size: number; digest: string }>());
vi.mock('../supabase/functions/_shared/r2.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('../supabase/functions/_shared/r2')>();
  return {
    ...original,
    r2Fetch: async (path: string, method: string, init: RequestInit = {}) => {
      if (method === 'PUT') {
        const existing = objects.has(path);
        expect(new Headers(init.headers).get('if-none-match')).toBe('*');
        if (!existing) {
          objects.set(path, {
            size: (init.body as Uint8Array).byteLength,
            digest: new Headers(init.headers).get('x-amz-meta-sha256')!,
          });
        }
        return new Response(null, { status: existing ? 412 : 200 });
      }
      const obj = objects.get(path);
      if (method === 'HEAD' && obj) {
        return new Response(null, {
          headers: { 'content-length': String(obj.size), 'x-amz-meta-sha256': obj.digest },
        });
      }
      if (method === 'DELETE') {
        if (failedDeletes.has(path)) return new Response(null, { status: 503 });
        objects.delete(path);
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 404 });
    },
    r2Request: async (path: string) => new Request('https://private-bucket.invalid/' + path),
  };
});
function isolatedConfig() {
  const cfg = JSON.parse(
    execFileSync('node_modules/.bin/supabase', [
      'status',
      '--workdir',
      '/tmp/mytraveldex-sns-local',
      '-o',
      'json',
    ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
  );
  if (cfg.API_URL !== 'http://127.0.0.1:55321') throw Error('Only isolated Local is allowed');
  return cfg;
}

function localSql(sql: string) {
  return execFileSync('docker', ['exec', '-i', 'supabase_db_mytraveldex-sns-test', 'psql',
    '-U', 'postgres', '-d', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1'], {
    input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
  }).trim();
}

function clearTestR2(record: string, avatar?: string) {
  const paths = `select path from public.travel_r2_objects where record_id='${record}'`;
  const owned = avatar ? `path in (${paths}) or path='${avatar}'` : `path in (${paths})`;
  // 모의 버킷을 비운 뒤 이 테스트가 예약한 바이트만 같은 삭제 확인 경로로 회수한다.
  localSql(`begin;
    update private.r2_photo_reservations set last_write_at=now()-interval '20 minutes' where ${owned};
    insert into public.storage_cleanup_jobs(object_path) select path from private.r2_photo_reservations
      where ${owned} on conflict do nothing;
    delete from public.storage_cleanup_jobs where object_path in
      (select path from private.r2_photo_reservations where ${owned});
    delete from public.travel_r2_objects where record_id='${record}';
    commit;`);
}

test('R2 new upload, interrupted retry, authorized reading, deletion and legacy routing', async () => {
  const cfg = isolatedConfig();
  const admin = new TravelApi(cfg.API_URL, cfg.SERVICE_ROLE_KEY),
    owner = new TravelApi(cfg.API_URL, cfg.ANON_KEY),
    guest = new TravelApi(cfg.API_URL, cfg.ANON_KEY);
  admin.token = cfg.SERVICE_ROLE_KEY;
  let handler!: (req: Request) => Promise<Response>;
  const env: Record<string, string> = {
    SUPABASE_URL: cfg.API_URL,
    SUPABASE_SERVICE_ROLE_KEY: cfg.SERVICE_ROLE_KEY,
    R2_CLEANUP_TOKEN: 'local-cleanup-only',
    SUPABASE_ANON_KEY: cfg.ANON_KEY,
  };
  vi.stubGlobal('Deno', {
    env: { get: (k: string) => env[k] },
    serve: (fn: typeof handler) => {
      handler = fn;
    },
  });
  await import('../supabase/functions/photo-upload/index');
  const upload = handler;
  await import('../supabase/functions/photo-url/index');
  const sign = handler;
  await import('../supabase/functions/cleanup-storage/index');
  const cleanup = handler;
  const email = randomUUID() + '@example.test', password = randomUUID() + 'Aa1!';
  const u = await admin.request('/auth/v1/admin/users', 'POST', { email, password, email_confirm: true });
  let record = '', location = '';
  const photo = randomUUID(), bytes = readFileSync('frontend/e2e/fixtures/social-thumbnail.jpg');
  const settings = '/rest/v1/travel_media_settings?singleton=eq.true';
  const originalMode = (await admin.request(settings))[0].r2_enabled;
  try {
    await owner.login(email, password);
    location = (await owner.request('/rest/v1/locations', 'POST', {
      owner_id: u.id,
      latitude: 37,
      longitude: 127,
      source: 'manual',
    }))[0].id;
    record = (await owner.request('/rest/v1/travel_records', 'POST', {
      owner_id: u.id,
      location_id: location,
      start_date: '2026-11-01',
      end_date: '2026-11-01',
      visibility: 'private',
    }))[0].id;
    const args = { record_id: record, photo_id: photo };
    const root = u.id + '/' + record + '/' + photo + '/';
    async function put(file: string, body: Buffer = bytes) {
      return upload(
        new Request('http://edge.test/upload?' + new URLSearchParams({ record, photo, file }), {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + owner.token, 'Content-Type': 'image/jpeg' },
          body,
        }),
      );
    }
    await admin.request(settings, 'PATCH', { r2_enabled: false });
    expect((await owner.rpc('travel_photo_upload_plan', args)).provider).toBe('supabase');
    await admin.request(settings, 'PATCH', { r2_enabled: true });
    expect((await owner.rpc('travel_photo_upload_plan', args)).provider).toBe('r2');
    await expect(owner.request('/storage/v1/object/travel-photos/' + root + 'original.jpg', 'POST', bytes, 'image/jpeg'))
      .rejects.toThrow();
    expect((await put('original.r2.jpg')).status).toBe(200);
    expect((await put('original.r2.jpg')).status).toBe(200);
    expect((await put('original.r2.jpg', Buffer.concat([bytes, Buffer.from([1])]))).status).toBe(409);
    expect(await owner.rpc('travel_draft_files', { record_id: record })).toContainEqual({
      photo_id: photo,
      object_path: root + 'original.r2.jpg',
    });
    const row = {
      id: photo,
      owner_id: u.id,
      travel_record_id: record,
      original_path: root + 'original.r2.jpg',
      thumbnail_path: root + 'thumbnail.r2.jpg',
      mime_type: 'image/jpeg',
      width: 512,
      height: 341,
      file_size_bytes: bytes.byteLength,
      display_order: 0,
    };
    await expect(owner.request('/rest/v1/photos', 'POST', row)).rejects.toThrow();
    await admin.request(settings, 'PATCH', { r2_enabled: false });
    expect((await owner.rpc('travel_photo_upload_plan', args)).files).toEqual({
      'original.jpg': bytes.length,
    });
    expect((await put('thumbnail.r2.jpg')).status).toBe(200);
    await owner.request('/rest/v1/photos', 'POST', row);
    const legacyId = randomUUID(), legacyRoot = u.id + '/' + record + '/' + legacyId + '/';
    for (const file of ['original.jpg', 'thumbnail.jpg']) {
      await owner.request(
        '/storage/v1/object/travel-photos/' + legacyRoot + file,
        'POST',
        bytes,
        'image/jpeg',
      );
    }
    await owner.request('/rest/v1/photos', 'POST', {
      ...row,
      id: legacyId,
      display_order: 1,
      original_path: legacyRoot + 'original.jpg',
      thumbnail_path: legacyRoot + 'thumbnail.jpg',
    });
    await owner.rpc('finalize_travel_record', { record_id: record });
    const read = (variant: string, token?: string) =>
      sign(
        new Request('http://edge.test/read', {
          method: 'POST',
          headers: token ? { Authorization: 'Bearer ' + token } : {},
          body: JSON.stringify({ photo_id: photo, variant }),
        }),
      );
    expect((await read('thumbnail')).status).toBe(404);
    expect((await read('original', owner.token!)).status).toBe(200);
    await owner.update(record, { visibility: 'public' });
    expect((await (await read('thumbnail')).json()).signed_url).toMatch(/^https:\/\/private-bucket/);
    expect((await read('original')).status).toBe(404);
    const batch = await sign(
      new Request('http://edge.test/read', {
        method: 'POST',
        body: JSON.stringify({ photo_ids: [photo, legacyId, randomUUID()], variant: 'thumbnail' }),
      }),
    );
    const { items } = await batch.json();
    expect(items).toHaveLength(2);
    const legacyUrl = items.find((item: { photo_id: string }) => item.photo_id === legacyId).signed_url;
    const legacyBytes = await fetch(new URL(legacyUrl, cfg.API_URL));
    expect(legacyBytes.status).toBe(200);
    expect(Buffer.from(await legacyBytes.arrayBuffer()).equals(bytes)).toBe(true);
    await expect(guest.request('/rest/v1/travel_r2_objects')).rejects.toThrow();
    await expect(owner.rpc('travel_r2_verify', { object_key: row.original_path, digest_hex: '0'.repeat(64) }))
      .rejects.toThrow();
    expect(await admin.request('/storage/v1/object/list/travel-photos', 'POST', { prefix: root, limit: 10 }))
      .toEqual([]);
    await owner.rpc('delete_travel_record', { record_id: record });
    expect((await read('thumbnail')).status).toBe(404);
    expect(objects.size).toBe(2);
    const clean = (suffix: string, token: string) => cleanup(new Request('http://edge.test/cleanup' + suffix, {
      method: 'POST', headers: {Authorization: 'Bearer ' + token}
    }));
    expect((await clean('', 'local-cleanup-only')).status).toBe(403);
    expect((await clean('?scope=r2', owner.token!)).status).toBe(403);
    expect((await clean('?scope=r2', 'local-cleanup-only')).status).toBe(200);
    expect((await admin.request('/rest/v1/storage_cleanup_jobs?object_path=eq.'+legacyRoot+'original.jpg')).length).toBe(1);
    expect(objects.size).toBe(0);
    expect((await clean('',cfg.SERVICE_ROLE_KEY)).status).toBe(200);
  } finally {
    await admin.request(settings, 'PATCH', { r2_enabled: originalMode });
    if (record) await admin.request('/rest/v1/travel_records?id=eq.' + record, 'DELETE');
    if (location) await admin.request('/rest/v1/locations?id=eq.' + location, 'DELETE');
    await admin.request('/auth/v1/admin/users/' + u.id, 'DELETE');
    vi.unstubAllGlobals();
    objects.clear();
    if (record) clearTestR2(record);
  }
});

test('travel and avatar uploads share the last bytes, retries and confirmed deletion', async () => {
  const cfg = isolatedConfig(), admin = new TravelApi(cfg.API_URL, cfg.SERVICE_ROLE_KEY);
  admin.token = cfg.SERVICE_ROLE_KEY;
  const users: {id: string; api: TravelApi}[] = [];
  const record = randomUUID(), location = randomUUID(), photo = randomUUID(), asset = randomUUID();
  const settings = '/rest/v1/travel_media_settings?singleton=eq.true';
  const originalMode = (await admin.request(settings))[0].r2_enabled;
  const fixture = readFileSync('frontend/e2e/fixtures/social-thumbnail.jpg');
  const jpeg = new Uint8Array(await encodeAvatar(Image, fixture, 'image/jpeg'));
  const capacity = 9_000_000_000;
  const usage = () => Number(localSql('select r2_reserved_bytes from public.travel_media_settings'));
  let filler = 0;
  let handler!: (req: Request) => Promise<Response>;
  const env: Record<string,string> = {SUPABASE_URL: cfg.API_URL, SUPABASE_SERVICE_ROLE_KEY: cfg.SERVICE_ROLE_KEY};
  vi.resetModules();
  vi.stubGlobal('Deno', {env: {get: (k: string) => env[k]}, serve: (fn: typeof handler) => { handler = fn; }});
  try {
    await import('../supabase/functions/photo-upload/index');
    const upload = handler;
    await import('../supabase/functions/profile-avatar/index');
    const avatar = handler;
    await import('../supabase/functions/profile-avatar-url/index');
    const avatarUrl = handler;
    await import('../supabase/functions/cleanup-storage/index');
    const clean = () => handler(new Request('http://edge.test/cleanup?scope=r2', {
      method: 'POST', headers: {Authorization: 'Bearer ' + cfg.SERVICE_ROLE_KEY},
    }));
    for (let i = 0; i < 2; i++) {
      const email = randomUUID() + '@example.test', password = randomUUID() + 'Aa1!';
      const {id} = await admin.request('/auth/v1/admin/users','POST',{email,password,email_confirm:true});
      const api = new TravelApi(cfg.API_URL,cfg.ANON_KEY);
      users.push({id,api});
      await api.login(email,password);
    }
    const [traveler, person] = users;
    await traveler.api.request('/rest/v1/locations','POST',{id:location,owner_id:traveler.id,latitude:37,longitude:127,source:'manual'});
    await traveler.api.request('/rest/v1/travel_records','POST',{id:record,owner_id:traveler.id,location_id:location,start_date:'2026-11-01',end_date:'2026-11-01'});
    await admin.request(settings,'PATCH',{r2_enabled:true});
    const request = (url: string, user: TravelApi, body: Uint8Array) => new Request('http://edge.test/' + url, {
      method:'POST', headers:{Authorization:'Bearer ' + user.token,'Content-Type':'image/jpeg'},body,
    });
    const travel = (file = 'original.r2.jpg') => upload(request('upload?' + new URLSearchParams({record,photo,file}), traveler.api, jpeg));
    const profile = () => avatar(request('avatar?upload_id=' + asset, person.api, fixture));
    const travelPath = [traveler.id,record,photo,'original.r2.jpg'].join('/');
    const avatarPath = 'avatars/' + person.id + '/' + asset + '.r2.jpg';
    const padding = capacity - jpeg.length + 1 - usage();
    localSql('update public.travel_media_settings set r2_reserved_bytes=r2_reserved_bytes+' + padding);
    filler = padding;
    for (const send of [travel,profile]) {
      const result = await send();
      expect(result.status).toBe(507);
      expect(await result.json()).toMatchObject({code:'PHOTO_STORAGE_FULL'});
    }
    expect(objects.size).toBe(0);
    localSql('update public.travel_media_settings set r2_reserved_bytes=r2_reserved_bytes-1');
    filler--;
    const status = (await Promise.all([travel(),profile()])).map(r => r.status);
    expect([...status].sort()).toEqual([200,507]);
    expect(usage()).toBe(capacity);
    const travelWon = status[0] === 200;
    const winner = travelWon ? travel : profile, loser = travelWon ? profile : travel;
    const path = travelWon ? travelPath : avatarPath;
    expect(objects.get(path)?.size).toBe(jpeg.length);
    expect((await winner()).status).toBe(200);
    expect((await travel('thumbnail.r2.jpg')).status).toBe(507);
    expect(usage()).toBe(capacity);
    // 만료된 초안 또는 계정 삭제로 생긴 정리 작업을 격리 DB에서 즉시 실행한다.
    if (travelWon) {
      localSql("insert into public.storage_cleanup_jobs(object_path) values ('" + travelPath + "')");
    } else {
      await admin.request('/rest/v1/profile_avatar_assets?id=eq.' + asset,'DELETE');
    }
    failedDeletes.add(path);
    expect((await clean()).ok).toBe(true);
    expect(objects.has(path)).toBe(true);
    expect(usage()).toBe(capacity);
    failedDeletes.clear();
    const retryJob = "update public.storage_cleanup_jobs set locked_until=null,next_attempt_at=now() where object_path='" + path + "'";
    localSql(retryJob);
    expect((await clean()).ok).toBe(true);
    expect(objects.has(path)).toBe(false);
    expect(usage()).toBe(capacity);
    localSql("update private.r2_photo_reservations set last_write_at=now()-interval '20 minutes' where path='" + path + "'; " + retryJob);
    expect((await clean()).ok).toBe(true);
    expect(usage()).toBe(capacity - jpeg.length);
    expect((await loser()).status).toBe(200);
    localSql('update public.travel_media_settings set r2_reserved_bytes=r2_reserved_bytes-' + filler);
    filler = 0;
    expect((await profile()).status).toBe(200);
    await person.api.rpc('social_update_profile',{display_name:'사진',bio:'',avatar_mode:'upload',avatar_id:asset});
    const read = () => avatarUrl(new Request('http://edge.test/read',{
      method:'POST',headers:{Authorization:'Bearer '+traveler.api.token},body:JSON.stringify({owner_id:person.id}),
    }));
    expect((await (await read()).json()).signed_url).toBe('https://private-bucket.invalid/'+avatarPath);
    await person.api.rpc('social_set_block',{target_id:traveler.id,enabled:true});
    expect((await read()).status).toBe(404);
    expect(await admin.request('/storage/v1/object/list/profile-avatars','POST',{prefix:person.id})).toEqual([]);
  } finally {
    if (filler) localSql('update public.travel_media_settings set r2_reserved_bytes=r2_reserved_bytes-' + filler);
    await admin.request(settings,'PATCH',{r2_enabled:originalMode});
    await admin.request('/rest/v1/travel_records?id=eq.'+record,'DELETE');
    await admin.request('/rest/v1/locations?id=eq.'+location,'DELETE');
    for (const user of users) await admin.request('/auth/v1/admin/users/'+user.id,'DELETE');
    failedDeletes.clear();
    objects.clear();
    vi.unstubAllGlobals();
    clearTestR2(record, users[1] && 'avatars/' + users[1].id + '/' + asset + '.r2.jpg');
  }
});
