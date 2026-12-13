import AsyncStorage from '@react-native-async-storage/async-storage';
import {Platform} from 'react-native';
import {classic, companions, threads, type Companion, type Outfit} from './MascotArt';
import type {TravelApi} from './api';

export const guestCompanionKey = 'home.mascot';
const ownerKey = (owner: string) => `companion.outfit.v1:${owner}`;
const cacheKey = (owner?: string) => owner || '__guest__';
const memoryCache = new Map<string, Outfit>();

const validHats = new Set<Outfit['hat']>(['classic', 'trail', 'cap', 'none']);
const validBags = new Set<Outfit['bag']>(['classic', 'pack', 'satchel', 'none']);

function normalizeKind(raw: unknown): Companion | null {
  const mapped = raw === 'cheeky' ? 'beaver' : raw;
  return typeof mapped === 'string' && Object.prototype.hasOwnProperty.call(companions, mapped)
    ? (mapped as Companion)
    : null;
}

function normalizeOutfit(raw: unknown): Outfit | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<Outfit>;
  const kind = normalizeKind(candidate.kind);
  if (!kind) return null;
  const hat = validHats.has(candidate.hat as Outfit['hat']) ? (candidate.hat as Outfit['hat']) : classic.hat;
  const bag = validBags.has(candidate.bag as Outfit['bag']) ? (candidate.bag as Outfit['bag']) : classic.bag;
  const color = typeof candidate.color === 'string' && Object.prototype.hasOwnProperty.call(threads, candidate.color)
    ? (candidate.color as Outfit['color'])
    : classic.color;
  return {kind, hat, bag, color};
}

function readWebStorage(key: string): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try { return window.localStorage.getItem(key); } catch { return null; }
}

export function peekCompanion(owner?: string): Outfit | null {
  const key = cacheKey(owner);
  const hit = memoryCache.get(key);
  if (hit) return hit;
  if (Platform.OS !== 'web') return null;
  if (owner) {
    const raw = readWebStorage(ownerKey(owner));
    if (raw) {
      try {
        const parsed = normalizeOutfit(JSON.parse(raw));
        if (parsed) {
          memoryCache.set(key, parsed);
          return parsed;
        }
      } catch { /* 잘못된 캐시는 무시한다. */ }
    }
    return null;
  }
  const guestRaw = readWebStorage(guestCompanionKey);
  const kind = normalizeKind(guestRaw);
  if (kind) {
    const resolved: Outfit = {...classic, kind};
    memoryCache.set(key, resolved);
    return resolved;
  }
  return null;
}

export function cacheCompanion(owner: string | undefined, outfit: Outfit) {
  const normalized = normalizeOutfit(outfit) ?? classic;
  memoryCache.set(cacheKey(owner), normalized);
  if (owner) {
    void AsyncStorage.setItem(ownerKey(owner), JSON.stringify(normalized)).catch(() => {});
  } else {
    void AsyncStorage.setItem(guestCompanionKey, normalized.kind).catch(() => {});
  }
}

export async function readCompanion(owner?: string, api?: TravelApi): Promise<Outfit> {
  if (owner && api) {
    try {
      const rows = await api.request('/rest/v1/profiles?select=companion&id=eq.' + owner);
      if (!rows.length) throw Error('Profile unavailable');
      const remote = normalizeOutfit(rows[0].companion);
      if (remote) {
        cacheCompanion(owner, remote);
        return remote;
      }
    } catch (error) {
      const fallbackRaw = await AsyncStorage.getItem(ownerKey(owner)).catch(() => null);
      if (fallbackRaw) {
        try {
          const fallback = normalizeOutfit(JSON.parse(fallbackRaw));
          if (fallback) {
            memoryCache.set(cacheKey(owner), fallback);
            return fallback;
          }
        } catch { /* ignore */ }
      }
      throw error;
    }
  }
  if (owner) {
    const storedOwner = await AsyncStorage.getItem(ownerKey(owner)).catch(() => null);
    if (storedOwner) {
      try {
        const parsed = normalizeOutfit(JSON.parse(storedOwner));
        if (parsed) {
          memoryCache.set(cacheKey(owner), parsed);
          return parsed;
        }
      } catch { /* ignore */ }
    }
  }
  const stored = await AsyncStorage.getItem(guestCompanionKey);
  const kind = normalizeKind(stored);
  const resolved: Outfit = kind ? {...classic, kind} : classic;
  if (!owner) memoryCache.set(cacheKey(undefined), resolved);
  else cacheCompanion(owner, resolved);
  return resolved;
}
