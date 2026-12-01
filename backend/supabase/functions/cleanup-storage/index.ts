import {isR2Path,r2Fetch} from '../_shared/r2.ts';
import {corsHeaders, reply} from '../_shared/http.ts';
const base = Deno.env.get('SUPABASE_URL')!;
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: corsHeaders});
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  const r2Only = new URL(req.url).searchParams.get('scope') === 'r2';
  const token = req.headers.get('Authorization');
  const scheduledKey = Deno.env.get('R2_CLEANUP_TOKEN');
  if (token !== 'Bearer ' + key && !(r2Only && scheduledKey && token === 'Bearer ' + scheduledKey)) {
    return reply({ error: 'Forbidden' }, 403);
  }
  try {
    if (!r2Only) {
      const queued = await fetch(base+'/rest/v1/rpc/travel_queue_r2_orphans',{method:'POST',headers,body:'{}'});
      if(!queued.ok)throw new Error('Queue unavailable');
    }
    const claim = r2Only ? 'travel_claim_r2_cleanup' : 'claim_orphan_photos';
    const claimed = await fetch(`${base}/rest/v1/rpc/${claim}`, { method: 'POST', headers, body: '{}' });
    if (!claimed.ok) throw new Error('Claim failed');
    let deleted = 0;
    for (const job of await claimed.json()) {
      const removed = isR2Path(job.object_path)?await r2Fetch(job.object_path,'DELETE').catch(()=>null):await fetch(`${base}/storage/v1/object/travel-photos`, {
        method: 'DELETE', headers, body: JSON.stringify({ prefixes: [job.object_path] }),
      });
      if (removed?.ok||(isR2Path(job.object_path)&&removed?.status===404)) {
        const done = await fetch(`${base}/rest/v1/storage_cleanup_jobs?id=eq.${job.id}`, { method: 'DELETE', headers });
        if (!done.ok) throw new Error('Job completion failed');
        deleted++;
      } else {
        const minutes = [1, 5, 30][job.attempts] ?? 60;
        const retry = await fetch(`${base}/rest/v1/storage_cleanup_jobs?id=eq.${job.id}`, {
          method: 'PATCH', headers, body: JSON.stringify({ attempts: job.attempts + 1, last_error: 'Storage removal failed', locked_until: null, next_attempt_at: new Date(Date.now() + minutes * 60000).toISOString() }),
        });
        if (!retry.ok) throw new Error('Retry registration failed');
      }
    }
    return reply({ deleted });
  } catch { return reply({ error: 'Cleanup failed' }, 500); }
});
