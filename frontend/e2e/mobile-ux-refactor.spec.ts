import {test,expect,type Page} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {TravelApi} from '../src/api';

const status=JSON.parse(execFileSync('node_modules/.bin/supabase',['status','--workdir','/tmp/mytraveldex-sns-local','-o','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
if(status.API_URL!=='http://127.0.0.1:55321')throw new Error('Only isolated SNS Local is allowed');
const admin=new TravelApi(status.API_URL,status.SERVICE_ROLE_KEY);
admin.token=status.SERVICE_ROLE_KEY;

let author:any,viewer:any,publicRecord:any,seoulRecord:any,busanRecord:any;
let records:string[]=[],locations:string[]=[],files:string[]=[];

async function account(name:string){
 const email=`mux-${randomUUID()}@example.test`,password=randomUUID()+'Aa1!';
 const user=await admin.request('/auth/v1/admin/users','POST',{email,password,email_confirm:true});
 const api=new TravelApi(status.API_URL,status.ANON_KEY);
 await api.login(email,password);
 await admin.request('/rest/v1/profiles?id=eq.'+user.id,'PATCH',{
  display_name:name,profile_setup_complete:true,terms_version:'2026-12-06',terms_accepted_at:new Date().toISOString(),
 });
 return {id:user.id,email,password,api};
}

async function createTrip(user:any,title:string,visibility:'public'|'private',photoCount=1,startDate='2026-11-01',place={latitude:37.5665,longitude:126.978,place_name:'서울 시청'}){
 const loc=(await user.api.request('/rest/v1/locations','POST',{owner_id:user.id,...place,source:'manual'}))[0];
 locations.push(loc.id);
 const rec=(await user.api.request('/rest/v1/travel_records','POST',{
  owner_id:user.id,title,content:'사진으로 남긴 여행 이야기입니다.',location_id:loc.id,start_date:startDate,end_date:startDate,visibility,
 }))[0];
 records.push(rec.id);
 const bytes=readFileSync('frontend/e2e/fixtures/social-thumbnail.jpg');
 for(let i=0;i<photoCount;i++){
  const id=randomUUID(),root=`${user.id}/${rec.id}/${id}`;
  for(const name of ['original.jpg','thumbnail.jpg']){
   files.push(root+'/'+name);
   await user.api.request('/storage/v1/object/travel-photos/'+root+'/'+name,'POST',bytes,'image/jpeg');
  }
  await user.api.request('/rest/v1/photos','POST',{
   id,owner_id:user.id,travel_record_id:rec.id,original_path:root+'/original.jpg',thumbnail_path:root+'/thumbnail.jpg',
   display_order:i,width:10,height:10,mime_type:'image/jpeg',file_size_bytes:bytes.length,
  });
 }
 await user.api.rpc('finalize_travel_record',{record_id:rec.id});
 return rec;
}

async function login(page:Page,user=viewer){
 await page.route('**/auth/v1/**',route=>new URL(route.request().url()).origin===status.API_URL?route.continue():route.abort());
 await page.goto('/');
 await page.getByLabel('이메일',{exact:true}).fill(user.email);
 await page.getByLabel('비밀번호',{exact:true}).fill(user.password);
 const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/auth/v1/token');
 await page.getByRole('button',{name:'테스트 계정 로그인',exact:true}).click();
 expect((await response).status()).toBe(200);
 await expect(page.getByRole('button',{name:'새 여행 기록',exact:true})).toBeVisible();
}

test.beforeEach(async()=>{
 records=[];locations=[];files=[];
 author=await account('소셜 여행자');
 viewer=await account('나의 일기');
 publicRecord=await createTrip(author,'함께 보는 서울','public',3,'2026-11-10');
 seoulRecord=await createTrip(viewer,'서울 가을 산책','private',2,'2026-11-01');
 busanRecord=await createTrip(viewer,'부산 바다 여행','private',1,'2026-04-10',{latitude:35.1796,longitude:129.0756,place_name:'해운대'});
});

test.afterEach(async()=>{
 for(const id of records)await admin.request('/rest/v1/travel_records?id=eq.'+id,'DELETE');
 if(files.length)await admin.request('/storage/v1/object/travel-photos','DELETE',{prefixes:files});
 for(const id of locations)await admin.request('/rest/v1/locations?id=eq.'+id,'DELETE');
 for(const u of [author,viewer])if(u)await admin.request('/auth/v1/admin/users/'+u.id,'DELETE');
});

test('TC-MOBILE-UX-01: Polaroid reader shows author, stack, double-click like, inline comment, and tap-anywhere back flip',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await login(page);
 await page.getByRole('tab',{name:'피드',exact:true}).click();
 const tile=page.getByTestId('feed-record-'+publicRecord.id);
 await expect(tile).toBeVisible();
 await expect(tile.getByTestId('print-tile-stack')).toBeAttached();
 await tile.getByRole('button',{name:/확대$/}).click();

 const reader=page.getByTestId('photo-reader');
 await expect(reader).toBeVisible();
 // 상단에 올린 사용자 즉시 표시
 await expect(reader.getByTestId('print-author-bar')).toContainText('소셜 여행자');
 // 다중 사진 겹침 스택 레이어 표시 및 다음 사진 이동
 await expect(reader.getByTestId('polaroid-stack-layer')).toBeAttached();
 await expect(reader.getByText('1 / 3',{exact:true})).toBeVisible();
 await reader.getByRole('button',{name:'다음 사진',exact:true}).click();
 await expect(reader.getByText('2 / 3',{exact:true})).toBeVisible();

 // 앞면 더블클릭으로 좋아요 즉시 반영
 await reader.getByTestId('print-surface').dblclick();
 await expect(reader.getByRole('button',{name:'좋아요 취소',exact:true})).toBeVisible();
 await expect(reader.getByTestId('inline-like-count')).toHaveText('1');

 // 하단 인라인 댓글 바로 작성 및 방향키 가드 확인
 const commentInput=reader.getByRole('textbox',{name:'댓글 내용',exact:true});
 await commentInput.fill('멋진 서울 여행이네요!');
 await commentInput.press('ArrowLeft');
 await expect(reader.getByText('2 / 3',{exact:true})).toBeVisible();
 await reader.getByRole('button',{name:'댓글 보내기',exact:true}).click();
 await expect(reader.getByTestId('inline-comment-preview')).toContainText('멋진 서울 여행이네요!');
 await expect(reader.getByTestId('inline-comment-count')).toHaveText('1');

 // 뒷면 전환 후 텍스트 영역/여백 어디를 눌러도 즉시 앞면으로 복귀
 await reader.getByRole('button',{name:'사진 정보 보기',exact:true}).click();
 await expect(reader.getByRole('button',{name:'사진 앞면 보기',exact:true})).toBeVisible();
 await reader.getByText('사진으로 남긴 여행 이야기입니다.',{exact:true}).click({force:true});
 await expect(reader.getByRole('button',{name:'사진 정보 보기',exact:true})).toBeVisible();

 // 한 번 더 뒤집어 여행 기간 텍스트 클릭도 즉시 앞면 복귀 확인
 await reader.getByRole('button',{name:'사진 정보 보기',exact:true}).click();
 await expect(reader.getByRole('button',{name:'사진 앞면 보기',exact:true})).toBeVisible();
 await reader.getByText('여행 기간',{exact:true}).click({force:true});
 await expect(reader.getByRole('button',{name:'사진 정보 보기',exact:true})).toBeVisible();
});

test('TC-MOBILE-UX-01: Archive defaults to tiles, promotes stamp ribbon & stamp-photo scrapbook, and links stamps back to trips',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await login(page);
 await page.getByRole('tab',{name:'도감',exact:true}).click();

 // 도감 기본값은 타일 보기 + 전체 월 기록 표시
 const tilesBtn=page.getByRole('button',{name:'타일 보기',exact:true});
 const albumBtn=page.getByRole('button',{name:'사진첩 보기',exact:true});
 await expect(tilesBtn).toHaveAttribute('aria-pressed','true');
 const paper=page.getByTestId('album-paper');
 await expect(paper.getByTestId('album-record-'+seoulRecord.id)).toBeVisible();
 await expect(paper.getByTestId('album-record-'+busanRecord.id)).toBeVisible();

 // 상단 스탬프 도감 버튼 & 스탬프 리본 필터링
 await expect(page.getByTestId('archive-stamp-button')).toBeVisible();
 const ribbon=page.getByTestId('archive-stamp-ribbon');
 await expect(ribbon).toBeVisible();
 await ribbon.getByRole('button',{name:'부산 스탬프 필터',exact:true}).click();
 await expect(paper.getByTestId('album-record-'+busanRecord.id)).toBeVisible();
 await expect(paper.getByTestId('album-record-'+seoulRecord.id)).toHaveCount(0);
 // 다시 클릭해 필터 해제
 await ribbon.getByRole('button',{name:'부산 스탬프 필터',exact:true}).click();
 await expect(paper.getByTestId('album-record-'+seoulRecord.id)).toBeVisible();

 // 사진첩 보기 = 지역 스탬프 + 여행사진 합본 정리 (전체 기간)
 await albumBtn.click();
 await expect(albumBtn).toHaveAttribute('aria-pressed','true');
 await expect(paper.getByTestId('stamp-album-chapter-서울')).toBeVisible();
 await expect(paper.getByTestId('stamp-album-chapter-부산')).toBeVisible();
 await expect(paper.getByTestId('stamp-album-chapter-서울').locator('img').first()).toBeVisible();
 await expect(paper.getByTestId('stamp-album-chapter-서울').getByTestId('album-record-'+seoulRecord.id)).toBeVisible();

 // 스탬프 도감 -> 획득 스탬프 -> 이 지역 여행 기록 보기 양방향 이동
 await page.getByTestId('archive-stamp-button').click();
 await expect(page.getByRole('heading',{name:'스탬프 도감',exact:true})).toBeVisible();
 await page.getByTestId('region-stamp').filter({has:page.getByText('서울',{exact:true})}).first().click();
 await page.getByRole('button',{name:'이 지역 여행 기록 보기',exact:true}).click();
 await expect(page.getByTestId('album-paper').getByTestId('album-record-'+seoulRecord.id)).toBeVisible();
 await expect(page.getByTestId('album-paper').getByTestId('album-record-'+busanRecord.id)).toHaveCount(0);
});

test('TC-MOBILE-UX-01: BrandMark uses splash backpack icon and bottom nav stays fixed at bottom on mobile and desktop',async({page})=>{
 await login(page);
 // 파비콘이 스플래시 가방 아이콘으로 설정됨
 expect(await page.locator('link[rel="icon"]').getAttribute('href')).toBe('/travel-splash.png');

 for(const vp of [{width:390,height:844},{width:1280,height:850}]){
  await page.setViewportSize(vp);
  // 홈 헤더 가방 아이콘 확인
  const brand=page.getByTestId('brand-mark').first();
  await expect(brand).toBeVisible();
  await expect.poll(()=>brand.evaluate(el=>{
   const img=el instanceof HTMLImageElement?el:el.querySelector('img');
   return !!img&&img.src.includes('/travel-splash.png')&&img.complete&&img.naturalWidth>0;
  })).toBe(true);

  const nav=page.getByRole('tablist',{name:'주요 탐색'});
  for(const tabName of ['홈','피드','지도','도감','My']){
   await nav.getByRole('tab',{name:tabName,exact:true}).click();
   await expect(nav).toHaveAttribute('aria-orientation','horizontal');
   const box=(await nav.boundingBox())!;
   expect(box.y+box.height).toBeGreaterThanOrEqual(vp.height-8);
  }
 }
});

test('TC-MOBILE-UX-01: Rapid clicks across national map on mobile do not flicker underlay SVG',async({page})=>{
 const pageErrors:string[]=[];
 page.on('pageerror',err=>pageErrors.push(err.message));
 await page.setViewportSize({width:390,height:844});
 await login(page);
 await page.getByRole('tab',{name:'지도',exact:true}).click();
 const canvas=page.getByTestId('svg-map-canvas');
 await expect(canvas).toBeVisible();
 await expect(page.getByTestId('map-overview-cover')).toHaveCount(0,{timeout:20000});

 // underlay SVG opacity가 '1'로 깜빡이며 토글되는 횟수를 감시
 await page.evaluate(()=>{
  const host=document.querySelector('[data-testid="svg-map-canvas"]');
  const svg=host?.querySelector('svg[aria-hidden="true"]') as SVGSVGElement|null;
  (window as any).__underlayFlickers=0;
  if(!svg)return;
  const obs=new MutationObserver(()=>{
   if(svg.style.opacity==='1')(window as any).__underlayFlickers++;
  });
  obs.observe(svg,{attributes:true,attributeFilter:['style']});
 });

 const box=(await canvas.boundingBox())!;
 const taps:[number,number][]=[
  [0.45,0.34], // 서울/경기
  [0.62,0.58], // 경북/대구
  [0.42,0.62], // 전북/충남
  [0.64,0.68], // 부산/경남
  [0.48,0.40], // 수도권 복귀
 ];
 for(const [rx,ry] of taps){
  await page.mouse.click(box.x+box.width*rx,box.y+box.height*ry);
  await page.waitForTimeout(120);
 }
 // 홈 버튼으로 전국 기본 줌 복귀 시에도 배경 SVG 깜빡임이 없어야 함
 await page.getByRole('button',{name:'지도 홈',exact:true}).click();
 await page.waitForTimeout(800);
 await expect(page.getByTestId('map-region-name')).toHaveText('대한민국');
 expect(pageErrors).toEqual([]);
 expect(await page.evaluate(()=>(window as any).__underlayFlickers)).toBe(0);
});

test('TC-MOBILE-UX-01: Tutorial spotlights exact bottom tabs with instant previews, zero buffering, and no repeat home splash',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await login(page);

 // 탭 왕복 시 홈 스플래시("홈 준비 중")가 다시 뜨지 않음
 await page.getByRole('tab',{name:'피드',exact:true}).click();
 await expect(page.getByTestId('social-feed')).toBeVisible();
 await page.getByRole('tab',{name:'홈',exact:true}).click();
 await expect(page.getByLabel('홈 준비 중',{exact:true})).toHaveCount(0);

 // 설정 -> 튜토리얼 다시 보기
 await page.getByRole('button',{name:'설정',exact:true}).click();
 await page.getByRole('button',{name:'튜토리얼 다시 보기',exact:true}).click();
 await expect(page.getByRole('heading',{name:'내 여행 한눈에',exact:true})).toBeVisible();

 // 튜토리얼 진행 중 실제 여행/피드 네트워크 요청이 발생하지 않아야 함
 const networkCalls:string[]=[];
 page.on('request',req=>{
  const path=new URL(req.url()).pathname;
  if(path.includes('/rest/v1/travel_records')||path.includes('/rpc/social_ranked_feed'))networkCalls.push(path);
 });

 const expectedSteps:[string,string|null][]=[
  ['내 여행 한눈에','홈'],
  ['사진으로 보는 지도','지도'],
  ['여행 사진 추가',null],
  ['발견 피드','피드'],
  ['여행 도감과 스탬프','도감'],
  ['나의 프로필','My'],
 ];

 for(let i=0;i<expectedSteps.length;i++){
  const [heading,tabName]=expectedSteps[i];
  await expect(page.getByRole('heading',{name:heading,exact:true})).toBeVisible();
  await expect(page.getByTestId('guide-preview')).toBeVisible();
  await expect.poll(()=>page.getByTestId('guide-preview-image').evaluate(el=>{
   const img=el instanceof HTMLImageElement?el:el.querySelector('img');
   return !!img&&img.complete&&img.naturalWidth>0;
  })).toBe(true);
  const ring=page.getByTestId('guide-spotlight-ring');
  await expect(ring).toBeVisible();
  const ringBox=(await ring.boundingBox())!;
  const target=tabName?page.getByRole('tab',{name:tabName,exact:true}):page.getByTestId('guide-preview-write');
  const targetBox=(await target.boundingBox())!;
  const ringCx=ringBox.x+ringBox.width/2,ringCy=ringBox.y+ringBox.height/2;
  const targetCx=targetBox.x+targetBox.width/2,targetCy=targetBox.y+targetBox.height/2;
  expect(Math.abs(ringCx-targetCx)).toBeLessThanOrEqual(4);
  expect(Math.abs(ringCy-targetCy)).toBeLessThanOrEqual(4);
  if(i<expectedSteps.length-1){
   await page.getByRole('button',{name:'다음',exact:true}).click();
  }else{
   await page.getByRole('button',{name:'완료',exact:true}).click();
  }
 }

 // 완료 후 스플래시나 로딩 없이 즉시 복귀
 await expect(page.getByTestId('guide-preview')).toHaveCount(0);
 await expect(page.getByLabel('홈 준비 중',{exact:true})).toHaveCount(0);
 expect(networkCalls).toEqual([]);
});
