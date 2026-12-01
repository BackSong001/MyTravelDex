import {expect,test,vi} from 'vitest';
import React from '../../frontend/node_modules/react';
import {renderToStaticMarkup} from '../../frontend/node_modules/react-dom/server';
vi.mock('../../frontend/node_modules/react-native',()=>({Platform:{OS:'android'},useWindowDimensions:()=>({fontScale:1}),ScrollView:({children}:any)=>React.createElement('div',null,children),View:({children}:any)=>React.createElement('div',null,children),Text:({children}:any)=>React.createElement('span',null,children),Image:({accessibilityLabel,source}:any)=>React.createElement('img',{alt:accessibilityLabel,'data-source':source}),TextInput:()=>React.createElement('input'),ActivityIndicator:()=>null,Linking:{openURL:()=>{}},StyleSheet:{create:(s:any)=>s}}));
vi.mock('../../frontend/src/Feedback',()=>({default:({children}:any)=>React.createElement('button',null,children)}));
vi.mock('../../frontend/src/uiAssets',()=>({uiAssets:{stamps:{'KR-11':11},stampPreviews:{'KR-11':111,'48170':170,'48310':310},districtStamps:{
 '12110':{province:'KR-12',districtCodes:['12110'],name:'목포',source:110},
 '41280':{province:'KR-41',districtCodes:['41281','41285','41287'],name:'고양시',source:3},
 '48170':{province:'KR-48',districtCodes:['48170'],name:'진주',source:1},
 '48310':{province:'KR-48',districtCodes:['48310'],name:'거제',source:2},
}}}));
vi.mock('../../frontend/node_modules/react-native-svg',()=>({default:({testID,viewBox,children}:any)=>React.createElement('svg',{'data-testid':testID,viewBox},children),G:({transform,children}:any)=>React.createElement('g',{transform},children),Path:({d}:any)=>React.createElement('path',{d})}));
import {REGION_DATE} from '../../frontend/src/regions';
import {setPreference} from '../../frontend/src/preferences';
import StampCatalog from '../../frontend/src/StampCatalog';
import {provinceFeatures,polygons} from '../../frontend/src/provinces';
test('TC-FIGMA-STAMP-001: every original geographic ring keeps its shape inside the local viewport',()=>{
 setPreference('stampView','map');
 const markup=renderToStaticMarkup(React.createElement(StampCatalog,{groups:{},confirmed:true,failed:false,onBack:()=>{}}));
 setPreference('stampView','stamps');
 const visibleShapes=provinceFeatures.slice();
 const order=['KR-41','KR-11','KR-28','KR-42','KR-30','KR-50','KR-44','KR-43','KR-12','KR-45','KR-48','KR-47','KR-27','KR-26','KR-31','KR-49'];
 visibleShapes.sort((a,b)=>order.indexOf(a.properties.shapeISO)-order.indexOf(b.properties.shapeISO));
 const regions=[...markup.matchAll(/<svg data-testid="stamp-geography" viewBox="([^"]+)"><path d="([^"]+)"/g)];expect(regions).toHaveLength(visibleShapes.length);
 regions.forEach((region,index)=>{
  const [left,top,width,height]=region[1].split(' ').map(Number),numbers=region[2].match(/-?\d+(?:\.\d+)?/g)!.map(Number);
  {const rings=polygons(visibleShapes[index].geometry).flatMap(polygon=>polygon);
  expect((region[2].match(/Z/g)||[]).length).toBe(rings.length);}
  expect(numbers.length).toBeGreaterThan(6);
  numbers.forEach((value,i)=>{expect(Number.isFinite(value)).toBe(true);expect(value).toBeGreaterThanOrEqual(i%2?top:left);expect(value).toBeLessThanOrEqual(i%2?top+height:left+width);});
 });
});

test('경남에서 방문한 진주와 거제의 스탬프만 각각 한 번 표시한다',()=>{
 const jinju={locations:{latitude:35.18,longitude:128.08,boundary_date:REGION_DATE,district_code:'48170'}};
 const geoje={locations:{latitude:34.88,longitude:128.62,boundary_date:REGION_DATE,district_code:'48310'}};
 const render=(records:any[],confirmed=true)=>renderToStaticMarkup(React.createElement(StampCatalog,{
  groups:{'KR-48':records},confirmed,failed:false,onBack:()=>{},
 }));
 expect(render([geoje])).toContain('거제 여행 스탬프');
 expect(render([geoje])).toContain('진주 여행 스탬프, 미획득');
 expect(render([geoje])).toContain('data-source="170"');
 expect(render([geoje])).not.toContain('data-source="310"');
 const both=render([jinju,geoje,geoje]);
 expect(both).toContain('진주 여행 스탬프');
 expect(both.match(/거제 여행 스탬프/g)).toHaveLength(1);
 expect(render([geoje],false).includes('거제 스탬프 미리보기')).toBe(true);
});

test('regional artwork stays visible while ownership is pending or unavailable',()=>{
 const render=(groups:Record<string,any[]>,confirmed:boolean)=>renderToStaticMarkup(React.createElement(StampCatalog,{groups,confirmed,failed:!confirmed,onBack:()=>{}}));
 expect(render({},true)).toContain('data-source="111"');
 expect(render({'KR-11':[{}]},true)).toContain('data-source="11"');
 expect(render({'KR-11':[{}]},true)).not.toContain('data-source="111"');
 const unavailable=render({'KR-11':[{}]},false);
 expect(unavailable.includes('data-source="111"')).toBe(true);
 expect(unavailable.includes('data-source="11"')).toBe(false);
 expect(unavailable.includes('미획득')).toBe(false);
});

test.each(['41281','41285','41287','41111'])('경기 방문 지역 %s에 따라 고양시 배지 획득을 판정한다',district_code=>{
 const locations={latitude:37.65,longitude:126.8,boundary_date:REGION_DATE,district_code};
 const markup=renderToStaticMarkup(React.createElement(StampCatalog,{
  groups:{'KR-41':[{locations}]},confirmed:true,failed:false,onBack:()=>{},
 }));
 const label=district_code==='41111'?'고양시 여행 스탬프, 미획득':'고양시 여행 스탬프';
 expect(markup).toContain(`alt="${label}"`);
 expect(markup).toContain('모은 스탬프 '+(district_code==='41111'?0:1));
});
import {catalogProvinces,catalogSections} from '../../frontend/src/stampOrder';

test('16개 표시 지역을 고정 권역과 가나다순으로 나누고 제작된 스탬프만 집계한다',()=>{
 const travel=(district_code:string,created_at:string)=>({created_at,locations:{district_code,boundary_date:REGION_DATE}});
 const provinces=catalogProvinces({
  'KR-41':[travel('41610','2026-09-01')],
  'KR-11':[travel('11110','2026-09-10')],
  'KR-48':[travel('48170','2026-09-20'),travel('48310','2026-09-01'),travel('48310','2026-10-01')],
 });
 const sections=catalogSections(provinces,'zone',false);
 expect(sections.map(s=>[s.title,s.rows.map(p=>p.name)])).toEqual([
  ['수도권',['경기','서울','인천']],['강원권',['강원']],['충청권',['대전','세종','충남','충북']],
  ['전라권',['전남광주','전북']],['경상권',['경남','경북','대구','부산','울산']],['제주권',['제주']],
 ]);
 expect(provinces.find(p=>p.name==='전남광주')).toMatchObject({id:'KR-12',earned:0,total:1});
 expect(provinces.find(p=>p.name==='경기')).toMatchObject({id:'KR-41',earned:0,total:1});
 const collected=catalogSections(provinces,'zone',true);
 expect(collected.map(s=>[s.title,s.earned,s.total])).toEqual([['수도권',1,2],['경상권',2,2]]);
 expect(collected.flatMap(s=>s.rows.map(p=>p.name))).toEqual(['서울','경남']);
 expect(collected[1].rows[0].stamps.map(s=>s.name)).toEqual(['거제','진주']);
 expect(catalogSections(provinces,'recent',true)[0].rows.map(p=>p.stamps[0].name)).toEqual(['진주','서울','거제']);
 expect(catalogSections(provinces,'rate',false)[0].rows.slice(0,2).map(p=>p.name)).toEqual(['경남','서울']);
 expect(catalogSections(provinces,'admin',false).map(s=>s.rows.length)).toEqual([8,8]);
 expect(catalogSections(provinces,'zone',true)).toEqual(collected);
});

test('전남의 구 목포 코드와 통합 후 코드를 같은 작품에 연결하고 초안은 제외한다',()=>{
 const old={status:'complete',locations:{district_code:'46110',boundary_date:'2026-04-01',latitude:34.8,longitude:126.4}};
 const merged=(records:typeof old[],groups={})=>catalogProvinces(groups,records).find(p=>p.id==='KR-12');
 expect(merged([{...old,status:'draft'}])?.earned).toBe(0);
 expect(merged([old])?.earned).toBe(1);
 expect(merged([old,old],{'KR-12':[{locations:{...old.locations,district_code:'12110',boundary_date:REGION_DATE}}]})?.stamps.map(s=>[s.id,s.earned])).toEqual([['12110',true]]);
});
test('각 지도 경계는 정확히 하나의 권역에 속한다',()=>{
 const ids=provinceFeatures.map(f=>f.properties.shapeISO).sort();
 expect(catalogSections(catalogProvinces({}),'zone',false).flatMap(s=>s.rows.map(p=>p.id)).sort()).toEqual(ids);
});
