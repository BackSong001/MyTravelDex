import {corsHeaders} from './http.ts';

// FR-PUSH-NOTIF-01: Deno 내장 Web Crypto로 FCM HTTP v1 OAuth2 토큰 발급 및 중첩 알림 발송.
export type ServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
};

export type PushJob = {
  id: string;
  recipient_id: string;
  kind: 'like' | 'comment' | 'reply' | 'follow' | 'friend_post' | 'benefit_event';
  title: string;
  body: string;
  data?: Record<string, unknown>;
  tokens: {token: string; platform: string}[];
};

type Fetch = typeof fetch;

const encoder = new TextEncoder();
const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlJson = (value: unknown) => b64url(encoder.encode(JSON.stringify(value)));

export function parseServiceAccount(raw: string | undefined): ServiceAccount {
  if (!raw?.trim()) throw new Error('FCM_CONFIGURATION');
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new Error('FCM_CONFIGURATION'); }
  const sa = parsed as Partial<ServiceAccount>;
  if (!sa?.project_id?.trim() || !sa?.client_email?.trim() || !sa?.private_key?.includes('PRIVATE KEY')) {
    throw new Error('FCM_CONFIGURATION');
  }
  return {
    project_id: sa.project_id.trim(),
    client_email: sa.client_email.trim(),
    private_key: sa.private_key,
    token_uri: sa.token_uri?.trim() || 'https://oauth2.googleapis.com/token',
  };
}

function pemToDer(pem: string): ArrayBuffer {
  const body = pem.replace(/-----BEGIN [^-]+-----/g, '').replace(/-----END [^-]+-----/g, '').replace(/\s+/g, '');
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export async function signServiceAccountJwt(sa: ServiceAccount, nowSec = Math.floor(Date.now() / 1000)): Promise<string> {
  const header = b64urlJson({alg: 'RS256', typ: 'JWT'});
  const claim = b64urlJson({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
    iat: nowSec,
    exp: nowSec + 3600,
  });
  const input = `${header}.${claim}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(sa.private_key),
    {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'},
    false,
    ['sign'],
  );
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(input)));
  return `${input}.${b64url(sig)}`;
}

let cachedToken: {projectId: string; token: string; expiresAt: number} | null = null;

export async function getFcmAccessToken(sa: ServiceAccount, fetcher: Fetch = fetch, nowMs = Date.now()): Promise<string> {
  if (cachedToken && cachedToken.projectId === sa.project_id && cachedToken.expiresAt > nowMs + 60_000) {
    return cachedToken.token;
  }
  const assertion = await signServiceAccountJwt(sa, Math.floor(nowMs / 1000));
  const response = await fetcher(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('FCM_OAUTH_HTTP_' + response.status);
  }
  const data = await response.json() as {access_token?: string; expires_in?: number};
  if (!data.access_token) throw new Error('FCM_OAUTH_INVALID');
  cachedToken = {
    projectId: sa.project_id,
    token: data.access_token,
    expiresAt: nowMs + Math.min(3000, Math.max(300, Number(data.expires_in) || 3000)) * 1000,
  };
  return data.access_token;
}

export function buildFcmMessage(token: string, job: PushJob) {
  const stringData: Record<string, string> = {job_id: job.id, kind: job.kind};
  for (const [k, v] of Object.entries(job.data ?? {})) {
    if (v !== null && v !== undefined) stringData[k] = String(v);
  }
  return {
    message: {
      token,
      notification: {title: job.title, body: job.body},
      data: stringData,
      // 고유 tag를 부여하고 collapse_key를 쓰지 않아 Android 알림창에 중첩되어 쌓인다.
      android: {
        priority: 'HIGH',
        notification: {
          channel_id: job.kind === 'benefit_event' ? 'events' : 'social',
          tag: job.id,
          sound: 'default',
        },
      },
    },
  };
}

export function isInvalidFcmToken(status: number, body: unknown): boolean {
  if (status === 404) return true;
  if (status !== 400 || !body || typeof body !== 'object') return false;
  const err = (body as {error?: {message?: string; details?: {errorCode?: string}[]}}).error;
  const codes = (err?.details ?? []).map(d => d.errorCode);
  return codes.includes('UNREGISTERED') || /not a valid fcm registration token/i.test(err?.message ?? '');
}

export async function sendFcmNotification(
  sa: ServiceAccount,
  accessToken: string,
  token: string,
  job: PushJob,
  fetcher: Fetch = fetch,
): Promise<{ok: true} | {ok: false; invalidToken: boolean; error: string}> {
  const url = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`;
  const response = await fetcher(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildFcmMessage(token, job)),
    signal: AbortSignal.timeout(8000),
  });
  if (response.ok) return {ok: true};
  const body = await response.json().catch(() => null);
  return {
    ok: false,
    invalidToken: isInvalidFcmToken(response.status, body),
    error: `FCM_HTTP_${response.status}`,
  };
}

const headers = {...corsHeaders, 'Cache-Control': 'no-store'};
const send = (body: unknown, status = 200) => Response.json(body, {status, headers});

function authorized(bearer: string | null, env: (name: string) => string | undefined): boolean {
  if (!bearer?.startsWith('Bearer ')) return false;
  const token = bearer.slice(7).trim();
  if (!token) return false;
  const allowed = [env('PUSH_DISPATCH_SECRET'), env('SUPABASE_SERVICE_ROLE_KEY')].filter(Boolean);
  return allowed.includes(token);
}

async function rpc(env: (name: string) => string | undefined, name: string, args: Record<string, unknown>, fetcher: Fetch) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')!;
  const response = await fetcher(`${env('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json'},
    body: JSON.stringify(args),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`RPC_${name}_HTTP_${response.status}`);
  }
  return response.status === 204 ? null : response.json().catch(() => null);
}

export async function handlePushDispatch(
  request: Request,
  env: (name: string) => string | undefined,
  fetcher: Fetch = fetch,
) {
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers});
  if (request.method !== 'POST') return send({error: 'Method not allowed'}, 405);
  if (!authorized(request.headers.get('Authorization'), env)) return send({error: 'UNAUTHENTICATED'}, 401);

  let body: Record<string, unknown> = {};
  try {
    const text = await request.text();
    body = text.trim() ? JSON.parse(text) : {};
  } catch {
    return send({error: 'VALIDATION_ERROR'}, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return send({error: 'VALIDATION_ERROR'}, 400);

  try {
    const mode = typeof body.mode === 'string' ? body.mode : 'drain';
    if (mode === 'configure_webhook') {
      const dispatchUrl = `${env('SUPABASE_URL')}/functions/v1/push-dispatch`;
      const dispatchSecret = env('PUSH_DISPATCH_SECRET') || '';
      if (!dispatchSecret) return send({error: 'MISSING_DISPATCH_SECRET'}, 500);
      await rpc(env, 'push_set_dispatch_config', {p_url: dispatchUrl, p_secret: dispatchSecret}, fetcher);
      return send({ok: true, configured: true});
    }
    let enqueued = 0;
    if (mode === 'benefit_event') {
      const campaign_id = typeof body.campaign_id === 'string' ? body.campaign_id.trim() : '';
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const msg = typeof body.body === 'string' ? body.body.trim() : '';
      const region_name = typeof body.region_name === 'string' ? body.region_name.trim() : null;
      if (!campaign_id || !title || !msg) return send({error: 'VALIDATION_ERROR'}, 400);
      enqueued = Number(await rpc(env, 'push_enqueue_event', {
        p_campaign_id: campaign_id, p_title: title, p_body: msg, p_region_name: region_name,
      }, fetcher)) || 0;
    } else if (mode !== 'drain') {
      return send({error: 'VALIDATION_ERROR'}, 400);
    }

    const sa = parseServiceAccount(env('FIREBASE_SERVICE_ACCOUNT_JSON'));
    const jobs = (await rpc(env, 'push_claim_jobs', {p_limit: 50}, fetcher)) as PushJob[] | null;
    if (!Array.isArray(jobs) || !jobs.length) return send({enqueued, claimed: 0, sent: 0, failed: 0});

    const accessToken = await getFcmAccessToken(sa, fetcher);
    let sent = 0, failed = 0;

    for (const job of jobs) {
      const tokens = Array.isArray(job.tokens) ? job.tokens.filter(t => t?.token) : [];
      if (!tokens.length) {
        await rpc(env, 'push_finish_job', {p_job_id: job.id, p_status: 'sent', p_error: null, p_invalid_tokens: []}, fetcher);
        continue;
      }
      const invalidTokens: string[] = [];
      let delivered = 0;
      let lastError: string | null = null;
      for (const target of tokens) {
        const result = await sendFcmNotification(sa, accessToken, target.token, job, fetcher);
        if (result.ok) delivered++;
        else {
          lastError = result.error;
          if (result.invalidToken) invalidTokens.push(target.token);
        }
      }
      const status = delivered > 0 || invalidTokens.length === tokens.length ? 'sent' : 'pending';
      if (delivered > 0) sent++;
      else if (status !== 'sent') failed++;
      await rpc(env, 'push_finish_job', {
        p_job_id: job.id, p_status: status, p_error: delivered > 0 ? null : lastError, p_invalid_tokens: invalidTokens,
      }, fetcher);
    }

    return send({enqueued, claimed: jobs.length, sent, failed});
  } catch (e) {
    const code = e instanceof Error ? e.message : 'EXTERNAL_SERVICE_ERROR';
    return send({error: 'EXTERNAL_SERVICE_ERROR', reason: code}, code === 'FCM_CONFIGURATION' ? 503 : 502);
  }
}
