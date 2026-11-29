// 실제 격리 Auth·DB·Edge 호출과 인메모리 R2 객체 응답을 분리해 검증한다.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import { TravelApi } from '../../frontend/src/api';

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
        objects.delete(path);
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 404 });
    },
    r2Request: async (path: string) => new Request('https://private-bucket.invalid/' + path),
  };
});
test('R2 new upload, interrupted retry, authorized reading, deletion and legacy routing', async () => {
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
  }
});
