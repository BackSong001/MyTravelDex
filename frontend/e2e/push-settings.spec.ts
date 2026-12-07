import {test, expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {TravelApi} from '../src/api';

const status = JSON.parse(execFileSync('node_modules/.bin/supabase', ['status', '--workdir', '/tmp/mytraveldex-sns-local', '-o', 'json'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}));
if (status.API_URL !== 'http://127.0.0.1:55321') throw new Error('Only isolated SNS Local is allowed');
const admin = new TravelApi(status.API_URL, status.SERVICE_ROLE_KEY);
admin.token = status.SERVICE_ROLE_KEY;

async function makeUser(name: string) {
  const email = `push-${randomUUID()}@example.test`, password = randomUUID() + 'Aa1!';
  const user = await admin.request('/auth/v1/admin/users', 'POST', {email, password, email_confirm: true});
  await admin.request('/rest/v1/profiles?id=eq.' + user.id, 'PATCH', {
    display_name: name, profile_setup_complete: true, terms_version: '2026-12-06', terms_accepted_at: new Date().toISOString(),
  });
  const api = new TravelApi(status.API_URL, status.ANON_KEY);
  await api.login(email, password);
  return {id: user.id, email, password, api};
}

test('TC-PUSH-NOTIF-01: push preferences persist via UI and DB triggers enqueue/filter stacking jobs', async ({page}) => {
  page.setDefaultTimeout(15000);
  const author = await makeUser('작성자');
  const follower = await makeUser('팔로워');
  const records: string[] = [];
  const locations: string[] = [];
  const files: string[] = [];
  try {
    // 1) 토큰 등록 & 팔로우 관계 생성
    await follower.api.rpc('upsert_push_token', {p_token: 'fcm-follower-token-123456', p_platform: 'android'});
    await author.api.rpc('upsert_push_token', {p_token: 'fcm-author-token-123456', p_platform: 'android'});
    await follower.api.rpc('social_set_follow', {target_id: author.id, enabled: true});

    // 2) 친구의 새 공개 기록 완료 -> 팔로워에게 friend_post 잡 적재 확인
    const loc = (await author.api.request('/rest/v1/locations', 'POST', {owner_id: author.id, latitude: 35.15, longitude: 128.98, place_name: '부산 사상', source: 'manual'}))[0];
    locations.push(loc.id);
    const rec = (await author.api.request('/rest/v1/travel_records', 'POST', {
      owner_id: author.id, title: '사상 야경', content: '좋았어요', location_id: loc.id,
      start_date: '2026-12-01', end_date: '2026-12-02', visibility: 'public',
    }))[0];
    records.push(rec.id);
    const pid = randomUUID(), root = `${author.id}/${rec.id}/${pid}`, bytes = readFileSync('frontend/e2e/fixtures/social-thumbnail.jpg');
    for (const f of ['original.jpg', 'thumbnail.jpg']) {
      files.push(root + '/' + f);
      await author.api.request('/storage/v1/object/travel-photos/' + root + '/' + f, 'POST', bytes, 'image/jpeg');
    }
    await author.api.request('/rest/v1/photos', 'POST', {
      id: pid, owner_id: author.id, travel_record_id: rec.id,
      original_path: root + '/original.jpg', thumbnail_path: root + '/thumbnail.jpg',
      display_order: 0, width: 10, height: 10, mime_type: 'image/jpeg', file_size_bytes: bytes.length,
    });
    await author.api.rpc('finalize_travel_record', {record_id: rec.id});

    // 좋아요 -> 작성자에게 like 잡 적재
    await follower.api.rpc('social_set_reaction', {record_id: rec.id, kind: 'like', enabled: true});
    // 신규 이벤트 지역 추가 -> events=true 사용자에게 적재
    const eventCount = await admin.rpc('push_enqueue_event', {
      p_campaign_id: 'event-' + randomUUID(), p_title: '새 지역 혜택', p_body: '강원 정선군 여행 지원', p_region_name: '강원 정선군',
    });
    expect(eventCount).toBeGreaterThanOrEqual(2);

    const claimed = await admin.rpc('push_claim_jobs', {p_limit: 50});
    const kindsForAuthor = claimed.filter((j: any) => j.recipient_id === author.id).map((j: any) => j.kind);
    const kindsForFollower = claimed.filter((j: any) => j.recipient_id === follower.id).map((j: any) => j.kind);
    expect(kindsForAuthor).toEqual(expect.arrayContaining(['follow', 'like', 'benefit_event']));
    expect(kindsForFollower).toEqual(expect.arrayContaining(['friend_post', 'benefit_event']));
    for (const job of claimed) {
      await admin.rpc('push_finish_job', {p_job_id: job.id, p_status: 'sent', p_error: null, p_invalid_tokens: []});
    }

    // 3) 웹 설정 화면에서 알림 설정 ON/OFF 저장 및 새로고침 유지 확인
    await page.route('**/auth/v1/**', r => new URL(r.request().url()).origin === status.API_URL ? r.continue() : r.abort());
    await page.goto('/');
    await page.getByLabel('이메일', {exact: true}).fill(author.email);
    await page.getByLabel('비밀번호', {exact: true}).fill(author.password);
    await page.getByRole('button', {name: '테스트 계정 로그인', exact: true}).click();
    await expect(page.getByRole('button', {name: '새 여행 기록', exact: true})).toBeVisible();

    await page.getByRole('button', {name: '설정', exact: true}).click();
    await page.getByRole('button', {name: '알림 설정', exact: true}).click();
    const panel = page.getByTestId('notification-settings');
    await expect(panel).toBeVisible();

    const likesSwitch = panel.getByRole('switch', {name: '좋아요 알림', exact: true});
    const eventsSwitch = panel.getByRole('switch', {name: '지역 혜택·이벤트 알림', exact: true});
    await expect(likesSwitch).toBeChecked();
    await expect(eventsSwitch).toBeChecked();

    await likesSwitch.click();
    await expect(likesSwitch).not.toBeChecked();
    await eventsSwitch.click();
    await expect(eventsSwitch).not.toBeChecked();

    // 새로고침 후 DB에서 설정이 유지되는지 확인 (/settings 경로로 전체 메뉴가 자동 복원된다)
    await page.reload();
    await page.getByRole('button', {name: '알림 설정', exact: true}).click();
    await expect(page.getByRole('switch', {name: '좋아요 알림', exact: true})).not.toBeChecked();
    await expect(page.getByRole('switch', {name: '지역 혜택·이벤트 알림', exact: true})).not.toBeChecked();

    // 4) 좋아요 알림을 끈 상태에서 다시 좋아요 시 새 잡이 적재되지 않아야 한다.
    await follower.api.rpc('social_set_reaction', {record_id: rec.id, kind: 'like', enabled: false});
    await follower.api.rpc('social_set_reaction', {record_id: rec.id, kind: 'like', enabled: true});
    const afterOff = await admin.rpc('push_claim_jobs', {p_limit: 50});
    expect(afterOff.filter((j: any) => j.recipient_id === author.id && j.kind === 'like')).toEqual([]);
  } finally {
    for (const id of records) await admin.request('/rest/v1/travel_records?id=eq.' + id, 'DELETE');
    if (files.length) await admin.request('/storage/v1/object/travel-photos', 'DELETE', {prefixes: files});
    for (const id of locations) await admin.request('/rest/v1/locations?id=eq.' + id, 'DELETE');
    await admin.request('/auth/v1/admin/users/' + author.id, 'DELETE');
    await admin.request('/auth/v1/admin/users/' + follower.id, 'DELETE');
  }
});
