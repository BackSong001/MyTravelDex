export const PHOTO_DISK_CACHE_MAX_BYTES = 200 * 1024 * 1024;
const CACHE_ROOT_NAME = 'mtd-photos';
const isNative = typeof navigator !== 'undefined' && navigator.product === 'ReactNative';

type Variant = 'thumbnail' | 'original';

type FsModule = typeof import('expo-file-system');
let fsMod: FsModule | null | undefined;
function getFs(): FsModule | null {
  if (!isNative) return null;
  if (fsMod !== undefined) return fsMod;
  try {
    fsMod = require('expo-file-system') as FsModule;
  } catch {
    fsMod = null;
  }
  return fsMod;
}

function safeSegment(value: string | undefined | null, fallback: string): string {
  const cleaned = (value ?? '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return cleaned || fallback;
}

function scopeKey(viewerId?: string | null): string {
  return safeSegment(viewerId, 'guest');
}

function photoKey(viewerId: string | undefined | null, id: string, variant: Variant): string {
  return `${scopeKey(viewerId)}\0${variant}\0${id}`;
}

const knownUris = new Map<string, string>();
const inflightDownloads = new Map<string, Promise<string | undefined>>();
let prunedOnce = false;

function targetDir(fs: FsModule, viewerId: string | undefined | null, variant: Variant) {
  return new fs.Directory(fs.Paths.cache, CACHE_ROOT_NAME, scopeKey(viewerId), variant);
}

function targetFile(fs: FsModule, viewerId: string | undefined | null, id: string, variant: Variant) {
  const safeId = safeSegment(id, 'photo');
  return new fs.File(targetDir(fs, viewerId, variant), `${safeId}.img`);
}

/**
 * 디스크 캐시에 저장된 사진이 있으면 동기적으로 file:// URI를 반환한다.
 * 웹 환경에서는 항상 undefined를 반환해 기존 웹 동작을 유지한다.
 */
export function peekCachedPhoto(
  viewerId: string | undefined | null,
  id: string,
  variant: Variant = 'thumbnail',
): string | undefined {
  if (!id || !isNative) return undefined;
  const key = photoKey(viewerId, id, variant);
  const mem = knownUris.get(key);
  const fs = getFs();
  if (!fs) return undefined;
  try {
    const file = targetFile(fs, viewerId, id, variant);
    if (file.exists && file.size > 0) {
      if (mem !== file.uri) knownUris.set(key, file.uri);
      return file.uri;
    }
    if (mem) knownUris.delete(key);
  } catch {
    if (mem) knownUris.delete(key);
  }
  return undefined;
}

/**
 * 원격 서명 URL에서 이미지를 내려받아 임시 파일 → 원자적 이동으로 디스크 캐시에 저장한다.
 */
export async function cachePhotoFromUrl(
  viewerId: string | undefined | null,
  id: string,
  variant: Variant,
  remoteUrl: string,
): Promise<string | undefined> {
  if (!id || !remoteUrl || !isNative) return undefined;
  if (remoteUrl.startsWith('file://')) return remoteUrl;
  const existing = peekCachedPhoto(viewerId, id, variant);
  if (existing) return existing;
  const fs = getFs();
  if (!fs) return undefined;

  const key = photoKey(viewerId, id, variant);
  const running = inflightDownloads.get(key);
  if (running) return running;

  const work = (async () => {
    const dir = targetDir(fs, viewerId, variant);
    const dest = targetFile(fs, viewerId, id, variant);
    const tmp = new fs.File(dir, `${safeSegment(id, 'photo')}.${Date.now()}.tmp`);
    try {
      dir.create({intermediates: true, idempotent: true});
      await fs.File.downloadFileAsync(remoteUrl, tmp, {idempotent: true});
      if (!tmp.exists || tmp.size <= 0) {
        try { if (tmp.exists) tmp.delete(); } catch {}
        return undefined;
      }
      if (dest.exists) {
        try { dest.delete(); } catch {}
      }
      tmp.move(dest);
      knownUris.set(key, dest.uri);
      if (!prunedOnce) {
        prunedOnce = true;
        void prunePhotoDiskCache();
      }
      return dest.uri;
    } catch {
      try { if (tmp.exists) tmp.delete(); } catch {}
      return undefined;
    }
  })().finally(() => {
    if (inflightDownloads.get(key) === work) inflightDownloads.delete(key);
  });

  inflightDownloads.set(key, work);
  return work;
}

export function removeCachedPhoto(
  viewerId: string | undefined | null,
  id: string,
  variant: Variant = 'thumbnail',
) {
  if (!id || !isNative) return;
  const key = photoKey(viewerId, id, variant);
  knownUris.delete(key);
  const fs = getFs();
  if (!fs) return;
  try {
    const file = targetFile(fs, viewerId, id, variant);
    if (file.exists) file.delete();
  } catch {}
}

/**
 * 로그아웃 또는 계정 전환 시 해당 계정의 로컬 사진 캐시 폴더를 정리해 비공개 사진 잔존을 방지한다.
 */
export function clearViewerPhotoCache(viewerId?: string | null) {
  if (!isNative) return;
  const prefix = `${scopeKey(viewerId)}\0`;
  for (const key of Array.from(knownUris.keys())) {
    if (key.startsWith(prefix)) knownUris.delete(key);
  }
  const fs = getFs();
  if (!fs) return;
  try {
    const dir = new fs.Directory(fs.Paths.cache, CACHE_ROOT_NAME, scopeKey(viewerId));
    if (dir.exists) dir.delete();
  } catch {}
}

type CacheEntry = {delete: () => void; uri: string; size: number; mtime: number};

/**
 * 디스크 캐시 총 용량이 maxBytes(기본 200MB)를 초과하면 오래된 파일부터 85% 수준까지 정리한다.
 */
export function selectEvictions<T extends {size: number; mtime: number}>(
  entries: readonly T[],
  maxBytes = PHOTO_DISK_CACHE_MAX_BYTES,
): T[] {
  let total = entries.reduce((sum, e) => sum + Math.max(0, e.size), 0);
  if (total <= maxBytes) return [];
  const target = Math.floor(maxBytes * 0.85);
  const ordered = [...entries].sort((a, b) => a.mtime - b.mtime);
  const remove: T[] = [];
  for (const item of ordered) {
    if (total <= target) break;
    remove.push(item);
    total -= Math.max(0, item.size);
  }
  return remove;
}

export async function prunePhotoDiskCache(maxBytes = PHOTO_DISK_CACHE_MAX_BYTES): Promise<number> {
  if (!isNative) return 0;
  const fs = getFs();
  if (!fs) return 0;
  try {
    const root = new fs.Directory(fs.Paths.cache, CACHE_ROOT_NAME);
    if (!root.exists) return 0;
    const files: CacheEntry[] = [];
    const walk = (dir: InstanceType<FsModule['Directory']>) => {
      for (const item of dir.list()) {
        if (item instanceof fs.Directory) {
          walk(item);
        } else if (item instanceof fs.File) {
          if (item.name.endsWith('.tmp')) {
            try { item.delete(); } catch {}
            continue;
          }
          files.push({
            delete: () => item.delete(),
            uri: item.uri,
            size: item.size || 0,
            mtime: item.modificationTime ?? 0,
          });
        }
      }
    };
    walk(root);
    const victims = selectEvictions(files, maxBytes);
    let freed = 0;
    for (const v of victims) {
      try {
        v.delete();
        freed += v.size;
        for (const [k, u] of knownUris) if (u === v.uri) knownUris.delete(k);
      } catch {}
    }
    return freed;
  } catch {
    return 0;
  }
}
