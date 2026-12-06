import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import Text from './FontText';
import {useThemeColors, useThemeStyles, type ThemeColors} from './ThemeContext';
import {JournalIcon} from './Journal';
import PrivacyNotice from './PrivacyNotice';
import {legalLinkAction} from './LegalLink';
import {api} from './runtime';
import {t} from './translate';

export const CURRENT_TERMS_VERSION = '2026-12-06';

type ItemId = 'service' | 'privacy' | 'location' | 'photo';
const ITEMS: readonly {id: ItemId; title: string; summary: string; detail: string; url: string}[] = [
  {
    id: 'service',
    title: '서비스 이용약관 동의 (필수)',
    summary: '여행 기록 작성·공개 공유·커뮤니티 안전 기준에 동의합니다.',
    detail: '여행가봥은 사용자가 직접 올릴 권리가 있는 여행 기록과 사진을 저장·표시합니다. 공개 여부는 기록별로 선택할 수 있으며, 타인의 권리를 침해하거나 불법적인 콘텐츠 등록을 금지합니다.',
    url: 'https://travelmybag.com/legal/terms.html',
  },
  {
    id: 'privacy',
    title: '개인정보 수집·이용 및 처리방침 동의 (필수)',
    summary: 'Google 계정 식별자, 이메일, 프로필, 여행 기록 및 사진 처리에 동의합니다.',
    detail: '계정 유지와 여행 기록 제공을 위해 Google 로그인 정보, 프로필, 여행 기록·사진을 Supabase(일본 도쿄 리전)에 저장합니다. 계정 및 기록 삭제는 앱과 삭제 안내 페이지에서 언제든 요청할 수 있습니다.',
    url: 'https://travelmybag.com/legal/privacy.html',
  },
  {
    id: 'location',
    title: '위치정보 이용약관 동의 (필수)',
    summary: '사진 EXIF 위치, 현재 위치(선택 시), 지도 핀 좌표를 여행 지도와 도감 표시에 이용합니다.',
    detail: '여행 기록의 대표 위치와 지역 스탬프·지도 핀 표시를 위해 사진의 EXIF 위치, 사용자가 직접 지정한 지도 중심 좌표, 또는 현재 위치 요청 시 기기 좌표를 이용합니다. 공개 기록에서는 개별 사진의 정밀 EXIF 좌표를 제외하고 대표 위치만 표시합니다.',
    url: 'https://travelmybag.com/legal/privacy.html',
  },
  {
    id: 'photo',
    title: '사진·카메라 접근 및 콘텐츠 처리 동의 (필수)',
    summary: '선택한 사진의 압축·썸네일 생성, 촬영일·위치 메타데이터 읽기, 클라우드 저장에 동의합니다.',
    detail: '사용자가 직접 선택하거나 촬영한 사진만 읽어 촬영일·위치 메타데이터를 추출하고, 표시 속도와 저장 효율을 위해 압축본과 썸네일을 생성해 저장합니다. 광범위한 갤러리 전체 접근 권한을 요구하지 않습니다.',
    url: 'https://travelmybag.com/legal/terms.html',
  },
];

export default function TermsConsent({onAccepted}: {onAccepted: (version: string) => void}) {
  const c = useThemeColors();
  const s = useThemeStyles(makeStyles);
  const [checked, setChecked] = useState<Record<ItemId, boolean>>({service: false, privacy: false, location: false, photo: false});
  const [opened, setOpened] = useState<ItemId | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const allChecked = ITEMS.every(item => checked[item.id]);
  const toggleAll = () => {
    const next = !allChecked;
    setChecked({service: next, privacy: next, location: next, photo: next});
    setError('');
  };
  const toggle = (id: ItemId) => {
    setChecked(prev => ({...prev, [id]: !prev[id]}));
    setError('');
  };

  async function submit() {
    if (!allChecked || saving) return;
    setSaving(true);
    setError('');
    try {
      await api.rpc('accept_terms', {version: CURRENT_TERMS_VERSION});
      onAccepted(CURRENT_TERMS_VERSION);
    } catch (reason) {
      setError(reason instanceof Error ? t(reason.message) : t('약관 동의를 저장하지 못했어요. 다시 시도해 주세요.'));
    } finally {
      setSaving(false);
    }
  }

  const activeItem = opened ? ITEMS.find(item => item.id === opened) : null;

  return <View testID="terms-consent" style={s.card}>
    <Text accessibilityRole="header" style={s.heading}>{t('여행가봥 이용을 위한 필수 약관 동의')}</Text>
    <Text style={s.muted}>{t('서비스·개인정보·위치·사진 처리 내용을 확인하고 동의해 주세요.')}</Text>

    <Pressable accessibilityRole="checkbox" accessibilityState={{checked: allChecked}} accessibilityLabel={t('필수 약관 전체 동의')} onPress={toggleAll} style={[s.allRow, allChecked && s.allRowActive]}>
      <View style={[s.box, allChecked && s.boxChecked]}>{allChecked && <JournalIcon name="check" size={14} color={c.onPrimary}/>}</View>
      <Text style={s.allText}>{t('필수 약관 전체 동의')}</Text>
    </Pressable>

    <View style={s.list}>
      {ITEMS.map(item => {
        const isOn = checked[item.id];
        return <View key={item.id} style={s.itemRow}>
          <Pressable accessibilityRole="checkbox" accessibilityState={{checked: isOn}} accessibilityLabel={t(item.title)} onPress={() => toggle(item.id)} style={s.itemMain}>
            <View style={[s.box, isOn && s.boxChecked]}>{isOn && <JournalIcon name="check" size={14} color={c.onPrimary}/>}</View>
            <View style={{flex: 1, gap: 2}}>
              <Text style={s.itemTitle}>{t(item.title)}</Text>
              <Text style={s.itemSummary}>{t(item.summary)}</Text>
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`${t(item.title)} ${t('내용 보기')}`} onPress={() => setOpened(opened === item.id ? null : item.id)} style={s.viewBtn}>
            <Text style={s.viewText}>{opened === item.id ? t('닫기') : t('보기')}</Text>
          </Pressable>
        </View>;
      })}
    </View>

    {activeItem && <View style={s.detailBox}>
      <Text style={s.detailTitle}>{t(activeItem.title)}</Text>
      <Text style={s.detailBody}>{t(activeItem.detail)}</Text>
      <Text accessibilityRole="link" {...legalLinkAction(activeItem.url)} style={s.link}>{t('웹에서 전문 보기')}</Text>
      {(activeItem.id === 'service' || activeItem.id === 'privacy') && <ScrollView nestedScrollEnabled style={s.fullNotice}><PrivacyNotice/></ScrollView>}
    </View>}

    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Pressable accessibilityRole="button" accessibilityLabel={t('동의하고 계속하기')} accessibilityState={{disabled: !allChecked || saving}} disabled={!allChecked || saving} onPress={() => void submit()} style={[s.submit, (!allChecked || saving) && {opacity: 0.5}]}>
      <Text style={s.submitText}>{saving ? t('저장 중…') : t('동의하고 계속하기')}</Text>
    </Pressable>
  </View>;
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  card: {gap: 12, padding: 16, borderRadius: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line},
  heading: {fontSize: 20, fontWeight: '700', color: c.ink},
  muted: {fontSize: 14, color: c.muted, lineHeight: 20},
  allRow: {flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: c.line, backgroundColor: c.paper},
  allRowActive: {borderColor: c.primary, backgroundColor: c.warm},
  allText: {fontSize: 16, fontWeight: '700', color: c.ink},
  list: {gap: 8},
  itemRow: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderColor: c.line},
  itemMain: {flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 10, minHeight: 48, paddingVertical: 4},
  box: {width: 22, height: 22, marginTop: 1, borderRadius: 6, borderWidth: 1.5, borderColor: c.muted, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface},
  boxChecked: {backgroundColor: c.primary, borderColor: c.primary},
  itemTitle: {fontSize: 15, fontWeight: '600', color: c.ink},
  itemSummary: {fontSize: 13, color: c.muted, lineHeight: 18},
  viewBtn: {minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8},
  viewText: {fontSize: 13, color: c.primary, fontWeight: '600'},
  detailBox: {gap: 8, padding: 12, borderRadius: 12, backgroundColor: c.paper, borderWidth: 1, borderColor: c.line},
  detailTitle: {fontSize: 15, fontWeight: '700', color: c.ink},
  detailBody: {fontSize: 13, color: c.ink, lineHeight: 20},
  link: {fontSize: 13, color: c.primary, textDecorationLine: 'underline'},
  fullNotice: {maxHeight: 200, borderTopWidth: 1, borderColor: c.line, paddingTop: 8},
  error: {fontSize: 14, color: c.error},
  submit: {minHeight: 48, borderRadius: 12, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', padding: 12},
  submitText: {fontSize: 16, fontWeight: '700', color: c.onPrimary},
});
