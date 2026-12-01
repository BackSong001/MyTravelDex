import {afterEach,expect,test,vi} from 'vitest';
afterEach(()=>vi.unstubAllGlobals());
const id='11111111-1111-4111-8111-111111111111';

test.each([
 ['network',503,0],['invalid JSON',503,0],['invalid value',503,0],['HTTP failure',503,0],
 ['expired',401,0],['not visible',404,0],['visible',200,1],['owner original',200,1]
] as const)('photo access gate %s',async(scenario,status,signatures)=>{
 vi.resetModules();
 let handler!:(req:Request)=>Promise<Response>;
 vi.stubGlobal('Deno',{env:{get:(s:string)=>s==='SUPABASE_URL'?'http://example.test':s},serve:(f:typeof handler)=>{handler=f;}});
 let signed=0,lookups=0;
 vi.stubGlobal('fetch',vi.fn(async(url:string,init:RequestInit)=>{
  if(url.endsWith('/rpc/travel_thumbnail_paths')){
   lookups++;expect(new Headers(init.headers).get('Authorization')).toBe('Bearer caller');
   expect(new Headers(init.headers).get('apikey')).toBe('SUPABASE_ANON_KEY');
   if(scenario==='network')throw new TypeError('Network unavailable');
   if(scenario==='invalid JSON')return new Response('{');
   if(scenario==='invalid value')return Response.json({});
   if(scenario==='HTTP failure'||scenario==='expired')return new Response(null,{status:scenario==='expired'?401:500});
   return Response.json(scenario==='visible'?[{photo_id:id,object_path:'thumb.jpg'}]:[]);
  }
  if(url.endsWith('/auth/v1/user'))return Response.json({id:'owner'});
  if(url.includes('/rest/v1/photos?'))return Response.json([{original_path:'original.jpg',travel_records:{owner_id:'owner'}}]);
  if(url.includes('/storage/v1/object/sign/')){
   signed++;return Response.json(scenario==='owner original'?{signedURL:'/signed'}:[{path:'thumb.jpg',signedURL:'/signed'}]);
  }throw new Error('Unexpected request');
 }));
 await import('../supabase/functions/photo-url/index');
 const response=await handler(new Request('http://example.test',{method:'POST',headers:{Authorization:'Bearer caller'},body:JSON.stringify({photo_id:id,variant:scenario==='owner original'?'original':'thumbnail'})}));
 expect(response.status).toBe(status);expect(signed).toBe(signatures);expect(lookups).toBe(scenario==='owner original'?0:1);
});
