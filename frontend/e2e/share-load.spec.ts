// 두 저장 경로를 같은 격리 DB·서명 함수·JPEG로 측정한다. 자격증명과 서명 URL은 출력하지 않는다.
import {test, expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {randomUUID, createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {TravelApi} from '../src/api';

const count = 50;
const s3 = 'http://127.0.0.1:55881';
const r2Host = '0'.repeat(32) + '.r2.cloudflarestorage.com';
const bucket = 'feedback-test';
const jpg = readFileSync('frontend/e2e/fixtures/social-thumbnail.jpg');
const hash = createHash('sha256').update(jpg).digest('hex');
const pct95 = (values: number[]) =>
  Math.round([...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1]);
const fixtureIO = `import boto3, os, sys
s=boto3.client("s3",endpoint_url=sys.argv[1],region_name="auto",aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"],aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"])
for key in sys.argv[4:]:
 if sys.argv[3]=="put": s.put_object(Bucket=sys.argv[2],Key=key,Body=sys.stdin.buffer.read(),ContentType="image/jpeg")
 else: s.delete_object(Bucket=sys.argv[2],Key=key)`;

function readSigned(address: string): Promise<Buffer> {
  const url = new URL(address);
  if (url.origin === 'http://127.0.0.1:55321')
    return fetch(url).then(async (r) => {
      if (!r.ok) throw Error('Legacy download ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    });
  if (url.hostname !== r2Host || url.searchParams.get('X-Amz-Expires') !== '300')
    throw Error('Unexpected signing destination or lifetime');
  // 공급자 호스트/서명은 유지하고 시험 버킷의 실제 S3 포트로만 연결한다.
  return new Promise((resolve, reject) => {
    http
      .get(s3 + url.pathname + url.search, {headers: {host: r2Host}}, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (b) => chunks.push(b));
        res.on('error', reject);
        res.on('end', () =>
          res.statusCode === 200
            ? resolve(Buffer.concat(chunks))
            : reject(Error('S3 download ' + res.statusCode)),
        );
      })
      .on('error', reject);
  });
}

test('public share cold and repeat reads with 50 guests on both storage providers', async ({
  browser,
  baseURL,
}) => {
  test.skip(process.env.SHARE_LOAD_LOCAL !== '1', '격리 S3와 테스트 키가 필요한 명시적 부하 시험');
  test.setTimeout(300000);
  const cfg = JSON.parse(
    execFileSync(
      'node_modules/.bin/supabase',
      ['status', '--workdir', '/tmp/mytraveldex-sns-local', '-o', 'json'],
      {stdio: ['ignore', 'pipe', 'pipe']},
    ).toString(),
  );
  if (
    cfg.API_URL !== 'http://127.0.0.1:55321' ||
    !['localhost', '127.0.0.1'].includes(new URL(baseURL!).hostname) ||
    process.env.R2_ACCOUNT_ID !== '0'.repeat(32) ||
    process.env.R2_BUCKET !== bucket
  )
    throw Error('Use isolated test credentials and local web only');
  const admin = new TravelApi(cfg.API_URL, cfg.SERVICE_ROLE_KEY);
  admin.token = cfg.SERVICE_ROLE_KEY;
  const guest = () => new TravelApi(cfg.API_URL, cfg.ANON_KEY);
  const actors: string[] = [],
    records: string[] = [],
    s3Paths: string[] = [],
    legacyPaths: string[] = [];
  const stored = (await admin.request('/rest/v1/travel_media_settings?select=r2_enabled'))[0].r2_enabled;
  const mode = (enabled: boolean) =>
    admin.request('/rest/v1/travel_media_settings?singleton=eq.true', 'PATCH', {r2_enabled: enabled});
  const io = (action: string, paths: string[]) =>
    execFileSync(process.env.SHARE_S3_PYTHON || 'python3', ['-c', fixtureIO, s3, bucket, action, ...paths], {
      input: action === 'put' ? jpg : undefined,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  const actor = async () => {
    const email = randomUUID() + '@example.test',
      password = randomUUID() + 'Ab!';
    const {id} = await admin.request('/auth/v1/admin/users', 'POST', {email, password, email_confirm: true});
    actors.push(id);
    const api = new TravelApi(cfg.API_URL, cfg.ANON_KEY, id);
    await api.login(email, password);
    return api;
  };
  const report: Array<{
      provider: string;
      round: string;
      errors: number;
      lookupAndSignP95: number;
      imageP95: number;
    }> = [],
    screens: object[] = [];
  const idsByTrip = new Map<string, string[]>();
  let owner: TravelApi | undefined;
  try {
    owner = await actor();
    const other = await actor();
    const place = (
      await owner.request('/rest/v1/locations', 'POST', {
        owner_id: owner.viewerId,
        latitude: 35,
        longitude: 127,
        source: 'manual',
        place_name: '공유 시험 여행',
      })
    )[0];
    for (const provider of ['supabase', 'r2']) {
      await mode(provider === 'r2');
      const record = (
        await owner.request('/rest/v1/travel_records', 'POST', {
          owner_id: owner.viewerId,
          location_id: place.id,
          start_date: '2026-11-01',
          end_date: '2026-11-01',
          title: '공유 시험 여행',
        })
      )[0].id;
      records.push(record);
      const ids: string[] = [];
      idsByTrip.set(record, ids);
      for (let i = 0; i < 3; i++) {
        const photo = randomUUID(),
          paths: string[] = [];
        ids.push(photo);
        for (const file of ['original', 'thumbnail']) {
          const filename = file + (provider === 'r2' ? '.r2.jpg' : '.jpg');
          if (provider === 'r2') {
            const path = await admin.rpc('travel_r2_reserve', {
              actor: owner.viewerId,
              record_key: record,
              photo_key: photo,
              filename,
              byte_size: jpg.length,
              digest_hex: hash,
            });
            s3Paths.push(path);
            io('put', [path]);
            expect(await admin.rpc('travel_r2_verify', {object_key: path, digest_hex: hash})).toBe(true);
            paths.push(path);
          } else {
            const path = [owner.viewerId, record, photo, filename].join('/');
            legacyPaths.push(path);
            await owner.request('/storage/v1/object/travel-photos/' + path, 'POST', jpg, 'image/jpeg');
            paths.push(path);
          }
        }
        await owner.request('/rest/v1/photos', 'POST', {
          id: photo,
          travel_record_id: record,
          owner_id: owner.viewerId,
          display_order: i,
          original_path: paths[0],
          thumbnail_path: paths[1],
          width: 512,
          height: 341,
          file_size_bytes: jpg.length,
          mime_type: 'image/jpeg',
        });
      }
      await owner.rpc('finalize_travel_record', {record_id: record});
      await owner.request('/rest/v1/travel_records?id=eq.' + record, 'PATCH', {visibility: 'public'});
      for (const round of ['first', 'repeat']) {
        const times: number[] = [],
          full: number[] = [],
          errors = new Map<string, number>();
        await Promise.all(
          Array.from({length: count}, async () => {
            try {
              const api = guest(),
                started = performance.now();
              const rows = await api.request(
                '/rest/v1/travel_records?id=eq.' + record + '&select=*,locations(*)',
              );
              if (rows.length !== 1) throw Error('Missing record');
              const photos = await api.request(
                '/rest/v1/public_photos?travel_record_id=eq.' + record + '&order=display_order.asc',
              );
              if (photos.length !== 3) throw Error('Missing photos');
              const urls = await Promise.all(photos.map((p: {id: string}) => api.photoUrl(p.id)));
              times.push(performance.now() - started);
              const image = await readSigned(urls[0]);
              if (!image.equals(jpg)) throw Error('Photo bytes differ');
              full.push(performance.now() - started);
            } catch (e) {
              const reason = e instanceof Error ? e.message.slice(0, 65) : 'Read failed';
              errors.set(reason, 1 + (errors.get(reason) || 0));
            }
          }),
        );
        const line = {
          provider,
          round,
          errors: count - full.length,
          lookupAndSignP95: pct95(times),
          imageP95: pct95(full),
        };
        report.push(line);
        console.log(JSON.stringify({...line, reasons: Object.fromEntries(errors)}));
      }
      const ctx = await browser.newContext({
        viewport: {width: 390, height: 844},
        deviceScaleFactor: 1,
        serviceWorkers: 'block',
        reducedMotion: 'reduce',
      });
      const proxy = http.createServer(async (req, res) => {
        try {
          const body = await readSigned('https://' + r2Host + req.url);
          res.writeHead(200, {
            'Content-Type': 'image/jpeg',
            'Content-Length': body.length,
            'Access-Control-Allow-Origin': '*',
          });
          res.end(body);
        } catch {
          res.writeHead(404);
          res.end();
        }
      });
      await new Promise<void>((resolve) => proxy.listen(0, '127.0.0.1', resolve));
      try {
        const page = await ctx.newPage();
        let immutable = false;
        page.on('response', (res) => {
          if (/\/_expo\/static\/js\/web\/entry-[a-f0-9]+\.js$/.test(new URL(res.url()).pathname))
            immutable = !!res.headers()['cache-control']?.includes('immutable');
        });
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Network.enable');
        // 자격증명이 없는 게스트 컨텍스트다. S3 호스트만 연결해 실제 브라우저 캐시는 그대로 측정한다.
        if (provider === 'r2') {
          await cdp.send('Fetch.enable', {patterns: [{urlPattern: 'https://' + r2Host + '/*'}]});
          cdp.on('Fetch.requestPaused', async (event) => {
            const url = new URL(event.request.url);
            await cdp.send('Fetch.fulfillRequest', {
              requestId: event.requestId,
              responseCode: 302,
              responseHeaders: [
                {
                  name: 'Location',
                  value:
                    'http://127.0.0.1:' + (proxy.address() as AddressInfo).port + url.pathname + url.search,
                },
                {name: 'Access-Control-Allow-Origin', value: '*'},
              ],
            });
          });
        }
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: 85,
          downloadThroughput: 9e6 / 8,
          uploadThroughput: 2e6 / 8,
        });
        for (const round of ['first', 'repeat']) {
          await page.goto(baseURL + '/record/' + record, {waitUntil: 'commit'});
          const image = await page.waitForFunction(
            (ids) =>
              Array.from(document.images).find((img) => {
                const rect = img.getBoundingClientRect();
                return (
                  ids.some((id) => img.src.includes(id)) &&
                  img.complete &&
                  img.naturalWidth > 0 &&
                  rect.bottom > 0 &&
                  rect.top < innerHeight
                );
              }),
            ids,
            {timeout: 65000, polling: 'raf'},
          );
          const firstDecodedMs = await image.evaluate(async (img) => {
            await img!.decode();
            await new Promise(requestAnimationFrame);
            return Math.round(performance.now());
          });
          const startup = await page.evaluate(() => {
            const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
            const res = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
            const entry = res.find((r) => /\/entry-[a-f0-9]+\.js/.test(r.name));
            return {
              entryTransfer: entry?.transferSize,
              entryEndMs: Math.round(entry?.responseEnd ?? 0),
              domInteractiveMs: Math.round(n.domInteractive),
            };
          });
          expect(firstDecodedMs).toBeGreaterThan(0);
          if (round === 'repeat' && immutable) expect(startup.entryTransfer).toBe(0);
          screens.push({provider, round, firstDecodedMs, ...startup});
        }
      } finally {
        await ctx.close();
        proxy.close();
      }
    }
    await owner.rpc('social_set_block', {target_id: other.viewerId, enabled: true});
    for (const record of records) {
      expect(await other.request('/rest/v1/travel_records?id=eq.' + record)).toEqual([]);
      const [photo] = idsByTrip.get(record)!;
      await expect(other.photoUrl(photo)).rejects.toThrow();
      await owner.request('/rest/v1/travel_records?id=eq.' + record, 'PATCH', {visibility: 'private'});
      expect(await guest().request('/rest/v1/travel_records?id=eq.' + record)).toEqual([]);
      await expect(guest().photoUrl(photo)).rejects.toThrow();
    }
    console.log(JSON.stringify({screens}));
    for (const line of report) {
      expect.soft(line.errors, line.provider + ' ' + line.round).toBe(0);
      expect.soft(line.lookupAndSignP95, line.provider + ' ' + line.round).toBeLessThanOrEqual(1000);
    }
  } finally {
    await mode(stored);
    if (owner) for (const id of records) await owner.rpc('delete_travel_record', {record_id: id});
    if (legacyPaths.length)
      await admin.request('/storage/v1/object/travel-photos', 'DELETE', {prefixes: legacyPaths});
    if (s3Paths.length) io('delete', s3Paths);
    for (const path of [...s3Paths, ...legacyPaths])
      await admin.request(
        '/rest/v1/storage_cleanup_jobs?object_path=eq.' + encodeURIComponent(path),
        'DELETE',
      );
    for (const id of actors) {
      await admin.request('/rest/v1/locations?owner_id=eq.' + id, 'DELETE');
      await admin.request('/auth/v1/admin/users/' + id, 'DELETE');
    }
  }
});
