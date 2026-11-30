import {test, expect} from '@playwright/test';

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test('dashboard mascot responds to touch and keyboard with motion ' + reducedMotion, async ({page}) => {
    await page.emulateMedia({reducedMotion});
    await page.goto('/');
    await page.getByRole('button', {name:'대한민국 지도 둘러보기'}).click();
    await page.getByRole('tab', {name:'홈', exact:true}).click();
    await page.getByRole('button', {name:'나의 여행 동행',exact:true}).click();
    const squirrel = page.getByTestId('travel-squirrel');
    await squirrel.click();
    await expect(page.getByText('반가워요, 여행자님!')).toBeVisible();
    await expect(page.getByRole('button', {name:'지도에서 찾기', exact:true})).toHaveCount(0);
    const camera = page.getByRole('button', {name:'사진 찍기 놀이', exact:true});
    await camera.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('찰칵! 렌즈를 봐요.')).toBeVisible();
    const cameraHeight = () => page.getByTestId('squirrel-camera').evaluate(node =>
      new DOMMatrixReadOnly(getComputedStyle(node).transform).m42);
    await expect.poll(cameraHeight, {intervals:[32]}).toBeLessThan(-50);
    await page.getByRole('button', {name:'폴짝 뛰기', exact:true}).click();
    await expect(page.getByText('폴짝! 출발할 준비 됐어요.')).toBeVisible();
    const frames = await page.getByTestId('squirrel-body').evaluate(async node => {
      const poses = new Set<string>();
      let peak = 0;
      const start = performance.now();
      while (performance.now() - start < 560) {
        await new Promise(requestAnimationFrame);
        const transform = getComputedStyle(node).transform;
        poses.add(transform);
        peak = Math.min(peak,new DOMMatrixReadOnly(transform).m42);
      }
      return {count:poses.size,peak};
    });
    expect(frames.peak).toBeLessThan(-8);
    if (reducedMotion === 'reduce') expect(frames.count).toBe(1);
    else expect(frames.count).toBeGreaterThan(1);
    await camera.click();
    await expect(page.getByText('찰칵! 렌즈를 봐요.')).toBeVisible();
    await squirrel.click();
    await expect(page.getByRole('button', {name:'지도에서 찾기', exact:true})).toHaveCount(0);
  });
}

test('white mascot stage switches between all four sketches and remembers the companion', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  async function enterHome() {
    await page.goto('/');
    await page.getByRole('button', {name:'대한민국 지도 둘러보기'}).click();
    await page.getByRole('tab', {name:'홈', exact:true}).click();
    await page.getByRole('button', {name:'나의 여행 동행',exact:true}).click();
  }
  await enterHome();
  await expect(page.getByTestId('mascot-stage')).toHaveCSS('background-color','rgb(255, 255, 255)');
  const faces = new Set<string>();
  for (const name of ['안경 다람쥐','여행 비버','탐험 수달','배낭 고양이']) {
    const choice = page.getByRole('button',{name:name+' 선택', exact:true});
    await choice.focus();
    await page.keyboard.press('Enter');
    const greet = page.getByRole('button',{name:name+'에게 인사하기',exact:true});
    await expect(greet).toBeVisible();
    faces.add(await greet.getByTestId('mascot-face').innerHTML());
    await page.getByRole('button',{name:'폴짝 뛰기',exact:true}).click();
    await expect(page.getByText('폴짝! 출발할 준비 됐어요.')).toBeVisible();
    await page.getByRole('button',{name:'사진 찍기 놀이',exact:true}).click();
    await expect(page.getByText('찰칵! 렌즈를 봐요.')).toBeVisible();
    await greet.click();
    await expect(page.getByText('반가워요, 여행자님!')).toBeVisible();
    await expect(page.getByRole('button',{name:'지도에서 찾기',exact:true})).toHaveCount(0);
    await greet.click();
  }
  expect(faces.size).toBe(4);
  await enterHome();
  await expect(page.getByRole('button',{name:'배낭 고양이에게 인사하기'})).toBeVisible();
});

test('home waits for its entrance and map waits for its rendered atlas, including a quick return', async ({page,context}) => {
  await page.goto('/');
  await page.getByRole('button', {name:'공개 여행 사진 보기',exact:true}).click();
  const time = new Date('2026-11-24T00:00:00Z');
  await page.clock.install({time});
  await page.clock.pauseAt(new Date(time.getTime()+1000));
  const home = page.getByRole('tab',{name:'홈',exact:true});
  await home.click();
  await expect(page.getByLabel('홈 준비 중',{exact:true})).toBeVisible();
  await expect(page.getByLabel('나의 여행 동행',{exact:true})).toBeAttached();
  await page.clock.runFor(800);
  let release!:()=>void,workerRequested=false;
  const hold=new Promise<void>(resolve=>{release=resolve;});
  await context.route('**/vendor/maplibre/maplibre-gl-worker.mjs',async route=>{
    workerRequested=true;await hold;await route.continue();
  });
  try{
    await page.getByRole('tab',{name:'지도',exact:true}).click();
    await expect(page.getByTestId('svg-map-canvas')).toBeAttached();
    await page.clock.runFor(1250);
    await expect.poll(()=>workerRequested).toBe(true);
    await expect(page.getByLabel('지도 준비 중',{exact:true})).toBeVisible();
  }finally{release();}
  await page.clock.resume();
  await expect(page.getByLabel('지도 준비 중',{exact:true})).toHaveCount(0,{timeout:15000});
  const now=await page.evaluate(()=>Date.now());
  await page.clock.pauseAt(new Date(now+1000));
  await home.click();
  await page.clock.runFor(1100);
  await expect(page.getByLabel('홈 준비 중',{exact:true})).toBeVisible();
  await page.clock.runFor(120);
  await expect(page.getByRole('button',{name:'지역 스탬프 보기',exact:true})).toBeVisible();
  await expect(page.getByLabel('홈 준비 중',{exact:true})).toHaveCount(0);
});
