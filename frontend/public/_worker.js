// Pages의 정적 파일은 _routes.json이 직접 제공한다.
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname!=='/api/benefit-events')return env.ASSETS.fetch(request);
  const empty=status=>new Response(null,{status,headers:{'Cache-Control':'no-store',Allow:'POST'}});
  if(request.method!=='POST')return empty(405);
  const origin=request.headers.get('Origin');
  if(origin&&origin!==url.origin)return empty(403);
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??''))return empty(400);
  let event;
  try{
   const reader=request.body?.getReader();
   if(!reader)return empty(400);
   const bytes=new Uint8Array(256);
   let length=0;
   while(true){
    const {done,value}=await reader.read();if(done)break;
    if(length+value.length>bytes.length){await reader.cancel();return empty(400);}
    bytes.set(value,length);length+=value.length;
   }
   event=JSON.parse(new TextDecoder().decode(bytes.subarray(0,length)));
  }catch{return empty(400);}
  if(!event||Object.keys(event).length!==3||typeof event.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(event.id)||
    !['feed','map'].includes(event.placement)||!['impression','click'].includes(event.kind))return empty(400);
  try{
   const catalog=await env.ASSETS.fetch(new URL('/benefits.json',url.origin));
   if(!catalog.ok)return empty(503);
   if(!(await catalog.json()).some(item=>item.id===event.id))return empty(404);
   const day=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
   await env.BENEFIT_METRICS.prepare(
    'INSERT INTO benefit_daily(day,campaign,placement,impressions,clicks) VALUES(?,?,?,?,?) '+
    'ON CONFLICT(day,campaign,placement) DO UPDATE SET impressions=impressions+excluded.impressions,clicks=clicks+excluded.clicks'
   ).bind(day,event.id,event.placement,Number(event.kind==='impression'),Number(event.kind==='click')).run();
   return empty(204);
  }catch{return empty(503);}
 }
};
