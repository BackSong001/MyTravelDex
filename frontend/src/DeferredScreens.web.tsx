import {t} from './translate';
import React,{lazy,Suspense,type ComponentType} from 'react';
import {View} from 'react-native';
import {PaperSkeleton} from './AlbumPage';

function deferred<P extends object>(load:()=>Promise<{default:ComponentType<P>}>){
 const Screen=lazy(load);
 return (props:P)=><Suspense fallback={<View style={{flex:1,minHeight:0}}><PaperSkeleton label={t("화면 준비 중")}/></View>}><Screen {...props}/></Suspense>;
}
export const TravelDashboard=deferred(()=>import('./TravelDashboard'));
export {default as StampCatalog} from './StampCatalog';
export const LocationPicker=deferred(()=>import('./LocationPicker'));
export const SocialFeed=deferred(()=>import('./SocialSpace'));
export const SocialAccount=deferred(async()=>({default:(await import('./SocialSpace')).SocialAccount}));

export const SocialOverlay=deferred(async()=>({default:(await import('./SocialSpace')).SocialOverlay}));

export const VoiceComposer=deferred(()=>import('./voice/VoiceComposer'));
