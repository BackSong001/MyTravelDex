import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Switch, View} from 'react-native';
import Text from './FontText';
import {useThemeColors, useThemeStyles, type ThemeColors} from './ThemeContext';
import {api} from './runtime';
import {t} from './translate';
import {
  DEFAULT_NOTIFICATION_PREFS,
  getOsPushPermission,
  registerPushToken,
  type NotificationPreferences,
} from './pushNotifications';

type Key = keyof NotificationPreferences;
const ITEMS: readonly {key: Exclude<Key, 'push_enabled'>; label: string; hint: string}[] = [
  {key: 'likes', label: '좋아요 알림', hint: '누군가 내 여행 기록에 좋아요를 누를 때'},
  {key: 'comments', label: '댓글·답글 알림', hint: '내 기록의 댓글이나 내 댓글의 답글이 달릴 때'},
  {key: 'follows', label: '팔로우·친구 알림', hint: '새 팔로워나 친구 소식이 있을 때'},
  {key: 'friend_posts', label: '친구의 새 공개 기록', hint: '팔로우한 친구가 새 공개 여행을 올릴 때'},
  {key: 'events', label: '지역 혜택·이벤트 알림', hint: '새로운 여행 혜택 지역이나 이벤트가 추가될 때'},
];

export default function NotificationSettings({owner}: {owner: string}) {
  const c = useThemeColors();
  const s = useThemeStyles(makeStyles);
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [osPerm, setOsPerm] = useState<'granted' | 'denied' | 'undetermined' | 'web'>('web');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void Promise.all([
      api.rpc('get_notification_preferences', {}).catch(() => DEFAULT_NOTIFICATION_PREFS),
      getOsPushPermission(),
    ]).then(([data, perm]) => {
      if (!active) return;
      if (data && typeof data === 'object') setPrefs({...DEFAULT_NOTIFICATION_PREFS, ...data});
      setOsPerm(perm);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [owner]);

  async function toggle(key: Key, value: boolean) {
    if (saving) return;
    const previous = prefs;
    const next = {...prefs, [key]: value};
    setPrefs(next);
    setSaving(true);
    setError('');
    try {
      const saved = await api.rpc('update_notification_preferences', {p_prefs: {[key]: value}});
      if (saved && typeof saved === 'object') setPrefs({...DEFAULT_NOTIFICATION_PREFS, ...saved});
      if (key === 'push_enabled' && value && Platform.OS === 'android') {
        const ok = await registerPushToken(api, owner, true);
        if (ok) setOsPerm('granted');
      }
    } catch {
      setPrefs(previous);
      setError(t('알림 설정을 저장하지 못했어요. 다시 시도해 주세요.'));
    } finally {
      setSaving(false);
    }
  }

  async function enableOsPermission() {
    if (osPerm === 'denied') {
      await Linking.openSettings().catch(() => {});
      return;
    }
    const ok = await registerPushToken(api, owner, true);
    setOsPerm(ok ? 'granted' : await getOsPushPermission());
  }

  if (loading) return <View style={s.center}><ActivityIndicator accessibilityLabel={t('알림 설정 불러오는 중')}/></View>;

  return <View testID="notification-settings" style={s.wrap}>
    {Platform.OS === 'android' && osPerm !== 'granted' && (
      <View style={s.banner}>
        <Text style={s.bannerText}>{t('기기 알림 권한이 꺼져 있어 폰 푸시가 도착하지 않아요.')}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('기기 알림 권한 켜기')} onPress={() => void enableOsPermission()} style={s.permBtn}>
          <Text style={s.permText}>{osPerm === 'denied' ? t('기기 설정 열기') : t('알림 권한 허용')}</Text>
        </Pressable>
      </View>
    )}

    <View style={s.card}>
      <View style={s.row}>
        <View style={{flex: 1, gap: 2}}>
          <Text style={s.masterTitle}>{t('전체 푸시 알림')}</Text>
          <Text style={s.hint}>{t('끄면 모든 폰 푸시 알림을 받지 않아요. 알림은 쌓여서 표시돼요.')}</Text>
        </View>
        <Switch
          accessibilityLabel={t('전체 푸시 알림')}
          value={prefs.push_enabled}
          disabled={saving}
          onValueChange={v => void toggle('push_enabled', v)}
          trackColor={{false: c.line, true: c.primary}}
        />
      </View>

      {ITEMS.map(item => {
        const disabled = saving || !prefs.push_enabled;
        return <View key={item.key} style={[s.row, !prefs.push_enabled && {opacity: 0.5}]}>
          <View style={{flex: 1, gap: 2}}>
            <Text style={s.label}>{t(item.label)}</Text>
            <Text style={s.hint}>{t(item.hint)}</Text>
          </View>
          <Switch
            accessibilityLabel={t(item.label)}
            value={prefs[item.key]}
            disabled={disabled}
            onValueChange={v => void toggle(item.key, v)}
            trackColor={{false: c.line, true: c.primary}}
          />
        </View>;
      })}
    </View>

    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </View>;
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  center: {padding: 24, alignItems: 'center'},
  wrap: {gap: 12},
  banner: {gap: 8, padding: 14, borderRadius: 12, backgroundColor: c.warm, borderWidth: 1, borderColor: c.line},
  bannerText: {fontSize: 14, color: c.ink, lineHeight: 20},
  permBtn: {alignSelf: 'flex-start', minHeight: 40, paddingHorizontal: 14, borderRadius: 10, backgroundColor: c.primary, justifyContent: 'center'},
  permText: {fontSize: 14, fontWeight: '700', color: c.onPrimary},
  card: {backgroundColor: c.sheet, borderTopWidth: 1, borderColor: c.line},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line},
  masterTitle: {fontSize: 16, fontWeight: '700', color: c.ink},
  label: {fontSize: 15, fontWeight: '600', color: c.ink},
  hint: {fontSize: 13, color: c.muted, lineHeight: 18},
  error: {fontSize: 14, color: c.error, paddingHorizontal: 4},
});
