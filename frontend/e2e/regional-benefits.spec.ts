import {chromium,expect,test,type Locator,type Page} from '@playwright/test';
import catalog from '../public/benefits.json';
import {openVenues,parseCatalog} from '../src/benefits/catalog';

const time=new Date('2026-12-02T14:00:00+09:00');
const published=openVenues(parseCatalog(catalog),time.getTime());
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
const featured=(p:Page)=>p.getByTestId('featured-event');
const sheet=(p:Page)=>p.getByTestId('map-event-sheet');
const toggle=(p:Page)=>p.getByRole('switch',{name:'이벤트 표시'});
const pins=(p:Page)=>p.locator('g[id^="event-pin-"]');
const official=(area:Locator)=>area.getByRole('link',{name:/공식 안내 보기|다시 시도/});
async function mapReady(page:Page){await expect(page.getByTestId('svg-map-canvas')).toBeVisible();await expect(page.getByLabel('지도 준비 중')).toHaveCount(0);}
for(const width of [320,390,1280]){
 test('지역 혜택 · 발견 첫 명소에서 같은 지도 티켓과 공고까지 '+width,async({page,context},info)=>{
  await page.setViewportSize({width,height:width===1280?900:844});await guest(page,width===390?0:7);
  const settle=observeTiles(page);
  const events:{id:string;placement:string;kind:string}[]=[];
  page.on('response',r=>{if(r.url().endsWith('/api/benefit-events')&&r.status()===204)events.push(r.request().postDataJSON());});
  await context.route(/^https:\/\/(geochangtour\.kr|www\.healinggoseong\.kr)\//,r=>r.fulfill({contentType:'text/plain',body:'official'}));
  await page.goto('/feed');const card=featured(page);
  await expect(card.getByRole('heading')).toHaveText('거창 수승대');
  await expect(card.getByText('여행 뒤 경비 환급',{exact:true})).toBeVisible();
  await expect(card).toContainText('이벤트 · 지역 홍보');
  await expect(page.getByRole('progressbar',{name:'여행가봥 시작 중'})).toHaveCount(0);
  await expect.poll(()=>card.locator('img').evaluateAll(imgs=>imgs.some(i=>(i as HTMLImageElement).naturalWidth>500))).toBe(true);
  if(width!==390){const post=page.getByTestId('feed-record-'+records[0].id);await expect(post).toBeAttached();expect(await post.evaluate(el=>!!(document.querySelector('[data-testid="featured-event"]')!.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);}
  if(width===390)await expect(page.getByText('아직 공개된 여행 사진이 없어요.')).toBeVisible();
  await page.screenshot({path:info.outputPath('featured-'+width+'.png')});
  await expect.poll(()=>events.some(e=>e.id===catalog[0].id&&e.kind==='impression'&&e.placement==='feed')).toBe(true);
  await card.getByRole('button',{name:'다음 명소'}).click();await expect(card.getByRole('heading')).toHaveText('상족암군립공원');
  await card.getByRole('button',{name:'상족암군립공원 · 혜택 보기'}).click();
  await expect(card).toContainText('모바일 고성사랑상품권으로 환급');await expect(card).toContainText('18:00');
  if(width===1280){await expect(card.getByText('이벤트 · 지역 홍보',{exact:true})).toHaveCount(1);await expect.poll(()=>card.getByRole('img',{name:'상족암군립공원'}).evaluate((e:any)=>e.complete&&e.naturalWidth)).toBeGreaterThan(500);}
  await page.screenshot({path:info.outputPath('reverse-'+width+'.png')});
  const link=official(card);await link.focus();const opened=context.waitForEvent('page');await link.press('Enter');
  const popup=await opened;await popup.waitForURL(catalog[1].url);expect(await popup.evaluate(()=>window.opener===null)).toBe(true);await popup.close();
  await expect(link).toBeFocused();await expect.poll(()=>events.some(e=>e.id===catalog[1].id&&e.kind==='click')).toBe(true);
  await card.getByRole('button',{name:'지도에서 보기',exact:true}).click();await mapReady(page);
  await expect(sheet(page)).toContainText('상족암군립공원');await expect(official(sheet(page))).toHaveAttribute('href',catalog[1].url);
  await settle();await page.screenshot({path:info.outputPath('detail-'+width+'.png')});
  await page.keyboard.press('Escape');await expect(sheet(page)).toHaveCount(0);
  const pin=page.getByTestId('event-pin-'+catalog[1].id+'-126232');await expect(pin).toBeFocused();
  await page.getByRole('tab',{name:'피드',exact:true}).click();await expect(featured(page)).toContainText('상족암군립공원');await expect(official(featured(page))).toBeVisible();
 });
}
test('TC-BM-002 전국 티켓 한 번 선택, 시군구·기기 설정과 일시 보기',async({page},info)=>{
 await guest(page);let reads=0;page.on('request',r=>{if(r.url().endsWith('/benefits.json'))reads++;});
 await page.goto('/map');await mapReady(page);await expect(toggle(page)).toBeChecked();await expect(page.locator('[data-testid^="event-district-"]')).toHaveCount(new Set(published.map(e=>e.benefit.districtCode)).size);
 const group=pins(page).filter({has:page.locator('text')}).first();await expect(group).toBeVisible();
 const canvas=page.getByTestId('svg-map-canvas'),g=await group.boundingBox();if(!g)throw Error('Missing group');
 const transform=await group.getAttribute('transform'),groupId=await group.getAttribute('id');
 await page.screenshot({path:info.outputPath('national.png')});
 await page.mouse.click(g.x+g.width/2,g.y+g.height/2);const listing=sheet(page);
 await expect(listing.getByRole('button',{name:'닫기'})).toBeVisible();await expect(listing.getByRole('heading',{name:'이벤트 명소'})).toBeVisible();
 await page.screenshot({path:info.outputPath('group.png')});
 const representative=published.find(event=>'event-pin-'+event.id===groupId);
 if(!representative)throw Error('Missing event for the selected map pin');
 await listing.getByRole('button',{name:representative.venue.name,exact:true}).click();
 await expect(official(listing)).toHaveAttribute('href',representative.benefit.url);
 await page.keyboard.press('Escape');await expect(listing).toHaveCount(0);await expect(page.locator('[id="'+groupId+'"]')).toBeFocused();expect(await group.getAttribute('transform')).toBe(transform);
 const box=await canvas.boundingBox();if(!box)throw Error('Missing map');
 await page.mouse.move(box.x+80,box.y+140);await page.mouse.down();await page.mouse.move(box.x+110,box.y+160,{steps:5});await page.mouse.up();await page.mouse.wheel(0,-120);expect(reads).toBe(1);
 await toggle(page).click();await expect(pins(page)).toHaveCount(0);await expect(page.locator('[data-testid^="event-district-"]')).toHaveCount(0);
 await page.reload();await mapReady(page);await expect(toggle(page)).not.toBeChecked();await expect(pins(page)).toHaveCount(0);
 await page.getByRole('tab',{name:'피드',exact:true}).click();await featured(page).getByRole('button',{name:'혜택 보기',exact:true}).click();
 await featured(page).getByRole('button',{name:'지도에서 보기'}).click();await expect(official(sheet(page))).toBeVisible();
 await expect(pins(page)).toHaveCount(1);await page.keyboard.press('Escape');await expect(toggle(page)).not.toBeChecked();await expect(pins(page)).toHaveCount(0);
});
test('TC-BM-002 지도 실패 재시도 및 조회 중 회차 철회',async({page})=>{
 await guest(page);let count=0;
 await page.route('**/benefits.json',r=>{count++;return count===1?r.fulfill({status:503,body:'offline'}):r.fulfill({json:count===2?[{...catalog[0],venues:[catalog[0].venues[0]]}]:[]});});
 await page.goto('/map');await mapReady(page);await page.getByRole('button',{name:/지역 혜택을 불러오지 못했어요.*다시 시도/}).click();
 const pin=pins(page).first();await pin.focus();await pin.press('Enter');await expect(official(sheet(page))).toBeVisible();
 await page.clock.setFixedTime(new Date(time.getTime()+120000));await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await expect(sheet(page)).toContainText('현재 안내 중인 혜택이 없어요');await expect(official(sheet(page))).toHaveCount(0);await page.keyboard.press('Escape');await expect(pins(page)).toHaveCount(0);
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
 await page.goto('/feed');const card=featured(page),list=page.getByTestId('social-feed');
 await expect(card).toContainText('광고 · 시험 관광재단');await expect(card.getByRole('button',{name:'혜택 보기',exact:true})).toBeVisible();

 await card.evaluate(e=>{new IntersectionObserver(([entry])=>e.setAttribute('data-visible',String(entry.intersectionRatio)),{threshold:[0,.3,.45,.5,.6,.75,1]}).observe(e);});
 async function expose(ratio:number){
  await list.evaluate((el,{id,ratio})=>{
   const rect=document.querySelector('[data-testid="featured-event"]')!.getBoundingClientRect();
   el.scrollTop+=rect.bottom-el.getBoundingClientRect().top-rect.height*ratio;
  },{id:catalog[0].id,ratio});
 }
 await expose(.4);await expect.poll(async()=>Number(await card.getAttribute('data-visible'))).toBeLessThan(.5);
 await page.waitForTimeout(1100);expect(events).toEqual([]);
 await expose(.75);await expect.poll(async()=>Number(await card.getAttribute('data-visible'))).toBeGreaterThan(.5);
 await expose(.3);await expect.poll(async()=>Number(await card.getAttribute('data-visible'))).toBeLessThan(.5);
 await page.waitForTimeout(1100);expect(events).toEqual([]);
 await expose(.8);await expect.poll(()=>events).toEqual(['impression']);await expose(.1);await card.scrollIntoViewIfNeeded();
 await card.screenshot({path:test.info().outputPath('sponsored-390.png')});
 await card.getByRole('button',{name:'혜택 보기',exact:true}).click();await expect(card).toContainText('공식 안내에서 접수 여부 확인');await expect(card).toContainText('주관 · '+catalog[0].issuer);
 const link=official(card);await link.focus();await link.press('Enter');
 await expect(card.getByText('공식 안내를 열지 못했어요.')).toBeVisible();expect(events).toEqual(['impression']);
 const opened=context.waitForEvent('page');await link.press('Enter');const popup=await opened;await popup.waitForURL(catalog[0].url);await popup.close();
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
  await expect(featured(page)).toHaveCount(0);
 }finally{release();}
});
test('TC-BM-002 320 큰 글씨 다크 모드에서도 신청 기한과 링크를 읽고 닫는다',async({baseURL},info)=>{
 const browser=await chromium.launch({executablePath:chromium.executablePath(),args:['--blink-settings=minimumFontSize=28']});
 try{
  const page=await browser.newPage({baseURL,viewport:{width:320,height:690},reducedMotion:'reduce'});
  await page.addInitScript(()=>{localStorage.setItem('journal.theme','dark');});
  await guest(page);await page.goto('/feed');
  const card=featured(page);await expect(card).toBeAttached();
  await expect(page.getByRole('progressbar',{name:'여행가봥 시작 중'})).toHaveCount(0);
  await card.getByRole('heading').scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('feed-320-large-top.png')});
  await card.getByRole('button',{name:'혜택 보기',exact:true}).click();
  for(const value of [catalog[0].summary,catalog[0].conditions])await readableLines(card.getByText(value,{exact:true}));
  await official(card).scrollIntoViewIfNeeded();
  await expect(official(card)).toBeInViewport();
  expect(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath('feed-320-large-dark.png')});
  await card.getByRole('button',{name:'지도에서 보기'}).click();await mapReady(page);
  const panel=sheet(page),last=official(panel);await last.scrollIntoViewIfNeeded();await last.focus();
  await expect(panel.getByTestId('travel-sheet')).toHaveCSS('background-color','rgb(34, 37, 38)');
  for(const value of [catalog[0].summary,catalog[0].conditions])await readableLines(panel.getByText(value,{exact:true}));
  await expect(last).toBeInViewport({ratio:.99});expect(await last.evaluate(e=>e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
  expect(await panel.evaluate(e=>e.scrollWidth)).toBeLessThanOrEqual(320);
  await page.screenshot({path:info.outputPath('map-320-large-dark.png')});
  await page.keyboard.press('Escape');await expect(pins(page).first()).toBeFocused();
 }finally{await browser.close();}
});

test('TC-BM-002 실제 터치와 키보드로 명소만 넘기고 세로 읽기와 구분한다',async({browser,baseURL})=>{
 const context=await browser.newContext({baseURL,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  const page=await context.newPage();await guest(page,0);await page.goto('/feed');
  const card=featured(page),photo=card.getByRole('button',{name:'거창 수승대 · 혜택 보기'});await expect(photo).toBeVisible();
  await expect(page.getByRole('progressbar',{name:'여행가봥 시작 중'})).toHaveCount(0);
  const b=await photo.boundingBox();if(!b)throw Error('Photo not measured');
  const cdp=await context.newCDPSession(page),x=Math.round(b.x+b.width*.65),y=Math.round(b.y+b.height*.45);
  async function swipe(dx:number,dy:number){
   const point=(px:number,py:number)=>({x:px,y:py,id:1});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(x,y)]});
   for(const f of [.25,.5,.75,1])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(x+dx*f,y+dy*f)]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await swipe(-110,4);await expect(card.getByRole('heading')).toHaveText('상족암군립공원');await expect(official(card)).toHaveCount(0);
  await swipe(3,-62);await expect(card.getByRole('heading')).toHaveText('상족암군립공원');await expect(official(card)).toHaveCount(0);
  const next=card.getByRole('button',{name:'다음 명소'});await next.focus();
  for(const {venue} of published.slice(2)){
   await next.press('ArrowRight');await expect(card.getByRole('heading')).toHaveText(venue.name);
  }
  await expect(next).toBeDisabled();
 }finally{await context.close();}
});

test('TC-BM-002 명소 사진만 실패하면 현재 장에서 다시 받고 조건을 읽는다',async({page})=>{
 await guest(page,0);let attempts=0;
 await page.route('**/benefit-photos/127696.webp',route=>++attempts===1?route.fulfill({status:503,body:'offline'}):route.continue());
 await page.goto('/feed');const card=featured(page);
 await card.getByRole('button',{name:'사진 다시 불러오기'}).click();
 await expect.poll(()=>card.locator('img').evaluateAll(imgs=>imgs.some(i=>(i as HTMLImageElement).naturalWidth>500))).toBe(true);
 await expect(card.getByRole('heading')).toHaveText('거창 수승대');expect(attempts).toBe(2);
 await card.getByRole('button',{name:'혜택 보기',exact:true}).click();await expect(official(card)).toHaveAttribute('href',catalog[0].url);
});

for(const width of [390,1280]){
 test('TC-BM-002 카드 모션과 키보드 초점 '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await guest(page);
  for(const reduced of [false,true]){
   await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
   await page.goto('/feed');
   const card=featured(page);
   await expect(card.getByRole('heading')).toHaveText('거창 수승대');
   await expect(page.getByRole('progressbar',{name:'여행가봥 시작 중'})).toHaveCount(0);
   const photo=card.getByRole('img',{name:'거창 수승대'}),rect=await photo.boundingBox();
   if(!rect)throw Error('Photo not measured');
   const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-25,y,{steps:3});
   await expect.poll(async()=>Math.round((await photo.boundingBox())!.x-rect.x)).toBe(reduced?0:-25);
   await page.mouse.up();await expect(card.getByRole('heading')).toHaveText('거창 수승대');
   async function observe(button:Locator){
    await button.focus();
    await card.evaluate(el=>{(el as any).motionFrames=new Promise(resolve=>{
     el.addEventListener('keydown',()=>{
      const start=performance.now(),samples:{x:number;opacity:number;cardX:number}[]=[];
      function sample(){
       const style=getComputedStyle(el.querySelector('[data-testid="featured-event-surface"]')??el);
       samples.push({x:style.transform==='none'?0:new DOMMatrix(style.transform).m41,opacity:Number(style.opacity),cardX:el.getBoundingClientRect().x});
       if(performance.now()-start<340)requestAnimationFrame(sample);else resolve(samples);
      }
      requestAnimationFrame(sample);
     },{capture:true,once:true});
    });});
    await button.press('Enter');
    return card.evaluate(el=>(el as any).motionFrames as Promise<{x:number;opacity:number;cardX:number}[]>);
   }
   const next=card.getByRole('button',{name:'다음 명소'});
   const slide=await observe(next);
   await expect(card.getByRole('heading')).toHaveText('상족암군립공원');
   expect(slide.some(f=>Math.abs(f.x)>.1)).toBe(!reduced);
   expect(new Set(slide.map(f=>f.cardX)).size).toBe(1);
   await expect(next).toBeFocused();
   const flip=await observe(card.getByRole('button',{name:'혜택 보기',exact:true}));
   await expect(official(card)).toBeVisible();
   expect(flip.some(f=>f.opacity>0&&f.opacity<.995)).toBe(!reduced);
   expect(flip.at(-1)?.opacity).toBe(1);
   await expect(card.getByRole('button',{name:'사진 앞면 보기',exact:true})).toBeFocused();
  }
 });
}

test('TC-BM-002 추가한 지역마다 실제 피드 사진과 같은 지도 티켓에서 공식 안내를 연다',async({page,context})=>{
 await page.clock.install({time});
 await page.emulateMedia({reducedMotion:'reduce'});
 // 앱·카탈로그·사진은 격리 서버의 정적 빌드에서 읽고 외부 창의 목적지만 검증한다.
 const existing=new Set(['geochang-2026-winter','goseong-gn-2026-winter']);
 const card=featured(page);
 await page.goto('/feed');
 for(const [index,event] of published.entries()){
  if(index)await card.getByRole('button',{name:'다음 명소'}).click();
  await expect(card.getByRole('heading')).toHaveText(event.venue.name);
  if(existing.has(event.benefit.id))continue;
  const photo=card.getByRole('img',{name:event.venue.name}).first();
  await expect.poll(()=>photo.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await card.getByRole('button',{name:'혜택 보기',exact:true}).click();
  await expect(card).toContainText(event.benefit.summary);
  await expect(official(card)).toHaveAttribute('href',event.benefit.url);
  await card.getByRole('button',{name:'지도에서 보기'}).click();
  await mapReady(page);
  const current=sheet(page).getByTestId('map-event-'+event.venue.id);
  await expect(current).toContainText(event.venue.name);
  await expect(current).toContainText(event.benefit.conditions);
  const link=official(current);
  await expect(link).toHaveAttribute('href',event.benefit.url);
  await context.route(url=>url.href===event.benefit.url,r=>r.fulfill({body:'official'}));
  const popup=context.waitForEvent('page');await link.focus();await link.press('Enter');
  const officialPage=await popup;await officialPage.waitForURL(event.benefit.url);await officialPage.close();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('event-pin-'+event.id)).toBeFocused();
  await page.getByRole('tab',{name:'피드',exact:true}).click();
  await card.getByRole('button',{name:'사진 앞면 보기',exact:true}).click();
  await expect(card.getByRole('heading')).toHaveText(event.venue.name);
 }
});
