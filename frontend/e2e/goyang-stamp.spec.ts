import {expect,test} from '@playwright/test';
import {build} from 'esbuild';
import path from 'node:path';
import {nativeImageAssets} from './native-image-assets';

test('Goyang artwork belongs to Gyeonggi in both stamp tabs',async({page})=>{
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
   const root=createRoot(document.getElementById('root'));
   window.showVisit=(codes,guest=false)=>root.render(<StampCatalog guest={guest} groups={groupProvinceRecords(
    [].concat(codes||[]).map(code=>({status:'complete',locations:{
     district_code:code,boundary_date:REGION_DATE,latitude:37.65,longitude:126.8
    }}))
   )} confirmed={!guest} failed={false} onBack={()=>{}}/>);
   window.showVisit();
  `},
 });
 await page.route('http://stamp.test/',route=>route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><div id="root"></div>'}));
 await page.goto('http://stamp.test/');
 await page.setViewportSize({width:320,height:600});
 await page.addScriptTag({content:bundle.outputFiles[0].text});
 const rows=page.getByTestId('region-stamp');
 const gyeonggi=rows.filter({has:page.getByText('경기',{exact:true})});
 await expect(rows).toHaveCount(17);
 await expect(page.getByText('스탬프 0 / 22',{exact:true})).toBeVisible();
 await expect(gyeonggi.getByLabel('고양시 여행 스탬프, 미획득',{exact:true})).toBeVisible();
 const artwork=gyeonggi.locator('img[alt^="고양시 여행 스탬프"]');
 await artwork.evaluate(image=>(image as HTMLImageElement).decode());
 const preview=await artwork.getAttribute('src');
 await page.evaluate(()=>(window as any).showVisit('41285'));
 await page.getByRole('tab',{name:'모은 스탬프 1',exact:true}).click();
 await expect(rows).toHaveCount(1);
 await expect(gyeonggi.getByLabel('고양시 여행 스탬프',{exact:true})).toBeVisible();
 await artwork.evaluate(image=>(image as HTMLImageElement).decode());
 expect(await artwork.getAttribute('src')).not.toBe(preview);
 const sort=page.getByRole('button',{name:'스탬프 정렬'});
 const choose=async(name:string)=>{await sort.click();await page.getByRole('radio',{name,exact:true}).click();};
 await choose('최근 획득순');
 await page.getByRole('tab',{name:'모든 지역'}).click();
 await sort.click();
 await expect(page.getByRole('radio',{name:'최근 획득순'})).toHaveCount(0);
 await page.getByRole('radio',{name:'가나다순',exact:true}).click();
 await expect(rows.first().getByRole('heading')).toHaveText('강원');
 await choose('행정구역별');
 await expect(page.getByRole('heading',{name:'특별시·광역시·특별자치시'})).toBeVisible();
 await choose('수집률 높은 순');
 await expect(rows.first().getByRole('heading')).toHaveText('경기');
 await page.reload();
 await page.addScriptTag({content:bundle.outputFiles[0].text});
 await sort.click();
 await expect(page.getByRole('radio',{name:'수집률 높은 순'})).toBeChecked();
 await page.getByRole('radio',{name:'권역별',exact:true}).click();
 await page.getByRole('tab',{name:/모은 스탬프/}).click();
 await sort.click();
 await expect(page.getByRole('radio',{name:'최근 획득순'})).toBeChecked();
 await page.getByRole('radio',{name:'권역별',exact:true}).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.evaluate(()=>(window as any).showVisit('41111'));
 await expect(rows).toHaveCount(1);
 await expect(gyeonggi.getByLabel('수원 여행 스탬프',{exact:true})).toBeVisible();
 await expect(gyeonggi.getByText(/고양시/)).toHaveCount(0);
 await page.evaluate(()=>(window as any).showVisit(['12110','44131','44133','44150','47111','47113','47940','41111','41113','41115','41117','43130','47130','41210']));
 await expect(page.getByRole('tab',{name:'모은 스탬프 9',exact:true})).toBeVisible();
 for (const name of ['목포','천안','공주','포항','울릉도','수원','충주','경주','광명']) {
  const artwork=page.getByAltText(name+' 여행 스탬프',{exact:true});
  await expect(artwork).toHaveCount(1);
  await artwork.evaluate(image=>(image as HTMLImageElement).decode());
 }
 await page.evaluate(()=>(window as any).showVisit(null,true));
 await expect(rows).toHaveCount(17);
 await page.getByRole('textbox',{name:'지역 이름 검색'}).fill('제주');
 await expect(rows).toHaveCount(1);
 await expect(rows.getByLabel('제주 스탬프 미리보기',{exact:true})).toBeVisible();
 await expect(page.getByTestId('stamp-total')).toHaveCount(0);
 await page.getByRole('textbox',{name:'지역 이름 검색'}).fill('없는 지역');
 await expect(page.getByText('검색 결과가 없어요')).toBeVisible();
});
