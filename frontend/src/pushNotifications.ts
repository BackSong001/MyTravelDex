import {Platform} from 'react-native';
import type {TravelApi} from './api';

export type NotificationPreferences = {
  push_enabled: boolean;
  likes: boolean;
  comments: boolean;
  follows: boolean;
  friend_posts: boolean;
  events: boolean;
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  push_enabled: true,
  likes: true,
  comments: true,
  follows: true,
  friend_posts: true,
  events: true,
};

export type PushTapTarget = {
  kind?: string;
  record_id?: string;
  event_id?: string;
  path?: string;
};

let lastRegistered: {ownerId: string; token: string} | null = null;
let handlerConfigured = false;

async function notificationsModule() {
  if (Platform.OS === 'web') return null;
  const mod = await import('expo-notifications');
  if (!handlerConfigured) {
    handlerConfigured = true;
    // 포그라운드에서도 알림이 덮어쓰이지 않고 알림창에 중첩되어 표시되도록 설정한다.
    mod.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  }
  return mod;
}

async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  const Notifications = await notificationsModule();
  if (!Notifications) return;
  await Notifications.setNotificationChannelAsync('social', {
    name: '소셜 알림',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 200, 120, 200],
  });
  await Notifications.setNotificationChannelAsync('events', {
    name: '지역 혜택·이벤트',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
  });
}

export async function getOsPushPermission(): Promise<'granted' | 'denied' | 'undetermined' | 'web'> {
  if (Platform.OS === 'web') return 'web';
  const Notifications = await notificationsModule();
  if (!Notifications) return 'web';
  const {status} = await Notifications.getPermissionsAsync();
  return status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
}

export async function registerPushToken(api: TravelApi, ownerId: string, prompt = true): Promise<boolean> {
  if (Platform.OS !== 'android' || !api.token) return false;
  try {
    const Notifications = await notificationsModule();
    if (!Notifications) return false;
    await ensureChannels();
    let {status} = await Notifications.getPermissionsAsync();
    if (status !== 'granted' && prompt) {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== 'granted') return false;
    const device = await Notifications.getDevicePushTokenAsync();
    const token = typeof device.data === 'string' ? device.data.trim() : '';
    if (!token) return false;
    if (lastRegistered?.ownerId === ownerId && lastRegistered.token === token) return true;
    await api.rpc('upsert_push_token', {p_token: token, p_platform: 'android'});
    lastRegistered = {ownerId, token};
    return true;
  } catch {
    return false;
  }
}

export async function unregisterPushToken(api: TravelApi): Promise<void> {
  const saved = lastRegistered;
  lastRegistered = null;
  if (!saved || !api.token) return;
  await api.rpc('delete_push_token', {p_token: saved.token}).catch(() => {});
}

function parseTap(response: any): PushTapTarget | null {
  const data = response?.notification?.request?.content?.data;
  if (!data || typeof data !== 'object') return null;
  const target: PushTapTarget = {
    kind: typeof data.kind === 'string' ? data.kind : undefined,
    record_id: typeof data.record_id === 'string' ? data.record_id : undefined,
    event_id: typeof data.event_id === 'string' ? data.event_id : undefined,
    path: typeof data.path === 'string' ? data.path : undefined,
  };
  return target.record_id || target.event_id || target.path ? target : null;
}

export function subscribePushTaps(onTap: (target: PushTapTarget) => void): () => void {
  if (Platform.OS === 'web') return () => {};
  let active = true;
  let remove: (() => void) | undefined;
  void notificationsModule().then(Notifications => {
    if (!active || !Notifications) return;
    void Notifications.getLastNotificationResponseAsync().then(last => {
      const target = active ? parseTap(last) : null;
      if (target) onTap(target);
    }).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(response => {
      const target = parseTap(response);
      if (target) onTap(target);
    });
    remove = () => sub.remove();
  }).catch(() => {});
  return () => {
    active = false;
    remove?.();
  };
}
