import {afterEach,expect,test,vi} from 'vitest';
import {TravelApi} from '../../frontend/src/api';
afterEach(()=>vi.unstubAllGlobals());
test('TC-WORKSPACE-01 counts owner drafts without downloading rows and rejects an unknown count',async()=>{
 const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
 const api=new TravelApi('http://local','anon');api.token='viewer';
 for(const [header,expected] of [['*/0',0],['0-0/127',127]] as const){
  fetch.mockResolvedValueOnce(new Response(null,{headers:{'Content-Range':header}}));
  expect(await api.draftCount('owner')).toBe(expected);
 }
 const [url,init]=fetch.mock.calls[0];
 expect(Object.fromEntries(new URL(url).searchParams)).toEqual({owner_id:'eq.owner',status:'eq.draft',select:'id',limit:'1'});
 expect(init).toMatchObject({method:'HEAD',headers:{Prefer:'count=exact',Authorization:'Bearer viewer'}});
 for(const header of [null,'0-0/*','oops/2']){
  fetch.mockResolvedValueOnce(new Response(null,{headers:header?{'Content-Range':header}:{}}));
  await expect(api.draftCount('owner')).rejects.toMatchObject({code:'INCOMPLETE_RESPONSE'});
 }
 fetch.mockResolvedValueOnce(new Response(null,{status:403}));
 await expect(api.draftCount('owner')).rejects.toMatchObject({code:'FORBIDDEN'});
});
test('TC-SNS-004 void RPC HTTP204 is a successful empty response',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(null,{status:204})));
 expect(await new TravelApi('http://local','anon').rpc('verify',{})).toBeNull();
});
test('TC-SNS-001 unavailable functions and malformed successful JSON preserve structured API failures',async()=>{
 const fetch=vi.fn().mockResolvedValueOnce(new Response('Function not found',{status:404})).mockResolvedValueOnce(new Response('broken',{status:200}));vi.stubGlobal('fetch',fetch);
 const api=new TravelApi('http://local','anon');
 await expect(api.rpc('missing',{})).rejects.toMatchObject({code:'NOT_FOUND',status:404});
 await expect(api.rpc('broken',{})).rejects.toMatchObject({code:'INCOMPLETE_RESPONSE',status:502});
});
test('upload failures retain the HTTP status, Storage code and request ID',async()=>{
 const response=new Response(JSON.stringify({errorCode:'EntityTooLarge',message:'Object exceeds limit'}),{
  status:413,headers:{'sb-request-id':'test-request'},
 });
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue(response));
 await expect(new TravelApi('http://local','anon').request('/storage/v1/object/travel-photos/test','POST',new ArrayBuffer(1),'image/jpeg'))
  .rejects.toMatchObject({code:'UPLOAD_FAILED',status:413,serverCode:'EntityTooLarge',requestId:'test-request',message:'Object exceeds limit'});
});

test('concurrent thumbnail reads share a single request and hidden photos stay unavailable', async () => {
 const request = vi.fn(async (_url: string, init: RequestInit) => {
  expect(JSON.parse(init.body as string)).toEqual({photo_ids:['one','hidden'], variant:'thumbnail'});
  return Response.json({items:[{photo_id:'one', signed_url:'/storage/example'}]});
 });
 vi.stubGlobal('fetch',request);
 const api = new TravelApi('http://local','anon');
 const [first, duplicate, hidden] = await Promise.allSettled([api.photoUrl('one'),api.photoUrl('one'),api.photoUrl('hidden')]);
 expect(request).toHaveBeenCalledTimes(1);
 expect(first).toEqual({status:'fulfilled',value:'http://local/storage/example'});
 expect(duplicate).toEqual(first);
 expect(hidden).toMatchObject({status:'rejected',reason:{status:404}});
});

test('a delayed thumbnail response cannot cross a session change', async () => {
 let release!: (value:Response)=>void;
 const request=vi.fn(()=>new Promise<Response>(resolve=>{release=resolve;}));
 vi.stubGlobal('fetch',request);
 const api=new TravelApi('http://local','anon');
 api.token='first';
 const result=Promise.allSettled([api.photoUrl('private')]);
 await vi.waitFor(()=>expect(request).toHaveBeenCalledOnce());
 api.token='second';
 release(Response.json({signed_url:'/private'}));
 expect((await result)[0]).toMatchObject({status:'rejected'});
});
