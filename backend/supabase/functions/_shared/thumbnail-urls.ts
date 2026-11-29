import { reply } from './http.ts';
import { isR2Path, r2Request } from './r2.ts';

export async function thumbnailUrls(ids: string[], single: boolean, auth: string | null) {
  const base = Deno.env.get('SUPABASE_URL')!,
    service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const lookup = await fetch(base + '/rest/v1/rpc/travel_thumbnail_paths', {
    method: 'POST',
    headers: { apikey: anon, Authorization: auth ?? 'Bearer ' + anon, 'Content-Type': 'application/json' },
    body: JSON.stringify({ photo_ids: ids }),
  });
  if (!lookup.ok) return reply({ error: 'Access check failed' }, lookup.status === 401 ? 401 : 503);
  const rows: { photo_id: string; object_path: string }[] = await lookup.json();
  if (
    !Array.isArray(rows) || rows.some((r) => !ids.includes(r?.photo_id) || typeof r?.object_path !== 'string')
  ) return reply({ error: 'Access check failed' }, 503);
  if (single && !rows.length) return reply({ error: 'Not found' }, 404);
  const legacy = rows.filter((r) => !isR2Path(r.object_path)), urls = new Map<string, string>();
  if (legacy.length) {
    const res = await fetch(base + '/storage/v1/object/sign/travel-photos', {
      method: 'POST',
      headers: { apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': 'application/json' },
      body: JSON.stringify({ paths: legacy.map((r) => r.object_path), expiresIn: 300 }),
    });
    if (!res.ok) return reply({ error: 'URL creation failed' }, 503);
    const signed = await res.json();
    if (!Array.isArray(signed)) return reply({ error: 'URL creation failed' }, 503);
    for (const s of signed) {
      if (typeof s.signedURL === 'string' && typeof s.path === 'string') {
        urls.set(s.path, '/storage/v1' + s.signedURL);
      }
    }
  }
  const items = await Promise.all(rows.map(async (row) => ({
    photo_id: row.photo_id,
    signed_url: isR2Path(row.object_path)
      ? (await r2Request(row.object_path, 'GET', {}, true)).url
      : urls.get(row.object_path),
  })));
  if (single && !items[0]?.signed_url) return reply({ error: 'URL creation failed' }, 503);
  return reply({
    ...(single ? { signed_url: items[0].signed_url } : { items }),
    expires_at: new Date(Date.now() + 300000).toISOString(),
  });
}
