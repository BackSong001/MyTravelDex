import {expect,test} from '@playwright/test';
import {build} from 'esbuild';
import path from 'node:path';
import {nativeImageAssets} from './native-image-assets';

test('Stamp collection preserves artwork, ownership, regional search and layout preferences',async({page})=>{
 const bundle=await build({
  bundle:true,write:false,format:'iife',platform:'browser',plugins:[nativeImageAssets],
  define:{'process.env.NODE_ENV':'"test"'},
  resolveExtensions:['.web.tsx','.tsx','.web.ts','.ts','.web.js','.js','.json'],
  alias:{
   'react-native':path.resolve('frontend/node_modules/react-native-web'),
   'react-native-svg':path.resolve('frontend/node_modules/react-native-svg/lib/module/ReactNativeSVG.web.js'),
  },
  stdin:{resolveDir:path.resolve('frontend'),loader:'tsx',contents:`
   import React from 'react';
   import {createRoot} from 'react-dom/client';
   import StampCatalog from './src/StampCatalog';
   import {REGION_DATE} from './src/regions';
   import {groupProvinceRecords} from './src/provinces';
   import {setPreference} from './src/preferences';
   window.darkMode=()=>setPreference('theme','dark');
   const root=createRoot(document.getElementById('root'));
   window.showVisit=(codes,guest=false,status='complete')=>root.render(<StampCatalog guest={guest} groups={groupProvinceRecords(
    [].concat(codes||[]).map(code=>({status,locations:{
     district_code:code,boundary_date:REGION_DATE,latitude:37.65,longitude:126.8
    }}))
   )} confirmed={!guest} failed={false} onBack={()=>{}}/>);
   window.showVisit();
  `},
 });
 await page.route('http://127.0.0.1:55321/stamp-test',route=>route.fulfill({contentType:'text/html',body:'<style>*{box-sizing:border-box}body{margin:0}</style><meta name="viewport" content="width=device-width"><div id="root"></div>'}));
 await page.goto('http://127.0.0.1:55321/stamp-test');
 await page.setViewportSize({width:320,height:600});
 await page.addScriptTag({content:bundle.outputFiles[0].text});
 const rows=page.getByTestId('region-stamp');
 async function verifyTransparentCorners(){
  const counts=await rows.locator('img').evaluateAll(async nodes=>{
   const canvas=document.createElement('canvas');
   canvas.width=canvas.height=64;
   const ctx=canvas.getContext('2d')!;
   await Promise.all(nodes.map(node=>(node as HTMLImageElement).decode()));
   return nodes.map(node=>{
    ctx.clearRect(0,0,64,64);
    ctx.drawImage(node as HTMLImageElement,0,0,64,64);
    return [[0,0],[63,0],[0,63],[63,63]].filter(([x,y])=>ctx.getImageData(x,y,1,1).data[3]===0).length;
   });
  });
  expect(counts).toEqual(Array(28).fill(4));
 }
 const art=(label:string)=>page.getByAltText(label,{exact:true});
 const tab=(name:string)=>page.getByRole('tab',{name,exact:true});
 const button=(name:string)=>page.getByRole('button',{name,exact:true});
 const choose=async(name:string)=>{await button('스탬프 정렬').click();await page.getByRole('radio',{name,exact:true}).click();};
 const query=page.getByRole('textbox',{name:'지역 이름 검색'});
 await expect(rows).toHaveCount(28);
 await verifyTransparentCorners();
 await expect(page.getByTestId('stamp-total')).toHaveText('0 / 28');
 for(const term of ['전주','전주시','전북']){
  await query.fill(term);
  await expect(rows).toHaveCount(1);
  await expect(rows.getByRole('heading')).toHaveText('전주');
 }
 await rows.click();
 await expect(page.getByText('전주 지역에서 여행 기록을 완료하면 획득해요.')).toBeVisible();
 await button('닫기').last().click();
 await query.fill('');
 await tab('모은 스탬프 0').click();
 for(const codes of [['52111'],['52113'],['52111','52113']]){
  await page.evaluate(codes=>(window as any).showVisit(codes),codes);
  await expect(rows).toHaveCount(1);
  await expect(art('전주 여행 스탬프')).toBeVisible();
  await expect(page.getByTestId('stamp-total')).toHaveText('1 / 28');
 }
 const additions=[['41480','파주'],['51210','속초'],['51810','인제'],['12130','여수'],['48250','김해']];
 for(const [code,name] of additions){
  await page.evaluate(code=>(window as any).showVisit([code,code]),code);
  await expect(rows).toHaveCount(1);
  await expect(art(name+' 여행 스탬프')).toBeVisible();
 }
 await page.evaluate(codes=>(window as any).showVisit(codes,false,'draft'),additions.map(([code])=>code));
 await expect(rows).toHaveCount(0);
 await page.evaluate(()=>(window as any).showVisit(['52130','52140']));
 await expect(rows).toHaveCount(0);
 await page.evaluate(()=>(window as any).showVisit('52111',false,'draft'));
 await expect(rows).toHaveCount(0);
 await tab('전체 스탬프').click();
 const preview=await art('고양 여행 스탬프, 미획득').getAttribute('src');
 await page.evaluate(()=>(window as any).showVisit('41285'));
 await tab('모은 스탬프 1').click();
 await expect(rows).toHaveCount(1);
 await expect(art('고양 여행 스탬프')).not.toHaveAttribute('src',preview!);
 await choose('최근 획득순');
 await tab('전체 스탬프').click();
 await button('스탬프 정렬').click();
 await expect(page.getByRole('radio',{name:'최근 획득순'})).toHaveCount(0);
 await page.getByRole('radio',{name:'가나다순',exact:true}).click();
 await expect(rows.first().getByRole('heading')).toHaveText('거제');
 await choose('행정구역별');
 await expect(page.getByRole('heading',{name:'특별시·통합특별시·광역시·특별자치시'})).toBeVisible();
 await choose('수집률 높은 순');
 await expect(rows.first().getByRole('heading')).toHaveText('고양');
 await button('지역 지도 보기').click();
 await page.reload();await page.addScriptTag({content:bundle.outputFiles[0].text});
 await expect(rows).toHaveCount(16);
 await button('스탬프 정렬').click();
 await expect(page.getByRole('radio',{name:'수집률 높은 순'})).toBeChecked();
 await page.getByRole('radio',{name:'권역별',exact:true}).click();
 await button('전라권').click();
 await expect(rows).toHaveCount(2);
 for(const term of ['전남광주통합특별시','전남광주','광주광역시','광주','전라남도','전남','목포','여수']){
  await query.fill(term);await expect(rows).toHaveCount(1);
  await expect(rows.getByRole('heading')).toHaveText('전남광주');
 }
 await rows.click();await expect(page.getByRole('heading',{name:'전남광주통합특별시'})).toBeVisible();
 await page.getByRole('button',{name:/목포/}).click();
 await expect(page.getByText('목포 지역에서 여행 기록을 완료하면 획득해요.')).toBeVisible();
 await button('닫기').last().click();
 await query.fill('');await button('전체').click();await button('스탬프 보기').click();
 await page.getByRole('button',{name:/수도권.*수집|수도권.*\//}).click();
 for(const term of ['고양','고양시']){
  await query.fill(term);await expect(rows).toHaveCount(1);
  await expect(rows.getByRole('heading')).toHaveText('고양');
 }
 await query.fill('없는 지역');await expect(page.getByText('검색 결과가 없어요')).toBeVisible();
 await query.fill('');
 await page.evaluate(()=>(window as any).showVisit(['12110','44131','44133','44150','47111','47113','47940','41111','41113','41115','41117','43130','47130','41210']));
 await tab('모은 스탬프 9').click();
 await button('스탬프 정렬').click();
 await expect(page.getByRole('radio',{name:'최근 획득순'})).toBeChecked();
 await page.getByRole('radio',{name:'가나다순',exact:true}).click();
 for(const name of ['목포','천안','공주','포항','울릉도','수원','충주','경주','광명'])await art(name+' 여행 스탬프').evaluate(img=>(img as HTMLImageElement).decode());
 await page.evaluate(()=>(window as any).showVisit(['12210','12240','12270','12300','12330','41610']));
 await expect(rows).toHaveCount(1);
 await expect(art('광주 여행 스탬프')).toBeVisible();
 await page.evaluate(()=>(window as any).showVisit('41610'));
 await expect(rows).toHaveCount(0);
 await page.evaluate(()=>(window as any).showVisit(null,true));
 await expect(rows).toHaveCount(0);
 await tab('전체 스탬프').click();
 await query.fill('제주');await expect(art('제주 스탬프 미리보기')).toBeVisible();
 await expect(page.getByTestId('stamp-total')).toHaveCount(0);
 await query.fill('');
 await page.getByRole('button',{name:/수도권.*스탬프/}).click();
 await verifyTransparentCorners();
 await page.evaluate(()=>(window as any).showVisit(['41285','11110','12110']));
 for(const [width,height,label,columns] of [[390,844,'mobile',3],[1280,900,'desktop',6]] as const){
  await page.setViewportSize({width,height});
  const grid=rows.first().locator('..');
  await expect.poll(async()=>grid.getByTestId('region-stamp').evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().top===nodes[0].getBoundingClientRect().top).length)).toBe(columns);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.evaluate(()=>window.scrollTo(0,0));

 }
 await page.evaluate(()=>(window as any).darkMode());
 await expect(page.getByTestId('stamp-total')).toHaveCSS('color','rgb(199, 215, 202)');
});
