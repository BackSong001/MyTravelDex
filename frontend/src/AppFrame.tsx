import {t} from './translate';
import {useThemeColors,useThemeStyles,type ThemeColors} from './ThemeContext';
import React, {useEffect, useState} from 'react';
import {Image, Platform, StyleSheet, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {SplashScreen} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {AppReady,TravelSplash,useSplashMinimumElapsed} from './TravelSplash';
import {api} from './runtime';
import {contrastRatio} from './themes';
import useAppViewport from './useAppViewport';
import Pressable, {MotionProvider} from './Feedback';
import Text from './FontText';
import {useAndroidMandatoryUpdate} from './inAppUpdate';

void SplashScreen.preventAutoHideAsync().catch(() => {});

const backpackIcon = require('../assets/splash-icon.png');

export default function AppFrame({children}:React.PropsWithChildren) {
 const c=useThemeColors(),viewport=useAppViewport();
 const s=useThemeStyles(makeStyles);
  const [localReady, setLocalReady] = useState(false);
  const [laidOut, setLaidOut] = useState(false);
  const elapsed = useSplashMinimumElapsed();
  const updateGate = useAndroidMandatoryUpdate(laidOut);
  const ready = localReady && laidOut && elapsed && !updateGate.checking && !updateGate.blocked;
  useEffect(() => {
    let active = true;
    // 로컬 저장소만 준비한다. 세션 갱신·지도·목록 요청은 화면에서 처리한다.
    const storageKey = `sb-${new URL(api.url).hostname.split('.')[0]}-auth-token`;
    void AsyncStorage.getItem(storageKey).catch(() => null).finally(() => {
      if (active) setLocalReady(true);
    });
    return () => {active = false;};
  }, []);
  useEffect(() => {
    if (laidOut) void SplashScreen.hideAsync().catch(() => {});
  }, [laidOut]);
  return <MotionProvider><View testID="viewport-frame" style={[s.root,Platform.OS==='web'&&{position:'absolute',top:viewport.top??0,left:viewport.left??0,width:viewport.width,maxWidth:'100%',height:viewport.height}]} onLayout={() => setLaidOut(true)}>
    <StatusBar style={contrastRatio('#FFFFFF',c.paper)>contrastRatio('#000000',c.paper)?'light':'dark'}/>
    {updateGate.blocked ? (
      <View testID="mandatory-update-gate" style={s.updateGate}>
        <Image source={backpackIcon} style={s.updateIcon} resizeMode="contain" accessibilityLabel={t('여행가봥')}/>
        <Text accessibilityRole="header" style={s.updateTitle}>{t('새 버전 업데이트가 필요해요')}</Text>
        <Text style={s.updateBody}>{t('Play 스토어에서 최신 버전으로 업데이트해야 여행가봥을 이용할 수 있어요.')}</Text>
        <Pressable accessibilityRole="button" onPress={updateGate.retry} style={s.updatePrimary}>
          <Text style={s.updatePrimaryText}>{t('지금 업데이트')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={updateGate.openStore} style={s.updateSecondary}>
          <Text style={s.updateSecondaryText}>{t('Play 스토어에서 열기')}</Text>
        </Pressable>
      </View>
    ) : (
      <>
        <View style={s.root} {...(Platform.OS==='web'?{inert:!ready}:{})} pointerEvents={ready?'auto':'none'} accessibilityElementsHidden={!ready} importantForAccessibility={ready ? 'auto' : 'no-hide-descendants'}>
          <AppReady.Provider value={ready}>{children}</AppReady.Provider>
        </View>
        {!ready && <TravelSplash label={t("여행가봥 시작 중")}/>}
      </>
    )}
  </View></MotionProvider>;
}

const makeStyles=(c: ThemeColors)=>StyleSheet.create({
  root: {flex: 1, backgroundColor: c.paper},
  updateGate: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 14, backgroundColor: c.paper},
  updateIcon: {width: 96, height: 96, marginBottom: 4},
  updateTitle: {fontSize: 22, fontWeight: '700', color: c.ink, textAlign: 'center'},
  updateBody: {fontSize: 15, lineHeight: 22, color: c.muted, textAlign: 'center', maxWidth: 320, marginBottom: 8},
  updatePrimary: {width: '100%', maxWidth: 300, minHeight: 50, borderRadius: 12, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18},
  updatePrimaryText: {fontSize: 15, fontWeight: '700', color: c.paper},
  updateSecondary: {width: '100%', maxWidth: 300, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: c.line, backgroundColor: c.sheet, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18},
  updateSecondaryText: {fontSize: 14, fontWeight: '600', color: c.ink},
});
