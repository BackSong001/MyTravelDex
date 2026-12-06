import {test, expect} from '@playwright/test';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {TravelApi} from '../src/api';

const status = JSON.parse(execFileSync('node_modules/.bin/supabase', ['status', '--workdir', '/tmp/mytraveldex-sns-local', '-o', 'json'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}));
if (status.API_URL !== 'http://127.0.0.1:55321') throw new Error('Only isolated SNS Local is allowed');
const admin = new TravelApi(status.API_URL, status.SERVICE_ROLE_KEY);
admin.token = status.SERVICE_ROLE_KEY;

test('TC-TERMS-CONSENT-01 & TC-PHOTO-CHOOSER-01: unaccepted account must accept 4 required terms and PhotoTray uses unified icon controls', async ({page}) => {
  const email = `terms-${randomUUID()}@example.test`, password = randomUUID() + 'Aa1!';
  const user = await admin.request('/auth/v1/admin/users', 'POST', {email, password, email_confirm: true});
  try {
    // 기존 완료 계정이어도 약관 미동의(terms_version: null)면 필수 약관 동의를 요구한다.
    await admin.request('/rest/v1/profiles?id=eq.' + user.id, 'PATCH', {display_name: '기존여행자', profile_setup_complete: true});

    // 직접 PATCH로는 terms_version을 임의 수정할 수 없어야 한다.
    const client = new TravelApi(status.API_URL, status.ANON_KEY);
    await client.login(email, password);
    await expect(client.request('/rest/v1/profiles?id=eq.' + user.id, 'PATCH', {terms_version: '2026-12-06'})).rejects.toThrow();

    await page.route('**/auth/v1/**', r => new URL(r.request().url()).origin === status.API_URL ? r.continue() : r.abort());
    await page.goto('/');
    await page.getByLabel('이메일', {exact: true}).fill(email);
    await page.getByLabel('비밀번호', {exact: true}).fill(password);
    await page.getByRole('button', {name: '테스트 계정 로그인', exact: true}).click();

    const gate = page.getByTestId('terms-consent');
    await expect(gate).toBeVisible();
    const submit = gate.getByRole('button', {name: '동의하고 계속하기', exact: true});
    await expect(submit).toBeDisabled();

    // 항목 내용 보기 및 전체 동의 동작 확인
    await gate.getByRole('button', {name: /위치정보 이용약관 동의.*내용 보기/}).click();
    await expect(gate.getByText(/EXIF 좌표를 제외하고 대표 위치만 표시/)).toBeVisible();
    await gate.getByRole('checkbox', {name: '필수 약관 전체 동의', exact: true}).click();
    await expect(submit).toBeEnabled();
    await submit.click();

    await expect(gate).toHaveCount(0);
    await expect(page.getByRole('button', {name: '새 여행 기록', exact: true})).toBeVisible();

    const [profile] = await admin.request('/rest/v1/profiles?id=eq.' + user.id + '&select=terms_version,terms_accepted_at');
    expect(profile.terms_version).toBe('2026-12-06');
    expect(profile.terms_accepted_at).toBeTruthy();

    // 새로고침 시 다시 뜨지 않아야 한다.
    await page.reload();
    await expect(page.getByRole('button', {name: '새 여행 기록', exact: true})).toBeVisible();
    await expect(page.getByTestId('terms-consent')).toHaveCount(0);

    // TC-PHOTO-CHOOSER-01: PhotoTray에서 원본 파일/기기 사진이 사진 목록 하나로 통일되고 아이콘 버튼이 표시된다.
    await page.getByRole('button', {name: '새 여행 기록', exact: true}).click();
    await expect(page.getByRole('button', {name: '사진 찍기', exact: true})).toBeVisible();
    await expect(page.getByRole('button', {name: '사진 목록', exact: true})).toBeVisible();
    await page.getByRole('button', {name: '사진 선택하기', exact: true}).click();
    await expect(page.getByText('원본 파일', {exact: true})).toHaveCount(0);
    await expect(page.getByText('기기 사진', {exact: true})).toHaveCount(0);
    await expect(page.getByText('구글포토·갤러리·파일에서 사진 선택', {exact: true})).toBeVisible();
  } finally {
    await admin.request('/auth/v1/admin/users/' + user.id, 'DELETE');
  }
});
