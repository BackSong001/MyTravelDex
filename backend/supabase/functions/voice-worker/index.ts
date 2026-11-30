// 워커에는 서비스 역할 키 대신 음성 작업 한 건에 대한 임대와 단기 URL만 준다.
import {reply} from '../_shared/http.ts';

const base = Deno.env.get('SUPABASE_URL')!;
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers = {apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': 'application/json'};
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function rpc(name: string, body: object = {}) {
  return fetch(base + '/rest/v1/rpc/' + name, {method: 'POST', headers, body: JSON.stringify(body)});
}
Deno.serve(async (req) => {
  const token = Deno.env.get('VOICE_WORKER_TOKEN');
  if (!token || token.length < 32 || req.headers.get('Authorization') !== 'Bearer ' + token)
    return reply({error: 'Forbidden'}, 403);
  if (req.method !== 'POST') return reply({error: 'Method not allowed'}, 405);
  try {
    const body = await req.json();
    if (body.action === 'claim') {
      const res = await rpc('voice_claim');
      if (!res.ok) throw Error();
      const job = await res.json();
      if (!job) return reply({job: null});
      const signed = await fetch(base + '/storage/v1/object/sign/travel-voice/' + job.path, {
        method: 'POST',
        headers,
        body: JSON.stringify({expiresIn: 300}),
      });
      if (!signed.ok) throw Error();
      return reply({
        job: {
          clip_key: job.clip_key,
          lease_key: job.lease_key,
          audio: '/storage/v1' + (await signed.json()).signedURL,
        },
      });
    }
    if (body.action === 'finish') {
      const {clip_key, lease_key, heading, review, failure} = body;
      if (
        !uuid.test(clip_key) ||
        !uuid.test(lease_key) ||
        ![null, 'temporary', 'invalid'].includes(failure) ||
        (!failure &&
          (typeof heading !== 'string' ||
            heading.length > 100 ||
            typeof review !== 'string' ||
            !review.trim() ||
            review.length > 5000))
      )
        return reply({error: 'Invalid result'}, 400);
      const res = await rpc('voice_finish', {
        clip_key,
        lease_key,
        heading: heading ?? null,
        review: review ?? null,
        failure,
      });
      if (res.status === 409) return reply({error: 'Expired lease'}, 409);
      if (!res.ok) throw Error();
      return reply({state: await res.json()});
    }
    if (body.action === 'sweep') {
      const queue = await rpc('voice_sweep');
      if (!queue.ok) throw Error();
      const paths = await queue.json();
      if (paths.length) {
        const removed = await fetch(base + '/storage/v1/object/travel-voice', {
          method: 'DELETE',
          headers,
          body: JSON.stringify({prefixes: paths}),
        });
        if (!removed.ok) throw Error();
      }
      return reply({removed: paths.length});
    }
    return reply({error: 'Unknown action'}, 400);
  } catch {
    return reply({error: 'Voice service unavailable'}, 503);
  }
});
