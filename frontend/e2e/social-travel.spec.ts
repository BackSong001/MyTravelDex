import {test,expect,chromium,type Page} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {TravelApi} from '../src/api';
import {buildSync} from 'esbuild';
import {metadataPhoto} from '../../backend/tests/fixtures/photo-exif';
const status=JSON.parse(execFileSync('node_modules/.bin/supabase',['status','--workdir','/tmp/mytraveldex-sns-local','-o','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
if(status.API_URL!=='http://127.0.0.1:55321')throw new Error('Only isolated SNS Local is allowed');
const admin=new TravelApi(status.API_URL,status.SERVICE_ROLE_KEY);admin.token=status.SERVICE_ROLE_KEY;
let author:any,viewer:any,publicRecord:any,privateRecord:any,ownRecord:any;let records:string[]=[],locations:string[]=[],files:string[]=[];
async function account(name:string,completed=true){const email=`sns-ui-${randomUUID()}@example.test`,password=randomUUID()+'Aa1!',user=await admin.request('/auth/v1/admin/users','POST',{email,password,email_confirm:true}),api=new TravelApi(status.API_URL,status.ANON_KEY);await api.login(email,password);if(completed)await admin.request('/rest/v1/profiles?id=eq.'+user.id,'PATCH',{display_name:name,profile_setup_complete:true,terms_version:'2026-12-06',terms_accepted_at:new Date().toISOString()});return {id:user.id,email,password,api};}
async function record(user:any,title:string,visibility:string,photoCount=1,photoFile:string|Buffer='frontend/e2e/fixtures/social-thumbnail.jpg',place={latitude:37.5665,longitude:126.978,place_name:'서울 시청'}){
 const location=(await user.api.request('/rest/v1/locations','POST',{owner_id:user.id,...place,source:'manual'}))[0];locations.push(location.id);
 const record=(await user.api.request('/rest/v1/travel_records','POST',{owner_id:user.id,title,content:'사진으로 남긴 여행 이야기',location_id:location.id,start_date:'2026-11-01',end_date:'2026-11-02',visibility}))[0];records.push(record.id);
 for(let index=0;index<photoCount;index++){
 const id=randomUUID(),root=`${user.id}/${record.id}/${id}`,bytes=typeof photoFile==='string'?readFileSync(photoFile):photoFile;
 for(const name of ['original.jpg','thumbnail.jpg']){files.push(root+'/'+name);await user.api.request('/storage/v1/object/travel-photos/'+root+'/'+name,'POST',bytes,'image/jpeg');}
 await user.api.request('/rest/v1/photos','POST',{id,owner_id:user.id,travel_record_id:record.id,original_path:root+'/original.jpg',thumbnail_path:root+'/thumbnail.jpg',display_order:index,width:10,height:10,mime_type:'image/jpeg',file_size_bytes:bytes.length});
 }
 await user.api.rpc('finalize_travel_record',{record_id:record.id});return record;
}
test.beforeEach(async({page})=>{page.on('pageerror',error=>console.log('Web runtime:',error.name,error.message.replace(/https?:\/\/\S+/g,'[URL]')));records=[];locations=[];files=[];author=await account('소셜 여행자');viewer=await account('나의 일기');publicRecord=await record(author,'함께 보는 서울','public');privateRecord=await record(author,'비공개 서울','private');ownRecord=await record(viewer,'나만의 서울','private');});
test.afterEach(async()=>{for(const id of records)await admin.request('/rest/v1/travel_records?id=eq.'+id,'DELETE');if(files.length)await admin.request('/storage/v1/object/travel-photos','DELETE',{prefixes:files});for(const id of locations)await admin.request('/rest/v1/locations?id=eq.'+id,'DELETE');for(const u of [author,viewer])if(u)await admin.request('/auth/v1/admin/users/'+u.id,'DELETE');await admin.request('/functions/v1/cleanup-avatars','POST',{});});
async function login(page:Page,user=viewer,needsSetup=false){await page.route('**/auth/v1/**',route=>new URL(route.request().url()).origin===status.API_URL?route.continue():route.abort());await page.goto('/');await page.getByLabel('이메일',{exact:true}).fill(user.email);await page.getByLabel('비밀번호',{exact:true}).fill(user.password);const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/auth/v1/token');await page.getByRole('button',{name:'테스트 계정 로그인',exact:true}).click();const logged=await response;expect(new URL(logged.url()).origin).toBe(status.API_URL);expect(logged.status()).toBe(200);if(needsSetup){await expect(page.getByRole('heading',{name:'여행을 시작할 프로필'})).toBeVisible();return;}await expect(page.getByRole('button',{name:'새 여행 기록',exact:true})).toBeVisible();await expect(page.getByText('프로필 설정 확인 중',{exact:true})).toHaveCount(0);}
async function switchAccount(page:Page,account:typeof viewer){
  const code=buildSync({stdin:{contents:"import {createClient} from '@supabase/supabase-js';window.switchLocalAccount=async(url,key,session)=>{const c=createClient(url,key);const result=await c.auth.setSession(session);await c.auth.stopAutoRefresh();return !result.error;};",resolveDir:process.cwd()+'/frontend'},bundle:true,write:false,format:'iife',platform:'browser'}).outputFiles[0].text;
  await page.addScriptTag({content:code});
  const tokens=await account.api.login(account.email,account.password);
  expect(await page.evaluate(([url,key,session])=>(window as any).switchLocalAccount(url,key,session),[status.API_URL,status.ANON_KEY,{access_token:tokens.access_token,refresh_token:tokens.refresh_token}])).toBe(true);
}
async function feed(page:Page,firstId=publicRecord.id){await page.getByRole('tab',{name:'피드',exact:true}).click();await expect(page.getByTestId('feed-record-'+firstId)).toBeVisible();await expect.poll(()=>page.getByTestId('feed-record-'+firstId).locator('img').evaluateAll(images=>images.some(image=>image instanceof HTMLImageElement&&image.src.includes('/storage/')&&image.complete&&image.naturalWidth>0))).toBe(true);}
async function openPrint(page:Page,id:string){
 await page.getByTestId('feed-record-'+id).getByRole('button',{name:/확대$/}).click();
 return page.getByTestId('photo-reader');
}
for(const [width,next,previous] of [[390,'ArrowRight','ArrowLeft'],[1280,'ArrowRight','ArrowLeft']] as const){
 test('TC-WORKSPACE-01 guest public feed and manual keyboard navigation at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.goto('/record/new');
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(()=>sessionStorage.getItem('travel-return-path'))).toBe('/record/new');
  await page.getByRole('button',{name:'공개 여행 사진 보기',exact:true}).click();
  await expect(page).toHaveURL(/\/feed$/);
  expect(await page.evaluate(()=>sessionStorage.getItem('travel-return-path'))).toBeNull();
  await expect(page.getByTestId('feed-record-'+publicRecord.id)).toBeVisible();
  await expect(page.getByTestId('feed-record-'+privateRecord.id)).toHaveCount(0);
  const nav=page.getByRole('tablist',{name:'주요 탐색'});
  await expect(nav).toHaveAttribute('aria-orientation','horizontal');
  const tab=(name:string)=>nav.getByRole('tab',{name,exact:true});
  await tab('피드').focus();await page.keyboard.press('End');
  await expect(tab('My')).toBeFocused();await page.keyboard.press(next);
  await expect(tab('홈')).toBeFocused();await page.keyboard.press(previous);
  await expect(tab('My')).toBeFocused();await page.keyboard.press('Home');
  await expect(tab('홈')).toBeFocused();await expect(page).toHaveURL(/\/feed$/);
  await expect(nav.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press('Enter');await expect(page).toHaveURL(/\/home$/);
 });
}
test('TC-WORKSPACE-01 home retries a count-only request before opening real owner drafts',async({page})=>{
 const draft=(await viewer.api.request('/rest/v1/travel_records','POST',{owner_id:viewer.id,location_id:ownRecord.location_id,start_date:'2026-11-05',end_date:'2026-11-05',title:'이어 쓸 여행',visibility:'private'}))[0];
 records.push(draft.id);
 let fail=true,failList=true;const reads:string[]=[];
 await page.route('**/rest/v1/travel_records?**',r=>{
  const req=r.request(),url=new URL(req.url());
  if(failList&&req.method()==='GET'&&url.searchParams.get('owner_id')==='eq.'+viewer.id&&url.searchParams.get('status')==='eq.complete')return r.fulfill({status:503,json:{message:'List unavailable'}});
  if(url.searchParams.get('status')!=='eq.draft')return r.continue();
  reads.push(req.method());
  if(fail&&req.method()==='HEAD')return r.fulfill({status:503});
  return r.continue();
 });
 await login(page);
 await expect(page.getByText('임시저장 개수를 확인하지 못했어요.',{exact:true})).toBeVisible();
 const listRetry=page.getByRole('button',{name:'목록 다시 불러오기',exact:true});
 await expect(listRetry).toHaveCount(1);failList=false;await listRetry.click();
 await expect(page.getByRole('button',{name:'여행 기록 1',exact:true})).toBeVisible();
 fail=false;
 await page.getByRole('button',{name:'임시저장 개수 다시 확인',exact:true}).click();
 const open=page.getByRole('button',{name:'임시저장 보기',exact:true});
 await expect(open).toContainText('임시저장 1개');
 expect(reads).toEqual(['HEAD','HEAD']);
 await open.click();await expect(page.getByText('이어 쓸 여행',{exact:true})).toBeVisible();
 expect(reads).toContain('GET');
 reads.length=0;
 await page.getByRole('tab',{name:'홈',exact:true}).click();
 await expect(open).toContainText('임시저장 1개');
 expect(reads).toEqual(['HEAD']);
});
async function openPrintBack(page:Page,id:string){
 const reader=await openPrint(page,id);
 await reader.getByRole('button',{name:'사진 정보 보기'}).click();
 return reader;
}
async function filterAlbum(page:Page,region:string){
 await page.getByRole('button',{name:'지역 필터',exact:true}).click();
 await page.getByRole('button',{name:region,exact:true}).click();
}
async function openAlbumPrint(page:Page){
 await page.getByTestId('album-paper').getByRole('button',{name:/사진 1 확대$/}).first().click();
 return page.getByTestId('photo-reader');
}
async function ownPrintBack(page:Page){
 const reader=await openAlbumPrint(page);
 await reader.getByRole('button',{name:'사진 정보 보기'}).click();
}
async function closePrint(page:Page){
 await page.getByTestId('photo-reader').getByRole('button',{name:'닫기',exact:true}).click();
 await expect(page.getByTestId('photo-reader')).toHaveCount(0);
}
async function startPhotoInfo(page:Page){
 const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'사진 목록',exact:true}).click();
 await(await chooser).setFiles('frontend/e2e/fixtures/social-thumbnail.jpg');
 await page.getByRole('button',{name:'다음',exact:true}).click();
}
test('TC-SNS-001 five tabs, dashboard, regional stamps and map compose preserve the draft',async({page})=>{
 await viewer.api.rpc('draw_badge',{request_id:randomUUID()});
 const previousBadges=await viewer.api.rpc('badge_inventory',{}),badgeRequests:string[]=[];
 page.on('request',request=>{const path=new URL(request.url()).pathname;if(/\/rpc\/(badge_inventory|draw_badge|set_representative_badge)$/.test(path))badgeRequests.push(path);});
 await login(page);for(const name of ['홈','피드','지도','도감','My'])await expect(page.getByRole('tab',{name,exact:true})).toBeVisible();
 await expect(page.getByTestId('travel-squirrel')).toBeVisible();
 const companion=page.getByRole('button',{name:'나의 여행 동행',exact:true});
 await companion.click();await expect(page.getByRole('dialog').getByTestId('travel-squirrel')).toBeVisible();
 await page.getByRole('dialog').getByRole('button',{name:'닫기',exact:true}).click();
 await expect(companion).toBeFocused();
 await page.getByRole('button',{name:'지역 스탬프 보기',exact:true}).click();
 await expect(page.getByTestId('stamp-total')).toBeVisible();
 const seoul=page.getByTestId('region-stamp').filter({has:page.getByText('서울',{exact:true})});
 const busan=page.getByTestId('region-stamp').filter({has:page.getByText('부산',{exact:true})});
 await expect.poll(()=>seoul.locator('img').evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(216);
 await expect.poll(()=>busan.locator('img').evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(216);
 await expect(busan.getByText('미획득',{exact:true})).toBeVisible();
 await page.getByRole('tab',{name:/모은 스탬프/}).click();
 await expect(seoul).toBeVisible();
 await expect(busan).toHaveCount(0);
 expect(badgeRequests).toEqual([]);
 expect(await viewer.api.rpc('badge_inventory',{})).toEqual(previousBadges);
 await page.getByRole('tab',{name:'지도',exact:true}).click();await expect(page.getByTestId('svg-map-canvas')).toBeVisible();await expect(page.getByRole('button',{name:'지도 확대',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'설정',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'여행 기록 추가',exact:true}).click();await startPhotoInfo(page);await page.getByLabel('여행 이름',{exact:true}).fill('이어 쓰는 일기');await page.getByRole('button',{name:'잠시 접기',exact:true}).click();await page.getByRole('tab',{name:'홈',exact:true}).click();await page.getByRole('button',{name:'새 여행 기록',exact:true}).click();await expect(page.getByLabel('여행 이름',{exact:true})).toHaveValue('이어 쓰는 일기');
});
test('discover includes unfollowed authors and card follow updates the following feed',async({page})=>{
 await login(page);await page.getByRole('tab',{name:'피드',exact:true}).click();
 const card=await openPrintBack(page,publicRecord.id);
 await card.getByRole('button',{name:'팔로우',exact:true}).click();
 await expect(card.getByRole('button',{name:'팔로우 취소'})).toBeVisible();await closePrint(page);
 await page.getByRole('button',{name:'팔로잉',exact:true}).click();await openPrintBack(page,publicRecord.id);
 await card.getByRole('button',{name:'팔로우 취소'}).click();await expect(card).toHaveCount(0);
 await page.getByRole('button',{name:'발견',exact:true}).click();await openPrintBack(page,publicRecord.id);
 await expect(card.getByRole('button',{name:'팔로우',exact:true})).toBeVisible();await closePrint(page);
 await expect(page.getByTestId('feed-record-'+privateRecord.id)).toHaveCount(0);
});
test('scrolling the feed appends one page at a time and stops at the end',async({page})=>{
 const ids=Array.from({length:9},()=>randomUUID());
 const rows=ids.map((id,index)=>({id,cover_photo_id:id,owner_id:author.id,author:{display_name:'여행자'},title:'여행 '+index,created_at:new Date().toISOString()}));
 await page.setViewportSize({width:320,height:400});
 await page.route('**/rest/v1/public_photos?**',route=>route.fulfill({json:rows.filter(r=>route.request().url().includes(r.id)).map(r=>({id:r.id,travel_record_id:r.id,is_cover:true,display_order:0}))}));
 let calls=0,release!:()=>void;
 const pending=new Promise<void>(resolve=>{release=resolve;});
 await page.route('**/rpc/social_ranked_feed',async route=>{
  calls++;
  const batch=route.request().postDataJSON().after_cursor?.page??0;
  if(batch===1)await pending;
  await route.fulfill({json:{items:rows.slice(batch*3,batch*3+3),next_cursor:batch<2?{page:batch+1}:null}});
 });
 await login(page);await page.getByRole('tab',{name:'피드',exact:true}).click();
 const list=page.getByTestId('social-feed');
 await expect(page.getByTestId('feed-record-'+ids[0])).toBeVisible();
 await expect(list.getByRole('button',{name:/^더 ?보기$/})).toHaveCount(0);
 await list.hover();
 const almostEnd=await list.evaluate(el=>el.scrollHeight-el.clientHeight-100);
 await page.mouse.wheel(0,almostEnd);
 await expect.poll(()=>list.evaluate(el=>el.scrollTop)).toBeCloseTo(almostEnd,0);
 expect(calls).toBe(1);
 await page.mouse.wheel(0,200);
 await expect.poll(()=>calls).toBe(2);
 const before=await list.evaluate(e=>e.scrollTop);expect(before).toBeGreaterThan(0);
 release();await expect(page.getByTestId('feed-record-'+ids[3])).toBeAttached();
 expect(await list.evaluate(e=>e.scrollTop)).toBeGreaterThanOrEqual(before-1);
 await page.mouse.wheel(0,3000);await expect.poll(()=>calls).toBe(3);
 await expect(page.getByTestId('feed-record-'+ids[6])).toBeAttached();
 await list.hover();
 await expect(async()=>{await page.mouse.wheel(0,1000);await expect(page.getByTestId('feed-record-'+ids[8])).toBeInViewport({timeout:400});}).toPass({timeout:6000});
 expect(calls).toBe(3);
});
test('pulling the feed from its top requests a new order and keeps trip dates separate',async({page})=>{
 const seeds:string[]=[];
 page.on('request',r=>{if(r.url().endsWith('/rpc/social_ranked_feed'))seeds.push(r.postDataJSON().seed);});
 await login(page);
 await page.getByRole('tab',{name:'피드',exact:true}).click();
 const card=page.getByTestId('feed-record-'+publicRecord.id);
 const reader=await openPrintBack(page,publicRecord.id);await expect(reader.getByText(/작성\s+방금 전/)).toBeVisible();
 await expect(reader.getByText('2026-11-01 — 2026-11-02')).toBeVisible();await closePrint(page);
 const box=(await page.getByTestId('social-feed').boundingBox())!;
 const before=seeds.at(-1);
 await page.mouse.move(box.x+4,box.y+8);await page.mouse.down();
 await page.mouse.move(box.x+5,box.y+108,{steps:8});await page.mouse.up();
 await expect.poll(()=>seeds.at(-1)).not.toBe(before);
 await expect(card).toBeVisible();
 const afterMouse=seeds.at(-1);
 const touch=await page.context().newCDPSession(page);
 await touch.send('Emulation.setTouchEmulationEnabled',{enabled:true});
 const point={x:Math.round(box.x+4),y:Math.round(box.y+8)};
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,y:point.y+100}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(()=>seeds.at(-1)).not.toBe(afterMouse);
 await expect(card).toBeVisible();
});
test('TC-ALBUM-05 reading room opens only the visible trip location and can retry it',async({page})=>{
 const card=page.getByTestId('photo-reader'),flip=card.getByRole('button',{name:'사진 정보 보기'});
 let reads=0,fail=true;
 await page.route('**/rest/v1/travel_records?**',async route=>{
  const q=new URL(route.request().url()).searchParams;
  if(q.get('id')!=='eq.'+publicRecord.id||!q.get('select')?.includes('locations('))return route.continue();
  expect(q.get('visibility')).toBe('eq.public');expect(q.get('status')).toBe('eq.complete');
  expect(q.get('select')).not.toMatch(/latitude|longitude|exif|\*/i);reads++;
  if(fail)return route.fulfill({status:503,json:{message:'temporarily unavailable'}});
  return route.continue();
 });
 await login(page);await feed(page);
 await expect(page.getByRole('heading',{name:'피드',exact:true})).toBeVisible();
 await openPrint(page,publicRecord.id);expect(reads).toBe(0);await flip.focus();await page.keyboard.press('Enter');
 const back=card.getByRole('group',{name:'사진 정보'}),retry=back.getByRole('button',{name:'위치 다시 불러오기'});
 await expect(retry).toBeVisible();fail=false;await retry.click();
 await expect(back.getByText('서울 시청',{exact:true})).toBeVisible();expect(reads).toBe(2);
 await expect(back.getByText(publicRecord.title,{exact:true})).toBeVisible();
 await expect(back.getByText('사진으로 남긴 여행 이야기',{exact:true})).toBeVisible();
 await card.getByRole('button',{name:'사진 앞면 보기'}).click();
 await author.api.update(publicRecord.id,{visibility:'private'});
 await flip.click();
 await expect(card).toHaveCount(0);await expect(page.getByTestId('feed-record-'+publicRecord.id)).toHaveCount(0);
 await author.api.update(publicRecord.id,{visibility:'public'});
 await page.reload();await feed(page);await openPrint(page,publicRecord.id);
 await author.api.rpc('social_set_block',{target_id:viewer.id,enabled:true});
 await flip.click();await expect(card).toHaveCount(0);
 await expect(page.getByTestId('feed-record-'+publicRecord.id)).toHaveCount(0);

});
test('TC-ALBUM-05 a late place cannot replace the next reading or invent a missing address',async({page})=>{
 const other=await record(author,'주소 없는 여행','public',1,'frontend/assets/ui/guide-jeonju.jpg',{latitude:35.8,longitude:127.15,place_name:''});
 await viewer.api.setFollow(author.id,true);
 await login(page);await page.getByRole('tab',{name:'피드',exact:true}).click();
 await page.getByRole('button',{name:'팔로잉',exact:true}).click();
 const first=page.getByTestId('feed-record-'+publicRecord.id);
 let release!:()=>void,started!:()=>void,finished!:()=>void;
 const gate=new Promise<void>(r=>release=r),inFlight=new Promise<void>(r=>started=r),delivered=new Promise<void>(r=>finished=r);
 await page.route('**/rest/v1/travel_records?**',async route=>{
  const q=new URL(route.request().url()).searchParams;
  if(q.get('id')!=='eq.'+publicRecord.id||!q.get('select')?.startsWith('locations('))return route.continue();
  const response=await route.fetch();started();await gate;await route.fulfill({response});finished();
 });
 try{
  const reader=await openPrint(page,publicRecord.id);await reader.getByRole('button',{name:'사진 정보 보기'}).click();await inFlight;
  await closePrint(page);
  await openPrint(page,other.id);await reader.getByRole('button',{name:'사진 정보 보기'}).click();
  const back=reader.getByRole('group',{name:'사진 정보'});
  await expect(back.getByText('위치 정보 없음')).toBeVisible();release();await delivered;
  await expect(back.getByText('서울 시청')).toHaveCount(0);
  await expect(first.getByRole('group',{name:'사진 정보'})).toHaveCount(0);
 }finally{release();}
});

test('TC-ALBUM-05 a location from the guest session cannot appear after a blocked account signs in',async({page})=>{
 await author.api.rpc('social_set_block',{target_id:viewer.id,enabled:true});
 await page.goto('/');await page.getByRole('button',{name:'대한민국 지도 둘러보기',exact:true}).click();
 await feed(page);
 const card=await openPrint(page,publicRecord.id);
 const flip=card.getByRole('button',{name:'사진 정보 보기'});
 await flip.click();
 await expect(card.getByRole('group',{name:'사진 정보'}).getByText('서울 시청',{exact:true})).toBeVisible();
 await card.getByRole('button',{name:'사진 앞면 보기'}).click();
 let begin!:()=>void,release!:()=>void,end!:()=>void;
 const started=new Promise<void>(r=>begin=r),gate=new Promise<void>(r=>release=r),finished=new Promise<void>(r=>end=r);
 await page.route('**/rest/v1/travel_records?**',async route=>{
  const q=new URL(route.request().url()).searchParams;
  if(q.get('id')!=='eq.'+publicRecord.id||!q.get('select')?.startsWith('locations('))return route.continue();
  const response=await route.fetch();begin();await gate;try{await route.fulfill({response});}finally{end();}
 });
 try{
  await flip.click();await started;await switchAccount(page,viewer);
  await expect(card).toHaveCount(0);release();await finished;
  await page.getByRole('tab',{name:'피드',exact:true}).click();await expect(page.getByRole('heading',{name:'피드'})).toBeVisible();
  await expect(card).toHaveCount(0);await expect(page.getByText('서울 시청',{exact:true})).toHaveCount(0);
 }finally{release();}
});
test('TC-SNS-002 live public feed, like/save, comments and reply survive refresh without private leaks',async({page})=>{
 await login(page);await feed(page);await expect(page.getByTestId('social-feed')).toHaveCount(1);
 const tile=page.getByTestId('feed-record-'+publicRecord.id);
 await expect(tile.getByText(publicRecord.title)).toHaveCount(0);
 await expect(page.getByTestId('feed-record-'+privateRecord.id)).toHaveCount(0);
 await page.screenshot({path:test.info().outputPath('feed-mobile.png')});
 const card=await openPrintBack(page,publicRecord.id);
 await card.getByRole('button',{name:'좋아요',exact:true}).click();await expect(card.getByRole('button',{name:'좋아요 취소',exact:true})).toBeVisible();await expect(page.getByTestId('social-feed')).toHaveCount(1);await card.getByRole('button',{name:'저장',exact:true}).click();await expect(card.getByRole('button',{name:'저장 취소',exact:true})).toBeVisible();
 await card.getByRole('button',{name:'댓글',exact:true}).click();
 await expect(card.getByRole('button',{name:'닫기',exact:true})).toHaveCount(0);
 await page.getByLabel('댓글 내용',{exact:true}).fill('실제 댓글');await page.getByRole('button',{name:'댓글 보내기',exact:true}).click();await expect(page.getByText('실제 댓글',{exact:true})).toBeVisible();await page.getByRole('button',{name:'답글 쓰기',exact:true}).click();await page.getByLabel('댓글 내용',{exact:true}).fill('실제 답글');await page.getByRole('button',{name:'댓글 보내기',exact:true}).click();await expect(page.getByText('실제 답글',{exact:true})).toBeVisible();await page.getByRole('button',{name:'닫기',exact:true}).click();
 await closePrint(page);await page.getByRole('button',{name:'저장됨',exact:true}).click();await expect(page.getByTestId('feed-record-'+publicRecord.id)).toBeVisible();expect((await viewer.api.rpc('social_comments',{record_id:publicRecord.id})).items).toHaveLength(2);await page.reload();await feed(page);await openPrintBack(page,publicRecord.id);await expect(card.getByRole('button',{name:'좋아요 취소',exact:true})).toBeVisible();await expect(card.getByRole('button',{name:'저장 취소',exact:true})).toBeVisible();
});
test('TC-SNS-003 profile follow, notifications and blocking invalidate current content',async({page})=>{
 await login(page);await feed(page);await openPrintBack(page,publicRecord.id);await page.getByRole('button',{name:'소셜 여행자 프로필',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'팔로우',exact:true}).click();await expect(page.getByRole('button',{name:'팔로잉 취소',exact:true})).toBeVisible();
 expect((await author.api.rpc('social_notifications',{})).items.some((x:any)=>x.kind==='follow')).toBe(true);
 await page.getByRole('dialog').getByRole('button',{name:'신고 및 차단',exact:true}).click();await page.getByRole('button',{name:'이 여행자 차단',exact:true}).click();await expect(page.getByTestId('feed-record-'+publicRecord.id)).toHaveCount(0);
 expect((await viewer.api.rpc('social_feed',{})).items.some((r:any)=>r.owner_id===author.id)).toBe(false);
});
test('TC-SNS-004 profile upload/name/bio are actually stored and cancelled edits preserve them',async({page})=>{
 await login(page);await page.getByRole('tab',{name:'My',exact:true}).click();await page.getByRole('button',{name:'프로필 편집',exact:true}).click();await page.getByLabel('프로필 이름',{exact:true}).fill('사진 일기장');await page.getByLabel('프로필 소개',{exact:true}).fill('천천히 모으는 여행');
 const uploads:string[]=[];await page.route('**/functions/v1/profile-avatar?*',async route=>{uploads.push(new URL(route.request().url()).searchParams.get('upload_id')!);if(uploads.length===1){await route.fetch();await route.abort();}else await route.continue();});
 const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'프로필 사진 선택',exact:true}).click();await(await chooser).setFiles('frontend/e2e/fixtures/jeonju.jpg');await page.getByRole('button',{name:'적용',exact:true}).click();await page.getByRole('button',{name:'사진 업로드 다시 시도',exact:true}).click();await expect.poll(()=>uploads.length).toBe(2);expect(uploads[0]).toBe(uploads[1]);await expect(page.getByText('새 사진을 준비했어요. 저장하면 적용됩니다.')).toBeVisible();await page.getByRole('button',{name:'프로필 저장',exact:true}).click();await expect(page.getByRole('heading',{name:'사진 일기장',exact:true})).toBeVisible();
 await expect(page.getByTestId('profile-preview')).toHaveCount(0);
 const p=await viewer.api.rpc('social_profile',{target_id:viewer.id});expect(p.bio).toBe('천천히 모으는 여행');expect(p.avatar_id).toBeTruthy();await page.getByRole('button',{name:'프로필 편집',exact:true}).click();await page.getByLabel('프로필 이름',{exact:true}).fill('취소할 이름');await page.getByRole('button',{name:'편집 취소',exact:true}).click();expect((await viewer.api.rpc('social_profile',{target_id:viewer.id})).display_name).toBe('사진 일기장');
});
test('TC-SNS-001 mobile and desktop widths keep readable navigation and unsupported server preserves legacy flows',async({page})=>{
 await login(page);for(const width of [320,430,1280]){await page.setViewportSize({width,height:844});await expect(page.getByRole('tab',{name:'My',exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.screenshot({path:`/tmp/sns-dashboard-${width}.png`});}
 await page.route('**/rest/v1/rpc/social_capabilities',r=>r.fulfill({status:404,json:{code:'PGRST202',message:'not installed'}}));await page.reload();await page.getByRole('tab',{name:'My',exact:true}).click();
 await expect(page.getByRole('button',{name:'프로필 수정',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'설정',exact:true})).toHaveCount(1);
 await expect(page.getByTestId('profile-trip-count')).toHaveText('전체 1개 중 최근 1개');
 const card=page.getByRole('button',{name:/^나만의 서울, 내 여행/});
 await expect.poll(()=>card.locator('img').evaluateAll(images=>images.some(image=>image instanceof HTMLImageElement&&image.complete&&image.naturalWidth>0))).toBe(true);
 await card.click();await expect(page).toHaveURL(new RegExp('/record/'+ownRecord.id+'$'));
 await page.getByRole('button',{name:'목록으로'}).click();
 await page.getByRole('tab',{name:'홈',exact:true}).click();await page.getByRole('button',{name:'새 여행 기록',exact:true}).click();await expect(page.getByRole('button',{name:'사진 목록',exact:true})).toBeVisible();
});

test('TC-SNS-002 shared public link opens the real record while a private link stays closed',async({page})=>{
 await page.route('**/auth/v1/**',route=>new URL(route.request().url()).origin===status.API_URL?route.continue():route.abort());
 await page.goto('/?record='+publicRecord.id);await expect(page.getByTestId('photo-gallery')).toBeVisible();await expect(page.getByText('함께 보는 서울',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'여행 관리',exact:true})).toHaveCount(0);
 await page.goto('/?record='+privateRecord.id);await expect(page.getByRole('alert')).toContainText('기록을 찾을 수 없습니다.');await expect(page.getByTestId('photo-gallery')).toHaveCount(0);
});

test('TC-SNS-004 same-owner SDK token refresh keeps unsaved profile input mounted',async({page})=>{
 await login(page);await page.getByRole('tab',{name:'My',exact:true}).click();await page.getByRole('button',{name:'프로필 편집',exact:true}).click();await page.getByLabel('프로필 이름',{exact:true}).fill('아직 저장하지 않은 이름');await page.getByLabel('프로필 소개',{exact:true}).fill('새로고침이 지우면 안 되는 소개');
 const uploads:string[]=[];await page.route('**/functions/v1/profile-avatar?*',async route=>{uploads.push(new URL(route.request().url()).searchParams.get('upload_id')!);if(uploads.length===1){const applied=await route.fetch();expect(applied.ok()).toBe(true);await route.abort();}else await route.continue();});
 const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'프로필 사진 선택',exact:true}).click();await(await chooser).setFiles('frontend/e2e/fixtures/jeonju.jpg');const lost=page.waitForEvent('requestfailed',r=>new URL(r.url()).pathname==='/functions/v1/profile-avatar');await page.getByRole('button',{name:'적용',exact:true}).click();await lost;await expect(page.getByRole('button',{name:'사진 업로드 다시 시도',exact:true})).toBeEnabled();
 let release!:()=>void;const gate=new Promise<void>(r=>{release=r;});let pending=false;await page.route('**/rest/v1/rpc/social_capabilities',async route=>{pending=true;await gate;await route.fulfill({status:503,json:{message:'temporary failure'}});});
 const input=await page.getByLabel('프로필 이름',{exact:true}).elementHandle();
 const script=buildSync({stdin:{contents:"import {createClient} from '@supabase/supabase-js';globalThis.refreshSessionForTest=async(url,key)=>{const client=createClient(url,key);const result=await client.auth.refreshSession();await client.auth.stopAutoRefresh();return !result.error&&!!result.data.session;};",resolveDir:process.cwd()+'/frontend'},bundle:true,write:false,platform:'browser',format:'iife'}).outputFiles[0].text;
 await page.addScriptTag({content:script});const profile=page.waitForResponse(r=>new URL(r.url()).pathname==='/rest/v1/rpc/social_profile');
 expect(await page.evaluate(async({url,key})=>(window as any).refreshSessionForTest(url,key),{url:status.API_URL,key:status.ANON_KEY})).toBe(true);await profile;await expect.poll(()=>pending).toBe(true);expect(await input!.evaluate(node=>node.isConnected)).toBe(true);const failed=page.waitForResponse(r=>new URL(r.url()).pathname==='/rest/v1/rpc/social_capabilities');release();await failed;await expect(page.getByText('소셜 서버 상태를 확인하지 못했어요. 입력을 유지한 채 다시 확인할 수 있어요.',{exact:true})).toBeVisible();
 await expect(page.getByLabel('프로필 이름',{exact:true})).toHaveValue('아직 저장하지 않은 이름');await expect(page.getByLabel('프로필 소개',{exact:true})).toHaveValue('새로고침이 지우면 안 되는 소개');expect(await input!.evaluate(node=>node.isConnected)).toBe(true);await page.getByRole('button',{name:'사진 업로드 다시 시도',exact:true}).click();await expect(page.getByText('새 사진을 준비했어요. 저장하면 적용됩니다.')).toBeVisible();expect(uploads).toHaveLength(2);expect(uploads[0]).toBe(uploads[1]);
 await page.getByRole('button',{name:'설정',exact:true}).click();await page.getByRole('button',{name:'계정 관리',exact:true}).click();await page.getByLabel('설정과 여행 도구',{exact:true}).getByRole('button',{name:'로그아웃',exact:true}).click();await expect(page.getByLabel('프로필 이름',{exact:true})).toHaveCount(0);await page.unroute('**/rest/v1/rpc/social_capabilities');await login(page,author);await page.getByRole('tab',{name:'My',exact:true}).click();await expect(page.getByRole('heading',{name:'소셜 여행자',exact:true})).toBeVisible();await expect(page.getByLabel('프로필 이름',{exact:true})).toHaveCount(0);
});

test('feed stays visible while likes and periodic visibility checks are pending',async({page})=>{
 await page.clock.install();
 const trip=await record(author,'두 장의 여행','public',2);
 await login(page);await feed(page);
 const card=await openPrint(page,trip.id);
 await card.getByRole('button',{name:'다음 사진'}).click();
 await expect(card.getByText('2 / 2')).toBeVisible();
 await card.getByRole('button',{name:'사진 정보 보기'}).click();
 const original=await card.elementHandle();
 for(const reason of ['like','timer']){
  let release!:()=>void,pending=false;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  const path='**/rpc/social_ranked_feed';
  await page.route(path,async route=>{pending=true;await gate;await route.continue();});
  try{
   if(reason==='like')await card.getByRole('button',{name:'좋아요',exact:true}).click();
   else {await author.api.update(trip.id,{visibility:'private'});await page.clock.fastForward(240001);}
   await expect.poll(()=>pending).toBe(true);
   expect(await original!.evaluate(node=>node.isConnected)).toBe(true);
   await expect(card.getByText('2 / 2')).toBeVisible();
   release();
   if(reason==='like'){
    await expect(card.getByRole('button',{name:'좋아요 취소'})).toBeVisible();
   }else await expect(card).toHaveCount(0);
  }finally{release();await page.unroute(path);}
 }
});
test('background feed outage retains the decoded cover until a fresh response removes it',async({page})=>{
 await login(page);await feed(page);
 const tile=page.getByTestId('feed-record-'+publicRecord.id);
 const image=await tile.locator('img').first().elementHandle();
 const path='**/rpc/social_ranked_feed';
 await page.route(path,r=>r.fulfill({status:503,json:{message:'temporary outage'}}));
 const failed=page.waitForResponse(r=>r.url().endsWith('/rpc/social_ranked_feed')&&r.status()===503);
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await failed;
 await expect(page.getByText('temporary outage',{exact:true})).toBeVisible();
 expect(await image!.evaluate(img=>img.isConnected&&(img as HTMLImageElement).naturalWidth>0)).toBe(true);
 await author.api.update(publicRecord.id,{visibility:'private'});await page.unroute(path);
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await expect(tile).toHaveCount(0);
});

test('album upgrades the selected preview only after the owner photo arrives',async({page})=>{
 await login(page);await page.getByRole('tab',{name:'도감',exact:true}).click();
 const tile=page.getByTestId('album-record-'+ownRecord.id);
 await expect.poll(()=>tile.locator('img').first().evaluate(n=>(n as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 let release!:()=>void;
 const gate=new Promise<void>(r=>{release=r;});let pending=false,transfer=false;
 let send!:()=>void;
 const bytes=new Promise<void>(resolve=>{send=resolve;});
 await page.route('**/storage/v1/**/original.jpg?**',async r=>{transfer=true;await bytes;await r.continue();});
 await page.route('**/functions/v1/photo-url',async r=>{
  if(r.request().postDataJSON().variant==='original'){pending=true;await gate;}await r.continue();
 });
 try{
  await tile.getByRole('button',{name:/확대$/}).click();
  const images=page.getByTestId('print-surface').locator('img');
  await expect.poll(()=>pending).toBe(true);
  await expect.poll(()=>images.evaluateAll(nodes=>nodes.some(n=>(n as HTMLImageElement).naturalWidth>0&&n.getAttribute('src')?.includes('thumbnail.jpg')))).toBe(true);
  await page.getByTestId('print-surface').evaluate(surface=>{
   const sample={frames:0,blank:0,live:true};
   (window as any).photoFrames=sample;
   function observe(){
    const visible=Array.from(surface.querySelectorAll('img')).some(img=>img.complete&&img.naturalWidth>0&&getComputedStyle(img).opacity!=='0');
    sample.frames++;if(!visible)sample.blank++;
    if(sample.live)requestAnimationFrame(observe);
   }
   requestAnimationFrame(observe);
  });
  release();await expect.poll(()=>transfer).toBe(true);
  await expect.poll(()=>page.evaluate(()=>(window as any).photoFrames.frames)).toBeGreaterThan(2);
  send();await expect.poll(()=>images.evaluateAll(nodes=>nodes.some(n=>(n as HTMLImageElement).naturalWidth>0&&n.getAttribute('src')?.includes('original.jpg')))).toBe(true);
  const blank=await page.evaluate(()=>{const sample=(window as any).photoFrames;sample.live=false;return sample.blank;});
  expect(blank).toBe(0);
 }finally{release();send();}
});

test('record detail upgrades only the selected owner photo and keeps public viewing on thumbnails',async({page})=>{
 const privateTrip=await record(viewer,'내 두 장의 기록','private',2);
 const originals=new Set<string>();
 page.on('request',request=>{
  if(request.method()==='POST'&&new URL(request.url()).pathname==='/functions/v1/photo-url'){
   const body=request.postDataJSON();if(body.variant==='original')originals.add(body.photo_id);
  }
 });
 await login(page);await page.goto('/record/'+privateTrip.id);
 const gallery=page.getByTestId('photo-gallery');
 const loaded=(suffix:string)=>gallery.locator('img').evaluateAll((nodes,s)=>nodes.some(img=>
  img instanceof HTMLImageElement&&img.complete&&img.naturalWidth>0&&img.src.includes(s)&&getComputedStyle(img).opacity!=='0'),suffix);
 await expect.poll(()=>loaded('original.jpg')).toBe(true);expect(originals.size).toBe(1);
 await gallery.getByRole('button',{name:'다음 사진'}).click();
 await expect.poll(()=>originals.size).toBe(2);await expect.poll(()=>loaded('original.jpg')).toBe(true);
 await page.goto('/record/'+publicRecord.id);
 await expect.poll(()=>loaded('thumbnail.jpg')).toBe(true);
 expect(await loaded('original.jpg')).toBe(false);expect(originals.size).toBe(2);
});

test('TC-SNS-002 concurrent card reactions both refresh the same owner feed',async({page})=>{
 const other=await record(author,'두 번째 서울','public');await login(page);await feed(page);
 let release!:()=>void;const gate=new Promise<void>(r=>{release=r;});let pending=false;
 await page.route('**/rest/v1/rpc/social_set_reaction',async route=>{if(route.request().postDataJSON().record_id===other.id){pending=true;await gate;}await route.continue();});
 const reader=await openPrintBack(page,other.id);
 try{
  await reader.getByRole('button',{name:'좋아요',exact:true}).click();await expect.poll(()=>pending).toBe(true);
  await closePrint(page);await openPrintBack(page,publicRecord.id);
  await reader.getByRole('button',{name:'좋아요',exact:true}).click();await expect(reader.getByRole('button',{name:'좋아요 취소'})).toBeVisible();
  release();await closePrint(page);await openPrintBack(page,other.id);await expect(reader.getByRole('button',{name:'좋아요 취소'})).toBeVisible();
  expect((await viewer.api.rpc('social_record_item',{record_id:other.id})).liked).toBe(true);
 }finally{release();}
});
test('TC-SNS-004 My restores after delayed profile/grid data and respects manual scroll cancellation',async({page})=>{
 for(let i=0;i<39;i++)await record(viewer,'개인 기록 '+i,'private');await login(page);await page.getByRole('tab',{name:'My',exact:true}).click();
 const scroller=page.getByTestId('content-scroll');let title='나만의 서울';await page.getByRole('button',{name:'더 보기',exact:true}).click();
 for(const cancel of [false,true]){
  let entry=page.getByRole('button',{name:title+' 2026-11-01',exact:true});await entry.scrollIntoViewIfNeeded();const y=await scroller.evaluate(node=>node.scrollTop);expect(y).toBeGreaterThan(200);await expect(entry).toBeEnabled();await entry.click();await expect(page.getByTestId('photo-gallery')).toBeVisible();
  if(!cancel){const manage=page.getByRole('button',{name:'여행 관리',exact:true});await expect(manage).toBeEnabled();await manage.focus();await expect(manage).toBeFocused();await manage.press('Enter');title='고쳐 쓴 서울';await page.getByLabel('제목 수정',{exact:true}).fill(title);await page.getByRole('button',{name:'수정 저장',exact:true}).click();await expect(page.getByText(title,{exact:true})).toBeVisible();entry=page.getByRole('button',{name:title+' 2026-11-01',exact:true});}
  let release!:()=>void;const gate=new Promise<void>(r=>{release=r;});let pending=0;
  await page.route('**/rest/v1/rpc/social_profile*',async route=>{pending++;await gate;await route.continue();});
  try{await page.getByRole('button',{name:'목록으로',exact:true}).click();await expect.poll(()=>pending).toBe(2);if(cancel){await scroller.hover();await page.mouse.wheel(0,-100);}release();await expect(entry).toBeAttached();if(cancel)await expect.poll(()=>scroller.evaluate(node=>node.scrollTop)).toBeLessThan(y-100);else await expect.poll(()=>scroller.evaluate((node,expected)=>Math.abs(node.scrollTop-expected),y)).toBeLessThan(3);}finally{release();await page.unroute('**/rest/v1/rpc/social_profile*');}
 }
});

test('TC-SNS-004 editing begun after a profile refresh request is not overwritten by its response',async({page})=>{
 await login(page);await page.getByRole('tab',{name:'My',exact:true}).click();await expect(page.getByRole('button',{name:'프로필 편집',exact:true})).toBeVisible();
 let release!:()=>void;const gate=new Promise<void>(r=>{release=r;});let pending=false;await page.route('**/rest/v1/rpc/social_profile',async route=>{pending=true;await gate;await route.continue();});
 const script=buildSync({stdin:{contents:"import {createClient} from '@supabase/supabase-js';globalThis.refreshSessionForTest=async(url,key)=>{const client=createClient(url,key);const result=await client.auth.refreshSession();await client.auth.stopAutoRefresh();return !result.error;};",resolveDir:process.cwd()+'/frontend'},bundle:true,write:false,platform:'browser',format:'iife'}).outputFiles[0].text;
 try{await page.addScriptTag({content:script});expect(await page.evaluate(async({url,key})=>(window as any).refreshSessionForTest(url,key),{url:status.API_URL,key:status.ANON_KEY})).toBe(true);await expect.poll(()=>pending).toBe(true);await page.getByRole('button',{name:'프로필 편집',exact:true}).click();await page.getByLabel('프로필 이름',{exact:true}).fill('응답보다 늦게 쓴 이름');await page.getByLabel('프로필 소개',{exact:true}).fill('응답이 덮으면 안 되는 소개');const input=await page.getByLabel('프로필 이름',{exact:true}).elementHandle();const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/rest/v1/rpc/social_profile');await admin.request('/rest/v1/profiles?id=eq.'+viewer.id,'PATCH',{display_name:'서버에서 갱신된 이름'});release();await (await response).finished();await expect(page.getByTestId('profile-preview').getByRole('heading',{name:'응답보다 늦게 쓴 이름',exact:true})).toBeVisible();await expect(page.getByLabel('프로필 이름',{exact:true})).toHaveValue('응답보다 늦게 쓴 이름');await expect(page.getByLabel('프로필 소개',{exact:true})).toHaveValue('응답이 덮으면 안 되는 소개');expect(await input!.evaluate(node=>node.isConnected)).toBe(true);await page.getByRole('button',{name:'편집 취소',exact:true}).click();await expect(page.getByRole('heading',{name:'서버에서 갱신된 이름',exact:true})).toBeVisible();}finally{release();}
});

test('TC-SOCIAL-PHOTO-UI-001 photo paging, My thumbnails and desktop navigation',async({page})=>{
 const trip=await record(author,'두 장의 여행','public',2);
 await login(page);await feed(page);
 await page.setViewportSize({width:320,height:844});
 const card=await openPrint(page,trip.id);
 await card.getByRole('button',{name:'사진 정보 보기'}).click();
 const save=await card.getByRole('button',{name:'저장',exact:true}).boundingBox();
 expect(save!.x+save!.width).toBeLessThanOrEqual(320);
 await card.getByRole('button',{name:'사진 앞면 보기'}).click();
 await card.getByRole('button',{name:'다음 사진'}).focus();
 await page.keyboard.press('Enter');
 await expect(card.getByText('2 / 2')).toBeVisible();
 await expect(card.getByRole('button',{name:'다음 사진'})).toBeDisabled();
 await card.getByRole('button',{name:'이전 사진'}).click();
 await expect(card.getByText('1 / 2')).toBeVisible();
 await card.getByTestId('print-surface').hover();
 await page.mouse.wheel(440,0);
 await expect(card.getByText('2 / 2')).toBeVisible();
 await closePrint(page);await page.setViewportSize({width:390,height:844});
 await page.getByRole('tab',{name:'My'}).click();
 const tile=page.getByRole('button',{name:'나만의 서울 2026-11-01'});
 await expect(tile).toBeVisible();
 await expect.poll(()=>tile.locator('img').evaluateAll(nodes=>nodes.some(n=>n instanceof HTMLImageElement&&n.complete&&n.naturalWidth>0))).toBe(true);
 const photo=await tile.getByRole('img',{name:'나만의 서울',exact:true}).boundingBox();
 expect(photo!.width/photo!.height).toBeCloseTo(1.35,1);
 const caption=await tile.getByText('나만의 서울',{exact:true}).boundingBox();
 expect(caption!.y).toBeGreaterThanOrEqual(photo!.y+photo!.height-1);
 await page.screenshot({path:'/tmp/sns-my-mobile.png'});
 await page.getByRole('button',{name:'지도·위치 정보 출처'}).click();
 await expect(page.getByRole('button',{name:'지도 오픈소스 고지'})).toBeVisible();
 await page.getByRole('button',{name:'설정',exact:true}).click();
 await expect(page.getByTestId('content-scroll').getByRole('button',{name:'계정 관리',exact:true})).toHaveCount(0);
 await expect(page.getByTestId('travel-sheet')).toHaveCount(1);
 await expect(page.getByRole('button',{name:'계정 관리'})).toBeVisible();
 await page.getByRole('button',{name:'설정 닫기'}).click();
 await page.setViewportSize({width:1280,height:850});
 await expect(page.getByTestId('travel-sheet')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'설정',exact:true})).toBeFocused();
 const nav=page.getByRole('tablist',{name:'주요 탐색'});
 await expect(nav.getByText('피드',{exact:true})).toBeVisible();
 await expect(nav).toHaveAttribute('aria-orientation','horizontal');
 await nav.getByRole('tab',{name:'지도',exact:true}).click();
 await expect(nav).toHaveAttribute('aria-orientation','vertical');
 await expect.poll(async()=>(await nav.boundingBox())!.width).toBe(184);
});

test('composer, position picker and journal detail share the map tab presentation',async({page})=>{
 await login(page);
 await page.getByRole('button',{name:'새 여행 기록',exact:true}).click();
 await startPhotoInfo(page);
 await page.getByRole('button',{name:'여행 위치 검색'}).click();
 const picker=page.getByTestId('location-picker');
 await expect(picker.getByTestId('svg-ocean')).toHaveCount(0);
 await expect(picker.getByTestId('world-overview')).toBeAttached();
 const canvas=picker.getByTestId('svg-map-canvas');
 await canvas.click({position:{x:140,y:120}});
 await expect(picker.getByTestId('map-center-pin')).toBeAttached();
 await picker.getByRole('button',{name:'이 위치로 선택'}).click();
 await expect(picker).toHaveCount(0);
 await page.getByRole('button',{name:'잠시 접기'}).click();
 await page.getByRole('tab',{name:'도감',exact:true}).click();
 await filterAlbum(page,'서울');
 await ownPrintBack(page);
 await page.getByRole('button',{name:'상세 보기'}).click();
 const detail=page.getByTestId('svg-travel-map');
 await expect(detail.getByTestId('map-location-'+ownRecord.id)).toBeVisible();
 await expect(detail.getByRole('button',{name:'지도 홈',exact:true})).toBeVisible();
 await expect(detail.getByRole('button',{name:'지도 확대'})).toHaveCount(0);
 await expect(detail.getByTestId('svg-ocean')).toHaveCount(0);
 await detail.getByRole('button',{name:'지도 홈',exact:true}).click();
 await expect(detail.getByTestId('map-region-11')).toBeAttached();
});

test('TC-ALBUM-13 map waits for its atlas, searches guest regions and focuses signed-in place results',async({page,context})=>{
 let release!:()=>void;
 const hold=new Promise<void>(done=>{release=done;});
 let workerRequests=0,searches=0,tiles=0;
 await context.route('**/vendor/maplibre/maplibre-gl-worker.mjs',async route=>{
  workerRequests++;await hold;await route.continue();
 });
 page.on('response',r=>{if(r.ok()&&/\/12\/\d+\/\d+\.pbf/.test(new URL(r.url()).pathname))tiles++;});
 await page.route('**/functions/v1/kakao-place-search',route=>{
  searches++;
  expect(route.request().postDataJSON().query).toBe('서울시청');
  return route.fulfill({json:[{id:'kakao:seoul',provider:'kakao',camera_only:true,name:'서울시청',address:'대한민국 서울특별시 중구 세종대로 110',latitude:37.5665,longitude:126.978}]});
 });
 try{
  await page.goto('/map');
  await expect.poll(()=>workerRequests).toBeGreaterThan(0);
  await expect(page.getByLabel('지도 준비 중')).toBeVisible();
  await expect(page.getByTestId('world-overview')).toBeAttached();
  await expect(page.getByTestId('map-region-11')).toBeAttached();
 }finally{release();}
 await expect(page.getByLabel('지도 준비 중')).toHaveCount(0);
 async function select(query:string,input:string){
  await page.getByRole('textbox',{name:input}).fill(query);
  await page.getByRole('button',{name:new RegExp('^'+query)}).first().click();
  const pin=page.getByTestId('map-destination');
  await expect(pin).toContainText(query);
  await expect.poll(()=>pin.locator('circle').evaluate(circle=>{
   const svg=(circle as SVGCircleElement).ownerSVGElement!;
   return Math.max(Math.abs(Number(circle.getAttribute('cx'))-svg.viewBox.baseVal.width/2),Math.abs(Number(circle.getAttribute('cy'))-svg.viewBox.baseVal.height/2));
  })).toBeLessThan(2);
 }
 await select('여수시','지역 이름 검색');expect(searches).toBe(0);
 await login(page);await page.getByRole('tab',{name:'지도',exact:true}).click();
 await expect(page.getByLabel('지도 준비 중')).toHaveCount(0);tiles=0;
 await select('서울시청','장소 검색');
 await expect.poll(()=>tiles,{timeout:15000}).toBeGreaterThan(0);expect(searches).toBe(1);
});

test('studio appends five images, confirms date and city, then publishes to the public feed',async({page})=>{
 await login(page);
 await page.getByTestId('travel-squirrel').click();await expect(page.getByText('반가워요, 여행자님!')).toBeVisible();
 await page.getByRole('button',{name:'새 여행 기록',exact:true}).click();
 const add=async(n:number,second:boolean)=>{
  const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'사진 목록',exact:true}).click();
  await(await chooser).setFiles(Array.from({length:n},(_,i)=>({name:'trip'+i+'.jpg',mimeType:'image/jpeg',buffer:metadataPhoto(second?{date:'2026:12:04 10:00:00',latitude:37.5665,longitude:126.978}:{})})));
 };
 await page.route('**/functions/v1/photon-location',r=>r.fulfill({json:{place_name:r.request().postDataJSON().latitude>37?'서울':'전주'}}));
 await add(3,false);await expect(page.getByText('3 / 5',{exact:true})).toBeVisible();
 await add(4,true);await expect(page.getByText(/2장은 추가하지 않았어요/)).toBeVisible();
 await page.getByRole('button',{name:'사진 2 빼기',exact:true}).click();await expect(page.getByText('4 / 5',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'다음',exact:true}).click();
 await expect(page.getByRole('radio',{name:'비공개',exact:true})).toBeChecked();
 await page.getByRole('radio',{name:'공개',exact:true}).click();
 await expect(page.getByRole('radio',{name:'공개',exact:true})).toBeChecked();
 await page.getByRole('button',{name:'적용',exact:true}).click();
 await page.getByRole('button',{name:'서울',exact:true}).click();
 const title='스튜디오 '+randomUUID();await page.getByLabel('여행 이름',{exact:true}).fill(title);
 const done=page.waitForResponse(r=>r.url().endsWith('/rpc/finalize_travel_record')&&r.ok());
 await page.getByRole('button',{name:'여행 저장',exact:true}).click();await done;
 const rows=await viewer.api.request('/rest/v1/travel_records?title=eq.'+encodeURIComponent(title)+'&select=*,locations(*)');
 expect(rows).toHaveLength(1);const row=rows[0];records.push(row.id);locations.push(row.location_id);
 const assets=await viewer.api.request('/rest/v1/photos?travel_record_id=eq.'+row.id);
 files.push(...assets.flatMap((a:any)=>[a.original_path,a.thumbnail_path]));
 expect(assets).toHaveLength(4);expect(row.visibility).toBe('public');expect(row.locations.latitude).toBeCloseTo(37.5665,4);
 await page.getByRole('tab',{name:'피드',exact:true}).click();await expect(page.getByTestId('feed-record-'+row.id)).toBeVisible();
});

test('home shortcuts open real destinations and each map entry shows the backpack until layout',async({page})=>{
 await login(page);
 await page.evaluate(()=>{
  const events:string[]=[];
  (window as any).mapSplashEvents=events;
  new MutationObserver(changes=>{
   for(const change of changes)for(const node of Array.from(change.addedNodes)){
    if(node instanceof Element&&(node.matches('[aria-label="지도 준비 중"]')||node.querySelector('[aria-label="지도 준비 중"]')))events.push('splash');
   }
  }).observe(document.body,{subtree:true,childList:true});
 });
 for(const destination of ['지도 펼치기','여행 피드','새 여행 기록']){
  await page.getByRole('button',{name:destination,exact:true}).click();
  if(destination==='지도 펼치기'){
   await expect(page.getByTestId('svg-map-canvas')).toBeVisible();await expect(page.getByLabel('지도 준비 중')).toHaveCount(0);
   await expect.poll(()=>page.evaluate(()=>(window as any).mapSplashEvents.length)).toBe(1);
  }else if(destination==='여행 피드')await expect(page.getByTestId('social-feed')).toBeVisible();
  else {await expect(page.getByRole('button',{name:'사진 목록',exact:true})).toBeVisible();break;}
  await page.getByRole('tab',{name:'홈',exact:true}).click();
 }
});

test('로그인 후 요청한 My로 복귀하고 로그아웃 후에는 내 도감 기록을 지운다',async({page})=>{
 await page.goto('/my');
 await expect(page).toHaveURL(/\/login$/);
 await page.getByLabel('이메일',{exact:true}).fill(viewer.email);
 await page.getByLabel('비밀번호',{exact:true}).fill(viewer.password);
 await page.getByRole('button',{name:'테스트 계정 로그인',exact:true}).click();
 await expect(page).toHaveURL(/\/my$/);
 await expect(page.getByRole('button',{name:'프로필 편집',exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:'프로필 편집',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'설정',exact:true}).click();
 await expect(page).toHaveURL(/\/settings$/);
 await page.getByRole('button',{name:'스탬프 도감',exact:true}).click();
 await expect(page.getByTestId('stamp-total')).toBeVisible();
 await page.goto('/settings');
 await page.getByRole('button',{name:'계정 관리',exact:true}).click();
 await page.getByRole('button',{name:'로그아웃',exact:true}).click();
 await expect(page).toHaveURL(/\/login$/);
 await page.goto('/record/'+ownRecord.id);
 await expect(page.getByText('기록을 찾을 수 없습니다.').first()).toBeVisible();
 await expect(page.getByText(ownRecord.title,{exact:true})).toHaveCount(0);
});

test('피드에서 도감으로 이동한 뒤 브라우저 뒤로 가면 읽던 위치가 복원된다', async ({page}) => {
 let newest=publicRecord;
 for(let index=0;index<12;index++)newest=await record(author,'돌아볼 여행 '+index,'public');
 await login(page);
 await feed(page,newest.id);
 const list=page.getByTestId('social-feed');
 await expect.poll(()=>list.evaluate(element=>element.scrollHeight-element.clientHeight)).toBeGreaterThanOrEqual(360);
 await list.hover();await page.mouse.wheel(0,360);
 await expect.poll(()=>list.evaluate(element=>element.scrollTop)).toBe(360);
 await page.getByRole('tab',{name:'도감',exact:true}).click();
 await expect(page).toHaveURL(/\/dex$/);
 await page.goBack();
 await expect(page).toHaveURL(/\/feed$/);
 await expect.poll(()=>list.evaluate(element=>element.scrollTop)).toBe(360);
});

test('follow a traveler without public posts and manage the friendship independently',async({page})=>{
 await viewer.api.request('/rest/v1/friend_requests','POST',{requester_id:viewer.id,recipient_id:author.id});
 const [{user_code:code}]=await viewer.api.request('/rest/v1/profiles?select=user_code&id=eq.'+viewer.id);
 await login(page,author);
 await page.getByRole('tab',{name:'피드',exact:true}).click();
 await page.getByRole('button',{name:'여행자 찾기',exact:true}).click();
 const directory=page.getByRole('dialog'),identity='나의 일기 · '+code;
 await directory.getByRole('textbox',{name:'여행자 검색'}).fill(code);
 const result=page.waitForResponse(r=>r.url().endsWith('/rpc/social_search')&&r.ok());
 await directory.getByRole('button',{name:'검색하기',exact:true}).click();await result;
 await expect(directory.getByRole('button',{name:identity+' 프로필',exact:true})).toBeVisible();
 await directory.getByRole('button',{name:'팔로우 · '+identity,exact:true}).click();
 await expect(directory.getByRole('button',{name:'팔로우 해제 · '+identity,exact:true})).toBeVisible();
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.getByRole('tab',{name:'My',exact:true}).click();
 await expect(page.getByRole('button',{name:/여행자 둘러보기.*내 프로필/})).toHaveCount(0);
 await page.getByRole('button',{name:'팔로잉 1명',exact:true}).click();
 await expect(page.getByRole('button',{name:identity+' 프로필',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.getByRole('button',{name:'설정',exact:true}).click();
 await page.getByRole('button',{name:'친구 관리',exact:true}).click();
 await expect(page).toHaveURL(/\/friends$/);
 const friend=page.getByLabel('친구와 요청 목록',{exact:true}).getByTestId('friend-person-'+viewer.id);
 await friend.getByRole('button',{name:'친구 수락',exact:true}).click();
 await friend.getByRole('button',{name:'친구 삭제',exact:true}).click();
 await expect(friend).toHaveCount(0);
 await expect(page.getByLabel('팔로잉 목록',{exact:true}).getByTestId('friend-person-'+viewer.id)).toBeVisible();
 await page.getByRole('tab',{name:'여행자 찾기',exact:true}).click();
 await page.getByTestId('friend-person-'+viewer.id).getByRole('button',{name:'친구 요청',exact:true}).click();
 await page.getByRole('tab',{name:/^팔로잉/}).click();
 await friend.getByRole('button',{name:'요청 취소',exact:true}).click();
 await expect(friend).toHaveCount(0);
 await viewer.api.request('/rest/v1/friend_requests','POST',{requester_id:viewer.id,recipient_id:author.id});
 await page.getByRole('button',{name:'목록 새로고침',exact:true}).click();
 await friend.getByRole('button',{name:'친구 거절',exact:true}).click();
 await expect(friend).toHaveCount(0);
});

test('new registration opens the guide once and a returning login on a fresh device uses settings',async({page,browser})=>{
 const newcomer=await account('신규 여행자',false);
 const second=await browser.newContext({baseURL:'http://localhost:8086'});
 try{
  await login(page,newcomer,true);
  const complete=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/rpc/complete_profile_setup')&&r.ok());
  await page.getByRole('button',{name:'프로필 저장하고 시작',exact:true}).click();
  expect((await (await complete).json()).first_completion).toBe(true);
  await expect(page.getByRole('heading',{name:'내 여행 한눈에'})).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:'설정',exact:true}).click();
  await expect(page.getByRole('heading',{name:'내 여행 한눈에'})).toHaveCount(0);
  const returning=await second.newPage();
  await login(returning,newcomer);
  await returning.getByRole('button',{name:'설정',exact:true}).click();
  await returning.getByRole('button',{name:'튜토리얼 다시 보기',exact:true}).click();
  await expect(returning.getByRole('heading',{name:'내 여행 한눈에'})).toBeVisible();
  await returning.getByRole('button',{name:'건너뛰기'}).click();
  await expect(returning.getByRole('heading',{name:'내 여행 한눈에'})).toHaveCount(0);
 }finally{await second.close();await admin.request('/auth/v1/admin/users/'+newcomer.id,'DELETE');}
});

test('guide, device preferences and English journal navigation survive a reload',async({page})=>{
 await login(page);
 await page.getByRole('button',{name:'설정',exact:true}).click();
 await page.getByRole('button',{name:'튜토리얼 다시 보기',exact:true}).click();
 await expect(page.getByRole('heading',{name:'내 여행 한눈에'})).toBeVisible();
 await page.getByRole('button',{name:'다음',exact:true}).click();
 await expect(page.getByRole('heading',{name:'사진으로 보는 지도'})).toBeVisible();
 await page.getByRole('button',{name:'건너뛰기'}).click();
 await page.getByRole('button',{name:'설정',exact:true}).click();
 await page.getByRole('button',{name:'화면 모드, 라이트'}).click();
 await page.getByRole('button',{name:'언어 · English'}).click();
 await expect(page.getByRole('button',{name:'Display mode, Dark'})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:'Display mode, Dark'})).toBeVisible();
 await page.getByRole('button',{name:'Close settings'}).click();
 await page.getByRole('tab',{name:'Journal',exact:true}).click();
 await page.getByRole('button',{name:'Filter by region'}).click();
 await page.getByRole('button',{name:'서울',exact:true}).click();
 await page.getByTestId('album-paper').getByRole('button').first().click();
 await page.getByRole('button',{name:'View photo information'}).click();
 await expect(page.getByText('나만의 서울',{exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Your travels at a glance'})).toHaveCount(0);
});
test('edit a completed journal entry from its regional book and confirm deletion separately',async({page})=>{
 await login(page);
 await page.getByRole('tab',{name:'도감',exact:true}).click();
 await filterAlbum(page,'서울');
 await ownPrintBack(page);
 await page.getByRole('button',{name:'나만의 서울 수정',exact:true}).click();
 await expect(page).toHaveURL(new RegExp('/record/'+ownRecord.id+'/edit$'));
 await page.getByRole('textbox',{name:'여행 이름',exact:true}).fill('수정한 여행');
 await page.getByRole('button',{name:'여행 저장',exact:true}).click();
 await page.getByRole('button',{name:'수정한 여행 삭제',exact:true}).click();
 await expect(page.getByRole('heading',{name:'기록을 삭제할까요?'})).toBeVisible();
 await page.getByRole('button',{name:'취소',exact:true}).click();
 expect((await viewer.api.request('/rest/v1/travel_records?id=eq.'+ownRecord.id))[0].title).toBe('수정한 여행');
 await page.getByRole('button',{name:'수정한 여행 삭제',exact:true}).click();
 await page.getByRole('button',{name:'삭제 확인',exact:true}).click();
 await expect(page.getByText('이 지역에는 아직 여행 기록이 없어요.')).toBeVisible();
 await expect.poll(()=>viewer.api.request('/rest/v1/travel_records?id=eq.'+ownRecord.id)).toEqual([]);
});

test('trip crop applies to the displayed image while retaining the photo date',async({page})=>{
 await login(page);
 await page.getByRole('button',{name:'새 여행 기록',exact:true}).click();
 const file=page.waitForEvent('filechooser');
 await page.getByRole('button',{name:'사진 목록',exact:true}).click();
 const meta=metadataPhoto({date:'2023:04:08 10:00:00'});
 const segment=meta.subarray(2,4+meta.readUInt16BE(4));
 const image=readFileSync('frontend/e2e/fixtures/jeonju.jpg');
 await (await file).setFiles({name:'trip.jpg',mimeType:'image/jpeg',buffer:Buffer.concat([image.subarray(0,2),segment,image.subarray(2)])});
 const before=await page.getByLabel('선택 사진 1',{exact:true}).locator('img').getAttribute('src');
 await page.getByRole('button',{name:'사진 편집',exact:true}).click();
 await page.getByRole('button',{name:'4:5',exact:true}).click();
 await page.getByRole('button',{name:'확대',exact:true}).click();
 await page.getByRole('button',{name:'적용',exact:true}).click();
 const edited=page.getByLabel('선택 사진 1',{exact:true}).locator('img');
 await expect.poll(()=>edited.evaluate(el=>(el as HTMLImageElement).naturalWidth/(el as HTMLImageElement).naturalHeight)).toBeCloseTo(.8,2);
 expect(await edited.getAttribute('src')).not.toBe(before);
 await page.getByRole('button',{name:'다음',exact:true}).click();
 await expect(page.getByLabel('여행 시작일',{exact:true})).toHaveValue('2023-04-08');
});

for(const width of [390,1280]){
 test('TC-MOAI-006 공개 기록 링크와 재공개 방지 '+width,async({page,browser,context})=>{
  await page.setViewportSize({width,height:860});
  await login(page,author);
  const origin=new URL(page.url()).origin;
  const button=page.getByRole('button',{name:'공개 기록 공유'});
  await page.goto(origin+'/record/'+privateRecord.id);
  await expect(page.getByTestId('photo-gallery')).toBeVisible();
  await expect(button).toHaveCount(0);
  const unpublished=(await author.api.request('/rest/v1/travel_records','POST',{owner_id:author.id,title:'미완성',location_id:privateRecord.location_id,start_date:'2026-11-01',end_date:'2026-11-02',visibility:'public'}))[0];
  records.push(unpublished.id);
  await page.goto(origin+'/record/'+unpublished.id);
  await expect(page.getByRole('button',{name:'이 초안 이어서 작성'})).toBeVisible();
  await expect(button).toHaveCount(0);
  await page.goto(origin+'/record/'+publicRecord.id);
  await expect(button).toBeVisible();
  const url=origin+'/record/'+publicRecord.id;
  // 모바일 공유 시트 호출·취소와 수동 복사 경로, 데스크톱 실제 브라우저 클립보드.
  let link:string;
  if(width===390){
   await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async(data:ShareData)=>{
    document.documentElement.dataset.sharedUrl=data.url;throw new DOMException('Cancelled','AbortError');
   }}));
   await button.click();await page.getByRole('button',{name:'공유하기',exact:true}).click();
   await expect(page.locator('html')).toHaveAttribute('data-shared-url',url);
   await expect(page.getByText('링크를 선택해 복사하세요.')).toHaveCount(0);
   await page.keyboard.press('Escape');await expect(page.getByRole('textbox',{name:'공유 링크'})).toHaveCount(0);
   await page.evaluate(()=>{
    Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw new DOMException('Denied','NotAllowedError');}}});
   });
   await button.click();await page.getByRole('button',{name:'링크 복사',exact:true}).click();
   await expect(page.getByText('링크를 선택해 복사하세요.')).toBeVisible();
   const manual=page.getByRole('textbox',{name:'공유 링크'});
   await expect(manual).toBeVisible();link=await manual.inputValue();
   await expect(page.getByText('공유 링크를 복사했어요.')).toHaveCount(0);
  }else{
   await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
   await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:undefined}));
   await expect.poll(()=>page.getByTestId('photo-gallery').locator('img').evaluateAll(imgs=>imgs.some(img=>(img as HTMLImageElement).naturalWidth>0))).toBe(true);
   await expect(page.getByRole('progressbar',{name:'여행가봥 시작 중'})).toHaveCount(0);
   await expect.poll(()=>button.evaluate(el=>el.closest('[inert]')===null)).toBe(true);
   await button.focus();await expect(button).toBeFocused();await page.keyboard.press('Enter');
   const copy=page.getByRole('button',{name:'링크 복사',exact:true});await copy.focus();await expect(copy).toBeFocused();await page.keyboard.press('Enter');
   await expect(page.getByText('공유 링크를 복사했어요.')).toBeVisible();
   link=await page.evaluate(()=>navigator.clipboard.readText());
  }
  expect(link).toBe(url);
  const guest=await browser.newContext({viewport:{width,height:860}});
  try{
   const recipient=await guest.newPage();await recipient.goto(link);
   await expect(recipient.getByText('함께 보는 서울',{exact:true})).toBeVisible();
   await expect(recipient.getByText('2026-11-01 — 2026-11-02')).toBeVisible();
   await expect.poll(()=>recipient.getByTestId('photo-gallery').locator('img').evaluateAll(imgs=>imgs.some(img=>(img as HTMLImageElement).naturalWidth>0))).toBe(true);
   await author.api.update(publicRecord.id,{visibility:'private'});
   await recipient.reload();
   await expect(recipient.getByRole('alert')).toContainText('기록을 찾을 수 없습니다.');
   await expect(recipient.getByTestId('photo-gallery')).toHaveCount(0);
   await expect(recipient.getByRole('button',{name:'공개 기록 공유'})).toHaveCount(0);
  }finally{await guest.close();}
 });
}

for(const hasThumb of [false,true])test('TC-ALBUM-01 cold JPEG draft recovery '+(hasThumb?'both files':'original only'),async({page})=>{
 const draft=(await viewer.api.request('/rest/v1/travel_records','POST',{owner_id:viewer.id,title:'이전 업로드',location_id:ownRecord.location_id,start_date:'2026-11-01',end_date:'2026-11-02',visibility:'private'}))[0];
 records.push(draft.id);
 const id=randomUUID(),root=viewer.id+'/'+draft.id+'/'+id,bytes=readFileSync('frontend/e2e/fixtures/social-thumbnail.jpg');
 for(const file of ['original.jpg','thumbnail.jpg']){files.push(root+'/'+file);if(hasThumb||file==='original.jpg')await viewer.api.request('/storage/v1/object/travel-photos/'+root+'/'+file,'POST',bytes,'image/jpeg');}
 expect(await author.api.rpc('travel_draft_files',{record_id:draft.id})).toEqual([]);
 await expect(author.api.request('/functions/v1/photo-url','POST',{draft_id:draft.id,photo_id:id,variant:'original'})).rejects.toMatchObject({status:404});
 let signedExportReads=0,checkingExport=true;
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(path.endsWith('/rpc/finalize_travel_record'))checkingExport=false;
  if(checkingExport&&request.method()==='GET'&&path.endsWith('/'+root+'/original.jpg'))signedExportReads++;
 });
 await login(page);
 await page.goto('/dex');
 await page.getByRole('button',{name:'임시저장 복구'}).click();
 await page.getByText('이전 업로드',{exact:true}).click();
 await page.getByRole('button',{name:'이 초안 이어서 작성'}).click();
 await page.getByRole('button',{name:'사진으로 돌아가기'}).click();
 await expect(page.getByRole('button',{name:'사진 편집'})).toBeDisabled();
 await expect(page.getByRole('button',{name:'사진 1 빼기'})).toBeDisabled();
 await expect(page.getByRole('button',{name:'초안 삭제 검토'})).toBeVisible();
 await page.getByRole('button',{name:'다음',exact:true}).click();
 const writes:string[]=[];
 page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/object/travel-photos/'))writes.push(r.url().split('/').pop()!);});
 await page.getByRole('button',{name:'여행 저장',exact:true}).click();
 await expect(page.getByRole('button',{name:'내 지도에서 보기'})).toBeVisible();
 const photos=await viewer.api.request('/rest/v1/photos?travel_record_id=eq.'+draft.id);
 expect(photos).toHaveLength(1);
 expect(writes).toEqual(hasThumb?[]:['thumbnail.jpg']);
 expect(signedExportReads).toBe(1);
 const decoded=await page.evaluate(async(url:string)=>{const image=await createImageBitmap(await(await fetch(url)).blob());return {width:image.width,height:image.height};},await viewer.api.photoUrl(id,'original'));
 expect(photos[0]).toMatchObject({...decoded,id,mime_type:'image/jpeg',file_size_bytes:bytes.length,original_path:root+'/original.jpg',thumbnail_path:root+'/thumbnail.jpg'});
 expect(Buffer.from(await(await fetch(await viewer.api.photoUrl(id,'original'))).arrayBuffer())).toEqual(bytes);
 const thumbnail=await fetch(await viewer.api.photoUrl(id,'thumbnail'));expect(thumbnail.ok).toBe(true);
 if(hasThumb)expect(Buffer.from(await thumbnail.arrayBuffer())).toEqual(bytes);
});

for(const width of [320,390,1280])test('TC-ALBUM-02 region filter, flip, paging and detail return '+width,async({page})=>{
 await page.setViewportSize({width,height:860});
 await page.emulateMedia({reducedMotion:'reduce'});
 await record(viewer,'부산의 저녁','public',2,'frontend/assets/ui/guide-jeonju.jpg',{latitude:35.18,longitude:129.0756,place_name:'부산 시청'});
 await login(page);
 await page.getByRole('tab',{name:'도감',exact:true}).click();
 const shelf=page.getByRole('button',{name:'지역 필터'});
 await expect(page.getByTestId('album-paper').getByRole('button',{name:/확대$/})).toHaveCount(2);
 await shelf.focus();await page.keyboard.press('Enter');
 await page.getByRole('button',{name:'부산',exact:true}).click();
 await expect.poll(()=>page.getByTestId('album-paper').locator('img').evaluateAll(nodes=>nodes.some(n=>(n as HTMLImageElement).naturalWidth>0))).toBe(true);
 await openAlbumPrint(page);
 const next=page.getByRole('button',{name:'다음 사진',exact:true});
 await expect(next).toBeEnabled();await next.click();
 await expect(page.getByText('2 / 2',{exact:true})).toBeVisible();
 const flip=page.getByRole('button',{name:'사진 정보 보기'});
 await expect(flip).toHaveCount(1);await flip.focus();await page.keyboard.press('Space');
 const front=page.getByRole('button',{name:'사진 앞면 보기'});await expect(front).toBeFocused();
 await expect(page.getByRole('group',{name:'사진 정보',exact:true}).getByText('사진으로 남긴 여행 이야기',{exact:true})).toBeVisible();
 await expect(page.getByRole('group',{name:'대표 장소',exact:true}).getByText('부산 시청',{exact:true})).toBeVisible();
 await page.keyboard.press('Enter');await expect(flip).toBeFocused();
 await page.screenshot({path:test.info().outputPath('album.png')});
 await flip.click();await page.getByRole('button',{name:'상세 보기',exact:true}).click();
 await expect(page.getByRole('button',{name:'내 지도에서 보기'})).toBeVisible();
 await page.getByRole('button',{name:'목록으로'}).click();
 await expect(page.getByText('2 / 2',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'사진 앞면 보기'})).toBeVisible();
 await closePrint(page);
 await expect(shelf).toContainText('부산');
 await filterAlbum(page,'전체 지역');
 await expect(shelf).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('TC-ALBUM-02 the album keeps its new layout while failed cover work is recovered',async({page})=>{
 await login(page);
 await page.route('**/functions/v1/photo-url',route=>route.fulfill({status:503,body:'{}'}));
 await page.getByRole('tab',{name:'도감',exact:true}).click();
 await filterAlbum(page,'서울');
 const retry=page.getByRole('button',{name:'사진 다시 불러오기'});
 await expect(retry).toBeVisible();await page.unroute('**/functions/v1/photo-url');
 await retry.focus();await page.keyboard.press('Enter');
 await expect.poll(()=>page.getByTestId('album-paper').locator('img').evaluateAll(nodes=>nodes.some(img=>(img as HTMLImageElement).naturalWidth>0))).toBe(true);
 await openAlbumPrint(page);
 await expect(retry).toHaveCount(0);
 await expect(page.getByRole('button',{name:'이전 사진'})).toBeDisabled();
 await expect(page.getByRole('button',{name:'다음 사진'})).toBeDisabled();
});

test('TC-ALBUM-03 a profile lookup failure preserves an authorized book, its photo and its map marker',async({page})=>{
 await login(page);await page.getByRole('tab',{name:'도감',exact:true}).click();
 await filterAlbum(page,'서울');
 const details=page.getByRole('button',{name:'나만의 서울 사진 1 확대'});
 const photo=page.getByRole('img',{name:'나만의 서울 사진 1'});
 await expect(photo).toBeVisible();
 await page.route('**/rest/v1/public_profiles?**',route=>route.fulfill({status:503,json:{message:'Profile unavailable'}}));
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 const retry=page.getByRole('button',{name:'작성자 정보 다시 불러오기'});
 await expect(retry).toBeVisible();await expect(details).toBeVisible();await expect(photo).toBeVisible();
 let listReads=0;
 page.on('request',r=>{if(new URL(r.url()).pathname==='/rest/v1/travel_records')listReads++;});
 await page.unroute('**/rest/v1/public_profiles?**');await retry.click();
 await expect(retry).toHaveCount(0);expect(listReads).toBe(0);
 await page.getByRole('tab',{name:'지도',exact:true}).click();
 await expect(page.getByTestId('map-photo-'+ownRecord.id)).toBeVisible();
});

test('TC-ALBUM-03 batch reconciles lost private response, retries remaining and confirms deletion',async({page,browser})=>{
 const a=await record(viewer,'첫 번째 공개 여행','public'),b=await record(viewer,'두 번째 공개 여행','public');
 await login(page);await page.getByRole('tab',{name:'도감',exact:true}).click();
 await filterAlbum(page,'서울');await page.getByRole('button',{name:'타일 보기',exact:true}).click();
 await page.getByRole('button',{name:'사진첩 관리'}).click();
 for(const row of [a,b])await page.getByRole('checkbox',{name:row.title}).click();
 const calls=new Map<string,number>();
 await page.route('**/rest/v1/travel_records?**',async route=>{
  if(route.request().method()!=='PATCH')return route.continue();
  const id=new URL(route.request().url()).searchParams.get('id')?.slice(3)??'';
  const count=(calls.get(id)??0)+1;calls.set(id,count);
  if(count===1){if(id===a.id){const applied=await route.fetch();expect(applied.ok()).toBe(true);}return route.fulfill({status:503,json:{message:'Connection lost'}});}
  return route.continue();
 });
 await page.getByRole('button',{name:'선택 비공개'}).click();await expect(page.getByRole('heading',{name:'선택한 여행 2개를 비공개로 바꿀까요?'})).toBeVisible();
 await page.getByRole('button',{name:'비공개 확인'}).click();
 await expect(page.getByText('1개 완료 · 1개를 다시 시도해 주세요.')).toBeVisible();
 await expect(page.getByRole('checkbox',{name:a.title})).not.toBeChecked();
 await expect(page.getByRole('checkbox',{name:b.title})).toBeChecked();
 await page.getByRole('button',{name:'선택 비공개'}).click();await page.getByRole('button',{name:'비공개 확인'}).click();
 await expect(page.getByText('1개 완료',{exact:true})).toBeVisible();
 expect(calls.get(a.id)).toBe(1);expect(calls.get(b.id)).toBe(2);
 const guest=new TravelApi(status.API_URL,status.ANON_KEY);
 expect(await guest.request('/rest/v1/travel_records?id=eq.'+a.id)).toEqual([]);
 const guestPage=await browser.newPage();await guestPage.goto('http://localhost:8086/record/'+a.id);
 await expect(guestPage.getByText('기록을 찾을 수 없습니다.',{exact:false}).first()).toBeVisible();
 await guestPage.close();
 await page.getByRole('checkbox',{name:b.title}).click();
 await page.getByRole('button',{name:'선택 삭제'}).click();await page.getByRole('button',{name:'취소',exact:true}).click();
 expect(await viewer.api.request('/rest/v1/travel_records?id=eq.'+b.id)).toHaveLength(1);
 await page.getByRole('button',{name:'선택 삭제'}).click();await page.getByRole('button',{name:'삭제 확인'}).click();
 await expect(page.getByRole('checkbox',{name:b.title})).toHaveCount(0);
 expect(await viewer.api.request('/rest/v1/travel_records?id=eq.'+b.id)).toEqual([]);
});


test('TC-ALBUM-01 locked recovery can discard the whole draft after confirmation',async({page})=>{
 const draft=(await viewer.api.request('/rest/v1/travel_records','POST',{owner_id:viewer.id,title:'중단된 두 장',location_id:ownRecord.location_id,start_date:'2026-11-01',end_date:'2026-11-02',visibility:'public'}))[0];records.push(draft.id);
 for(let i=0;i<2;i++){const path=viewer.id+'/'+draft.id+'/'+randomUUID()+'/original.jpg';files.push(path);await viewer.api.request('/storage/v1/object/travel-photos/'+path,'POST',readFileSync('frontend/e2e/fixtures/social-thumbnail.jpg'),'image/jpeg');}
 await login(page);await page.goto('/dex');await page.getByRole('button',{name:'임시저장 복구'}).click();
 await page.getByText('중단된 두 장',{exact:true}).click();await page.getByRole('button',{name:'이 초안 이어서 작성'}).click();
 await page.getByRole('button',{name:'사진으로 돌아가기'}).click();
 for(const n of [1,2])await expect(page.getByRole('button',{name:'사진 '+n+' 빼기'})).toBeDisabled();
 await page.getByRole('button',{name:'초안 삭제 검토'}).click();
 await expect(page.getByRole('heading',{name:'기록을 삭제할까요?'})).toBeVisible();
 expect(await viewer.api.request('/rest/v1/travel_records?id=eq.'+draft.id)).toHaveLength(1);
 await page.getByRole('button',{name:'삭제 확인'}).click();
 await expect.poll(()=>viewer.api.request('/rest/v1/travel_records?id=eq.'+draft.id)).toEqual([]);
 await page.getByRole('button',{name:'새 여행 기록',exact:true}).click();
 await expect(page.getByRole('button',{name:'다음',exact:true})).toBeDisabled();
});

async function swipeToNextPhoto(page:Page){
 const surface=page.getByTestId('print-surface');
 await surface.scrollIntoViewIfNeeded();
 const bounds=(await surface.boundingBox())!,x=Math.round(bounds.x+bounds.width*.82),y=Math.round(bounds.y+bounds.height*.5);
 const touch=await page.context().newCDPSession(page);
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 for(const part of [.15,.3,.5,.68])await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-Math.round(bounds.width*part),y:y+2}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await touch.detach();
}

test('TC-ALBUM-02 large type, swipe and keyboard each turn one page',async()=>{
 const browser=await chromium.launch({args:['--blink-settings=minimumFontSize=28']});
 try{
  const page=await browser.newPage({baseURL:'http://localhost:8086',viewport:{width:320,height:820},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  await record(viewer,'두 번째 기록','private',2,'frontend/assets/ui/guide-jeonju.jpg',{latitude:35.18,longitude:129.0756,place_name:'부산'});
  await login(page);await page.getByRole('tab',{name:'도감',exact:true}).click();
  await page.getByRole('button',{name:'지역 필터'}).click();
  const book=page.getByRole('button',{name:'부산',exact:true});
  const label=book.getByText('부산',{exact:true});const height=await label.evaluate(el=>{const r=document.createRange();r.selectNodeContents(el);return r.getBoundingClientRect().height;});
  expect(height).toBeGreaterThan(24);await book.click();
  await openAlbumPrint(page);
  await swipeToNextPhoto(page);
  await expect(page.getByText('2 / 2',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'사진 앞면 보기'})).toHaveCount(0);
  await page.getByRole('button',{name:'이전 사진'}).focus();await page.keyboard.press('Enter');
  await expect(page.getByText('1 / 2',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 }finally{await browser.close();}
});

test('TC-ALBUM-03 account replacement stops the previous book batch',async({page})=>{
 await record(viewer,'비공개로 바꿀 여행','public');
 await login(page);await page.getByRole('tab',{name:'도감',exact:true}).click();
 await filterAlbum(page,'서울');await page.getByRole('button',{name:'사진첩 관리'}).click();
 await page.getByRole('checkbox',{name:'비공개로 바꿀 여행'}).click();
 const title='비공개로 바꿀 여행';
 let begin!:()=>void,release!:()=>void,finished!:()=>void;
 const started=new Promise<void>(r=>begin=r),gate=new Promise<void>(r=>release=r),end=new Promise<void>(r=>finished=r);
 let writes=0;
 await page.route('**/rest/v1/travel_records?**',async route=>{
  const request=route.request(),params=new URL(request.url()).searchParams;
  if(request.method()==='PATCH')writes++;
  if(params.get('select')==='id,status,visibility'&&params.get('owner_id')==='eq.'+viewer.id){
   const result=await route.fetch();begin();await gate;await route.fulfill({response:result});finished();return;
  }
  await route.continue();
 });
 try{
  await page.getByRole('button',{name:'선택 비공개'}).click();await page.getByRole('button',{name:'비공개 확인'}).click();
  await started;
  await switchAccount(page,author);
  await expect(page.getByRole('checkbox',{name:title})).toHaveCount(0);
  release();await end;
  await page.getByRole('tab',{name:'도감',exact:true}).click();
  await filterAlbum(page,'서울');await page.getByRole('button',{name:'사진첩 관리'}).click();
  await expect(page.getByRole('checkbox',{name:'함께 보는 서울',exact:true})).toBeVisible();
  await expect(page.getByText(title,{exact:true})).toHaveCount(0);
  expect(writes).toBe(0);
  expect((await viewer.api.request('/rest/v1/travel_records?title=eq.'+encodeURIComponent(title)))[0].visibility).toBe('public');
 }finally{release();}
});

test('TC-ALBUM-06 reads the second feed photo and returns to the opening thumbnail',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 const trip=await record(viewer,'두 번째 인화','public',2,'frontend/assets/ui/guide-jeonju.jpg');
 const photos=await viewer.api.request('/rest/v1/photos?select=id&travel_record_id=eq.'+trip.id+'&order=display_order.asc');
 await viewer.api.rpc('set_cover_photo',{record_id:trip.id,photo_id:photos[1].id});
 await login(page);
 await feed(page,trip.id);
 const thumb=page.getByRole('button',{name:'두 번째 인화 사진 1 확대',exact:true});
  await expect(page.getByRole('button',{name:/^두 번째 인화 사진 \d+ 확대$/})).toHaveCount(1);
  await expect(thumb).toHaveAttribute('id','print-'+photos[1].id);
  const tile=page.getByTestId('feed-record-'+trip.id);
  const byline=tile.getByText('나의 일기',{exact:true});
  await expect(byline).toBeVisible();
  const imageBox=(await tile.getByRole('img',{name:'두 번째 인화 사진 1',exact:true}).boundingBox())!,paperBox=(await tile.boundingBox())!,nameBox=(await byline.boundingBox())!;
  expect(nameBox.y).toBeGreaterThanOrEqual(imageBox.y+imageBox.height-1);expect(nameBox.x).toBeLessThan(imageBox.x+56);expect(nameBox.y+nameBox.height).toBeLessThanOrEqual(paperBox.y+paperBox.height+1);
  await expect(tile.locator('img')).toHaveCount(2);
 await expect(thumb).toBeVisible();await thumb.focus();await page.keyboard.press('Enter');
 const viewerPage=page.getByTestId('photo-reader');
 await expect(viewerPage.getByText('나의 일기',{exact:true})).toHaveCSS('color','rgb(255, 255, 255)');
  await expect(viewerPage.getByText('1 / 2',{exact:true})).toBeVisible();
  await swipeToNextPhoto(page);
 await expect(viewerPage.getByText('2 / 2',{exact:true})).toBeVisible();
 await expect(viewerPage.getByRole('button',{name:'다음 사진'})).toBeDisabled();
 await expect(viewerPage.getByText('사진으로 남긴 여행 이야기')).toHaveCount(0);
 await viewerPage.getByRole('button',{name:'사진 정보 보기',exact:true}).click();
 await expect(viewerPage.getByText('사진으로 남긴 여행 이야기')).toBeVisible();
 const place=viewerPage;
 await expect(place.getByText('서울 시청')).toBeVisible();
 await viewerPage.getByRole('button',{name:'상세 보기',exact:true}).click();
 await page.getByRole('button',{name:'목록으로'}).click();
 await expect(place.getByText('서울 시청')).toBeVisible();await expect(viewerPage.getByText('2 / 2',{exact:true})).toBeVisible();
 await page.keyboard.press('ArrowLeft');await expect(viewerPage.getByText('1 / 2',{exact:true})).toBeVisible();
 await expect(viewerPage.getByRole('button',{name:'이전 사진'})).toBeDisabled();
 await page.keyboard.press('Escape');await expect(thumb).toBeFocused();
});

test('TC-ALBUM-07 retries only the failed regional cover',async({page})=>{
 const busan=await record(viewer,'바다 여행','private',1,'frontend/assets/ui/guide-jeonju.jpg',{latitude:35.18,longitude:129.0756,place_name:'부산'});
 await viewer.api.update(busan.id,{start_date:'2026-11-21',end_date:'2026-11-23'});
 const [{id:seoulPhoto}]=await viewer.api.request('/rest/v1/photos?select=id&travel_record_id=eq.'+ownRecord.id);
 await login(page);
 const calls:string[]=[];let reject=true;
 await page.route('**/functions/v1/photo-url',async route=>{
  const {photo_id,photo_ids}=route.request().postDataJSON(),ids:string[]=photo_ids??[photo_id];calls.push(...ids);
  if(!reject||!ids.includes(seoulPhoto))return route.continue();
  if(!photo_ids)return route.fulfill({status:503,json:{message:'Unavailable'}});
  const response=await route.fetch(),body=await response.json();
  expect(response.ok()).toBe(true);
  return route.fulfill({response,json:{...body,items:body.items.map((item:any)=>item.photo_id===seoulPhoto?{photo_id:seoulPhoto}:item)}});
 });
 await page.getByRole('tab',{name:'도감',exact:true}).click();
 const index=page.getByTestId('album-record-'+ownRecord.id),retry=index.getByRole('button',{name:'사진 다시 불러오기'});
 await expect(retry).toBeVisible();
 await expect.poll(()=>page.getByTestId('album-record-'+busan.id).locator('img').evaluateAll(images=>images.some(image=>image instanceof HTMLImageElement&&image.complete&&image.naturalWidth>0))).toBe(true);
 calls.length=0;reject=false;await retry.click();
 await expect(retry).toHaveCount(0);
 const cover=index.getByRole('img',{name:'나만의 서울 사진 1'});
 await expect.poll(()=>cover.evaluateAll(nodes=>nodes.some(n=>(n as HTMLImageElement).naturalWidth>0))).toBe(true);
 expect(calls).toEqual([seoulPhoto]);
});

test('TC-ALBUM-07 returns from an empty region to the complete album',async({page})=>{
 await login(page);await page.getByRole('tab',{name:'도감',exact:true}).click();
 const trigger=page.getByRole('button',{name:'지역 필터'});
 await filterAlbum(page,'제주');
 await expect(page.getByText('이 지역에는 아직 여행 기록이 없어요.')).toBeVisible();
 await expect(page.getByTestId('album-paper').getByRole('button',{name:/확대$/})).toHaveCount(0);
 await expect(trigger).toBeFocused();
 await filterAlbum(page,'전체 지역');
 await expect(page.getByTestId('album-record-'+ownRecord.id)).toBeVisible();
 await expect(trigger).toBeFocused();
});

for(const reduced of [false,true])test('TC-ALBUM-09 one cover opens the same trip with bounded photos '+(reduced?'instantly':'in motion'),async({page})=>{
 await page.setViewportSize({width:reduced?1280:390,height:844});
 await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
 await record(viewer,'부산의 세 장','private',3,'frontend/assets/ui/guide-jeonju.jpg',{latitude:35.18,longitude:129.0756,place_name:'해운대'});
 await login(page);await page.getByRole('tab',{name:'도감',exact:true}).click();
 const cover=page.getByRole('button',{name:'지역 필터'});
 await filterAlbum(page,'부산');
 const paper=page.getByTestId('album-paper');await expect(paper.getByRole('button',{name:/확대$/})).toHaveCount(1);
 const reader=await openAlbumPrint(page);
 await expect(reader.getByRole('button',{name:'이전 사진'})).toBeDisabled();
 await reader.getByRole('button',{name:'다음 사진'}).click();
 await expect(reader.getByText('2 / 3',{exact:true})).toBeVisible();
 await reader.getByRole('button',{name:'다음 사진'}).click();
 await expect(reader.getByRole('button',{name:'다음 사진'})).toBeDisabled();
 await reader.getByRole('button',{name:'사진 정보 보기'}).click();
 await expect(reader.getByText('부산의 세 장',{exact:true})).toBeVisible();
 await expect(reader.getByText('해운대',{exact:true})).toBeVisible();
 await closePrint(page);await expect(paper.getByRole('button',{name:/확대$/})).toBeFocused();
 await filterAlbum(page,'전체 지역');await expect(cover).toBeFocused();
});

test('TC-ALBUM-08 album tools lead to search, sorting, stamps, drafts and record management',async({page})=>{
 await login(page);await page.goto('/dex');
 const shelf=page.getByTestId('travel-album');
 await expect(shelf.getByRole('button',{name:'여행 찾기'})).toBeVisible();
 await expect(shelf.getByRole('button',{name:'새 여행 기록',exact:true})).toBeVisible();
 await expect(shelf.getByRole('button',{name:'정렬',exact:true})).toBeVisible();
 await shelf.getByRole('button',{name:'여행 찾기'}).click();
 const sheet=page.getByRole('dialog'),search=sheet.getByRole('textbox',{name:'여행 검색'});
 await search.fill('없는 여행 xyz');
 await search.press('Escape');
 await expect(sheet).toHaveCount(0);
 await expect(shelf.getByText('검색 결과가 없어요',{exact:true})).toBeVisible();
 await expect(shelf.getByRole('button',{name:'여행 찾기'})).toBeFocused();
 await shelf.getByRole('button',{name:'전체 여행 보기'}).click();
 await expect(shelf.getByTestId(/^album-record-/)).toHaveCount(1);
 const tools=shelf.getByRole('button',{name:'도감 도구',exact:true});
 await tools.click();await sheet.getByRole('button',{name:'정렬',exact:true}).click();
 await expect(sheet.getByRole('radio',{name:'지역 내림차순'})).toBeVisible();
 await page.keyboard.press('Escape');await expect(tools).toBeFocused();
 await shelf.getByRole('button',{name:'여행 찾기'}).click();
 await search.fill('나만의 서울');
 await search.press('Escape');
 await expect(sheet).toHaveCount(0);
 await expect(shelf.getByTestId(/^album-record-/)).toHaveCount(1);
 await shelf.getByRole('button',{name:'정렬',exact:true}).click();
 await sheet.getByRole('radio',{name:'지역 내림차순'}).click();
 await expect(sheet.getByRole('radio',{name:'지역 내림차순'})).toBeChecked();
 await sheet.getByRole('button',{name:'정렬·검색 초기화'}).click();
 await expect(sheet).toHaveCount(0);
 await shelf.getByRole('button',{name:'임시저장 복구'}).click();
 await expect(shelf.getByRole('heading',{name:'임시저장'})).toBeVisible();
 await shelf.getByRole('button',{name:'완료된 여행 보기'}).click();
 await shelf.getByRole('button',{name:'스탬프 도감'}).click();
 await expect(page.getByRole('heading',{name:'스탬프 도감',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'여행 기록으로 돌아가기',exact:true}).click();
 await filterAlbum(page,'서울');
 await ownPrintBack(page);
 await page.getByRole('button',{name:'공개로 변경'}).click();
 await expect(page.getByRole('button',{name:'비공개로 변경'})).toBeVisible();
 await page.getByRole('button',{name:'나만의 서울 삭제'}).click();
 await expect(page.getByRole('heading',{name:'기록을 삭제할까요?'})).toBeVisible();
 await page.getByRole('button',{name:'취소',exact:true}).click();
 await page.getByRole('button',{name:'나만의 서울 수정'}).click();
 await expect(page.getByLabel('여행 이름',{exact:true})).toBeVisible();
});

test('TC-ALBUM-09 continuous album holds all trip covers, opens in place and selects trips by holding',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 const place={latitude:35.18,longitude:129.0756,place_name:'해운대'};
 const trips:{id:string}[]=[];for(let i=0;i<4;i++)trips.push(await record(viewer,'부산 인화 '+i,'public',i===0?3:1,'frontend/assets/ui/guide-jeonju.jpg',place));
 await login(page);await page.getByRole('tab',{name:'도감',exact:true}).click();await filterAlbum(page,'부산');
 const paper=page.getByTestId('album-paper');
 await expect(paper).toBeVisible();
 await expect(paper.getByRole('button',{name:/사진 1 확대$/})).toHaveCount(4);
 await expect(page.getByRole('button',{name:'다음 지면'})).toHaveCount(0);
 const stack=page.getByTestId('album-record-'+trips[0].id);
 await expect(stack.getByText('해운대',{exact:true})).toBeVisible();
 await expect(stack.getByLabel('사진 3장',{exact:true})).toBeVisible();
 const dates=(await viewer.api.request('/rest/v1/travel_records?id=eq.'+trips[0].id+'&select=start_date,created_at'))[0];
 await expect(stack.getByLabel('여행일 '+dates.start_date,{exact:true})).toHaveText(dates.start_date.slice(5).replace('-','.'));
 const open=stack.getByRole('button',{name:/확대$/});await open.click();
 const reader=page.getByTestId('photo-reader');await expect(reader.getByText('1 / 3',{exact:true})).toBeVisible();
 await expect(reader.getByTestId('photo-scrim')).toHaveCSS('backdrop-filter',/blur/);
 await expect(page).toHaveURL(/\/dex$/);await expect(paper).toBeAttached();
 await reader.getByRole('button',{name:'다음 사진'}).click();await expect(reader.getByText('2 / 3',{exact:true})).toBeVisible();
 await reader.getByRole('button',{name:'사진 정보 보기'}).click();
 await expect(reader.getByText('부산 인화 0',{exact:true})).toBeVisible();
 await expect(reader.getByText('사진으로 남긴 여행 이야기',{exact:true})).toBeVisible();
 await expect(reader.getByText('기록한 날 '+dates.created_at.slice(0,10),{exact:true})).toBeVisible();
 await closePrint(page);await expect(open).toBeFocused();
 const bounds=(await open.boundingBox())!;
 await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);await page.mouse.down();
 const check=stack.getByRole('checkbox',{name:'부산 인화 0'});
 try{await expect(check).toBeChecked();}finally{await page.mouse.up();}
 await expect(reader).toHaveCount(0);
 await page.getByRole('button',{name:'선택 삭제'}).click();await page.getByRole('button',{name:'취소',exact:true}).click();
 await expect(check).toBeChecked();
 await page.getByRole('button',{name:'선택 비공개'}).click();await page.getByRole('button',{name:'비공개 확인'}).click();
 await expect.poll(async()=>(await viewer.api.request('/rest/v1/travel_records?id=eq.'+trips[0].id))[0]?.visibility).toBe('private');
});

test('TC-ALBUM-09 feed keeps its author on the print and social actions on the reverse',async({page})=>{
 await login(page);await feed(page);
 const tile=page.getByTestId('feed-record-'+publicRecord.id);
 await expect(tile.getByText('소셜 여행자',{exact:true})).toBeVisible();
 await expect(tile.getByRole('img',{name:'소셜 여행자',exact:true})).toBeVisible();
 const reader=await openPrint(page,publicRecord.id);
 await expect(reader.getByTestId('photo-scrim')).toHaveCSS('backdrop-filter',/blur/);
 await expect(page).toHaveURL(/\/feed$/);await expect(tile).toBeAttached();
 await expect(reader.getByRole('button',{name:'좋아요',exact:true})).toHaveCount(0);
 const panel=reader.getByTestId('enlarged-print'),flip=reader.locator('#print-info-action');
 const frame=await panel.boundingBox(),control=await flip.boundingBox();
 await reader.getByRole('button',{name:'사진 정보 보기'}).click();
 await expect(reader.getByText(publicRecord.title,{exact:true})).toBeVisible();
 expect(await panel.boundingBox()).toEqual(frame);expect((await flip.boundingBox())!.y).toBeCloseTo(control!.y,0);
 await reader.getByRole('button',{name:'좋아요',exact:true}).click();
 await expect(reader.getByRole('button',{name:'좋아요 취소',exact:true})).toBeVisible();
 await closePrint(page);await expect(tile.getByRole('button',{name:/확대$/})).toBeFocused();
});

test('TC-ALBUM-09 a legacy trip keeps every registered print behind one cover',async({page})=>{
 const trip=await record(viewer,'이전 사진첩','public',12);
 await login(page);
 await page.getByRole('tab',{name:'도감',exact:true}).click();
 await filterAlbum(page,'서울');
 const tile=page.getByTestId('album-record-'+trip.id);
 await expect(tile.getByLabel('사진 12장',{exact:true})).toBeVisible();
 await tile.getByRole('button',{name:/확대$/}).click();
 const reader=page.getByTestId('photo-reader');await expect(reader.getByText('1 / 12',{exact:true})).toBeVisible();
 for(let i=1;i<12;i++)await reader.getByRole('button',{name:'다음 사진'}).click();
 await expect(reader.getByText('12 / 12',{exact:true})).toBeVisible();
 await expect(reader.getByRole('button',{name:'다음 사진'})).toBeDisabled();
});

test.describe('touch input',()=>{
 test.use({hasTouch:true,viewport:{width:390,height:660}});

 test('TC-ALBUM-09 a touch hold selects an owner print and a vertical drag keeps browsing',async({page})=>{
  await login(page);
  await page.getByRole('tab',{name:'도감',exact:true}).click();
  await filterAlbum(page,'서울');
  const tile=page.getByTestId('album-record-'+ownRecord.id);
  const button=tile.getByRole('button',{name:/확대$/});
  const point=async()=>{
   const box=(await button.boundingBox())!;
   return {x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)};
  };
  await expect(button).toBeVisible();
  const touch=await page.context().newCDPSession(page);
  try{
   const start=await point();
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x,y:start.y-45}]});
   await page.evaluate(()=>new Promise<void>(resolve=>{
    const until=performance.now()+600;
    function frame(){if(performance.now()>=until)resolve();else requestAnimationFrame(frame);}
    frame();
   }));
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await expect(button).toBeVisible();
   await expect(page.getByTestId('photo-reader')).toHaveCount(0);
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[await point()]});
   const selected=tile.getByRole('checkbox',{name:ownRecord.title});
   await expect(selected).toBeChecked();
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await expect(selected).toBeChecked();
   await expect(page.getByTestId('photo-reader')).toHaveCount(0);
  }finally{await touch.detach();}
 });
});

test('TC-ALBUM-10 opens directly on proportionate prints and preserves them across resize',async({page})=>{
 const portraitBytes=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=240;canvas.height=400;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='#315462';ctx.fillRect(0,0,240,400);
  return canvas.toDataURL('image/jpeg').split(',')[1];
 });
 const portrait=await record(viewer,'세로 사진','public',1,Buffer.from(portraitBytes,'base64'));
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await login(page);await page.getByRole('tab',{name:'도감',exact:true}).click();
 const album=page.getByTestId('album-paper');
 await expect(album.getByTestId('album-record-'+ownRecord.id)).toBeVisible();
 await expect(page.getByTestId('regional-bookshelf')).toHaveCount(0);
 await expect(page.getByTestId('album-opening')).toHaveCount(0);
 async function ratio(id:string,expected:number){
  const surface=page.getByTestId('print-image-'+id);
  await expect.poll(async()=>{const box=await surface.boundingBox();return box?box.width/box.height:0;}).toBeCloseTo(expected,2);
 }
 for(const width of [390,1280,320]){
  await page.setViewportSize({width,height:844});
  await ratio(portrait.id,0.6);await ratio(ownRecord.id,512/341);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
 await page.getByTestId('album-record-'+portrait.id).getByRole('button').click();
 const reader=page.getByTestId('photo-reader');
 await expect(reader.getByText('서울 시청',{exact:true})).toBeVisible();
 const photo=reader.getByTestId('print-surface').getByRole('img');
 await expect.poll(()=>photo.evaluate(img=>{
  for(let node:Element|null=img;node;node=node.parentElement){
   const color=getComputedStyle(node).backgroundColor;
   if(color!=='rgba(0, 0, 0, 0)')return color;
  }
 })).toBe('rgb(255, 255, 255)');
 await reader.getByRole('button',{name:'닫기'}).click();
 await page.getByRole('tab',{name:'피드',exact:true}).click();
 await ratio(portrait.id,0.6);await ratio(publicRecord.id,512/341);
});

test('TC-ALBUM-10 opens the album once while records prepare underneath',async({page})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await login(page);
 await page.evaluate(()=>{
  const seen=new Map<Element,number[]>();
  (window as any).openingFrames=seen;
  new MutationObserver(()=>{
   const overlay=document.querySelector('[data-testid="album-opening"]');
   const album=document.querySelector('[data-testid="travel-album"]');
   if(overlay&&album&&!seen.has(overlay)){
    const bounds=overlay.getBoundingClientRect(),leaves=Array.from(overlay.children) as HTMLElement[];
    seen.set(overlay,[bounds.height-window.innerHeight,bounds.right-window.innerWidth,leaves.length,
     leaves[0].offsetWidth-bounds.width*.48,...leaves.map(leaf=>leaf.offsetHeight-bounds.height)]);
   }
  }).observe(document.body,{childList:true,subtree:true});
 });
 const albumTab=page.getByRole('tab',{name:'도감',exact:true});
 await albumTab.click();
 await expect(page.getByTestId('album-record-'+ownRecord.id)).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>(window as any).openingFrames.size)).toBe(1);
 const [heightDelta,rightDelta,count,seamDelta,...leafHeights]=await page.evaluate(()=>(window as any).openingFrames.values().next().value as number[]);
 expect([heightDelta,rightDelta,count,...leafHeights]).toEqual([0,0,2,0,0]);
 expect(Math.abs(seamDelta)).toBeLessThanOrEqual(1);
 await expect(page.getByTestId('album-opening')).toHaveCount(0);
 await page.getByRole('tab',{name:'피드',exact:true}).click();
 await albumTab.click();
 await expect(page.getByTestId('album-record-'+ownRecord.id)).toBeVisible();
 expect(await page.evaluate(()=>(window as any).openingFrames.size)).toBe(1);
});

for(const surface of ['feed','dex'])test('TC-ALBUM-12 '+surface+' opens a separate map above the second print without navigating',async({page})=>{
 const user=surface==='feed'?author:viewer;
 const trip=await record(user,'두 장의 지도 여행',surface==='feed'?'public':'private',2);
 const review='가나다라마바사 '.repeat(36)+'마지막 문장';
 await user.api.update(trip.id,{content:review});
 const photos=await user.api.request('/rest/v1/photos?travel_record_id=eq.'+trip.id+'&select=id&order=display_order.asc');
 const detailedTiles:string[]=[];
 page.on('response',r=>{if(r.ok()&&/\/12\/\d+\/\d+\.pbf/.test(new URL(r.url()).pathname))detailedTiles.push(r.url());});
 await login(page);
 if(surface==='feed'){await feed(page,trip.id);await openPrint(page,trip.id);}
 else{await page.getByRole('tab',{name:'도감',exact:true}).click();await page.getByRole('button',{name:'두 장의 지도 여행 사진 1 확대'}).click();}
 const reader=page.getByTestId('photo-reader');
 await reader.getByRole('button',{name:'다음 사진'}).click();
 await reader.getByRole('button',{name:'사진 정보 보기'}).click();
 await expect(reader.getByText(/마지막 문장/)).toHaveCount(0);
 if(surface==='feed'){
  await expect(reader.getByRole('button',{name:'좋아요',exact:true})).toBeInViewport();
  await expect(reader.getByRole('button',{name:'댓글',exact:true})).toBeInViewport();
 }
 await reader.getByRole('button',{name:'더 보기',exact:true}).click();await expect(reader.getByText(/마지막 문장/)).toBeVisible();
 await reader.getByRole('button',{name:'접기',exact:true}).click();await expect(reader.getByText(/마지막 문장/)).toHaveCount(0);
 const trigger=reader.getByRole('button',{name:'지도에서 보기',exact:true});
 const sourceUrl=page.url();
 await trigger.click();
 const photoMap=page.getByTestId('photo-location-map');
 await expect(photoMap).toBeVisible();
 await expect(page).toHaveURL(sourceUrl);
 const marker=page.getByTestId('map-photo-'+trip.id);
 await expect(marker).toBeVisible();await expect(page.locator('[data-testid^="map-photo-"]')).toHaveCount(1);
 await expect(marker.locator('image')).toHaveAttribute('href',new RegExp(photos[1].id));
 await expect.poll(()=>detailedTiles.length,{timeout:20000}).toBeGreaterThan(0);
 if(surface==='feed')await page.keyboard.press('Escape');
 else await photoMap.getByRole('button',{name:'지도 닫기'}).click();
 await expect(photoMap).toHaveCount(0);await expect(trigger).toBeFocused();
 await expect(reader.getByText('2 / 2',{exact:true})).toBeVisible();
 await trigger.click();await expect(marker).toBeVisible();
 const box=(await marker.boundingBox())!;await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
 await expect(reader.getByText('2 / 2',{exact:true})).toBeVisible();
 await expect(reader.getByRole('img',{name:'두 장의 지도 여행 사진 2'})).toBeVisible();
 await reader.getByRole('button',{name:'이전 사진'}).click();await expect(reader.getByText('1 / 2',{exact:true})).toBeVisible();
 await reader.getByRole('button',{name:'닫기',exact:true}).click();
 await expect(page).toHaveURL(sourceUrl);
});

test('TC-ALBUM-12 opening a feed map preserves the map tab camera and friend layer',async({page})=>{
 await page.setViewportSize({width:1280,height:850});
 await page.emulateMedia({reducedMotion:'reduce'});
 await viewer.api.rpc('social_set_follow',{target_id:author.id,enabled:true});
 await login(page);
 const mapTab=page.getByRole('tab',{name:'지도',exact:true});
 await mapTab.click();
 const friends=page.getByRole('button',{name:'친구',exact:true});
 await friends.click();
 const friend=page.getByRole('switch',{name:'소셜 여행자 지도 표시'});
 const purple=page.getByRole('radio',{name:'소셜 여행자 · 보라색'});
 await friend.click();await purple.click();
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 const canvas=page.getByTestId('svg-map-canvas');
 await canvas.focus();await expect(canvas).toBeFocused();await page.keyboard.press('Enter');
 await page.getByRole('button',{name:/^부산광역시 · \d+개$/}).click();
 await expect(page.getByTestId('map-region-name')).toHaveText('부산광역시');
 const camera=canvas.locator('[data-testid="map-selection"]').locator('..');
 const transform=await camera.getAttribute('transform');expect(transform).toBeTruthy();
 await feed(page);const reader=await openPrintBack(page,publicRecord.id);
 await reader.getByRole('button',{name:'지도에서 보기',exact:true}).click();
 const window=page.getByTestId('photo-location-map');
 await expect(window.getByTestId('map-photo-'+publicRecord.id)).toBeVisible();
 await expect(window.getByRole('button',{name:'친구',exact:true})).toHaveCount(0);
 await window.getByRole('button',{name:'지도 닫기'}).click();
 await closePrint(page);await mapTab.click();
 await expect(page.getByTestId('map-region-name')).toHaveText('부산광역시');
 await expect(camera).toHaveAttribute('transform',transform!);
 await friends.click();await expect(friend).toBeChecked();await expect(purple).toBeChecked();
});

test('TC-ALBUM-12 friends keep distinct selectable colors alongside my photos and GPS respects permission',async({page,context})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await viewer.api.request('/rest/v1/friend_requests','POST',{requester_id:viewer.id,recipient_id:author.id});
 await author.api.request('/rest/v1/friend_requests?requester_id=eq.'+viewer.id+'&recipient_id=eq.'+author.id,'PATCH',{status:'accepted'});
 await login(page);await page.getByRole('tab',{name:'지도',exact:true}).click();
 const friends=page.getByRole('button',{name:'친구',exact:true});
 await friends.click();const toggle=page.getByRole('switch',{name:'소셜 여행자 지도 표시'});
 await toggle.click();await expect(toggle).toBeChecked();
 await page.getByRole('radio',{name:'소셜 여행자 · 보라색'}).click();
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 const their=page.getByTestId('map-photo-'+publicRecord.id);
 await expect(their.locator('rect[stroke="#8055A0"]')).toBeAttached();
 await expect(page.getByTestId('map-photo-'+ownRecord.id)).toBeAttached();
 await expect(page.getByTestId('map-photo-'+privateRecord.id)).toHaveCount(0);
 await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:37.5665,longitude:126.978});
 await page.getByRole('button',{name:'내 위치',exact:true}).click();
 await expect(page.getByTestId('map-current-location')).toBeVisible();
 const border=their.locator('rect[stroke="#8055A0"]');
 await border.scrollIntoViewIfNeeded();
 const spot=(await border.boundingBox())!;
 await page.mouse.click(spot.x+spot.width/2,spot.y+spot.height/2);
 const reader=page.getByTestId('map-photo-sheet');
 await expect(reader.getByText('소셜 여행자',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.getByRole('button',{name:'지도 홈'}).click();
 await friends.click();await toggle.click();await page.getByRole('button',{name:'닫기',exact:true}).click();
 await expect(their).toHaveCount(0);
 await page.evaluate(()=>{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(_:unknown,fail:Function)=>fail({code:1})}});});
 await page.getByRole('button',{name:'내 위치',exact:true}).click();await expect(page.getByText('위치 권한을 허용해 주세요.')).toBeVisible();
 await expect(page.getByTestId('map-current-location')).toHaveCount(0);
 await page.evaluate(()=>{Reflect.deleteProperty(navigator,'geolocation');});
 await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:37.5665,longitude:126.978});
 await page.getByRole('button',{name:'내 위치',exact:true}).click();
 await expect(page.getByTestId('map-current-location')).toBeVisible();
 await expect(page.getByTestId('map-photo-'+ownRecord.id)).toBeVisible();
});

test('TC-ALBUM-12 six available friends allow five simultaneous layers and free a slot when switched off',async({page})=>{
 const others:any[]=[];
 try{
  for(let i=0;i<6;i++){
   const person=await account('지도 동행 '+i);others.push(person);
   await viewer.api.rpc('social_set_follow',{target_id:person.id,enabled:true});
  }
  await login(page);await page.getByRole('tab',{name:'지도',exact:true}).click();
  await page.getByRole('button',{name:'친구',exact:true}).click();
  const toggle=(i:number)=>page.getByRole('switch',{name:'지도 동행 '+i+' 지도 표시',exact:true});
  for(let i=0;i<5;i++)await toggle(i).click();
  await expect(toggle(5)).toBeDisabled();await expect(page.getByRole('heading',{name:'친구 지도 · 5/5'})).toBeVisible();
  await expect(page.getByRole('radio',{name:'지도 동행 4 · 산호색',exact:true})).toBeDisabled();
  await toggle(1).click();await toggle(5).click();await expect(toggle(1)).toBeDisabled();await expect(toggle(5)).toBeChecked();
  await viewer.api.rpc('social_set_follow',{target_id:others[2].id,enabled:false});
  await page.getByRole('button',{name:'친구 목록 새로고침'}).click();
  await expect(page.getByRole('heading',{name:'친구 지도 · 4/5'})).toBeVisible();await expect(toggle(2)).toHaveCount(0);
 }finally{for(const person of others)await admin.request('/auth/v1/admin/users/'+person.id,'DELETE');}
});

test('TC-ALBUM-12 a guest cannot pin a public photo after the author makes it private',async({page})=>{
 await page.goto('/feed');const reader=await openPrintBack(page,publicRecord.id);
 await expect(reader.getByText('서울 시청',{exact:true})).toBeVisible();
 await author.api.update(publicRecord.id,{visibility:'private'});
 await reader.getByRole('button',{name:'지도에서 보기',exact:true}).click();
 const map=page.getByTestId('photo-location-map');
 await expect(map.getByText('이 사진의 여행 위치를 볼 수 없어요.')).toBeVisible();
 await expect(page.locator('[data-testid^="map-photo-"]')).toHaveCount(0);
 await map.getByRole('button',{name:'지도 닫기'}).click();
 await expect(reader).toHaveCount(0);
 await expect(page).toHaveURL(/\/feed$/);
});

test('TC-WORKSPACE-01 archive searches stay with completed trips and the current account',async({page})=>{
 const [draft]=await viewer.api.request('/rest/v1/travel_records','POST',{owner_id:viewer.id,location_id:ownRecord.location_id,start_date:'2026-11-05',end_date:'2026-11-05',title:'작성 중인 산책',visibility:'private'});
 records.push(draft.id);
 await login(page);await page.getByRole('tab',{name:'도감',exact:true}).click();
 const shelf=page.getByTestId('travel-album'),find=shelf.getByRole('button',{name:'여행 찾기'}),input=page.getByRole('textbox',{name:'여행 검색'});
 await find.click();await input.fill('나만의 서울');await page.keyboard.press('Escape');await expect(input).toHaveCount(0);
 await shelf.getByRole('button',{name:'임시저장 복구'}).click();
 await expect(shelf.getByRole('button',{name:/작성 중인 산책/})).toBeVisible();
 await shelf.getByRole('button',{name:'완료된 여행 보기'}).click();
 await find.click();await expect(input).toHaveValue('나만의 서울');await page.keyboard.press('Escape');await expect(input).toHaveCount(0);
 await page.getByRole('tab',{name:'홈',exact:true}).click();
 await page.getByRole('tab',{name:'도감',exact:true}).click();
 await find.click();await expect(input).toHaveValue('나만의 서울');await page.keyboard.press('Escape');await expect(input).toHaveCount(0);
 await page.getByRole('tab',{name:'홈',exact:true}).click();
 await page.getByRole('button',{name:'내 여행 전체',exact:true}).click();
 await find.click();await expect(input).toHaveValue('');
 await input.fill('남에게 보이면 안 되는 검색어');await page.keyboard.press('Escape');await expect(input).toHaveCount(0);
 await page.getByRole('tab',{name:'홈',exact:true}).click();
 await expect(page).toHaveURL(/\/home$/);
 const nextOwner=page.waitForResponse(r=>{const u=new URL(r.url());return u.pathname==='/rest/v1/travel_records'&&u.searchParams.get('owner_id')==='eq.'+author.id;});
 await switchAccount(page,author);await nextOwner;
 await page.goBack();await expect(page).toHaveURL(/\/dex$/);
 await find.click();await expect(input).toHaveValue('');
 await expect(shelf.getByTestId('album-record-'+privateRecord.id)).toBeVisible();
});

test('TC-FIGMA-WORKSPACE-02 character hero, recent photo tiles, month and sheet return on the real workspace',async({page})=>{
 await record(viewer,'강릉 산책','private',3);
 const latest=await record(viewer,'속초 바다','private',4);
 await login(page);
 await expect(page.getByTestId('mascot-stage')).toBeVisible();
 await expect(page.getByTestId('travel-squirrel')).toBeVisible();
 const grid=page.getByTestId('dashboard-recent-photos');
 const tiles=grid.locator('[data-testid^="dashboard-photo-"]');
 await expect(tiles).toHaveCount(6);
 await expect(grid.getByRole('button',{name:'속초 바다 사진 1',exact:true})).toBeVisible();
 await expect(grid.getByRole('button',{name:'속초 바다 사진 4',exact:true})).toBeVisible();
 await expect(grid.getByRole('button',{name:'강릉 산책 사진 1',exact:true})).toBeVisible();
 await expect(grid.getByRole('button',{name:'강릉 산책 사진 2',exact:true})).toBeVisible();
 await expect(grid.getByRole('button',{name:'강릉 산책 사진 3',exact:true})).toHaveCount(0);
 const firstBox=(await tiles.nth(0).boundingBox())!,thirdBox=(await tiles.nth(2).boundingBox())!,fourthBox=(await tiles.nth(3).boundingBox())!;
 expect(Math.abs(firstBox.width-firstBox.height)).toBeLessThanOrEqual(1);
 expect(firstBox.width).toBeGreaterThanOrEqual(96);
 expect(Math.abs(firstBox.y-thirdBox.y)).toBeLessThanOrEqual(1);
 expect(fourthBox.y).toBeGreaterThan(firstBox.y+firstBox.height);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await grid.getByRole('button',{name:'속초 바다 사진 2',exact:true}).click();
 await expect(page.getByRole('heading',{name:latest.title})).toBeVisible();
 await page.getByRole('button',{name:'목록으로',exact:true}).click();
 const draw=page.getByRole('button',{name:'어디로 가봥?',exact:true});
 await draw.click();
 const sheet=page.getByTestId('travel-sheet');
 await expect(sheet).toContainText('어디로 가봥?');
 await expect(grid).toBeAttached();
 await page.keyboard.press('Escape');
 await expect(sheet).toHaveCount(0);await expect(draw).toBeFocused();
 await page.getByRole('tab',{name:'도감',exact:true}).click();
 await page.getByRole('button',{name:'월 필터',exact:true}).click();
 await page.getByRole('button',{name:'2026.11',exact:true}).click();
 await expect(page.getByRole('button',{name:'월 필터',exact:true})).toContainText('11');
 await expect(page.getByTestId('print-image-'+ownRecord.id)).toBeVisible();
});

for(const width of [390,1280]){
 test('TC-FIGMA-WORKSPACE-02 map pin, group and retained second photo at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:width===390?844:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  const south=await record(viewer,'남도의 세 장','private',3,'frontend/e2e/fixtures/social-thumbnail.jpg',{latitude:34.797,longitude:127.078,place_name:'보성 차밭'});
  await record(viewer,'같은 곳의 다른 여행','private');
  await login(page);await page.getByRole('tab',{name:'지도',exact:true}).click();
  const pin=page.locator('[id="map-pin-'+south.id+'"]');
  await expect(pin).toHaveCount(1);
  await expect(page.getByLabel('지도 준비 중',{exact:true})).toHaveCount(0);
  const national=await pin.locator('path').first().getAttribute('d');
  let release!:()=>void,tileRequests=0;
  const pending=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/boundary-tiles/**/*.pbf',async route=>{tileRequests++;await pending;await route.continue();});
  const sheet=page.getByTestId('map-photo-sheet');
  try{
   await pin.press('Enter');
   await expect(page.getByTestId('map-region-name')).toHaveText('전남광주통합특별시');
   await expect(sheet).toHaveCount(0);
   await pin.press('Enter');
   await expect(sheet).toContainText('남도의 세 장');
   await expect.poll(()=>tileRequests).toBeGreaterThan(0);
   await expect(page.getByLabel('지도 준비 중',{exact:true})).toHaveCount(0);
  }finally{release();}
  const before=await pin.locator('path').first().getAttribute('d');
  expect(before).not.toEqual(national);
  await sheet.getByRole('button',{name:'사진 펼치기',exact:true}).click();
  await expect(page.locator('#map-photo-stage')).toBeFocused();
  if(width===390){
   const bounds=(await page.locator('#map-photo-stage').boundingBox())!,x=bounds.x+bounds.width*.72,y=bounds.y+bounds.height*.55;
   const cdp=await page.context().newCDPSession(page);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(const delta of [25,70,126])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-delta,y}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
  }else await page.keyboard.press('ArrowRight');
  await expect(sheet.getByText('2 / 3',{exact:true})).toBeVisible();
  const frame=sheet.getByRole('button',{name:'사진 뒤집기',exact:true});await expect(frame).toBeVisible();
  expect((await frame.boundingBox())!.height).toBeGreaterThan(220);
  await frame.click();await sheet.getByTestId('map-photo-back').click();await expect(frame).toBeVisible();
  await sheet.getByRole('button',{name:'사진 정보 보기',exact:true}).click();
  await expect(sheet.getByTestId('map-photo-back')).toContainText('사진으로 남긴 여행 이야기');
  await sheet.getByRole('button',{name:'사진 접기',exact:true}).click();
  await expect(sheet).toContainText('2/3');
  await sheet.getByRole('button',{name:'사진 펼치기',exact:true}).click();
  await expect(sheet.getByTestId('map-photo-back')).toBeVisible();
  await sheet.getByRole('button',{name:'상세 보기',exact:true}).click();
  await expect(page.getByRole('heading',{name:'여행 상세',exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading',{name:'여행 상세',exact:true})).toHaveCount(0);
  await expect(sheet.getByTestId('map-photo-back')).toBeVisible();
  await page.keyboard.press('Escape');await expect(sheet).toHaveCount(0);
  await expect(pin).toBeFocused();
  expect(await pin.locator('path').first().getAttribute('d')).toBe(before);
  await page.getByRole('button',{name:'지도 홈',exact:true}).click();
  const pair=page.locator('[id^="map-pin-"][aria-label*=" · 2 · "]');
  const badge=(await pair.boundingBox())!;
  await page.mouse.click(badge.x+badge.width/2,badge.y+badge.height/2);
  await expect(page.getByTestId('map-region-name')).toHaveText('서울특별시');
  const group=page.getByTestId('photo-summary-list');
  await expect(group).toHaveCount(0);
  await pair.press('Enter');
  await expect(group.getByRole('button')).toHaveCount(2);
  await group.getByRole('button',{name:/나만의 서울/}).click();
  await expect(sheet).toContainText('나만의 서울');await expect(page.getByTestId('travel-sheet')).toHaveCount(1);
  await page.keyboard.press('Escape');await expect(sheet).toHaveCount(0);await expect(group).toHaveCount(0);await expect(pair).toBeFocused();
 });
}


for(const width of [320,390,1280])test('TC-MAP-ARCHIVE-01 switches the same trips into a compact manageable grid at '+width+'px',async({page})=>{
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 for(const title of ['봄 산책','주말 산책','저녁 산책'])await record(viewer,title,'private');
 await login(page);await page.getByRole('tab',{name:'도감',exact:true}).click();
 await filterAlbum(page,'서울');
 const tiles=page.getByRole('button',{name:'타일 보기',exact:true});
 const album=page.getByRole('button',{name:'사진첩 보기',exact:true});
 const cards=page.getByTestId('album-paper').locator('[data-testid^="album-record-"]');
 await expect(cards).toHaveCount(4);
 const order=()=>cards.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-testid')));
 const initial=await order();
 await expect(tiles).toBeVisible();await tiles.press('Enter');await expect(tiles).toHaveAttribute('aria-pressed','true');
 expect(await order()).toEqual(initial);
 const pictures=page.getByTestId('album-paper').locator('[data-testid^="print-image-"]');
 await expect.poll(()=>pictures.evaluateAll(nodes=>{
  const boxes=nodes.map(node=>node.getBoundingClientRect());
  return boxes.filter(b=>Math.abs(b.y-boxes[0].y)<1&&Math.abs(b.width-b.height)<1).length;
 })).toBe(width===320?2:width===390?3:4);
 const opener=cards.first().getByRole('button',{name:/확대$/});await opener.press('Enter');
 await expect(page.getByTestId('photo-reader')).toBeVisible();await page.keyboard.press('Escape');await expect(opener).toBeFocused();
 await page.getByRole('button',{name:'사진첩 관리'}).click();await cards.first().getByRole('checkbox').check();
 await expect(page.getByRole('button',{name:'선택 삭제'})).toBeEnabled();await page.getByRole('button',{name:'관리 닫기'}).click();
 await album.click();await expect(album).toHaveAttribute('aria-pressed','true');expect(await order()).toEqual(initial);
 await tiles.click();await page.reload();await expect(tiles).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 await page.getByRole('button',{name:'사진첩 관리'}).click();
 await page.getByRole('checkbox',{name:'나만의 서울',exact:true}).check();
 await page.getByRole('button',{name:'나만의 서울 수정',exact:true}).click();
 await expect(page).toHaveURL(new RegExp('/record/'+ownRecord.id+'/edit$'));
 await expect(page.getByRole('textbox',{name:'여행 이름',exact:true})).toHaveValue('나만의 서울');
});

test('TC-ARCHIVE-TILES-02 all travel months and regional groups share the current filters',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 const harbour={latitude:35.1796,longitude:129.0756,place_name:'부산 항구'};
 const november=await record(viewer,'항구의 가을','private',1,undefined,harbour);
 const april=await record(viewer,'항구의 봄','private',1,undefined,harbour);
 const old=await record(viewer,'지난해 서울','private');
 for(const [trip,day] of [[november,'2026-11-22'],[april,'2026-04-10'],[old,'2025-11-29']] as const)
  await viewer.api.update(trip.id,{start_date:day,end_date:day});
 const offsets=new Set<string>();
 await page.route('**/rest/v1/travel_records?**',async route=>{
  const url=new URL(route.request().url());
  if(route.request().method()!=='GET'||url.searchParams.get('owner_id')!=='eq.'+viewer.id||!url.searchParams.has('offset'))return route.continue();
  offsets.add(url.searchParams.get('offset')!);
  url.searchParams.set('limit','2');
  await route.fulfill({response:await route.fetch({url:url.href})});
 });
 await login(page);await page.goto('/dex');
 const paper=page.getByTestId('album-paper'),cards=paper.getByTestId(/^album-record-/);
 await expect(cards).toHaveCount(2);
 await page.getByRole('button',{name:'타일 보기',exact:true}).click();
 await expect(cards).toHaveCount(4);
 expect([...offsets].sort()).toEqual(['0','2']);
 const headings=paper.getByRole('heading');
 await expect(headings).toHaveText(['2026년 11월','2026년 4월','2025년 11월']);
 const month=paper.getByTestId('archive-group-2026-11');
 await expect(month.getByText('여행 2개',{exact:true})).toBeVisible();
 await expect(month.getByTestId(/^album-record-/).first()).toHaveAttribute('data-testid','album-record-'+november.id);
 await expect.poll(()=>paper.locator('img').evaluateAll(images=>images.filter(img=>(img as HTMLImageElement).naturalWidth>0).length)).toBe(4);
 await page.screenshot({path:test.info().outputPath('timeline-390.png')});
 await page.getByRole('button',{name:'사진첩 관리'}).click();
 const all=page.getByRole('checkbox',{name:'전체 선택',exact:true});
 const group=month.getByRole('checkbox',{name:'2026년 11월 묶음 선택'});
 await group.press('Space');await expect(group).toBeChecked();await expect(all).toHaveAttribute('aria-checked','mixed');
 await cards.getByRole('checkbox',{name:ownRecord.title,exact:true}).press('Space');
 await expect(group).toHaveAttribute('aria-checked','mixed');
 await all.check();await expect(page.getByRole('heading',{name:'선택한 내 여행 4건'})).toBeVisible();
 await all.uncheck();await expect(page.getByRole('button',{name:'선택 삭제'})).toBeDisabled();
 await page.getByRole('button',{name:'관리 닫기'}).click();
 const sort=page.getByRole('button',{name:'정렬',exact:true});
 await sort.click();await page.getByRole('radio',{name:'시작일 오름차순'}).click();await page.keyboard.press('Escape');
 await expect(headings).toHaveText(['2025년 11월','2026년 4월','2026년 11월']);
 await sort.click();await page.getByRole('radio',{name:'지역 오름차순'}).click();await page.keyboard.press('Escape');
 await expect(headings).toHaveText(['부산','서울']);
 await expect(paper.getByTestId('archive-group-부산').getByTestId(/^album-record-/)).toHaveCount(2);
 await page.getByRole('button',{name:'사진첩 관리'}).click();
 await paper.getByRole('checkbox',{name:'부산 묶음 선택'}).check();
 await expect(page.getByRole('heading',{name:'선택한 내 여행 2건'})).toBeVisible();
 await expect(cards.getByRole('checkbox',{name:old.title})).not.toBeChecked();
 await page.getByRole('button',{name:'관리 닫기'}).click();
 await filterAlbum(page,'부산');await expect(cards).toHaveCount(2);
 await page.getByRole('button',{name:'월 필터',exact:true}).click();
 await page.getByRole('button',{name:'2026.04',exact:true}).click();
 await expect(cards).toHaveCount(1);await expect(cards).toHaveAttribute('data-testid','album-record-'+april.id);
 await page.getByRole('button',{name:'사진첩 보기',exact:true}).click();
 await expect(cards).toHaveCount(1);await expect(cards).toHaveAttribute('data-testid','album-record-'+april.id);
});

test('TC-ARCHIVE-TILES-02 a filtered selection publishes, hides and deletes only the confirmed trips',async({page})=>{
 await page.setViewportSize({width:1280,height:850});await page.emulateMedia({reducedMotion:'reduce'});
 const old=await record(viewer,'작년 서울 여행','private');
 await viewer.api.update(old.id,{start_date:'2025-11-01',end_date:'2025-11-02'});
 const outside=await record(viewer,'남겨 둔 부산','private',1,undefined,{latitude:35.1796,longitude:129.0756,place_name:'부산 항구'});
 const draft=(await viewer.api.request('/rest/v1/travel_records','POST',{owner_id:viewer.id,title:'서울 초안',location_id:ownRecord.location_id,start_date:'2026-11-01',end_date:'2026-11-01',visibility:'private'}))[0];
 records.push(draft.id);
 const guest=new TravelApi(status.API_URL,status.ANON_KEY);
 const visible=(api:TravelApi,ids:string[]):Promise<{id:string;visibility:string}[]>=>api.request('/rest/v1/travel_records?select=id,visibility&id=in.('+ids.join(',')+')&order=id.asc');
 await login(page);await page.goto('/dex');await page.getByRole('button',{name:'타일 보기',exact:true}).click();
 await filterAlbum(page,'서울');
 await page.getByRole('button',{name:'사진첩 관리'}).click();
 const all=page.getByRole('checkbox',{name:'전체 선택',exact:true});
 await all.check();await expect(page.getByRole('heading',{name:'선택한 내 여행 2건'})).toBeVisible();
 await expect(page.getByText('서울 · 전체 기간',{exact:true})).toBeVisible();
 const recent=await page.getByTestId('archive-group-2026-11').boundingBox(),older=await page.getByTestId('archive-group-2025-11').boundingBox();
 expect(older!.x).toBeGreaterThan(recent!.x+recent!.width-1);expect(Math.abs(recent!.y-older!.y)).toBeLessThan(1);
 await page.screenshot({path:test.info().outputPath('selection-1280.png')});
 await page.getByRole('button',{name:'선택 공개',exact:true}).click();
 const dialog=page.getByRole('dialog');
 await expect(dialog).toContainText(ownRecord.title);await expect(dialog).toContainText(old.title);
 await expect(dialog).not.toContainText(outside.title);await expect(dialog).toContainText('공개 피드');
 await dialog.getByRole('button',{name:'취소',exact:true}).click();
 const ids=[ownRecord.id,old.id];
 expect(await visible(guest,ids)).toEqual([]);
 await page.getByRole('button',{name:'선택 공개',exact:true}).click();await dialog.getByRole('button',{name:'공개 확인',exact:true}).click();
 await expect(all).not.toBeChecked();await expect.poll(()=>visible(guest,ids).then(rows=>rows.length)).toBe(2);
 await all.check();await page.getByRole('button',{name:'선택 비공개'}).click();await dialog.getByRole('button',{name:'비공개 확인'}).click();
 await expect(all).not.toBeChecked();expect(await visible(guest,ids)).toEqual([]);
 await page.getByRole('button',{name:'관리 닫기'}).click();
 await page.getByRole('button',{name:'여행 찾기',exact:true}).click();
 await page.getByRole('textbox',{name:'여행 검색'}).fill(old.title);await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'사진첩 관리'}).click();await all.check();
 await page.getByRole('button',{name:'선택 삭제'}).click();
 await expect(dialog).toContainText(old.title);await expect(dialog).not.toContainText(ownRecord.title);
 await dialog.getByRole('button',{name:'삭제 확인'}).click();
 await expect(page.getByTestId('album-record-'+old.id)).toHaveCount(0);
 expect(await visible(viewer.api,[old.id])).toEqual([]);
 expect((await visible(viewer.api,[ownRecord.id,outside.id,draft.id])).map(r=>r.visibility)).toEqual(['private','private','private']);
 expect(await visible(author.api,[privateRecord.id])).toHaveLength(1);
});

test('TC-FIGMA-WORKSPACE-02 My public preview and photo source sheet keep their viewer scope',async({page})=>{
 const published=await record(viewer,'공개 미리보기 여행','public');
 await login(page);await page.getByRole('tab',{name:'My',exact:true}).click();
 const preview=page.getByRole('button',{name:'공개 프로필 미리보기',exact:true});
 await expect(page.getByRole('button',{name:/나만의 서울 2026/})).toBeVisible();
 const guestQuery=page.waitForRequest(r=>new URL(r.url()).pathname.endsWith('/rpc/social_profile_records')&&!r.headers().authorization&&r.headers().apikey===status.ANON_KEY);
 await preview.click();await guestQuery;
 const sheet=page.getByTestId('travel-sheet');
 await expect(sheet.getByText(published.title,{exact:true})).toBeVisible();
 await expect(sheet.getByText(ownRecord.title,{exact:true})).toHaveCount(0);
 await expect(sheet.getByRole('button',{name:'프로필 편집'})).toHaveCount(0);
 await page.keyboard.press('Escape');await expect(sheet).toHaveCount(0);await expect(preview).toBeFocused();
 await page.getByRole('tab',{name:'홈',exact:true}).click();
 await page.getByRole('button',{name:'새 여행 기록',exact:true}).click();
 const choose=page.getByRole('button',{name:'사진 선택하기',exact:true});
 await choose.click();await expect(sheet.getByRole('button',{name:'기기 사진',exact:true})).toBeVisible();
 await expect(sheet.getByRole('button',{name:'카메라',exact:true})).toBeVisible();await expect(sheet.getByRole('button',{name:'원본 파일',exact:true})).toBeVisible();
 await page.keyboard.press('Escape');await expect(sheet).toHaveCount(0);await expect(choose).toBeFocused();await expect(page).toHaveURL(/\/record\/new$/);
});

test('TC-FIGMA-WORKSPACE-02 desktop menu settles while My records finish loading',async({page})=>{
 await page.setViewportSize({width:1280,height:900});
 await page.emulateMedia({reducedMotion:'no-preference'});
 await login(page);
 const path='**/rest/v1/rpc/social_profile_records';
 let release!:()=>void;
 const pending=new Promise<void>(resolve=>{release=resolve;});
 await page.route(path,async route=>{await pending;await route.continue();});
 try{
  const requested=page.waitForRequest(path);
  await page.getByRole('tab',{name:'My',exact:true}).click();await requested;
  const menu=page.getByRole('button',{name:'설정',exact:true}).first();
  await menu.click();
  const panel=page.getByTestId('travel-sheet');
  await expect(panel.getByRole('heading',{name:'전체 메뉴'})).toBeVisible();
  const loaded=page.waitForResponse(path);release();await loaded;
  await expect.poll(()=>panel.evaluate(node=>Math.abs(node.getBoundingClientRect().bottom-innerHeight))).toBeLessThan(.5);
  expect((await panel.boundingBox())!.width).toBe(514);
  await page.keyboard.press('Escape');await expect(menu).toBeFocused();
 }finally{release();}
});

test('TC-BM-002 로그인한 발견 피드에서만 지역 혜택을 열고 원래 공개 여행으로 돌아온다',async({page,context})=>{
 await page.clock.setFixedTime(new Date('2026-12-01T14:00:00+09:00'));
 await page.emulateMedia({reducedMotion:'reduce'});
 for(let i=0;i<6;i++)await record(author,'겨울 여행 '+i,'public');
 await context.route(/^https:\/\/(geochangtour\.kr|www\.healinggoseong\.kr)\//,r=>r.fulfill({body:'official'}));
 await login(page);await page.getByRole('tab',{name:'피드',exact:true}).click();
 const card=page.getByTestId('featured-event');await expect(card).toHaveCount(1);
 await card.getByRole('button',{name:'혜택 보기',exact:true}).click();const link=card.getByRole('link',{name:/공식 안내 보기/});await link.scrollIntoViewIfNeeded();await link.focus();
 const popup=context.waitForEvent('page');await link.press('Enter');const official=await popup;await official.waitForURL(/^https:\/\/(geochangtour\.kr|www\.healinggoseong\.kr)\//);
 expect(['https://geochangtour.kr/notice/23','https://www.healinggoseong.kr/apply-info.html']).toContain(official.url());await official.close();
 await expect(link).toBeFocused();
 for(const mode of ['팔로잉','저장됨']){
  await page.getByRole('button',{name:mode,exact:true}).click();await expect(card).toHaveCount(0);
 }
 await page.getByRole('button',{name:'발견',exact:true}).click();await expect(card).toHaveCount(1);
});

test('TC-BM-002 같은 좌표의 티켓이 먼저 열리고 끄면 실제 내 여행 사진을 연다',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-01T14:00:00+09:00'));
 await page.emulateMedia({reducedMotion:'reduce'});
 const place={latitude:35.7609216853,longitude:127.8336755631,place_name:'거창 수승대'};
 const trip=await record(viewer,'수승대에서 보낸 오후','private',1,'frontend/e2e/fixtures/social-thumbnail.jpg',place);
 await login(page);await page.getByRole('tab',{name:'지도',exact:true}).click();
 const pin=page.getByTestId('map-photo-'+trip.id);
 await expect(pin).toBeVisible();await expect(page.getByLabel('지도 준비 중',{exact:true})).toHaveCount(0);
 async function tap(){
  const rect=await pin.locator('rect').first().boundingBox();if(!rect)throw Error('Missing photo');
  await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height*.65);
 }
 const original=await pin.getAttribute('transform');
 await tap();const panel=page.getByTestId('map-event-sheet');await expect(panel).toContainText('거창 수승대');await expect(page.getByTestId('map-photo-sheet')).toHaveCount(0);
 await page.keyboard.press('Escape');await expect(panel).toHaveCount(0);expect(await pin.getAttribute('transform')).toBe(original);
 await page.getByRole('switch',{name:'이벤트 표시'}).click();await tap();
 await expect.poll(()=>pin.getAttribute('aria-label')).toContain('사진 보기');
 await tap();await expect(page.getByTestId('map-photo-sheet')).toContainText(trip.title);await expect(panel).toHaveCount(0);
});
