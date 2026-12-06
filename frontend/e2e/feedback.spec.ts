import {dragPickerMap} from './locationPin';
import {test, expect, chromium, type Page} from '@playwright/test';
import {execFileSync, execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {TravelApi} from '../src/api';
import {buildSync} from 'esbuild';
import {metadataPhoto} from '../../backend/tests/fixtures/photo-exif';

const s = JSON.parse(
  execFileSync(
    'node_modules/.bin/supabase',
    ['status', '--workdir', '/tmp/mytraveldex-sns-local', '-o', 'json'],
    {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']},
  ),
);
if (s.API_URL !== 'http://127.0.0.1:55321') throw Error('Requires isolated SNS Local');
const admin = new TravelApi(s.API_URL, s.SERVICE_ROLE_KEY);
admin.token = s.SERVICE_ROLE_KEY;
test.use({
  baseURL: process.env.FEEDBACK_WEB_URL || 'http://localhost:8003',
  launchOptions: {
    executablePath: process.env.VOICE_TEST_CHROME || chromium.executablePath(),
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
      ...(process.env.VOICE_TEST_WAV
        ? ['--use-file-for-fake-audio-capture=' + process.env.VOICE_TEST_WAV + '%noloop']
        : []),
    ],
  },
});
let user: any, api: TravelApi, email: string, password: string;
test.beforeEach(async () => {
  email = 'feedback-' + randomUUID() + '@example.test';
  password = randomUUID() + 'A9!';
  user = await admin.request('/auth/v1/admin/users', 'POST', {email, password, email_confirm: true});
  api = new TravelApi(s.API_URL, s.ANON_KEY, user.id);
  await api.login(email, password);
  await admin.request('/rest/v1/profiles?id=eq.' + user.id, 'PATCH', {profile_setup_complete: true, terms_version: '2026-12-06', terms_accepted_at: new Date().toISOString()});
});
test.afterEach(async () => {
  for (const r of await api.request('/rest/v1/travel_records?select=id&owner_id=eq.' + user.id)) {
    const photos = await api.request(
      '/rest/v1/photos?select=original_path,thumbnail_path&travel_record_id=eq.' + r.id,
    );
    const prefix=user.id+'/'+r.id;
    const voices=await admin.request('/storage/v1/object/list/travel-voice','POST',{prefix});
    await api.rpc('delete_travel_record', {record_id: r.id});
    if (photos.length)
      await admin.request('/storage/v1/object/travel-photos', 'DELETE', {
        prefixes: photos.flatMap((p: any) => [p.original_path, p.thumbnail_path]),
      });
    if (voices.length)
      await admin.request('/storage/v1/object/travel-voice', 'DELETE', {
        prefixes: voices.map((entry: {name:string})=>prefix+'/'+entry.name),
      });
  }
  await admin.request('/rest/v1/locations?owner_id=eq.' + user.id, 'DELETE');
  await admin.request('/auth/v1/admin/users/' + user.id, 'DELETE');
});
async function login(page: Page) {
  await page.route('**/auth/v1/**', (r) =>
    new URL(r.request().url()).origin === s.API_URL ? r.continue() : r.abort(),
  );
  await page.goto('/login');
  await page.getByLabel('이메일', {exact: true}).fill(email);
  await page.getByLabel('비밀번호', {exact: true}).fill(password);
  await page.getByRole('button', {name: '테스트 계정 로그인', exact: true}).click();
  await expect(page).toHaveURL(/\/home$/);
}
async function begin(page: Page, gps = true) {
  await page.getByRole('button', {name: '새 여행 기록', exact: true}).first().click();
  await page.getByRole('button', {name: '찍고 말로 기록', exact: true}).click();
  const pick = page.waitForEvent('filechooser');
  await page.getByRole('button', {name: '촬영 시작', exact: true}).click();
  await (
    await pick
  ).setFiles(
    gps
      ? {name: 'travel.jpg', mimeType: 'image/jpeg', buffer: metadataPhoto()}
      : 'frontend/e2e/fixtures/social-thumbnail.jpg',
  );
}
test('outfit survives a fresh browser and is visible on the allowed profile', async ({
  page,
  browser,
  baseURL,
}) => {
  await login(page);
  await page.getByRole('button', {name: '나의 여행 동행', exact: true}).click();
  for (const name of ['여행 비버 선택', '볼캡', '크로스백', '바다', '동행 꾸미기 저장'])
    await page.getByRole('button', {name, exact: true}).click();
  await expect
    .poll(async () => (await api.rpc('social_profile', {target_id: user.id})).companion)
    .toMatchObject({kind: 'beaver', hat: 'cap', bag: 'satchel', color: 'tide'});
  const second = await browser.newContext({baseURL, viewport: {width: 1280, height: 800}});
  try {
    const fresh = await second.newPage();
    await login(fresh);
    await fresh.getByRole('button', {name: '나의 여행 동행', exact: true}).click();
    await expect(fresh.getByRole('button', {name: '여행 비버에게 인사하기', exact: true})).toBeVisible();
    await expect(fresh.getByRole('button', {name: '볼캡', exact: true})).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await fresh.keyboard.press('Escape');
    await fresh.getByRole('tab', {name: 'My', exact: true}).click();
    await expect(fresh.getByLabel('여행 비버', {exact: true})).toBeVisible();
  } finally {
    await second.close();
  }
});
test('camera permission failure for microphone preserves photo for manual writing', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: () => Promise.reject(new DOMException('denied', 'NotAllowedError')),
    });
  });
  await login(page);
  await begin(page);
  await expect(page.getByText('마이크를 열 수 없어요. 권한을 확인하거나 직접 작성해 주세요.')).toBeVisible();
  await page.getByRole('button', {name: '직접 작성', exact: true}).click();
  await expect(page.getByRole('heading', {name: '여행 정보', exact: true})).toBeVisible();
  await expect(page.getByLabel('대표사진', {exact: true})).toBeVisible();
  expect(await api.rpc('voice_status', {})).toEqual([]);
});
test('no GPS keeps the photo and recording across a refresh until place is chosen', async ({page}) => {
  await login(page);
  await begin(page, false);
  await expect(page.getByRole('button', {name: '말하기 끝내기'})).toBeVisible();
  if (!process.env.VOICE_TEST_WAV) {
    await page.waitForTimeout(1200);
    await page.getByRole('button', {name: '말하기 끝내기'}).click();
  }
  await expect(page.getByRole('heading', {name: '위치 선택', exact: true})).toBeVisible({timeout: 40000});
  await page.reload();
  await page.getByRole('button', {name: '찍고 말로 기록', exact: true}).click();
  await page.getByRole('button', {name: '음성 기록 접수'}).click();
  await expect(page.getByRole('heading', {name: '위치 선택', exact: true})).toBeVisible();
  const place = {
    id: 'N:1',
    provider: 'photon',
    attribution: '© OpenStreetMap',
    name: '서울숲',
    place_name: '서울숲',
    address: '서울특별시 성동구',
    source: 'photon',
    latitude: 37.54,
    longitude: 127.04,
    provider_place_id: 'N:1',
  };
  await page.route('**/functions/v1/photon-location', (r) =>
    r.fulfill({json: r.request().postDataJSON().query ? [place] : place}),
  );
  await page.route('**/functions/v1/kakao-place-search', (r) =>
    r.fulfill({json: [{id: 'kakao:1', provider: 'kakao', camera_only: true, name: place.name, address: place.address, latitude: place.latitude, longitude: place.longitude}]}),
  );
  await page.getByRole('textbox', {name: '장소 검색', exact: true}).fill('서울숲');
  await page.getByRole('button', {name: /서울숲.*서울특별시/}).click();
  await dragPickerMap(page);
  await page.getByRole('button', {name: '이 위치로 선택'}).click();
  await expect
    .poll(async () => (await api.rpc('voice_status', {})).map((r: any) => r.state))
    .toEqual(['queued']);
  await page.getByRole('button', {name: '음성 작업 취소'}).click();
  await expect.poll(async () => (await api.rpc('voice_status', {}))[0].state).toBe('cancelled');
});
test('camera and Korean speech complete exactly one private trip after leaving composer', async ({page}) => {
  test.setTimeout(420000);
  await login(page);
  await begin(page);
  await expect(page.getByRole('button', {name: '말하기 끝내기'})).toBeVisible();
  if (!process.env.VOICE_TEST_WAV) {
    await page.waitForTimeout(1200);
    await page.getByRole('button', {name: '말하기 끝내기'}).click();
  }
  await expect
    .poll(async () => (await api.rpc('voice_status', {})).map((v: any) => v.state), {timeout: 45000})
    .toEqual(['queued']);
  await page.getByRole('tab', {name: '홈', exact: true}).click();
  await page.reload();
  const [job] = await api.rpc('voice_status', {});
  if (process.env.VOICE_SMOKE_SSH_TARGET) {
    if (
      !process.env.VOICE_TEST_WAV ||
      !process.env.VOICE_WORKER_TOKEN ||
      process.env.VOICE_SUPABASE_URL !== s.API_URL
    )
      throw Error('Explicit isolated worker settings required');
    for (let attempt = 1; attempt <= 3; attempt++) {
      const run = await promisify(execFile)(
        'python3',
        [
          'backend/voice/worker.py',
          '--once',
          '--ssh-target',
          process.env.VOICE_SMOKE_SSH_TARGET,
          '--identity-file',
          process.env.VOICE_TEST_IDENTITY!,
        ],
        {timeout: 175000},
      );
      console.log(
        JSON.stringify({workerAttempt: attempt, state: run.stdout.trim(), diagnostic: run.stderr.trim()}),
      );
      if (run.stdout.trim() !== 'queued') break;
    }
  } else {
    const claim = await admin.rpc('voice_claim', {});
    expect(claim.clip_key).toBe(job.clip_key);
    await admin.rpc('voice_finish', {
      clip_key: job.clip_key,
      lease_key: claim.lease_key,
      heading: '산책',
      review: '산책을 했다.',
      failure: null,
    });
  }
  await expect.poll(async () => (await api.rpc('voice_status', {}))[0].state).toBe('complete');
  await page.getByRole('button', {name: '도감에서 보기', exact: true}).click();
  await expect(page).toHaveURL(new RegExp('/record/' + job.record_id));
  const [row] = await api.request(
    '/rest/v1/travel_records?select=id,status,visibility,title,content,photos(id)&owner_id=eq.' + user.id,
  );
  expect(row).toMatchObject({status: 'complete', visibility: 'private', id: job.record_id});
  expect(row.photos).toHaveLength(1);
  expect(row.content.length).toBeGreaterThan(4);
  if (process.env.VOICE_SMOKE_SSH_TARGET && process.env.VOICE_TEST_REFERENCE) {
    const normalize = (s: string) => Array.from(s.normalize('NFC').replace(/[^\p{L}\p{N}]/gu, ''));
    const expected = normalize(readFileSync(process.env.VOICE_TEST_REFERENCE, 'utf8')),
      actual = normalize(row.content);
    let previous = Array.from({length: expected.length + 1}, (_, i) => i);
    for (const letter of actual) {
      const next = [previous[0] + 1];
      expected.forEach((ref, i) =>
        next.push(Math.min(previous[i + 1] + 1, next[i] + 1, previous[i] + Number(letter !== ref))),
      );
      previous = next;
    }
    const edits = previous[expected.length];
    console.log(JSON.stringify({referenceCharacters: expected.length, edits}));
    expect(edits / expected.length).toBeLessThan(0.2);
  }
  await expect(page.getByText(row.content, {exact: true}).first()).toBeVisible();
  expect(
    await new TravelApi(s.API_URL, s.ANON_KEY).request('/rest/v1/travel_records?id=eq.' + row.id),
  ).toEqual([]);
  if (process.env.VOICE_SMOKE_SSH_TARGET)
    expect(
      await admin.request('/storage/v1/object/list/travel-voice', 'POST', {prefix: user.id + '/' + row.id}),
    ).toEqual([]);
});

test('silence offers a retry without creating a trip', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        const ctx = new AudioContext(),
          osc = ctx.createOscillator(),
          gain = ctx.createGain(),
          dest = ctx.createMediaStreamDestination();
        gain.gain.value = 0;
        osc.connect(gain).connect(dest);
        osc.start();
        return dest.stream;
      },
    });
  });
  await login(page);
  await begin(page);
  await page.getByRole('button', {name: '말하기 끝내기'}).click();
  await expect(page.getByText('목소리가 들리지 않았어요. 다시 말하거나 직접 적어 주세요.')).toBeVisible();
  await page.getByRole('button', {name: '녹음 취소'}).click();
  expect(await api.request('/rest/v1/travel_records?owner_id=eq.' + user.id)).toEqual([]);
});

test('manual writing preserves the exact photo when upload fails after creating the draft', async ({
  page,
}) => {
  await page.route('**/storage/v1/object/travel-photos/**', (r) =>
    r.request().method() === 'POST'
      ? r.fulfill({status: 503, json: {message: 'Storage temporarily unavailable'}})
      : r.continue(),
  );
  await login(page);
  await begin(page);
  await expect(page.getByRole('button', {name: '말하기 끝내기'})).toBeVisible();
  if (!process.env.VOICE_TEST_WAV) {
    await page.waitForTimeout(1200);
    await page.getByRole('button', {name: '말하기 끝내기'}).click();
  }
  await expect(page.getByRole('button', {name: '음성 기록 접수'})).toBeVisible({timeout: 40000});
  const [draft] = await api.request(
    '/rest/v1/travel_records?select=id,status,photos(id)&owner_id=eq.' + user.id,
  );
  expect(draft.status).toBe('draft');
  expect(draft.photos).toEqual([]);
  await page.unroute('**/storage/v1/object/travel-photos/**');
  await page.getByRole('button', {name: '직접 작성', exact: true}).click();
  await expect(page.getByRole('heading', {name: '여행 정보', exact: true})).toBeVisible();
  await expect(page.getByLabel('대표사진', {exact: true})).toBeVisible();
  await page.getByRole('button', {name: '사진으로 돌아가기', exact: true}).click();
  await expect(page.getByRole('button', {name: '사진 1 빼기'})).toBeVisible();
  expect(await api.request('/rest/v1/travel_records?select=id&owner_id=eq.' + user.id)).toEqual([
    {id: draft.id},
  ]);
});

test('submitting twice after a lost response reuses one recording, photo and trip', async ({page}) => {
  let lost = false;
  await page.route('**/rest/v1/rpc/voice_submit', async (r) => {
    if (lost) return r.continue();
    const response = await r.fetch();
    if (!response.ok()) return r.fulfill({response});
    lost = true;
    await r.abort('connectionreset');
  });
  await login(page);
  await begin(page);
  await expect(page.getByRole('button', {name: '말하기 끝내기'})).toBeVisible();
  if (!process.env.VOICE_TEST_WAV) {
    await page.waitForTimeout(1200);
    await page.getByRole('button', {name: '말하기 끝내기'}).click();
  }
  await expect(page.getByRole('button', {name: '음성 기록 접수'})).toBeVisible({timeout: 40000});
  const initial = await api.rpc('voice_status', {});
  expect(initial).toHaveLength(1);
  await page.getByRole('button', {name: '음성 기록 접수'}).click();
  await expect(page).toHaveURL(/\/dex$/);
  expect(await api.rpc('voice_status', {})).toEqual(initial);
  const [trip] = await api.request('/rest/v1/travel_records?select=id,photos(id)&owner_id=eq.' + user.id);
  expect(trip.id).toBe(initial[0].record_id);
  expect(trip.photos).toHaveLength(1);
  await api.rpc('voice_cancel', {clip_key: initial[0].clip_key});
});


for (const manual of [true, false]) test('unavailable voice RPC releases the captured photo for '+(manual?'manual writing':'cancellation'), async ({page}) => {
  await page.route('**/rest/v1/rpc/voice_*', route => route.fulfill({
    status:404, json:{code:'PGRST202',message:'Could not find the function public.voice_submit(clip_key) in the schema cache'},
  }));
  await login(page);
  await begin(page);
  await expect(page.getByRole('button',{name:'말하기 끝내기'})).toBeVisible();
  await expect(page.getByText(/지금 여행평을 들려주세요.*[1-9] \/ 30/)).toBeVisible();
  await page.getByRole('button',{name:'말하기 끝내기'}).click();
  await expect(page.getByText('음성 기록을 접수할 수 없어요. 사진으로 직접 작성하거나 나중에 다시 시도해 주세요.')).toBeVisible();
  if(manual){
    // 이전 버전은 서버 쓰기 전에도 uploadStarted를 저장했다.
    await page.evaluate(()=>new Promise<void>((resolve,reject)=>{
      const open=indexedDB.open('travel-spoken-drafts',1);
      open.onsuccess=()=>{
        const db=open.result,tx=db.transaction('drafts','readwrite'),cursor=tx.objectStore('drafts').openCursor();
        cursor.onsuccess=()=>{const row=cursor.result;if(!row){reject(Error('Missing saved recording'));return;}const value=row.value;value.draft.uploadStarted=true;row.update(value);};
        tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);
      };
    }));
    await page.reload();
    await page.getByRole('button',{name:'찍고 말로 기록',exact:true}).click();
    await expect(page.getByRole('button',{name:'음성 기록 접수'})).toBeVisible();
  }
  await page.getByRole('button',{name:manual?'직접 작성':'녹음 취소',exact:true}).click();
  if(manual){
    await expect(page.getByRole('heading',{name:'여행 정보',exact:true})).toBeVisible();
    await expect(page.getByLabel('대표사진',{exact:true})).toBeVisible();
  }else{
    await expect(page.getByRole('button',{name:'찍고 말로 기록',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'찍고 말로 기록',exact:true}).click();
    await expect(page.getByRole('button',{name:'촬영 시작',exact:true})).toBeVisible();
  }
  expect(await api.request('/rest/v1/travel_records?select=id&owner_id=eq.'+user.id)).toEqual([]);
});

test('a first voice connection error permits offline manual writing without another server request',async({page,context})=>{
  await page.route('**/rest/v1/rpc/voice_submit',route=>route.abort('internetdisconnected'));
  await login(page);
  await begin(page);
  await expect(page.getByText(/지금 여행평을 들려주세요.*[1-9] \/ 30/)).toBeVisible();
  await page.getByRole('button',{name:'말하기 끝내기'}).click();
  await expect(page.getByRole('button',{name:'음성 기록 접수'})).toBeVisible();
  await context.setOffline(true);
  try{
    await page.getByRole('button',{name:'직접 작성',exact:true}).click();
    await expect(page.getByRole('heading',{name:'여행 정보',exact:true})).toBeVisible();
    await expect(page.getByLabel('대표사진',{exact:true})).toBeVisible();
  }finally{await context.setOffline(false);}
  expect(await api.request('/rest/v1/travel_records?select=id&owner_id=eq.'+user.id)).toEqual([]);
});

test('an earlier outfit read cannot undo a confirmed choice on the home screen',async({page})=>{
  await login(page);
  const opener=page.getByRole('button',{name:'나의 여행 동행',exact:true});
  await opener.click();
  const save=page.getByRole('button',{name:'동행 꾸미기 저장',exact:true});
  await expect(save).toBeEnabled();
  let release!:()=>void;
  const gate=new Promise<void>(done=>{release=done;});
  let received!:()=>void;
  const read=new Promise<void>(done=>{received=done;});
  const isOutfit=(url:string)=>new URL(url).pathname==='/rest/v1/profiles'&&new URL(url).searchParams.get('select')==='companion';
  await page.route(url=>isOutfit(url.href),async route=>{
    const response=await route.fetch();received();await gate;await route.fulfill({response});
  });
  try{
    const script=buildSync({stdin:{contents:"import {createClient} from '@supabase/supabase-js';window.refreshOutfitSession=async(url,key)=>{const c=createClient(url,key);const r=await c.auth.refreshSession();await c.auth.stopAutoRefresh();return !r.error;};",resolveDir:process.cwd()+'/frontend'},bundle:true,write:false,platform:'browser',format:'iife'}).outputFiles[0].text;
    await page.addScriptTag({content:script});
    expect(await page.evaluate(([url,key])=>(window as any).refreshOutfitSession(url,key),[s.API_URL,s.ANON_KEY])).toBe(true);
    await read;
    await page.getByRole('button',{name:'탐험 수달 선택',exact:true}).click();
    await save.click();
    await expect(opener).toContainText('탐험 수달');
    const ended=page.waitForResponse(r=>isOutfit(r.url()));
    release();await (await ended).finished();
    await page.evaluate(()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    await expect(opener).toContainText('탐험 수달');
  }finally{release();}
});

async function prepareJournal(page: Page, gps = true) {
  const pick = page.waitForEvent('filechooser');
  await page.getByRole('button', {name:'여행 사진 선택',exact:true}).click();
  await (await pick).setFiles(gps ? {name:'travel.jpg',mimeType:'image/jpeg',buffer:metadataPhoto()} :
    'frontend/e2e/fixtures/social-thumbnail.jpg');
}

test('실시간 한국어 받아쓰기와 비공개 저장', async ({page}) => {
  test.skip(!process.env.VOICE_LIVE_TEST || !process.env.VOICE_TEST_WAV);
  await page.addInitScript(() => {
    const stats = {firstSpeech: 0, lastSpeech: 0, firstText: 0, lastFinal: -1, edits: [] as {segment: number; time: number; changed: boolean; source: string}[], partial: 0, ready: 0, started: 0};
    Object.assign(window, {voiceTiming: stats});
    const media = navigator.mediaDevices;
    const open = media.getUserMedia.bind(media);
    media.getUserMedia = async constraints => {
      const stream = await open(constraints);
      if (!constraints?.audio) return stream;
      const ctx = new AudioContext(), meter = ctx.createAnalyser();
      meter.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(meter);
      await ctx.resume();
      const samples = new Float32Array(512);
      const timer = setInterval(() => {
        if (!stream.active) { clearInterval(timer); void ctx.close(); return; }
        meter.getFloatTimeDomainData(samples);
        if (samples.reduce((s,v) => s + v*v, 0) / samples.length > 0.000144) {
          stats.lastSpeech = performance.now();
          if (!stats.firstSpeech) stats.firstSpeech = stats.lastSpeech;
        }
      }, 10);
      return stream;
    };
    class MeasuredSocket extends WebSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        if (!String(url).endsWith('/voice/live')) return;
        stats.started = performance.now();
        const raw = new Map<number, string>();
        this.addEventListener('message', ({data}) => {
          const event = JSON.parse(data);
          if (event.type === 'ready') stats.ready = performance.now();
          if (event.type === 'partial') stats.partial++;
          if (event.type === 'final') { stats.lastFinal = event.segment; raw.set(event.segment, event.text); }
          if (!['partial','final','polished'].includes(event.type)) return;
          requestAnimationFrame(() => requestAnimationFrame(() => {
            const visible = document.querySelector('[aria-label="실시간 받아쓰기"]')?.textContent;
            if (visible && visible.includes(event.text)) {
              if (!stats.firstText) stats.firstText = performance.now();
              if (event.type === 'polished' && document.body.textContent?.includes('AI가 앞 구절을 정돈했어요.')) {
                stats.edits.push({segment: event.segment, time: performance.now(),
                  changed: event.text !== raw.get(event.segment), source: event.source});
              }
            }
          }));
        });
      }
    }
    window.WebSocket = MeasuredSocket;
  });
  await login(page);
  await page.getByRole('button', {name:'실시간 음성 기록', exact:true}).click();
  await expect(page).toHaveURL(/\/record\/voice$/);
  await prepareJournal(page);
  await page.getByRole('button', {name:'녹음 시작',exact:true}).click();
  await expect(page.getByLabel('실시간 받아쓰기', {exact:true})).toHaveText(/[가-힣]/, {timeout:10000});
  await expect(page.getByLabel('AI 여행기록', {exact:true})).toHaveText(/[가-힣]/, {timeout:14000});
  const beforeStop = await page.evaluate(() => performance.now());
  await page.getByRole('button',{name:'녹음 끝내고 저장', exact:true}).click();
  await expect(page).toHaveURL(/\/record\/[0-9a-f-]{36}$/, {timeout:10000});
  const [row] = await api.request('/rest/v1/travel_records?id=eq.'+page.url().split('/').pop()+'&select=content,visibility,status');
  expect([row.visibility,row.status]).toEqual(['private','complete']);
  expect(row.content).toMatch(/[가-힣]/);
  await expect(page.getByText(row.content,{exact:true}).last()).toBeVisible();
  const savedMs = await page.evaluate(start => performance.now()-start,beforeStop);
  expect(savedMs).toBeLessThan(10000);
  const v = await page.evaluate(() => (window as any).voiceTiming);
  // 끝나기 전에 보인 앞 구절의 정돈을 마지막 구절의 지연으로 집계하지 않는다.
  const last = v.edits.filter((e: {segment: number; time: number}) =>
    e.segment === v.lastFinal && e.time >= v.lastSpeech);
  const delay = (e?: {time: number}) => e ? Math.round(e.time - v.lastSpeech) : null;
  const changedMs = delay(last.find((e: {changed: boolean}) => e.changed));
  console.log('VOICE_TIMING', JSON.stringify({
    savedMs: Math.round(savedMs), firstMs: v.firstSpeech && v.firstText ? Math.round(v.firstText-v.firstSpeech) : null,
    polishMs: delay(last[0]), partialEvents: v.partial, changed: changedMs !== null, changedMs,
    qwenMs: delay(last.find((e: {source: string}) => e.source === 'qwen')),
    readyMs: Math.round(v.ready-v.started),
  }));
});

for (const interruption of ['busy', 'disconnect']) {
  test(`실시간 음성 ${interruption} 시 같은 녹음을 한 번만 접수한다`, async ({page}) => {
    test.skip(!process.env.VOICE_LIVE_TEST || !process.env.VOICE_TEST_WAV);
    if (interruption === 'disconnect') {
      await page.addInitScript(() => {
        class Interrupted extends WebSocket {
          constructor(url: string | URL, protocols?: string | string[]) {
            super(url, protocols);
            if (String(url).endsWith('/voice/live')) this.addEventListener('message', ({data}) => {
              if (JSON.parse(data).type === 'partial') this.close();
            });
          }
        }
        window.WebSocket = Interrupted;
      });
    }
    await login(page);
    if (interruption === 'busy') {
      await page.evaluate(({owner, token, url}) => new Promise<void>((resolve, reject) => {
        const socket = new WebSocket(url);
        socket.onopen = () => socket.send(JSON.stringify({owner, token, clip: crypto.randomUUID()}));
        socket.onerror = () => reject(Error('Trial socket unavailable'));
        socket.onmessage = ({data}) => {
          if (JSON.parse(data).type !== 'ready') return;
          const timer = setInterval(() => socket.send(new ArrayBuffer(1280)), 40);
          socket.onclose = () => clearInterval(timer);
          resolve();
        };
      }), {owner: user.id, token: api.token, url: process.env.VOICE_TEST_SOCKET || 'ws://127.0.0.1:18765/voice/live'});
    }
    await page.getByRole('button', {name: '실시간 음성 기록', exact: true}).click();
    await expect(page).toHaveURL(/\/record\/voice$/);
    await prepareJournal(page);
    await page.getByRole('button', {name: '녹음 시작', exact: true}).click();
    if (interruption === 'busy') {
      await expect(page.getByText('다른 사용자가 실시간 음성 서버를 사용 중이에요.')).toBeVisible();
      await page.getByRole('button', {name: '일반 녹음 후 처리', exact: true}).click();
    } else {
      await expect(page.getByText('실시간 음성 서버와 연결이 끊겼어요.')).toBeVisible({timeout: 10000});
      await page.getByRole('button', {name: '녹음 끝내고 저장', exact: true}).click();
      await expect(page.getByText('받아쓰기를 끝까지 확인하지 못했어요. 녹음은 이 기기에 보관했어요.')).toBeVisible();
      await page.getByRole('button', {name: '보관한 녹음으로 지연 처리', exact: true}).click();
    }
    await expect.poll(async () => (await api.rpc('voice_status', {})).map((v: any) => v.state),
      {timeout: 20000}).toEqual(['queued']);
    const [trip] = await api.request('/rest/v1/travel_records?select=id,status,visibility');
    expect([trip.status, trip.visibility]).toEqual(['draft','private']);
    const files = await admin.request('/storage/v1/object/list/travel-voice', 'POST', {prefix: user.id+'/'+trip.id});
    expect(files).toHaveLength(1);
  });
}
