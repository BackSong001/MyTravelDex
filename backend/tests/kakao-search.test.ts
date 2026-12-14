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
  expect(b.calls.some(u=>u.includes('photon.test'))).toBe(true);
 });
 it('promotes up to 2 matching overseas major geo places above Kakao without breaking domestic queries',async()=>{
  const hambagu=(i:number)=>({id:`h${i}`,place_name:`후쿠오카 함바그 ${i}호점`,address_name:`서울 강남구 ${i}`,x:'127.0',y:'37.5'});
  const fukuokaCity={geometry:{type:'Point',coordinates:[130.4017,33.5902]},properties:{osm_type:'R',osm_id:4008568,osm_key:'place',osm_value:'city',type:'city',name:'후쿠오카시',state:'후쿠오카현',country:'일본',countrycode:'JP'}};
  const fukuokaPref={geometry:{type:'Point',coordinates:[130.4181,33.6064]},properties:{osm_type:'R',osm_id:3795658,osm_key:'boundary',osm_value:'administrative',type:'state',name:'후쿠오카현',country:'일본',countrycode:'JP'}};
  const fukuokaAirport={geometry:{type:'Point',coordinates:[130.451,33.5859]},properties:{osm_type:'W',osm_id:100,osm_key:'aeroway',osm_value:'aerodrome',type:'other',name:'후쿠오카 공항',city:'후쿠오카시',country:'일본',countrycode:'JP'}};
  const {f}=kakaoFetch([hambagu(1),hambagu(2),hambagu(3),hambagu(4)],[],[fukuokaCity,fukuokaPref,fukuokaAirport]);
  const rows=await kakaoPlaceSearch({query:'후쿠오카'},'test-key',f,'https://photon.test');
  expect(rows).toHaveLength(5);
  expect(rows.slice(0,2).map(r=>[r.provider,r.name])).toEqual([['photon','후쿠오카시'],['photon','후쿠오카현']]);
  expect(rows.slice(2).every(r=>r.provider==='kakao')).toBe(true);

  const byCountry=await kakaoPlaceSearch({query:'일본 후쿠오카'},'test-key',f,'https://photon.test');
  expect(byCountry[0]).toMatchObject({provider:'photon',name:'후쿠오카시'});

  const airport=await kakaoPlaceSearch({query:'후쿠오카 공항'},'test-key',f,'https://photon.test');
  expect(airport[0]).toMatchObject({provider:'photon',name:'후쿠오카 공항'});
  expect(airport.filter(r=>r.provider==='photon')).toHaveLength(1);
 });
 it('blocks loose prefixes, generic nouns, foreign restaurants, and keeps Korean places first',async()=>{
  const kakaoOnly=[place];
  const mariupol={geometry:{type:'Point',coordinates:[37.54,47.09]},properties:{osm_type:'R',osm_id:1,osm_key:'place',osm_value:'city',type:'city',name:'마리우폴',country:'우크라이나',countrycode:'UA'}};
  const jpAirport={geometry:{type:'Point',coordinates:[130.45,33.58]},properties:{osm_type:'W',osm_id:2,osm_key:'aeroway',osm_value:'aerodrome',type:'other',name:'후쿠오카 공항',country:'일본',countrycode:'JP'}};
  const jpRestaurant={geometry:{type:'Point',coordinates:[139.7,35.69]},properties:{osm_type:'N',osm_id:3,osm_key:'amenity',osm_value:'restaurant',type:'house',name:'서울',country:'일본',countrycode:'JP'}};
  const krJung={geometry:{type:'Point',coordinates:[126.99,37.56]},properties:{osm_type:'R',osm_id:4,osm_key:'boundary',osm_value:'administrative',type:'district',name:'중구',country:'대한민국',countrycode:'KR'}};
  const jpJung={geometry:{type:'Point',coordinates:[136.9,35.16]},properties:{osm_type:'R',osm_id:5,osm_key:'place',osm_value:'city',type:'city',name:'중구',country:'일본',countrycode:'JP'}};
  const fukuokaCity={geometry:{type:'Point',coordinates:[130.4,33.59]},properties:{osm_type:'R',osm_id:6,osm_key:'place',osm_value:'city',type:'city',name:'후쿠오카시',country:'일본',countrycode:'JP'}};

  expect((await kakaoPlaceSearch({query:'마리'},'test-key',kakaoFetch(kakaoOnly,[],[mariupol]).f,'https://photon.test')).every(r=>r.provider==='kakao')).toBe(true);
  expect((await kakaoPlaceSearch({query:'공항'},'test-key',kakaoFetch(kakaoOnly,[],[jpAirport]).f,'https://photon.test')).every(r=>r.provider==='kakao')).toBe(true);
  expect((await kakaoPlaceSearch({query:'후쿠오카 함바그'},'test-key',kakaoFetch(kakaoOnly,[],[fukuokaCity]).f,'https://photon.test')).every(r=>r.provider==='kakao')).toBe(true);
  expect((await kakaoPlaceSearch({query:'서울'},'test-key',kakaoFetch(kakaoOnly,[],[jpRestaurant]).f,'https://photon.test')).every(r=>r.provider==='kakao')).toBe(true);
  expect((await kakaoPlaceSearch({query:'중구'},'test-key',kakaoFetch(kakaoOnly,[],[krJung,jpJung]).f,'https://photon.test')).every(r=>r.provider==='kakao')).toBe(true);
 });
 it('isolates parallel Photon failures when Kakao succeeds, but surfaces them on empty Kakao fallback',async()=>{
  const failPhoton=(keyword:any[])=>(async(input:any)=>{
   if(String(input).includes('dapi.kakao.com'))return Response.json({documents:keyword});
   return new Response(null,{status:502});
  }) as typeof fetch;
  const rows=await kakaoPlaceSearch({query:'부산 사상구 위스키바'},'test-key',failPhoton([place]),'https://photon.test');
  expect(rows).toHaveLength(1);expect(rows[0].provider).toBe('kakao');
  await expect(kakaoPlaceSearch({query:'없는해외장소'},'test-key',failPhoton([]),'https://photon.test')).rejects.toThrow('PHOTON_HTTP_502');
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
