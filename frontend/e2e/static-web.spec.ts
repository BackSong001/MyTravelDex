import {test,expect} from '@playwright/test';
import {createServer,type Server} from 'node:http';
import {readFile,stat,readdir,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
let server:Server,origin:string;
const root=path.resolve(process.env.WEB_EXPORT_DIR||'frontend/dist');
test.skip(!process.env.WEB_EXPORT_DIR,'Production export artifact is required');
// 단발 QA 서버는 실제 Vercel 설정의 filesystem/경로 규칙을 소비하며 배포 서버로 사용하지 않는다.
test.beforeAll(async()=>{
 const {routes}=JSON.parse(await readFile('vercel.json','utf8'));await stat(path.join(root,'index.html'));
 const mime:Record<string,string>={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.ico':'image/x-icon'};
 server=createServer(async(req,res)=>{try{
  const pathname=decodeURIComponent(new URL(req.url!,'http://localhost').pathname);let file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403).end();return;}
  try{if((await stat(file)).isDirectory())file=path.join(file,'index.html');await stat(file);}catch{const match=routes.find((r:any)=>r.src&&new RegExp('^'+r.src+'$').test(pathname));if(!match){res.writeHead(404).end();return;}file=path.join(root,match.dest);}
  const bytes=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(bytes);
 }catch{res.writeHead(404).end();}});
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));origin=`http://127.0.0.1:${(server.address() as any).port}`;
});
test.afterAll(async()=>{if(server)await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));});

test('TC-ADMIN-PERF-002 exported mobile home paints before any terrain initialization',async({page,context})=>{
 const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await cdp.send('Performance.enable');
 const terrain:string[]=[];page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('.pbf'))terrain.push(r.url());});
 await page.setViewportSize({width:390,height:844});
 const start=Date.now();await page.goto(origin);await expect(page.getByRole('button',{name:'대한민국 지도 둘러보기',exact:true})).toBeVisible({timeout:20000});
 const shellReadyMs=Date.now()-start,mapStart=Date.now();
 await page.getByRole('button',{name:'대한민국 지도 둘러보기',exact:true}).click();
 await expect(page.getByTestId('map-region-11')).toBeVisible({timeout:20000});
 const mapReadyMs=Date.now()-mapStart;
 await expect(page.getByTestId('tile-surface').locator('canvas')).toBeVisible();
 await expect(page.getByLabel('지도 준비 중',{exact:true})).toHaveCount(0);
 await expect(page.getByTestId('map-region-51')).toBeVisible();
 expect(terrain).toEqual([]);
 await cdp.send('HeapProfiler.collectGarbage');const metrics=await cdp.send('Performance.getMetrics');
 await mkdir('artifacts/admin-boundaries',{recursive:true});
 await writeFile('artifacts/admin-boundaries/export-first-load-performance.json',JSON.stringify({shellReadyMs,mapReadyMs,cpuThrottle:4,viewport:[390,844],jsHeapUsedBytesAfterGC:metrics.metrics.find(m=>m.name==='JSHeapUsedSize')?.value,terrainRequests:terrain.length,environment:'Actual Expo export via local HTTP; desktop Chromium; not Android device or WAN'},null,2));
 await page.screenshot({path:'artifacts/admin-boundaries/first-load-mobile.png'});
});
test('TC-WEB-EXPORT-001: callback serves actual index HTML while JS and PNG keep their MIME and bytes',async()=>{
 const callback=await fetch(origin+'/auth/callback?error=access_denied');expect(callback.status).toBe(200);expect(callback.headers.get('content-type')).toBe('text/html');expect(Buffer.from(await callback.arrayBuffer()).equals(await readFile(path.join(root,'index.html')))).toBe(true);
 const js=(await readdir(path.join(root,'_expo/static/js/web'))).find(f=>f.startsWith('entry-'))!;
 const assets=await readdir(path.join(root,'assets/assets/ui')),png=assets.find(f=>f.startsWith('avatar-bear-v1.'))!;
 for(const [file,mime] of [['vendor/maplibre/maplibre-gl.css','text/css'],['vendor/maplibre/maplibre-gl-worker.mjs','application/javascript'],['vendor/maplibre/maplibre-gl-shared.mjs','application/javascript'],[`_expo/static/js/web/${js}`,'application/javascript'],[`assets/assets/ui/${png}`,'image/png']]){
  const response=await fetch(`${origin}/${file}`);expect(response.status,file).toBe(200);expect(response.headers.get('content-type')).toBe(mime);expect(Buffer.from(await response.arrayBuffer()).equals(await readFile(path.join(root,file)))).toBe(true);
 }
 for(const missing of ['/assets/missing.png','/vendor/missing.mjs','/_expo/missing.js'])expect((await fetch(origin+missing)).status).toBe(404);
});
test('TC-WEB-EXPORT-001: production callback loads, removes rejected query and exposes no local password login',async({page})=>{
 await page.goto(origin+'/auth/callback?error=access_denied&error_description=fixture-private-error');await expect(page.getByRole('alert')).toContainText('취소');await page.getByRole('button',{name:'로그인 화면으로',exact:true}).click();await expect(page.getByRole('button',{name:'Google 로그인',exact:true})).toBeVisible();expect(new URL(page.url()).search).toBe('');await expect(page.getByRole('button',{name:'테스트 계정 로그인',exact:true})).toHaveCount(0);await expect(page.getByLabel('비밀번호',{exact:true})).toHaveCount(0);
 await expect(page.getByLabel('처리 중',{exact:true})).toHaveCount(0);await page.setViewportSize({width:1440,height:900});await page.screenshot({path:'/tmp/mytraveldex-web-review/production-login-desktop.png'});await page.setViewportSize({width:390,height:844});await page.screenshot({path:'/tmp/mytraveldex-web-review/production-login-mobile.png'});
});


test.describe('TC-MAP-WARM-01 public atlas',()=>{
 test.use({deviceScaleFactor:3});
 test('keeps the atlas geometry and renderer out of scripts required by a direct feed entry',async({page})=>{
  const shell=await readFile(path.join(root,'index.html'),'utf8');
  const scripts=[...shell.matchAll(/<script[^>]+src="(\/_expo\/static\/js\/web\/[^"]+)"/g)];
  expect(scripts.length).toBeGreaterThan(0);
  for(const [,script] of scripts)expect((await readFile(path.join(root,script),'utf8')).includes('province-tile-backdrop')).toBe(false);
  const requested:string[]=[];
  page.on('request',req=>{if(/\/(SvgTravelMap-|webAtlas-|maplibre-gl-worker\.)/.test(new URL(req.url()).pathname))requested.push(req.resourceType());});
  await page.goto(origin+'/feed');
  await expect(page.getByRole('tab',{name:'피드',exact:true})).toHaveAttribute('aria-selected','true');
  expect(requested).toEqual([]);
 });
 test('prepares one public canvas on home, adopts it at actual size and returns it to the map tab',async({page})=>{
  const premature:string[]=[];
  let entered=false;
  page.on('request',req=>{if(!entered&&/\/boundary-tiles\/|\/functions\/v1\/photo-url/.test(new URL(req.url()).pathname))premature.push(new URL(req.url()).pathname);});
  await page.addInitScript(()=>{
   const getContext=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,...args:any[]){
    const context=(getContext as any).apply(this,args);
    if(context&&args[0]==='webgl2'&&this.classList.contains('maplibregl-canvas'))(window as any).firstAtlas??=this;
    return context;
   } as typeof getContext;
  });
  await page.goto(origin+'/home');
  await expect(page.getByRole('tab',{name:'홈',exact:true})).toHaveAttribute('aria-selected','true');
  await expect.poll(()=>page.evaluate(()=>!!(window as any).firstAtlas),{timeout:12000}).toBe(true);
  await expect(page.getByTestId('svg-map-canvas')).toHaveCount(0);
  expect(premature).toEqual([]);
  entered=true;
  const map=page.getByRole('tab',{name:'지도',exact:true}),canvas=page.getByTestId('tile-surface').locator('canvas');
  for(let i=0;i<2;i++){
   await map.click();await expect(canvas).toBeVisible();
   await expect(page.getByLabel('지도 준비 중',{exact:true})).toHaveCount(0);
   expect(await canvas.evaluate(node=>node===(window as any).firstAtlas)).toBe(true);
   expect(await canvas.evaluate(node=>Math.abs((node as HTMLCanvasElement).width-2*node.clientWidth))).toBeLessThanOrEqual(1);
   await page.getByRole('tab',{name:'피드',exact:true}).click();
   await expect(canvas).toHaveCount(0);
  }
 });
 test('data saver defers the atlas until a map is actually opened',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true}}));
  let workers=0;page.on('worker',w=>{if(w.url().includes('maplibre-gl-worker'))workers++;});
  await page.goto(origin+'/home');await expect(page.getByRole('tab',{name:'홈',exact:true})).toBeVisible();
  await expect(page.getByLabel('홈 준비 중',{exact:true})).toHaveCount(0);
  expect(workers).toBe(0);
  await page.getByRole('tab',{name:'지도',exact:true}).click();
  await expect(page.getByTestId('tile-surface').locator('canvas')).toBeVisible();
  await expect(page.getByLabel('지도 준비 중',{exact:true})).toHaveCount(0);
  expect(workers).toBe(1);
 });
 test('drops the parked atlas while hidden and prepares a fresh public atlas on returning home',async({page})=>{
  const workers=()=>page.workers().filter(w=>w.url().includes('maplibre-gl-worker'));
  await page.goto(origin+'/home');await expect.poll(()=>workers().length,{timeout:12000}).toBe(1);
  const original=workers()[0];
  await page.evaluate(()=>{
   Object.defineProperty(document,'hidden',{configurable:true,value:true});
   document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(()=>workers().length).toBe(0);
  await page.evaluate(()=>{Reflect.deleteProperty(document,'hidden');document.dispatchEvent(new Event('visibilitychange'));});
  await expect.poll(()=>workers().length,{timeout:12000}).toBe(1);
  expect(workers()[0]).not.toBe(original);
  await page.getByRole('tab',{name:'지도',exact:true}).click();
  await expect(page.getByTestId('tile-surface').locator('canvas')).toBeVisible();
  await expect(page.getByLabel('지도 준비 중',{exact:true})).toHaveCount(0);
 });
 test('leaving home during the preload defers renderer creation until the next map entry',async({page})=>{
  let release!:()=>void;
  const hold=new Promise<void>(resolve=>{release=resolve;});
  const request=page.waitForRequest(req=>new URL(req.url()).pathname.includes('/webAtlas-'));
  await page.route('**/webAtlas-*.js',async route=>{await hold;await route.continue();});
  let workers=0;page.on('worker',w=>{if(w.url().includes('maplibre-gl-worker'))workers++;});
  try{
   await page.goto(origin+'/home',{waitUntil:'domcontentloaded'});await request;
   await page.getByRole('tab',{name:'피드',exact:true}).click();
   const loaded=page.waitForResponse(res=>new URL(res.url()).pathname.includes('/webAtlas-'));
   release();await (await loaded).finished();
   await page.evaluate(()=>new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
   expect(workers).toBe(0);
   await page.getByRole('tab',{name:'지도',exact:true}).click();
   await expect(page.getByTestId('tile-surface').locator('canvas')).toBeVisible();
   await expect(page.getByLabel('지도 준비 중',{exact:true})).toHaveCount(0);
   expect(workers).toBe(1);
  }finally{release();}
 });
});

test('TC-MAP-ARCHIVE-01 reuses the ready atlas worker across tabs and releases it after failure or backgrounding',async({page})=>{
 const isAtlasWorker=(worker:{url():string})=>new URL(worker.url()).pathname==='/vendor/maplibre/maplibre-gl-worker.mjs';
 let started=0;
 page.on('worker',worker=>{if(isAtlasWorker(worker))started++;});
 const canvas=page.getByTestId('tile-surface').locator('canvas');
 const map=page.getByRole('tab',{name:'지도',exact:true});
 const feed=page.getByRole('tab',{name:'피드',exact:true});
 const ready=async()=>{
  await expect(canvas).toBeVisible();
  await expect(page.getByTestId('world-overview')).toBeAttached();
  await expect(page.getByTestId('map-region-11')).toBeAttached();
  await expect(page.getByTestId('map-overview-cover')).toHaveCount(0);
  await expect(page.getByLabel('지도 준비 중',{exact:true})).toHaveCount(0);
 };
 await page.goto(origin+'/feed');
 await expect(feed).toHaveAttribute('aria-selected','true');
 expect(started).toBe(0);
 await map.click();await ready();
 expect(started).toBe(1);
 await feed.click();await expect(canvas).toHaveCount(0);
 await map.click();await ready();
 expect(started).toBe(1);

 await canvas.evaluate(node=>node.dispatchEvent(new Event('webglcontextlost',{cancelable:true})));
 await expect.poll(()=>started).toBe(2);
 await ready();
 await feed.click();await expect(canvas).toHaveCount(0);
 await page.evaluate(()=>{
  Object.defineProperty(document,'hidden',{configurable:true,value:true});
  try{document.dispatchEvent(new Event('visibilitychange'));}finally{Reflect.deleteProperty(document,'hidden');}
 });
 await expect.poll(()=>page.workers().filter(isAtlasWorker).length).toBe(0);
 await map.click();await ready();
 expect(started).toBe(3);
});

test('TC-PHOTO-MAP-001: exported guest map shows country and zoom without requesting public records',async({page})=>{
 const feed:string[]=[],errors:string[]=[];page.on('request',r=>{if(/\/rest\/v1\/(travel_records|following_travel_records)/.test(r.url()))feed.push(r.url());});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await page.getByRole('button',{name:'대한민국 지도 둘러보기',exact:true}).click();
 await expect(page.getByTestId('tile-surface').locator('canvas')).toBeVisible();
 await expect(page.getByLabel('지도 준비 중',{exact:true})).toHaveCount(0);
 await expect(page.locator('[data-testid^="map-label-"]')).toHaveCount(0);
 await page.setViewportSize({width:320,height:568});await expect(page.getByTestId('svg-map-canvas')).toBeVisible();
 await expect(page.getByRole('button',{name:'지역 찾기',exact:true})).toHaveCount(0);
 for(const reset of ['지도 홈','대한민국']){
  await page.getByTestId('svg-map-canvas').focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:'서울특별시 · 0개',exact:true}).click();await expect(page.locator('[data-testid^="map-district-"]')).toHaveCount(0);await expect(page.getByTestId('map-selection')).toHaveAttribute('stroke','#2563EB');
  await page.getByRole('button',{name:reset,exact:true}).click();await expect(page.getByTestId('map-region-name')).toHaveText('대한민국');await expect(page.getByTestId('map-selection')).toHaveCount(0);
 }
 await page.getByTestId('svg-map-canvas').focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:'경기도 · 0개',exact:true}).click();
 await expect(page.getByTestId('map-selection')).toBeVisible();await expect(page.locator('[data-testid^="map-district-"]')).toHaveCount(0);
 expect(await page.locator('[data-testid^="map-label-"]').count()).toBeLessThanOrEqual(8);
 await page.getByRole('button',{name:'지도 홈',exact:true}).click();await expect(page.getByTestId('map-region-name')).toHaveText('대한민국');await expect(page.locator('[data-testid^="map-label-"]')).toHaveCount(0);

 expect(feed).toEqual([]);expect(errors).toEqual([]);
});

test('TC-MOAI-003 exported guest entry, reload and first-record login use the real HTML shell',async({page,request})=>{
 const shell=await readFile(path.join(root,'index.html'));
 for(const route of ['/explore/random','/login','/map','/feed','/dex','/record/new','/record/00000000-0000-4000-8000-000000000001']){
  const response=await request.get(origin+route);
  expect(response.status(),route).toBe(200);
  expect(await response.body()).toEqual(shell);
 }
 for(const missing of ['/explore/missing.js','/record/missing.png','/assets/no-such-font.woff2'])expect((await request.get(origin+missing)).status()).toBe(404);
 await page.goto(origin+'/explore/random');
 await expect(page.getByRole('button',{name:/^추첨 권역/})).toHaveAccessibleName(/전국 랜덤/);
 await page.getByRole('button',{name:/^추첨 권역/}).click();
 await expect(page.getByRole('radio',{name:'강원권'})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('button',{name:/^추첨 권역/})).toHaveAccessibleName(/전국 랜덤/);
 await page.getByRole('button',{name:/^추첨 권역/}).click();
 await expect(page.getByRole('radio',{name:'강원권'})).toBeVisible();
 await page.goto(origin+'/record/new');
 await expect(page.getByRole('button',{name:'Google 로그인',exact:true})).toBeVisible();
});
