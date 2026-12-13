import {resolveLocationRows} from './regionalAssets';
export class ApiError extends Error {
  serverCode?: string;
  requestId?: string;
  constructor(public code: string, public status: number, message: string) { super(message); }
}
export function temporaryReadFailure(error:unknown) {
  return error instanceof ApiError && (error.status===0 || error.status===408 || error.status===429 || error.status>=500);
}
function responseCount(response:Response) {
  const range=/^(?:\*|\d+-\d+)\/(\d+)$/.exec(response.headers.get('Content-Range')??'');
  if(!range||!Number.isSafeInteger(Number(range[1])))throw new ApiError('INCOMPLETE_RESPONSE',502,'목록의 개수를 확인하지 못했습니다. 다시 시도해 주세요.');
  return Number(range[1]);
}
const URL_CACHE_TTL_MS = 240_000;
const PHOTO_CACHE_LIMIT = 400;
const AVATAR_CACHE_LIMIT = 200;

type CachedUrl = { url: string; expiresAt: number };
const sharedPhotoCache = new Map<string, CachedUrl>();
const sharedPhotoInflight = new Map<string, Promise<string>>();
const sharedAvatarCache = new Map<string, CachedUrl>();
const sharedAvatarInflight = new Map<string, Promise<string>>();

function lruGet(cache: Map<string, CachedUrl>, key: string): string | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() >= entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  cache.delete(key);
  cache.set(key, entry);
  return entry.url;
}

function lruSet(cache: Map<string, CachedUrl>, key: string, url: string, limit: number) {
  cache.delete(key);
  cache.set(key, { url, expiresAt: Date.now() + URL_CACHE_TTL_MS });
  while (cache.size > limit) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
    else break;
  }
}

export class TravelApi {
  token: string | null = null;
  constructor(public url: string, private key: string, readonly viewerId?:string) {}
  async request(path: string, method = 'GET', body?: unknown, mime = 'application/json') {
    return (await this.send(path,method,body,mime)).data;
  }
  private async send(path:string,method='GET',body?:unknown,mime='application/json',token=this.token,prefer='return=representation') {
    let response: Response;
    try {
      response = await fetch(`${this.url}${path}`, {
        method, headers: { apikey: this.key, ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': mime, Prefer: prefer },
        body: body === undefined ? undefined : mime === 'application/json' ? JSON.stringify(body) : body as BodyInit,
      });
    } catch { throw new ApiError('NETWORK_ERROR', 0, '연결을 확인하고 다시 시도해 주세요.'); }
    const data = method === 'HEAD' || response.status === 204 ? null : await response.json().catch(() => ({error: response.ok ? 'Invalid server response' : 'Request failed'}));
    if (response.ok && data?.error === 'Invalid server response') throw new ApiError('INCOMPLETE_RESPONSE',502,'서버 응답을 확인하지 못했습니다. 다시 시도해 주세요.');
    if (!response.ok) {
      const code = response.status === 401 || (path === '/auth/v1/user' && response.status === 403) ? 'UNAUTHENTICATED' : response.status === 403 ? 'FORBIDDEN' : response.status === 404 || ['P0002','PGRST116'].includes(data?.code) ? 'NOT_FOUND' : data?.error === 'EXTERNAL_SERVICE_ERROR' ? 'EXTERNAL_SERVICE_ERROR' : path.startsWith('/storage/') ? 'UPLOAD_FAILED' : response.status === 400 || String(data?.code).startsWith('23') ? 'VALIDATION_ERROR' : 'INTERNAL_ERROR';
      const error=new ApiError(code, response.status, data?.message || data?.error || '요청을 처리하지 못했습니다.'); error.serverCode=data?.code ?? data?.errorCode;
      error.requestId=response.headers.get('sb-request-id') ?? response.headers.get('x-request-id') ?? undefined;
      throw error;
    }
    return {data,response};
  }
  async listPages(path:string,identity:(row:any)=>string=row=>row.id) {
    const token=this.token,records=new Map<string,any>();let offset=0;
    for(;;){
      const {data,response}=await this.send(`${path}&limit=100&offset=${offset}`,'GET',undefined,'application/json',token,'return=representation,count=exact');
      const total=responseCount(response);
      if(!Array.isArray(data)||(!data.length&&offset<total))throw new ApiError('INCOMPLETE_RESPONSE',500,'목록을 모두 불러오지 못했습니다. 다시 시도해 주세요.');
      for(const row of data){
        const key=identity(row);
        if(typeof key!=='string'||!key)throw new ApiError('INCOMPLETE_RESPONSE',500,'목록의 식별 정보를 확인하지 못했습니다.');
        records.set(key,row);
      }
      offset+=data.length;
      if(offset>=total)return [...records.values()];
    }
  }
  async login(email: string, password: string) {
    const session = await this.request('/auth/v1/token?grant_type=password', 'POST', { email, password });
    this.token = session.access_token;
    return session;
  }
  list(owner?: string, start?: string, end?: string, region?: string) {
    const q = new URLSearchParams({ status: 'eq.complete', select: `*,locations${region ? '!inner' : ''}(*)`, order: 'start_date.desc,id.asc' });
    if (owner) q.set('owner_id', `eq.${owner}`); else q.set('visibility', 'eq.public');
    if (start) q.set('end_date', `gte.${start}`);
    if (end) q.set('start_date', `lte.${end}`);
    if (region) q.set('locations.region_name', `eq.${region}`);
    return this.listPages(`/rest/v1/travel_records?${q}`).then(resolveLocationRows);
  }
  following(start?: string, end?: string, region?: string, owner?: string|string[]) {
    const q = new URLSearchParams({select:`*,locations${region?'!inner':''}(*)`,order:'start_date.desc,id.asc'});
    if(Array.isArray(owner)){
      if(!owner.length)return Promise.resolve([]);
      q.set('owner_id',owner.length===1?'eq.'+owner[0]:'in.('+owner.join(',')+')');
    }else if(owner)q.set('owner_id',`eq.${owner}`);
    if(start)q.set('end_date',`gte.${start}`);
    if(end)q.set('start_date',`lte.${end}`);
    if(region)q.set('locations.region_name',`eq.${region}`);
    return this.listPages(`/rest/v1/following_travel_records?${q}`).then(resolveLocationRows);
  }
  async draftCount(owner:string) {
    const q=new URLSearchParams({owner_id:`eq.${owner}`,status:'eq.draft',select:'id',limit:'1'});
    const {response}=await this.send(`/rest/v1/travel_records?${q}`,'HEAD',undefined,'application/json',this.token,'count=exact');
    return responseCount(response);
  }
  drafts(owner:string) {
    const q=new URLSearchParams({owner_id:`eq.${owner}`,status:'eq.draft',select:'*,locations(*)',order:'created_at.desc,id.asc'});
    return this.listPages(`/rest/v1/travel_records?${q}`).then(resolveLocationRows);
  }
  async update(id: string, values: unknown) {
    const rows = await this.request(`/rest/v1/travel_records?id=eq.${id}`, 'PATCH', values);
    if (!rows.length) throw new ApiError('NOT_FOUND',404,'기록을 찾을 수 없습니다.');
    return rows[0];
  }
  async rankedFeed(args:Record<string,unknown>,cursor:any) {
    if (!cursor?.created_at) {
      try { return await this.rpc('social_ranked_feed',{...args,after_cursor:cursor}); }
      catch (error) {
        if (!(error instanceof ApiError) || error.serverCode!=='PGRST202' || cursor) throw error;
      }
    }
    // 이전 서버가 반환한 시간 커서는 끝까지 같은 피드에서 사용한다.
    return this.rpc('social_feed',{mode:args.mode,...(cursor?{cursor_time:cursor.created_at,cursor_id:cursor.id}:{})});
  }
  setFollow(targetId:string,enabled:boolean) {
    return this.rpc('social_set_follow',{target_id:targetId,enabled});
  }
  rpc(name: string, body: unknown) { return this.request(`/rest/v1/rpc/${name}`, 'POST', body); }
  private sessionScope(token = this.token) {
    return `${this.url}\0${this.viewerId ?? ''}\0${token ? token.slice(-16) : ''}`;
  }
  private photoCacheKey(id: string, variant: string, token = this.token) {
    return `${this.sessionScope(token)}\0${variant}\0${id}`;
  }
  peekPhotoUrl(id: string, variant = 'thumbnail'): string | undefined {
    return lruGet(sharedPhotoCache, this.photoCacheKey(id, variant));
  }
  invalidatePhotoUrl(id: string, variant = 'thumbnail') {
    const key = this.photoCacheKey(id, variant);
    sharedPhotoCache.delete(key);
    sharedPhotoInflight.delete(key);
  }
  private avatarCacheKey(ownerId: string, avatarId: string, token = this.token) {
    return `${this.sessionScope(token)}\0${ownerId}\0${avatarId}`;
  }
  peekAvatarUrl(ownerId: string, avatarId: string): string | undefined {
    return lruGet(sharedAvatarCache, this.avatarCacheKey(ownerId, avatarId));
  }
  async avatarUrl(ownerId: string, avatarId: string): Promise<string> {
    const token = this.token;
    const key = this.avatarCacheKey(ownerId, avatarId, token);
    const cached = lruGet(sharedAvatarCache, key);
    if (cached) return cached;
    const inflight = sharedAvatarInflight.get(key);
    if (inflight) return inflight;
    const work = this.request('/functions/v1/profile-avatar-url', 'POST', { owner_id: ownerId })
      .then(r => {
        const href = new URL(r.signed_url, this.url).href;
        if (this.token === token) lruSet(sharedAvatarCache, key, href, AVATAR_CACHE_LIMIT);
        return href;
      })
      .finally(() => {
        if (sharedAvatarInflight.get(key) === work) sharedAvatarInflight.delete(key);
      });
    sharedAvatarInflight.set(key, work);
    return work;
  }
  private thumbnailBatch: {token:string|null; reads:{id:string;resolve:(url:string)=>void;reject:(error:unknown)=>void}[]} | null=null;
  async photoUrl(id: string, variant = 'thumbnail'):Promise<string> {
    const token = this.token;
    const key = this.photoCacheKey(id, variant, token);
    const cached = lruGet(sharedPhotoCache, key);
    if (cached) return cached;
    const inflight = sharedPhotoInflight.get(key);
    if (inflight) return inflight;
    if(variant!=='thumbnail'){
      const work = this.request('/functions/v1/photo-url','POST',{photo_id:id,variant})
        .then(data => {
          const href = new URL(data.signed_url, this.url).href;
          if (this.token === token) lruSet(sharedPhotoCache, key, href, PHOTO_CACHE_LIMIT);
          return href;
        })
        .finally(() => {
          if (sharedPhotoInflight.get(key) === work) sharedPhotoInflight.delete(key);
        });
      sharedPhotoInflight.set(key, work);
      return work;
    }
    let batch=this.thumbnailBatch;
    if(!batch||batch.token!==token||batch.reads.length>=20){
      batch={token,reads:[]};this.thumbnailBatch=batch;
      const pending=batch;
      setTimeout(()=>void this.resolveThumbnails(pending),0);
    }
    const work = new Promise<string>((resolve,reject)=>batch.reads.push({id,resolve,reject}))
      .then(href => {
        if (this.token === token) lruSet(sharedPhotoCache, key, href, PHOTO_CACHE_LIMIT);
        return href;
      })
      .finally(() => {
        if (sharedPhotoInflight.get(key) === work) sharedPhotoInflight.delete(key);
      });
    sharedPhotoInflight.set(key, work);
    return work;
  }
  private async resolveThumbnails(batch:NonNullable<TravelApi['thumbnailBatch']>){
    if(this.thumbnailBatch===batch)this.thumbnailBatch=null;
    const ids=[...new Set(batch.reads.map(r=>r.id))];
    const post=async(body:object)=>(await this.send('/functions/v1/photo-url','POST',body,'application/json',batch.token,'return=representation')).data;
    const single=async(id:string)=>({photo_id:id,...await post({photo_id:id,variant:'thumbnail'})});
    try{
      let items:{photo_id:string;signed_url?:string}[];
      if(ids.length===1)items=[await single(ids[0])];
      else{
        try{items=(await post({photo_ids:ids,variant:'thumbnail'})).items;}
        catch(e){
          if(!(e instanceof ApiError)||e.status!==400)throw e;
          // 구버전 함수에는 사진별 계약을 사용한다.
          await Promise.all(batch.reads.map(async r=>{
            try{const item=await single(r.id);
              if(this.token!==batch.token)throw new Error('Session changed');
              r.resolve(new URL(item.signed_url,this.url).href);
            }catch(error){r.reject(error);}
          }));
          return;
        }
      }
      if(this.token!==batch.token)throw new Error('Session changed');
      const values=new Map(items.map(item=>[item.photo_id,item.signed_url]));
      for(const read of batch.reads){
        const url=values.get(read.id);
        if(url)read.resolve(new URL(url,this.url).href);
        else read.reject(new ApiError(values.has(read.id)?'INTERNAL_ERROR':'NOT_FOUND',values.has(read.id)?503:404,'Photo unavailable'));
      }
    }catch(error){for(const read of batch.reads)read.reject(error);}
  }
}
