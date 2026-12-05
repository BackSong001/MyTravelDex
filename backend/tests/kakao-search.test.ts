import {describe,expect,it} from 'vitest';
import {handleKakaoSearch,kakaoPlaceSearch} from '../supabase/functions/_shared/kakao';

// TC-LOCATION-PIN-01 백엔드: 카카오 결과는 지도 이동 전용(no-store)이다.
const place={id:'123',place_name:'사상 위스키바',address_name:'부산 사상구 괘법동 1',road_address_name:'부산 사상구 사상로 1',x:'128.98',y:'35.15'};
const kakaoFetch=(keyword:any[],address:any[]=[],photon:any[]=[])=>{
 const calls:string[]=[];
 const f=(async(input:any,init?:any)=>{
  const url=String(input);calls.push(url);
  if(url.includes('/auth/v1/user'))return new Response('{}',{status:init?.headers?.Authorization==='Bearer ok'?200:401});
  if(url.includes('dapi.kakao.com')){
   expect(init.headers.Authorization).toBe('KakaoAK test-key');
   return Response.json({documents:url.includes('/keyword.json')?keyword:address});
  }
  return Response.json({features:photon});
 }) as typeof fetch;
 return {f,calls};
};
const env=(key?:string)=>(n:string)=>({SUPABASE_URL:'http://local',SUPABASE_SERVICE_ROLE_KEY:'srv',KAKAO_REST_API_KEY:key,PHOTON_BASE_URL:'https://photon.test'} as Record<string,string|undefined>)[n];
const post=(body:unknown,auth='Bearer ok')=>new Request('http://fn',{method:'POST',headers:{Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify(body)});

describe('kakao-place-search',()=>{
 it('returns camera-only hints for natural-language keyword search',async()=>{
  const {f,calls}=kakaoFetch([place]);
  const rows=await kakaoPlaceSearch({query:'부산 사상구 위스키바'},'test-key',f);
  expect(rows).toEqual([{id:'kakao:123',name:'사상 위스키바',address:'부산 사상구 사상로 1',latitude:35.15,longitude:128.98,provider:'kakao',camera_only:true}]);
  expect(calls).toHaveLength(1);
  expect(new URL(calls[0]).searchParams.get('query')).toBe('부산 사상구 위스키바');
 });
 it('falls back to address search, then Photon only when Kakao has nothing',async()=>{
  const addr={address_name:'강원 정선군 남면 무릉리 1',road_address:{address_name:'강원 정선군 남면 무릉길 1'},x:'128.7',y:'37.3'};
  const a=kakaoFetch([],[addr]);
  expect(await kakaoPlaceSearch({query:'정선군 무릉길 1'},'test-key',a.f)).toMatchObject([{name:'강원 정선군 남면 무릉길 1',address:null,provider:'kakao'}]);
  const feature={geometry:{type:'Point',coordinates:[2.29,48.85]},properties:{osm_type:'W',osm_id:5,name:'Tour Eiffel',countrycode:'FR'}};
  const b=kakaoFetch([],[],[feature]);
  expect(await kakaoPlaceSearch({query:'Eiffel'},'test-key',b.f,'https://photon.test')).toMatchObject([{id:'photon:W:5',provider:'photon',camera_only:true,latitude:48.85}]);
  expect(b.calls.at(-1)).toContain('photon.test');
 });
 it('validates input and maps provider failures',async()=>{
  for(const body of [{},{query:' '},{query:'a'.repeat(201)},{query:'x',extra:1},[]])
   await expect(kakaoPlaceSearch(body,'test-key',kakaoFetch([]).f)).rejects.toThrow('VALIDATION_ERROR');
  await expect(kakaoPlaceSearch({query:'x'},undefined)).rejects.toThrow('KAKAO_CONFIGURATION');
  await expect(kakaoPlaceSearch({query:'x'},'k',async()=>new Response(null,{status:429}))).rejects.toThrow('RATE_LIMITED');
  await expect(kakaoPlaceSearch({query:'x'},'k',async()=>new Response(null,{status:401}))).rejects.toThrow('KAKAO_HTTP_401');
 });
 it('serves no-store responses with auth, validation and configuration status codes',async()=>{
  const {f}=kakaoFetch([place]);
  const ok=await handleKakaoSearch(post({query:'위스키바'}),env('test-key'),f);
  expect(ok.status).toBe(200);expect(ok.headers.get('Cache-Control')).toBe('no-store');
  expect((await ok.json())[0].camera_only).toBe(true);
  expect((await handleKakaoSearch(new Request('http://fn',{method:'POST',body:'{}'}),env('test-key'),f)).status).toBe(401);
  expect((await handleKakaoSearch(post({query:'x'},'Bearer bad'),env('test-key'),f)).status).toBe(401);
  expect((await handleKakaoSearch(post({query:''}),env('test-key'),f)).status).toBe(400);
  const missing=await handleKakaoSearch(post({query:'x'}),env(undefined),f);
  expect(missing.status).toBe(503);expect(await missing.json()).toEqual({reason:'KAKAO_CONFIGURATION',error:'EXTERNAL_SERVICE_ERROR'});
  expect(missing.headers.get('Cache-Control')).toBe('no-store');
 });
});
