import AsyncStorage from '@react-native-async-storage/async-storage';
import {classic, companions, type Companion, type Outfit} from './MascotArt';
import type {TravelApi} from './api';

export const guestCompanionKey = 'home.mascot';

export async function readCompanion(owner?: string, api?: TravelApi): Promise<Outfit> {
  if (owner && api) {
    const rows = await api.request('/rest/v1/profiles?select=companion&id=eq.' + owner);
    if (!rows.length) throw Error('Profile unavailable');
    if (rows[0].companion) return rows[0].companion;
  }
  const stored = await AsyncStorage.getItem(guestCompanionKey);
  const kind = stored === 'cheeky' ? 'beaver' : stored;
  return kind && Object.prototype.hasOwnProperty.call(companions, kind) ? {...classic, kind: kind as Companion} : classic;
}
