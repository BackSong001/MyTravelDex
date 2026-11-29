import { corsHeaders, reply } from '../_shared/http.ts';
import { r2Fetch, r2Request } from '../_shared/r2.ts';

const base = Deno.env.get('SUPABASE_URL')!, key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
const uuid = /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  try {
    if (new URL(req.url).searchParams.get('probe') === '1') {
      if (req.headers.get('Authorization') !== 'Bearer ' + key) return reply({ error: 'Forbidden' }, 403);
      const path = '_health/' + crypto.randomUUID(), body = crypto.randomUUID();
      try {
        const write = await r2Fetch(path, 'PUT', { body, headers: { 'If-None-Match': '*' } });
        if (!write.ok) return reply({ error: 'R2 write unavailable' }, 503);
        const again = await r2Fetch(path, 'PUT', { body, headers: { 'If-None-Match': '*' } });
        if (again.status !== 412) return reply({ error: 'R2 conditional write unavailable' }, 503);
        const signed = await r2Request(path, 'GET', {}, true);
        const origin = 'https://mytraveldex-app.pages.dev';
        const read = await fetch(signed.url, {
          headers: { Origin: origin },
          signal: AbortSignal.timeout(15000),
        });
        if (!read.ok || await read.text() !== body) {
          return reply({ error: 'R2 signed read unavailable' }, 503);
        }
        if (![origin, '*'].includes(read.headers.get('access-control-allow-origin') ?? '')) {
          return reply({ error: 'R2 browser CORS unavailable' }, 503);
        }
      } finally {
        const removed = await r2Fetch(path, 'DELETE');
        if (!removed.ok) throw new Error('R2 cleanup unavailable');
      }
      return reply({ verified: true });
    }
    const auth = req.headers.get('Authorization');
    if (!auth) return reply({ error: 'Authentication required' }, 401);
    const params = new URL(req.url).searchParams,
      record = params.get('record') ?? '',
      photo = params.get('photo') ?? '',
      file = params.get('file') ?? '';
    const mime = file.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
    if (
      !uuid.test(record) || !uuid.test(photo) || !/^(original|thumbnail)\.r2\.(webp|jpg)$/.test(file) ||
      req.headers.get('Content-Type') !== mime
    ) {
      return reply({ error: 'Invalid upload' }, 400);
    }
    const user = await fetch(base + '/auth/v1/user', { headers: { apikey: key, Authorization: auth } });
    if (!user.ok) return reply({ error: 'Authentication failed' }, user.status >= 500 ? 503 : 401);
    const actor = (await user.json()).id;
    const limit = file.startsWith('original') ? 5242880 : 524288;
    if (Number(req.headers.get('Content-Length')) > limit) return reply({ error: 'Image too large' }, 413);
    const reader = req.body?.getReader();
    if (!reader) return reply({ error: 'Missing image' }, 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return reply({ error: 'Image too large' }, 413);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const tag = (start: number) => String.fromCharCode(...bytes.subarray(start, start + 4));
    if (
      mime === 'image/webp'
        ? tag(0) !== 'RIFF' || tag(8) !== 'WEBP'
        : bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255
    ) return reply({ error: 'Invalid image type' }, 400);
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
      (b) => b.toString(16).padStart(2, '0'),
    ).join('');
    const reserve = await fetch(base + '/rest/v1/rpc/travel_r2_reserve', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        actor,
        record_key: record,
        photo_key: photo,
        filename: file,
        byte_size: size,
        digest_hex: digest,
      }),
    });
    if (!reserve.ok) {
      return reply(
        { error: 'Upload reservation failed' },
        reserve.status === 404 ? 404 : reserve.status < 500 ? 409 : 503,
      );
    }
    const path = await reserve.json();
    const stored = await r2Fetch(path, 'PUT', {
      body: bytes,
      headers: { 'If-None-Match': '*', 'Content-Type': mime, 'x-amz-meta-sha256': digest },
    });
    if (stored.status === 412) {
      const head = await r2Fetch(path, 'HEAD');
      if (
        !head.ok || head.headers.get('x-amz-meta-sha256') !== digest ||
        Number(head.headers.get('content-length')) !== size
      ) {
        return reply({ error: 'Stored file conflict' }, 409);
      }
    } else if (!stored.ok) return reply({ error: 'Upload unavailable' }, 503);
    const verified = await fetch(base + '/rest/v1/rpc/travel_r2_verify', {
      method: 'POST',
      headers,
      body: JSON.stringify({ object_key: path, digest_hex: digest }),
    });
    if (!verified.ok || await verified.json() !== true) {
      return reply({ error: 'Upload verification failed' }, 503);
    }
    return reply({ uploaded: true });
  } catch {
    return reply({ error: 'Upload unavailable' }, 503);
  }
});
