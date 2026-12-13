import {describe, expect, it, vi} from 'vitest';

const openURL = vi.hoisted(() => vi.fn(async () => true));

vi.mock('react-native', () => ({
  AppState: {addEventListener: vi.fn(() => ({remove: vi.fn()}))},
  Linking: {openURL},
  Platform: {OS: 'android'},
}));

vi.mock('expo-modules-core', () => ({
  requireOptionalNativeModule: vi.fn(() => null),
}));

import {
  isMandatoryUpdateStatus,
  openPlayStoreUpdate,
  runImmediateUpdateCheck,
  type InAppUpdateNative,
} from '../src/inAppUpdate';

function makeNative(overrides: Partial<InAppUpdateNative> = {}): InAppUpdateNative {
  return {
    checkAndStartImmediateUpdate: vi.fn(async () => ({status: 'up_to_date' as const})),
    ...overrides,
  };
}

describe('inAppUpdate (mandatory immediate)', () => {
  it('returns unavailable when native module is missing', async () => {
    await expect(runImmediateUpdateCheck(null)).resolves.toBe('unavailable');
    expect(isMandatoryUpdateStatus('unavailable')).toBe(false);
  });

  it('blocks app entry when Play reports an available update', async () => {
    const native = makeNative({
      checkAndStartImmediateUpdate: vi.fn(async () => ({status: 'update_required' as const, availableVersionCode: 7})),
    });
    const status = await runImmediateUpdateCheck(native);
    expect(status).toBe('update_required');
    expect(isMandatoryUpdateStatus(status)).toBe(true);
  });

  it('blocks app entry when immediate flow could not start for an available update', () => {
    expect(isMandatoryUpdateStatus('not_started')).toBe(true);
    expect(isMandatoryUpdateStatus('up_to_date')).toBe(false);
    expect(isMandatoryUpdateStatus('no_activity')).toBe(false);
  });

  it('swallows native errors gracefully so sideloaded or offline builds are not locked', async () => {
    const native = makeNative({
      checkAndStartImmediateUpdate: vi.fn(async () => {
        throw new Error('Play Store unavailable');
      }),
    });
    await expect(runImmediateUpdateCheck(native)).resolves.toBe('unavailable');
  });

  it('opens Play Store market URL and falls back to HTTPS Play Store URL on error', async () => {
    openURL.mockReset();
    openURL.mockResolvedValueOnce(true);
    await openPlayStoreUpdate();
    expect(openURL).toHaveBeenCalledWith('market://details?id=com.mytraveldex.app');

    openURL.mockReset();
    openURL.mockRejectedValueOnce(new Error('no market')).mockResolvedValueOnce(true);
    await openPlayStoreUpdate();
    expect(openURL).toHaveBeenNthCalledWith(1, 'market://details?id=com.mytraveldex.app');
    expect(openURL).toHaveBeenNthCalledWith(2, 'https://play.google.com/store/apps/details?id=com.mytraveldex.app');
  });
});
