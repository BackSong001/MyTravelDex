import AsyncStorage from '@react-native-async-storage/async-storage';
import {Directory, File, Paths} from 'expo-file-system';
import type {VoiceDraft} from './types';
const key = (owner: string) => 'voice.pending.' + owner;
export async function readPending(owner: string): Promise<VoiceDraft | null> {
  const raw = await AsyncStorage.getItem(key(owner));
  if (!raw) return null;
  const {draft, audioUri, mime, savedAt} = JSON.parse(raw);
  if (Date.now() - savedAt >= 86400000) {
    await clearPending(owner, draft.recordId);
    return null;
  }
  if (audioUri) draft.audio = {bytes: await new File(audioUri).arrayBuffer(), mime};
  return draft;
}
export async function savePending(owner: string, draft: VoiceDraft) {
  const previous = await AsyncStorage.getItem(key(owner));
  if (previous && JSON.parse(previous).draft.recordId !== draft.recordId)
    throw Error('다른 여행을 먼저 마쳐 주세요.');
  const dir = new Directory(Paths.document, 'voice-' + owner, draft.recordId);
  dir.create({idempotent: true, intermediates: true});
  let uri = draft.registered ? '' : draft.photo.asset.uri;
  if (!draft.registered) {
    const copy = new File(dir, 'photo');
    if (!copy.exists) new File(uri).copy(copy);
    uri = copy.uri;
  }
  const audio = new File(dir, draft.clipId + '.audio');
  if (draft.audio && !audio.exists) audio.write(new Uint8Array(draft.audio.bytes));
  await AsyncStorage.setItem(
    key(owner),
    JSON.stringify({
      savedAt: Date.now(),
      draft: {...draft, audio: undefined, photo: {...draft.photo, asset: {...draft.photo.asset, uri}}},
      audioUri: draft.audio ? audio.uri : null,
      mime: draft.audio?.mime,
    }),
  );
}
export function manualAsset(d: VoiceDraft) {
  const asset = d.photo.asset;
  if (!asset.uri.startsWith(Paths.document.uri)) return asset;
  const copy = new File(Paths.cache, d.photo.id + (asset.mimeType === 'image/png' ? '.png' : '.jpg'));
  new File(asset.uri).copy(copy);
  return {...asset, uri: copy.uri};
}
export async function clearPending(owner: string, id: string) {
  const prev = await AsyncStorage.getItem(key(owner));
  if (prev && JSON.parse(prev).draft.recordId === id) await AsyncStorage.removeItem(key(owner));
  const dir = new Directory(Paths.document, 'voice-' + owner, id);
  if (dir.exists) dir.delete();
}
