import { reply } from './http.ts';
import { r2Fetch } from './r2.ts';

export function photoStorageFull() {
  return reply({
    code: 'PHOTO_STORAGE_FULL',
    error: 'Photo storage full',
    message: '사진 저장 공간(9GB)이 부족해 새 사진을 올릴 수 없어요.',
  }, 507);
}

export async function photoDigest(bytes: Uint8Array<ArrayBuffer>) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function writeR2Photo(path: string, bytes: Uint8Array<ArrayBuffer>, mime: string, digest: string) {
  const stored = await r2Fetch(path, 'PUT', {
    body: bytes,
    headers: { 'If-None-Match': '*', 'Content-Type': mime, 'x-amz-meta-sha256': digest },
  });
  if (stored.status === 412) {
    const head = await r2Fetch(path, 'HEAD');
    if (!head.ok || head.headers.get('x-amz-meta-sha256') !== digest ||
        Number(head.headers.get('content-length')) !== bytes.byteLength) {
      return reply({ error: 'Stored file conflict' }, 409);
    }
  } else if (!stored.ok) {
    return reply({ error: 'Upload unavailable' }, 503);
  }
}
