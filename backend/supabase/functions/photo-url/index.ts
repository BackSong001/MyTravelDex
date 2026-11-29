import {thumbnailUrls} from '../_shared/thumbnail-urls.ts';
import {isR2Path,r2Request} from '../_shared/r2.ts';
import {corsHeaders, reply} from '../_shared/http.ts';
const base = Deno.env.get('SUPABASE_URL')!;
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: corsHeaders});
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  try {
    const { photo_id, photo_ids, variant, draft_id } = await req.json();
    if(variant==='thumbnail'&&draft_id===undefined){
      const ids=photo_ids??[photo_id],single=photo_ids===undefined;
      if(!Array.isArray(ids)||!ids.length||ids.length>20||ids.some(id=>typeof id!=='string'||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)))return reply({error:'Invalid input'},400);
      try{return await thumbnailUrls([...new Set<string>(ids)],single,req.headers.get('Authorization'));}
      catch{return reply({error:'Access check failed'},503);}
    }
    if (typeof photo_id !== 'string' || !/^[0-9a-f-]{36}$/.test(photo_id) || !['original', 'thumbnail'].includes(variant)) return reply({ error: 'Invalid input' }, 400);
    let uid: string | null = null;
    const authorization = req.headers.get('Authorization');
    if (authorization) {
      const session = await fetch(`${base}/auth/v1/user`, { headers: { apikey: key, Authorization: authorization } });
      if (!session.ok) return reply({ error: 'Invalid session' }, 401);
      uid = (await session.json()).id;
    }
    let path:string;
    if(draft_id!==undefined){
      if(!uid||variant!=='original'||typeof draft_id!=='string'||!/^[0-9a-f-]{36}$/.test(draft_id))return reply({error:'Not found'},404);
      const files=await fetch(base+'/rest/v1/rpc/travel_draft_files',{method:'POST',headers:{...headers,Authorization:authorization!},body:JSON.stringify({record_id:draft_id})});
      if(!files.ok)return reply({error:'Lookup failed'},503);
      const file=(await files.json()).find((row:{photo_id:string})=>row.photo_id===photo_id);
      if(!file)return reply({error:'Not found'},404);
      path=file.object_path;
    }else{
    if(!uid)return reply({error:'Not found'},404);
    const photos = await fetch(`${base}/rest/v1/photos?id=eq.${photo_id}&select=original_path,travel_records!inner(owner_id)`, { headers });
    if (!photos.ok) return reply({ error: 'Lookup failed' }, 500);
    const photo = (await photos.json())[0];
    if (!photo) return reply({ error: 'Not found' }, 404);
    const record = photo.travel_records;
    if (record.owner_id !== uid) return reply({ error: 'Not found' }, 404);
    path = photo.original_path;
    }
    if(isR2Path(path)){
      try{return reply({signed_url:(await r2Request(path,'GET',{},true)).url,expires_at:new Date(Date.now()+300000).toISOString()});}
      catch{return reply({error:'URL creation failed'},503);}
    }
    const result = await fetch(`${base}/storage/v1/object/sign/travel-photos/${path}`, {
      method: 'POST', headers, body: JSON.stringify({ expiresIn: 300 }),
    });
    if (!result.ok) return reply({ error: 'URL creation failed' }, 500);
    const signed = await result.json();
    return reply({ signed_url: `/storage/v1${signed.signedURL}`, expires_at: new Date(Date.now() + 300000).toISOString() });
  } catch { return reply({ error: 'Request failed' }, 400); }
});
