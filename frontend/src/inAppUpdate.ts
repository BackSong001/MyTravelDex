import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Linking, Platform} from 'react-native';
import {requireOptionalNativeModule} from 'expo-modules-core';

const PLAY_STORE_PACKAGE = 'com.mytraveldex.app';
const PLAY_STORE_MARKET_URL = `market://details?id=${PLAY_STORE_PACKAGE}`;
const PLAY_STORE_WEB_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`;
const CHECK_TIMEOUT_MS = 2500;

export type InAppUpdateStatus =
  | 'update_required'
  | 'up_to_date'
  | 'not_started'
  | 'no_activity'
  | 'unavailable';

export type InAppUpdateCheckResult = {
  status: InAppUpdateStatus;
  availableVersionCode?: number;
  message?: string;
};

export type InAppUpdateNative = {
  checkAndStartImmediateUpdate(): Promise<InAppUpdateCheckResult>;
  addListener?: (eventName: 'onImmediateUpdateCancelled', listener: () => void) => {remove(): void};
};

export function getInAppUpdateModule(): InAppUpdateNative | null {
  if (Platform.OS !== 'android') return null;
  try {
    return requireOptionalNativeModule<InAppUpdateNative>('InAppUpdate');
  } catch {
    return null;
  }
}

export function isMandatoryUpdateStatus(status: InAppUpdateStatus): boolean {
  return status === 'update_required' || status === 'not_started';
}

export async function runImmediateUpdateCheck(native: InAppUpdateNative | null): Promise<InAppUpdateStatus> {
  if (!native) return 'unavailable';
  try {
    const res = await native.checkAndStartImmediateUpdate();
    return res.status;
  } catch {
    return 'unavailable';
  }
}

export async function openPlayStoreUpdate(): Promise<void> {
  try {
    await Linking.openURL(PLAY_STORE_MARKET_URL);
  } catch {
    await Linking.openURL(PLAY_STORE_WEB_URL).catch(() => {});
  }
}

export type MandatoryUpdateGate = {
  checking: boolean;
  blocked: boolean;
  retry: () => void;
  openStore: () => void;
};

const NOOP = () => {};

// 앱 시작 즉시 Android에서 Google Play 강제(IMMEDIATE) 업데이트를 확인하고,
// 새 버전이 있으면 Play 스토어 업데이트 완료 전까지 앱 진입을 차단한다.
export function useAndroidMandatoryUpdate(enabled: boolean): MandatoryUpdateGate {
  const isAndroid = Platform.OS === 'android';
  const [checking, setChecking] = useState(isAndroid && enabled);
  const [blocked, setBlocked] = useState(false);
  const blockedRef = useRef(false);
  const inFlightRef = useRef(false);

  const runCheck = useCallback(() => {
    if (!isAndroid || !enabled) return;
    const native = getInAppUpdateModule();
    if (!native) {
      setChecking(false);
      return;
    }
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    void runImmediateUpdateCheck(native).then(status => {
      inFlightRef.current = false;
      const required = isMandatoryUpdateStatus(status);
      blockedRef.current = required;
      setBlocked(required);
      setChecking(false);
    });
  }, [isAndroid, enabled]);

  useEffect(() => {
    if (!isAndroid || !enabled) {
      setChecking(false);
      return;
    }
    const native = getInAppUpdateModule();
    if (!native) {
      setChecking(false);
      return;
    }

    const timeout = setTimeout(() => setChecking(false), CHECK_TIMEOUT_MS);
    runCheck();

    const cancelSub = native.addListener?.('onImmediateUpdateCancelled', () => {
      blockedRef.current = true;
      setBlocked(true);
      setChecking(false);
    });

    const appStateSub = AppState.addEventListener('change', nextState => {
      if (nextState !== 'active') return;
      if (blockedRef.current) runCheck();
    });

    return () => {
      clearTimeout(timeout);
      cancelSub?.remove();
      appStateSub.remove();
    };
  }, [isAndroid, enabled, runCheck]);

  const openStore = useCallback(() => {
    void openPlayStoreUpdate();
  }, []);

  if (!isAndroid) return {checking: false, blocked: false, retry: NOOP, openStore: NOOP};
  return {checking, blocked, retry: runCheck, openStore};
}
