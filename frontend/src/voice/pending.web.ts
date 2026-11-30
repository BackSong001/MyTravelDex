import type {VoiceDraft} from './types';

async function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('travel-spoken-drafts', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('drafts');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
type Stored = {savedAt: number; draft: VoiceDraft; image?: Blob};
export async function readPending(owner: string): Promise<VoiceDraft | null> {
  const db = await open();
  try {
    const saved = await new Promise<Stored | undefined>((resolve, reject) => {
      const r = db.transaction('drafts').objectStore('drafts').get(owner);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    if (!saved) return null;
    const {draft, image} = saved;
    if (Date.now() - saved.savedAt >= 86400000) {
      await clearPending(owner, draft.recordId);
      return null;
    }
    if (image)
      draft.photo.asset = {
        ...draft.photo.asset,
        uri: URL.createObjectURL(image),
        file: new globalThis.File([image], 'travel-photo', {type: image.type}),
      };
    return draft;
  } finally {
    db.close();
  }
}
async function write(owner: string, id: string, value?: Stored) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('drafts', 'readwrite'),
        store = tx.objectStore('drafts'),
        r = store.get(owner);
      r.onsuccess = () => {
        if (r.result && r.result.draft.recordId !== id) {
          if (value) tx.abort();
          return;
        }
        if (value) store.put(value, owner);
        else store.delete(owner);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? Error('다른 여행을 먼저 마쳐 주세요.'));
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function savePending(owner: string, draft: VoiceDraft) {
  const {asset} = draft.photo;
  const image = draft.registered ? undefined : (asset.file ?? (await (await fetch(asset.uri)).blob()));
  return write(owner, draft.recordId, {
    savedAt: Date.now(),
    draft: {...draft, photo: {...draft.photo, asset: {...asset, file: undefined, uri: ''}}},
    image,
  });
}
export const clearPending = (owner: string, id: string) => write(owner, id);
export const manualAsset = (d: VoiceDraft) => d.photo.asset;
