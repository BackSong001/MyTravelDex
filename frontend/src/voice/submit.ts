import {ApiError, type TravelApi} from '../api';
import {matchingTripPhoto, registerTripPhoto} from '../tripPhotoUpload';
import type {VoiceDraft} from './types';

function sessionGuard(active: () => boolean) {
  return async <T>(_stage: string, fn: () => Promise<T>): Promise<T> => {
    if (!active()) throw Error('Session changed');
    const value = await fn();
    if (!active()) throw Error('Session changed');
    return value;
  };
}

async function preparePhoto(api: TravelApi, owner: string, draft: VoiceDraft, guard: ReturnType<typeof sessionGuard>, beforeUpload: () => Promise<void>) {
  const {recordId, day, photo, place} = draft;
  if (!place) throw Error('대표 장소를 확인해 주세요.');
  const get = (path: string) => guard('read', () => api.request(path));
  const [trip] = await get('/rest/v1/travel_records?id=eq.' + recordId + '&select=id,status,owner_id,visibility');
  if (trip?.status === 'complete' && draft.transcript && draft.uploadStarted) return 'complete';
  if (!trip && draft.registered) throw Error('저장한 초안을 확인해 주세요.');
  if (trip && (trip.owner_id !== owner || trip.status !== 'draft' || trip.visibility !== 'private'))
    throw Error('비공개 초안만 음성으로 완성할 수 있어요.');
  if (!draft.uploadStarted) await guard('checkpoint', beforeUpload);
  if (!trip) {
    // 같은 UUID를 재사용해 응답 유실 후 장소·여행·사진이 중복되지 않게 한다.
    const post = async (table: string, values: object) => {
      try {
        await guard('create', () =>
          api.request('/rest/v1/' + table, 'POST', {id: recordId, owner_id: owner, ...values}),
        );
      } catch (e) {
        if (!(e instanceof ApiError) || e.serverCode !== '23505') throw e;
      }
    };
    await post('locations', place);
    await post('travel_records', {
      location_id: recordId,
      start_date: day,
      end_date: day,
      visibility: 'private',
    });
  }
  const linked = (
    await get(
      '/rest/v1/photos?id=eq.' +
        photo.id +
        '&select=id,travel_record_id,owner_id,original_path,thumbnail_path',
    )
  )[0];
  if (linked && !matchingTripPhoto(linked, owner, recordId, photo.id)) throw Error('Photo conflict');
  if (!linked && draft.registered) throw Error('저장한 사진을 확인해 주세요.');
  if (!linked) await registerTripPhoto(api, guard, owner, recordId, photo, 0);
}

export async function prepareVoiceDraft(api: TravelApi, owner: string, draft: VoiceDraft, active: () => boolean, beforeUpload: () => Promise<void>) {
  const guard = sessionGuard(active);
  if (await preparePhoto(api, owner, draft, guard, beforeUpload) === 'complete') return null;
  if (draft.registered) {
    if (!draft.draftVersion) throw Error('수정한 초안을 확인해 주세요.');
    return draft.draftVersion;
  }
  const [saved] = await guard('version', () => api.request('/rest/v1/travel_records?id=eq.' + draft.recordId +
    '&select=title,content,start_date,end_date,location_id,updated_at'));
  if (!saved || saved.title || saved.content || saved.location_id !== draft.recordId ||
      saved.start_date !== draft.day || saved.end_date !== draft.day) throw Error('수정한 초안을 확인해 주세요.');
  return saved.updated_at as string;
}

export async function submitVoice(api: TravelApi, owner: string, draft: VoiceDraft, active: () => boolean, beforeUpload: () => Promise<void>) {
  const {recordId, clipId, audio} = draft;
  if ((!audio && !draft.transcript) || !draft.place) throw Error('사진과 음성, 대표 위치를 확인해 주세요.');
  const guard = sessionGuard(active);
  if (draft.transcript) {
    const version = draft.uploadStarted && draft.draftVersion ? draft.draftVersion :
      await prepareVoiceDraft(api, owner, draft, active, beforeUpload);
    const state = await guard('save', () => api.rpc('voice_live_save', {
      record_key: recordId, clip_key: clipId, expected_version: version, review: draft.transcript,
    }));
    if (state !== 'complete') throw Error('여행기록 저장을 확인하지 못했어요.');
    return;
  }
  // 응답 유실 후에는 같은 녹음이 이미 접수됐는지 확인하고, 기존 파일이 있으면 바로 접수한다.
    try {
      const state = await guard('resume', () => api.rpc('voice_submit', {clip_key: clipId}));
      if (['queued', 'processing', 'complete'].includes(state)) return;
      throw Error('다시 녹음하거나 직접 작성해 주세요.');
    } catch (e) {
      if (!(e instanceof ApiError) || !['PT404', 'PT409'].includes(e.serverCode ?? '')) throw e;
    }
  await preparePhoto(api, owner, draft, guard, beforeUpload);
  if (!audio) throw Error('음성을 확인해 주세요.');
  const path = await guard('prepare', () =>
    api.rpc('voice_prepare', {record_key: recordId, clip_key: clipId}),
  );
  try {
    await guard('audio', () =>
      api.request('/storage/v1/object/travel-voice/' + path, 'POST', audio.bytes, audio.mime),
    );
  } catch (e) {
    if (
      !(e instanceof ApiError) ||
      (!['Duplicate', 'KeyAlreadyExists', 'ResourceAlreadyExists'].includes(e.serverCode ?? '') &&
        e.status !== 409)
    )
      throw e;
  }
  const state = await guard('queue', () => api.rpc('voice_submit', {clip_key: clipId}));
  if (!['queued', 'processing', 'complete'].includes(state))
    throw Error('다시 녹음하거나 직접 작성해 주세요.');
}
