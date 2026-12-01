import {chromium,expect,test,type Locator,type Page} from '@playwright/test';
import catalog from '../public/benefits.json';

const time=new Date('2026-12-01T14:00:00+09:00');
const uuid=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const records=Array.from({length:12},(_,i)=>({id:uuid(i+1),owner_id:uuid(88),cover_photo_id:uuid(i+101),title:'경남 여행 '+(i+1),content:'겨울 여행',
 status:'complete',visibility:'public',start_date:'2026-11-28',end_date:'2026-11-28',created_at:'2026-11-29T12:00:00Z',author:{id:uuid(88),display_name:'여행자'},locations:{place_name:'거창군',latitude:35.68,longitude:127.91}}));
const pictures=['boseong','damyang','suncheon','gyeonghoeru','seongsan','wolji','haeundae'];
async function guest(page:Page,count=7,paginate=false){
 await page.clock.install({time});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/rest/v1/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  let json:unknown=[];
  if(path.endsWith('/social_capabilities'))json={};
  if(path.endsWith('/social_ranked_feed')){
   const more=!!route.request().postDataJSON()?.after_cursor;
   json={items:more?records.slice(count):records.slice(0,count),next_cursor:paginate&&!more?{id:records[count-1].id}:null};
  }
  if(path.endsWith('/public_photos'))json=records.map(r=>({id:r.cover_photo_id,travel_record_id:r.id,is_cover:true,display_order:0}));
  if(path.endsWith('/travel_records'))json=records.slice(0,count);
  await route.fulfill({json,headers:{'Content-Range':'*/0'}});
 });
 await page.route('**/functions/v1/photo-url',async route=>{
  const body=route.request().postDataJSON(),origin=new URL(page.url()).origin;
  const photo=(id:string)=>({photo_id:id,signed_url:origin+'/test-benefit-photos/'+pictures[(Number(id.slice(-4))-101)%pictures.length]+'.webp'});
  await route.fulfill({json:body.photo_ids?{items:body.photo_ids.map(photo)}:photo(body.photo_id)});
 });
 await page.route('**/test-benefit-photos/*.webp',route=>route.fulfill({path:'site/assets/'+new URL(route.request().url()).pathname.split('/').pop(),contentType:'image/webp'}));
}
function observeTiles(page:Page){
 const pending=new Set<string>();
 let last=0;
 page.on('request',r=>{if(r.url().endsWith('.pbf')){pending.add(r.url());last=Date.now();}});
 page.on('requestfinished',r=>{if(r.url().endsWith('.pbf')){pending.delete(r.url());last=Date.now();}});
 page.on('requestfailed',r=>pending.delete(r.url()));
 return async()=>{
  await expect(page.locator('.maplibregl-canvas').first()).toBeVisible();
  last=Date.now();
  await expect.poll(()=>!pending.size&&Date.now()-last>400).toBe(true);
 };
}
async function readableLines(text:Locator){
 const lines=await text.evaluate(el=>{
  const range=document.createRange(),walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
  const rows:{top:number;bottom:number}[]=[];
  while(walker.nextNode()){
   range.selectNodeContents(walker.currentNode);
   for(const r of Array.from(range.getClientRects())){
    const row=rows.find(line=>Math.abs((line.top+line.bottom-r.top-r.bottom)/2)<5);
    if(row){row.top=Math.min(row.top,r.top);row.bottom=Math.max(row.bottom,r.bottom);}
    else rows.push({top:r.top,bottom:r.bottom});
   }
  }
  return rows.sort((a,b)=>a.top-b.top);
 });
 expect(lines.length).toBeGreaterThan(1);
 for(let i=1;i<lines.length;i++)expect(lines[i].top).toBeGreaterThanOrEqual(lines[i-1].bottom-1);
}
async function selectRegion(page:Page,name:string){
 const canvas=page.getByTestId('svg-map-canvas');await expect(canvas).toBeVisible();await expect(page.getByLabel('지도 준비 중')).toHaveCount(0);await canvas.focus();await canvas.press('Enter');
 await page.getByRole('button',{name:new RegExp('^'+name+' ·')}).first().click();
}
for(const width of [320,390,1280]){
 test('지역 혜택 · 발견 및 지도 외부 이동과 복귀 '+width,async({page,context})=>{
  await page.setViewportSize({width,height:width===1280?900:844});await guest(page);
  const settleMap=observeTiles(page);
  await context.route(/^https:\/\/(geochangtour\.kr|www\.healinggoseong\.kr)\//,r=>r.fulfill({body:'공식 안내 시험',contentType:'text/plain'}));
  const events:{id:string;placement:string;kind:string}[]=[];
  page.on('response',r=>{if(r.url().endsWith('/api/benefit-events')&&r.status()===204)events.push(r.request().postDataJSON());});
  await page.goto('/feed');
  const card=page.locator('[data-testid^="benefit-feed-"]');await expect(card).toHaveCount(1);
  await expect(card).toContainText('지역 혜택 ·');await expect(card).not.toContainText('광고');
  await expect(page.getByTestId('feed-record-'+records[5].id)).toHaveCount(1);
  expect(await card.evaluate((e,id)=>!!(document.querySelector('[data-testid="feed-record-'+id+'"]')!.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING),records[5].id)).toBe(true);
  await card.scrollIntoViewIfNeeded();await expect.poll(()=>events.filter(e=>e.placement==='feed'&&e.kind==='impression').length).toBe(1);
  const link=card.getByRole('link');await link.focus();
  const popup=context.waitForEvent('page');await link.press('Enter');const official=await popup;await official.waitForURL(/^https:\/\/(geochangtour\.kr|www\.healinggoseong\.kr)\//);
  expect(catalog.some(b=>b.url===official.url())).toBe(true);expect(await official.evaluate(()=>window.opener===null)).toBe(true);await official.close();
  await expect(link).toBeFocused();await expect.poll(()=>events.filter(e=>e.placement==='feed'&&e.kind==='click').length).toBe(1);
  await expect.poll(()=>page.locator('[data-testid^="feed-record-"] img[src*="/test-benefit-photos/"]').evaluateAll(imgs=>imgs.filter(img=>(img as HTMLImageElement).naturalWidth>0).length)).toBeGreaterThanOrEqual(2);
  await card.evaluate(e=>e.scrollIntoView({block:'center'}));
  await expect.poll(()=>page.getByTestId('feed-record-'+records[6].id).locator('img[src*="/test-benefit-photos/"]').evaluateAll(imgs=>imgs.some(img=>(img as HTMLImageElement).naturalWidth>0))).toBe(true);
  await page.screenshot({path:test.info().outputPath('feed-context-'+width+'.png')});
  await card.screenshot({path:test.info().outputPath('feed-'+width+'.png')});
  await page.getByRole('tab',{name:'지도',exact:true}).click();
  await expect(page.getByTestId('map-benefits-trigger')).toHaveCount(0);
  await selectRegion(page,'경상남도');
  const trigger=page.getByRole('button',{name:'지역 혜택 2개'});await trigger.focus();await settleMap();
  await page.screenshot({path:test.info().outputPath('map-before-'+width+'.png')});await trigger.press('Enter');
  const sheet=page.getByTestId('map-benefit-sheet');await expect(sheet.getByRole('heading',{name:'경상남도 지역 혜택'})).toBeVisible();
  await expect(sheet.getByRole('link')).toHaveCount(2);
  const goseong=sheet.getByTestId('benefit-map-goseong-gn-2026-winter');
  await expect(goseong).toContainText('18:00');await expect(goseong).toContainText('고성·창원');
  await expect(sheet.getByTestId('benefit-map-geochang-2026-winter')).not.toContainText('23:59');
  expect(await sheet.evaluate(e=>e.scrollWidth<=window.innerWidth)).toBe(true);
  await page.screenshot({path:test.info().outputPath('map-'+width+'.png')});
  const officialMap=context.waitForEvent('page');await goseong.getByRole('link').click();const out=await officialMap;await out.waitForURL(catalog[1].url);expect(out.url()).toBe(catalog[1].url);await out.close();
  await page.keyboard.press('Escape');await expect(sheet).toHaveCount(0);await expect(trigger).toBeFocused();
  await page.screenshot({path:test.info().outputPath('map-after-'+width+'.png')});
  await selectRegion(page,'서울특별시');await page.getByRole('button',{name:'지역 혜택 0개'}).click();
  await expect(page.getByText('현재 안내 중인 혜택이 없어요')).toBeVisible();
  expect(events.filter(e=>e.placement==='feed'&&e.kind==='impression')).toHaveLength(1);
 });
}
test('TC-BM-002 6건에는 빈 광고 칸과 카탈로그 요청이 없다',async({page})=>{
 await guest(page,6);let reads=0;page.on('request',r=>{if(r.url().endsWith('/benefits.json'))reads++;});
 await page.goto('/feed');await expect(page.getByTestId('feed-record-'+records[5].id)).toBeVisible();
 await expect(page.locator('[data-testid^="benefit-feed-"]')).toHaveCount(0);expect(reads).toBe(0);
});
test('TC-BM-002 지도에서 지연·실패와 재시도, 열린 공고의 조기 종료',async({page})=>{
 await guest(page);let count=0,release!:()=>void;const pending=new Promise<void>(r=>release=r);
 await page.route('**/benefits.json',async route=>{count++;if(count===1){await pending;return route.fulfill({status:503,body:'Unavailable'});}
  return route.fulfill({json:count===2?catalog:catalog.map(b=>({...b,closedAt:'2026-12-01T14:00:00+09:00'}))});});
 await page.goto('/map');await selectRegion(page,'경상남도');
 const trigger=page.getByTestId('map-benefits-trigger'),canvas=page.getByTestId('svg-map-canvas');
 await expect(trigger).toBeVisible();
 const rect=await canvas.boundingBox();if(!rect)throw Error('Missing map');
 await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.5+35,rect.y+rect.height*.5,{steps:5});await page.mouse.up();await page.mouse.wheel(0,-120);
 expect(count).toBe(1);await trigger.click();await expect(page.getByText('지역 혜택을 확인하고 있어요.')).toBeVisible();release();
 await expect(page.getByText('지역 혜택을 불러오지 못했어요.')).toBeVisible();await expect(page.getByText('현재 안내 중인 혜택이 없어요')).toHaveCount(0);
 await page.getByRole('button',{name:'다시 시도',exact:true}).click();
 const sheet=page.getByTestId('map-benefit-sheet');await expect(sheet.getByRole('link')).toHaveCount(2);
 await page.clock.setFixedTime(new Date(time.getTime()+120000));await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await expect(sheet.getByText('신청 마감',{exact:true})).toHaveCount(2);
 await expect(sheet.getByRole('link')).toHaveCount(2);await page.keyboard.press('Escape');await expect(trigger).toHaveAccessibleName('지역 혜택 0개');
});

test('TC-BM-003 노출은 절반 이상 연속 1초, 링크는 실패 후 키보드 재시도',async({page,context})=>{
 await page.setViewportSize({width:390,height:844});await guest(page,12);
 await page.addInitScript(()=>{
  const original=window.open;let first=true;
  window.open=(...args)=>{if(first){first=false;return null;}return original.apply(window,args);};
 });
 await page.route('**/benefits.json',r=>r.fulfill({json:[{...catalog[0],sponsor:'시험 관광재단',availability:'verify',checkedAt:'2026-11-29T09:00:00+09:00'}]}));
 await context.route('https://geochangtour.kr/**',r=>r.fulfill({body:'official'}));
 const events:string[]=[];page.on('response',r=>{if(r.url().endsWith('/api/benefit-events')&&r.status()===204)events.push(r.request().postDataJSON().kind);});
 await page.goto('/feed');const card=page.getByTestId('benefit-feed-'+catalog[0].id),list=page.getByTestId('social-feed');
 await expect(card).toContainText('광고 · 시험 관광재단');await expect(card).toContainText('공식 안내에서 접수 여부 확인');
 await expect(card.getByText('주관 · '+catalog[0].issuer,{exact:true})).toBeVisible();
 await card.evaluate(e=>{new IntersectionObserver(([entry])=>e.setAttribute('data-visible',String(entry.intersectionRatio)),{threshold:[0,.3,.45,.5,.6,.75,1]}).observe(e);});
 async function expose(ratio:number){
  await list.evaluate((el,{id,ratio})=>{
   const rect=document.querySelector('[data-testid="benefit-feed-'+id+'"]')!.getBoundingClientRect();
   el.scrollTop+=rect.top-el.getBoundingClientRect().bottom+rect.height*ratio;
  },{id:catalog[0].id,ratio});
 }
 await expose(.4);await expect.poll(async()=>Number(await card.getAttribute('data-visible'))).toBeLessThan(.5);
 await page.waitForTimeout(1100);expect(events).toEqual([]);
 await expose(.75);await expect.poll(async()=>Number(await card.getAttribute('data-visible'))).toBeGreaterThan(.5);
 await expose(.3);await expect.poll(async()=>Number(await card.getAttribute('data-visible'))).toBeLessThan(.5);
 await page.waitForTimeout(1100);expect(events).toEqual([]);
 await expose(.8);await expect.poll(()=>events).toEqual(['impression']);await expose(.1);await card.scrollIntoViewIfNeeded();
 await card.screenshot({path:test.info().outputPath('sponsored-390.png')});
 const link=card.getByRole('link');await link.focus();await link.press('Enter');
 await expect(card.getByText('공식 안내를 열지 못했어요.')).toBeVisible();expect(events).toEqual(['impression']);
 const opened=context.waitForEvent('page');await link.press('Enter');const official=await opened;await official.waitForURL(catalog[0].url);await official.close();
 await expect(link).toBeFocused();await expect.poll(()=>events).toEqual(['impression','click']);
});
test('TC-BM-002 느린 카탈로그에서도 피드를 끝까지 내려 다음 공개 여행을 읽는다',async({page})=>{
 await guest(page,7,true);let release!:()=>void;const pending=new Promise<void>(r=>release=r);
 await page.route('**/benefits.json',async r=>{await pending;await r.fulfill({status:503,body:'offline'});});
 try{
  await page.goto('/feed');const list=page.getByTestId('social-feed');
  await expect(page.getByTestId('feed-record-'+records[6].id)).toBeAttached();
  await list.hover();await page.mouse.wheel(0,20000);
  await expect(page.getByTestId('feed-record-'+records[11].id)).toBeAttached();
  await expect(page.locator('[data-testid^="benefit-feed-"]')).toHaveCount(0);
 }finally{release();}
});
test('TC-BM-002 320 큰 글씨 다크 모드에서도 신청 기한과 링크를 읽고 닫는다',async({baseURL},info)=>{
 const browser=await chromium.launch({executablePath:chromium.executablePath(),args:['--blink-settings=minimumFontSize=28']});
 try{
  const page=await browser.newPage({baseURL,viewport:{width:320,height:690},reducedMotion:'reduce'});
  await page.addInitScript(()=>{localStorage.setItem('journal.theme','dark');});
  await guest(page);await page.goto('/feed');
  const card=page.locator('[data-testid^="benefit-feed-"]');await expect(card).toBeAttached();
  await expect(page.getByRole('progressbar',{name:'여행가봥 시작 중'})).toHaveCount(0);
  await card.getByRole('heading').scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('feed-320-large-top.png')});
  await readableLines(card.getByText(/인정 경비/));
  await card.getByRole('link').scrollIntoViewIfNeeded();
  await expect(card.getByRole('link')).toBeInViewport();
  expect(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath('feed-320-large-dark.png')});
  await page.getByRole('tab',{name:'지도',exact:true}).click();await selectRegion(page,'경상남도');
  const trigger=page.getByTestId('map-benefits-trigger');await trigger.focus();await trigger.press('Enter');
  const sheet=page.getByTestId('map-benefit-sheet'),last=sheet.getByRole('link').last();await last.scrollIntoViewIfNeeded();await last.focus();
  await expect(sheet.getByTestId('travel-sheet')).toHaveCSS('background-color','rgb(34, 37, 38)');
  await readableLines(sheet.getByText(/인정 경비/).last());
  await expect(last).toBeInViewport({ratio:.99});expect(await last.evaluate(e=>e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
  expect(await sheet.evaluate(e=>e.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({path:info.outputPath('map-320-large-dark.png')});
  await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
 }finally{await browser.close();}
});
