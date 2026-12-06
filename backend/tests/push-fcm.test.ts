import {describe, expect, it} from 'vitest';
import {generateKeyPairSync} from 'node:crypto';
import {
  buildFcmMessage,
  handlePushDispatch,
  isInvalidFcmToken,
  signServiceAccountJwt,
  type PushJob,
} from '../supabase/functions/_shared/fcm';

const {privateKey} = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: {type: 'pkcs8', format: 'pem'},
  publicKeyEncoding: {type: 'spki', format: 'pem'},
});

const sa = {
  project_id: 'mytraveldex',
  client_email: 'fcm@mytraveldex.iam.gserviceaccount.com',
  private_key: privateKey,
};

const sampleJob: PushJob = {
  id: 'job-unique-1',
  recipient_id: 'user-1',
  kind: 'like',
  title: '새 좋아요',
  body: '여행자님이 좋아요를 눌렀어요.',
  data: {record_id: 'rec-1', path: '/record/rec-1'},
  tokens: [{token: 'fcm-token-valid-12345', platform: 'android'}],
};

describe('TC-PUSH-NOTIF-01: FCM HTTP v1 push dispatch', () => {
  it('builds stacking Android notification payloads with unique tag and no collapse_key', () => {
    const social = buildFcmMessage('tok-1', sampleJob);
    expect(social.message.android.notification.tag).toBe('job-unique-1');
    expect(social.message.android.notification.channel_id).toBe('social');
    expect(social.message.android).not.toHaveProperty('collapse_key');
    expect(social.message.data).toEqual({
      job_id: 'job-unique-1',
      kind: 'like',
      record_id: 'rec-1',
      path: '/record/rec-1',
    });

    const event = buildFcmMessage('tok-1', {...sampleJob, id: 'job-2', kind: 'benefit_event'});
    expect(event.message.android.notification.channel_id).toBe('events');
    expect(event.message.android.notification.tag).toBe('job-2');
  });

  it('detects invalid/unregistered FCM tokens accurately', () => {
    expect(isInvalidFcmToken(404, {})).toBe(true);
    expect(isInvalidFcmToken(400, {error: {details: [{errorCode: 'UNREGISTERED'}]}})).toBe(true);
    expect(isInvalidFcmToken(400, {error: {message: 'The registration token is not a valid FCM registration token'}})).toBe(true);
    expect(isInvalidFcmToken(500, {})).toBe(false);
    expect(isInvalidFcmToken(429, {})).toBe(false);
  });

  it('signs a valid 3-part RS256 JWT for Google OAuth2', async () => {
    const jwt = await signServiceAccountJwt(sa, 1700000000);
    const parts = jwt.split('.');
    expect(parts).toHaveLength(3);
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    expect(header).toEqual({alg: 'RS256', typ: 'JWT'});
    expect(payload.iss).toBe(sa.client_email);
    expect(payload.scope).toContain('firebase.messaging');
  });

  it('enforces auth, drains jobs, prunes dead tokens and enqueues benefit_event', async () => {
    const envMap: Record<string, string | undefined> = {
      SUPABASE_URL: 'http://local.test',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      PUSH_DISPATCH_SECRET: 'dispatch-secret',
      FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(sa),
    };
    const env = (k: string) => envMap[k];

    const finished: unknown[] = [];
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com')) {
        return Response.json({access_token: 'google-access-token', expires_in: 3600});
      }
      if (url.endsWith('/rpc/push_enqueue_event')) {
        return Response.json(2);
      }
      if (url.endsWith('/rpc/push_claim_jobs')) {
        return Response.json([
          {
            ...sampleJob,
            tokens: [
              {token: 'tok-ok-1234567890', platform: 'android'},
              {token: 'tok-dead-12345678', platform: 'android'},
            ],
          },
        ]);
      }
      if (url.includes('fcm.googleapis.com')) {
        const sent = JSON.parse(String(init?.body));
        if (sent.message.token === 'tok-dead-12345678') {
          return new Response(JSON.stringify({error: {details: [{errorCode: 'UNREGISTERED'}]}}), {status: 404});
        }
        return Response.json({name: 'projects/mytraveldex/messages/1'});
      }
      if (url.endsWith('/rpc/push_finish_job')) {
        finished.push(JSON.parse(String(init?.body)));
        return new Response(null, {status: 204});
      }
      return new Response(null, {status: 404});
    }) as typeof fetch;

    const unauth = await handlePushDispatch(new Request('http://fn', {method: 'POST', body: '{}'}), env, fetcher);
    expect(unauth.status).toBe(401);

    const bad = await handlePushDispatch(
      new Request('http://fn', {method: 'POST', headers: {Authorization: 'Bearer dispatch-secret'}, body: JSON.stringify({mode: 'benefit_event'})}),
      env,
      fetcher,
    );
    expect(bad.status).toBe(400);

    const ok = await handlePushDispatch(
      new Request('http://fn', {
        method: 'POST',
        headers: {Authorization: 'Bearer dispatch-secret'},
        body: JSON.stringify({mode: 'benefit_event', campaign_id: 'camp-1', title: '새 이벤트', body: '부산 사상구'}),
      }),
      env,
      fetcher,
    );
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({enqueued: 2, claimed: 1, sent: 1, failed: 0});
    expect(finished).toEqual([
      {p_job_id: 'job-unique-1', p_status: 'sent', p_error: null, p_invalid_tokens: ['tok-dead-12345678']},
    ]);
  });
});
