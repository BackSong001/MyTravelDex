// R2 엔드포인트와 키는 서버 설정에서만 정한다. 클라이언트가 호스트를 지정하지 않는다.
export const isR2Path = (path: string) => /\/(original|thumbnail)\.r2\.(webp|jpg)$/.test(path) ||
  /^avatars\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.r2\.jpg$/.test(path);

export async function r2Request(path: string, method: string, init: RequestInit = {}, presign = false) {
  const account = Deno.env.get('R2_ACCOUNT_ID'), bucket = Deno.env.get('R2_BUCKET');
  const accessKeyId = Deno.env.get('R2_ACCESS_KEY_ID'),
    secretAccessKey = Deno.env.get('R2_SECRET_ACCESS_KEY');
  if (
    !account || !/^[0-9a-f]{32}$/.test(account) || !bucket || !/^[a-z0-9-]{3,63}$/.test(bucket) ||
    !accessKeyId || !secretAccessKey
  ) {
    throw new Error('R2 is not configured');
  }
  const { AwsClient } = await import('npm:aws4fetch@1.0.20');
  const client = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto', retries: 0 });
  const url = new URL(
    'https://' + account + '.r2.cloudflarestorage.com/' + bucket + '/' +
      path.split('/').map(encodeURIComponent).join('/'),
  );
  if (presign) url.searchParams.set('X-Amz-Expires', '300');
  return client.sign(url, { ...init, method, aws: { signQuery: presign } });
}

export async function r2Fetch(path: string, method: string, init: RequestInit = {}) {
  const request = await r2Request(path, method, init);
  return fetch(request, { signal: AbortSignal.timeout(40000) });
}
