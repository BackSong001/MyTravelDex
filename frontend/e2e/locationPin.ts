import {expect,type Locator,type Page} from '@playwright/test';

// TC-LOCATION-PIN-01: 검색 결과는 카메라만 옮기므로 확정 전 사용자가 지도를 직접 끌어 중앙 핀을 맞춘다.
export async function dragPickerMap(page:Page,picker:Locator=page.getByTestId('location-picker'),dx=36,dy=24){
 const box=(await picker.getByTestId('svg-map-canvas').boundingBox())!;
 const x=box.x+box.width/2,y=box.y+box.height/2;
 await page.mouse.move(x,y);await page.mouse.down();
 await page.mouse.move(x+dx,y+dy,{steps:8});await page.mouse.up();
 await expect(picker.getByRole('button',{name:'이 위치로 선택',exact:true})).toBeEnabled();
}

// 카카오 검색 결과(카메라 전용)와 자체 OSM 역조회 응답을 함께 대역한다.
export async function routePlaceSearch(page:Page,hint:{name:string;address?:string|null;latitude:number;longitude:number},reverse:Record<string,unknown>={}){
 await page.route('**/functions/v1/kakao-place-search',route=>route.fulfill({json:[{id:'kakao:'+hint.name,provider:'kakao',camera_only:true,address:null,...hint}]}));
 await page.route('**/functions/v1/photon-location',async route=>{
  const body=route.request().postDataJSON();
  if(body?.query!==undefined){await route.fallback();return;}
  await route.fulfill({json:{source:'photon',place_name:hint.name,address:hint.address??null,attribution:'© OpenStreetMap',...reverse,latitude:body.latitude,longitude:body.longitude}});
 });
}
