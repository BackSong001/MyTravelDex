import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import path from 'node:path';
import {nativeImageAssets} from './native-image-assets';
import {openMapFixture} from './map-fixture';

test('Korean composition, delayed suggestions and explicit search keep the latest complete address',async({page})=>{
 await page.setViewportSize({width:360,height:800});
 const result=await build({
  bundle:true,write:false,platform:'browser',format:'iife',plugins:[nativeImageAssets],
  alias:{'react-native':path.resolve('frontend/node_modules/react-native-web'),'react-native-svg':path.resolve('frontend/node_modules/react-native-svg/lib/module/ReactNativeSVG.web.js')},
  define:{global:'globalThis','process.env.EXPO_OS':'"web"','process.env.APP_MANIFEST':'undefined','__DEV__':'false','process.env.NODE_ENV':'"test"','process.env.EXPO_PUBLIC_SUPABASE_URL':'"http://map.test"','process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY':'"fixture"'},
  resolveExtensions:['.web.tsx','.tsx','.web.ts','.ts','.web.js','.js','.json'],
  stdin:{resolveDir:path.resolve('frontend'),loader:'tsx',contents:`
   import React from 'react';import {createRoot} from 'react-dom/client';
   import {SafeAreaProvider} from 'react-native-safe-area-context';
   import LocationPicker from './src/LocationPicker';
   createRoot(document.getElementById('root')).render(<SafeAreaProvider initialMetrics={{frame:{x:0,y:0,width:390,height:844},insets:{top:0,bottom:0,left:0,right:0}}}>
    <LocationPicker initialPlace={null} onClose={()=>{}} onConfirm={p=>window.confirmed=p}/></SafeAreaProvider>);`},
 });
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await openMapFixture(page,result.outputFiles[0].text);
 await expect.poll(async()=>errors.length?errors[0]:await page.getByTestId('location-picker').count()).toBe(1);
 const queries:string[]=[];
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve;});
 const address='대한민국 전라남도 여수시 덕충동 망양로 2';
 await page.route('**/functions/v1/kakao-place-search',async route=>{
  const {query}=route.request().postDataJSON();queries.push(query);
  if(query==='서울역')await gate;
  await route.fulfill({json:[{id:'kakao:'+query,provider:'kakao',camera_only:true,name:query==='서울역'?query:'여수엑스포역',address,longitude:127.7,latitude:34.7}]});
 });
 const reverse:any[]=[];
 await page.route('**/functions/v1/photon-location',async route=>{
  const body=route.request().postDataJSON();reverse.push(body);
  await route.fulfill({json:{...body,id:'N:7',provider:'photon',source:'photon',provider_place_id:'N:7',name:'덕충동',place_name:'덕충동',address:'대한민국 전라남도 여수시 덕충동',country_code:'KR',country_name:'대한민국',region_name:'전라남도',city_name:'여수시',attribution:'© OpenStreetMap'}});
 });
 const input=page.getByRole('textbox',{name:'장소 검색'});
 await page.clock.install();
 await input.focus();
 await input.dispatchEvent('compositionstart');
 await input.fill('서울');
 await page.clock.runFor(400);expect(queries).toEqual([]);
 await input.fill('서울역');await input.dispatchEvent('compositionend');
 await page.clock.runFor(320);await expect.poll(()=>queries).toEqual(['서울역']);
 await input.fill('여수엑스포엳');await input.press('Enter');await page.clock.runFor(320);
 const suggestion=page.getByRole('button',{name:'여수엑스포역 '+address});
 await expect(suggestion).toBeVisible();
 const before=await suggestion.boundingBox(),map=await page.getByTestId('svg-map-canvas').boundingBox();
 expect(before!.y+before!.height).toBeLessThanOrEqual(map!.y);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:test.info().outputPath('search-suggestions.png')});
 const completed=page.waitForResponse(r=>r.url().endsWith('/kakao-place-search')&&r.request().postDataJSON()?.query==='서울역');
 release();await (await completed).finished();await page.clock.runFor(64);
 await expect(suggestion).toBeVisible();expect(queries).toEqual(['서울역','여수엑스포엳']);
 await page.clock.resume();
 // TC-LOCATION-PIN-01: 검색 결과 선택 시 지도가 이동하며 바로 확정할 수 있고, 끌기로 미세 조정도 가능하다.
 await suggestion.click();
 const confirm=page.getByRole('button',{name:'이 위치로 선택'});
 await expect(page.getByTestId('map-center-pin')).toBeVisible();
 await expect(confirm).toBeEnabled();
 await expect(page.getByLabel('선택한 위치')).toContainText('덕충동');
 const box=(await page.getByTestId('svg-map-canvas').boundingBox())!;
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
 await page.mouse.move(box.x+box.width/2+40,box.y+box.height/2+25,{steps:8});await page.mouse.up();
 await expect(confirm).toBeEnabled();
 await expect.poll(()=>reverse.length).toBe(2);
 const latest=reverse.at(-1)!;
 expect(Math.abs(latest.latitude-34.7)+Math.abs(latest.longitude-127.7)).toBeGreaterThan(1e-6);
 await confirm.click();
 const confirmed=await page.evaluate(()=>(window as any).confirmed);
 // 기본 제목은 자체 OSM 역조회 이름이고, 카카오 이름·주소·ID는 확정 객체에 없다.
 expect(confirmed).toEqual({latitude:latest.latitude,longitude:latest.longitude,source:'manual',place_name:'덕충동',provider_place_id:null,
  address:'대한민국 전라남도 여수시 덕충동',attribution:'© OpenStreetMap',country_code:'KR',country_name:'대한민국',region_name:'전라남도',city_name:'여수시'});
 expect(JSON.stringify(confirmed)).not.toContain('여수엑스포역');
 expect(JSON.stringify(confirmed)).not.toContain('망양로');
});

test('TC-LOCATION-PIN-01 typed place titles win over the OSM default and map taps also pin the center',async({page})=>{
 await page.setViewportSize({width:360,height:800});
 const result=await build({
  bundle:true,write:false,platform:'browser',format:'iife',plugins:[nativeImageAssets],
  alias:{'react-native':path.resolve('frontend/node_modules/react-native-web'),'react-native-svg':path.resolve('frontend/node_modules/react-native-svg/lib/module/ReactNativeSVG.web.js')},
  define:{global:'globalThis','process.env.EXPO_OS':'"web"','process.env.APP_MANIFEST':'undefined','__DEV__':'false','process.env.NODE_ENV':'"test"','process.env.EXPO_PUBLIC_SUPABASE_URL':'"http://map.test"','process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY':'"fixture"'},
  resolveExtensions:['.web.tsx','.tsx','.web.ts','.ts','.web.js','.js','.json'],
  stdin:{resolveDir:path.resolve('frontend'),loader:'tsx',contents:`
   import React from 'react';import {createRoot} from 'react-dom/client';
   import {SafeAreaProvider} from 'react-native-safe-area-context';
   import LocationPicker from './src/LocationPicker';
   createRoot(document.getElementById('root')).render(<SafeAreaProvider initialMetrics={{frame:{x:0,y:0,width:390,height:844},insets:{top:0,bottom:0,left:0,right:0}}}>
    <LocationPicker initialPlace={null} onClose={()=>{}} onConfirm={p=>window.confirmed=p}/></SafeAreaProvider>);`},
 });
 await openMapFixture(page,result.outputFiles[0].text);
 await page.route('**/functions/v1/kakao-place-search',route=>route.fulfill({json:[{id:'kakao:1',provider:'kakao',camera_only:true,name:'사상 위스키바',address:'부산 사상구 사상로 1',latitude:35.15,longitude:128.98}]}));
 // 역조회 실패 시에도 로컬 시·군·구 경계로 기본 제목을 만든다.
 await page.route('**/functions/v1/photon-location',route=>route.fulfill({status:502,json:{error:'EXTERNAL_SERVICE_ERROR'}}));
 await page.getByRole('textbox',{name:'장소 검색'}).fill('부산 사상구 위스키바');
 await page.getByRole('button',{name:'장소 찾기'}).click();
 await page.getByRole('button',{name:'사상 위스키바 부산 사상구 사상로 1'}).click();
 const confirm=page.getByRole('button',{name:'이 위치로 선택'});
 await expect(confirm).toBeEnabled();
 await expect(page.getByLabel('선택한 위치')).toContainText('사상구');
 const canvas=page.getByTestId('svg-map-canvas'),box=(await canvas.boundingBox())!;
 await canvas.click({position:{x:box.width/2+20,y:box.height/2+10}});
 await expect(confirm).toBeEnabled();
 await expect(page.getByLabel('선택한 위치')).toContainText('사상구');
 await page.getByRole('textbox',{name:'장소 제목'}).fill('단골 위스키바');
 await confirm.click();
 const confirmed=await page.evaluate(()=>(window as any).confirmed);
 expect(confirmed).toMatchObject({source:'manual',place_name:'단골 위스키바',provider_place_id:null,address:null});
 expect(confirmed.latitude).not.toBe(35.15);
 expect(Math.abs(confirmed.latitude-35.15)).toBeLessThan(0.05);
 expect(Math.abs(confirmed.longitude-128.98)).toBeLessThan(0.05);
});
