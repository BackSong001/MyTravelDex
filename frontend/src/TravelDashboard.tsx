import {usePreferences} from './preferences';
import {iconAssets} from './iconAssets';
import {t,msg} from './translate';
import TravelMascot from './TravelMascot';
import React,{useEffect,useState} from 'react';
import {Image,View} from 'react-native';
import {uiAssets} from './uiAssets';
import {provinceFeatures,provinceLabels} from './provinces';
import {useThemeColors} from './ThemeContext';
import Text from './FontText';
import Pressable from './Feedback';
import {Action,Notice,useSocialStyles} from './SocialUI';
import {temporaryReadFailure,type TravelApi} from './api';

type Props={owner?:string;records:any[];ready:boolean;error:string;refresh:number;onRetryRecords:()=>void;onJournal:()=>void;visited:string[];onStamps:()=>void;onMap:()=>void;onFeed:()=>void;onDrafts:()=>void;api:TravelApi};
export default function TravelDashboard(p:Props){
 const {iconTheme}=usePreferences();
 const s=useSocialStyles(),c=useThemeColors();
 const [draftCount,setDraftCount]=useState<number|null>(null);
 const [countFailed,setCountFailed]=useState(false),[attempt,retryCount]=useState(0);
 useEffect(()=>{
  if(!p.owner)return;
  let current=true;
  setCountFailed(false);
  void p.api.draftCount(p.owner).then(count=>{if(current)setDraftCount(count);}).catch(error=>{
   if(!current)return;
   if(!temporaryReadFailure(error))setDraftCount(null);
   setCountFailed(true);
  });
  return()=>{current=false;};
 },[p.api,p.owner,p.refresh,attempt]);
 const countsReady=!p.owner||p.ready;
 const countLabel=(value:number)=>countsReady?String(value):p.error?t('확인 실패'):t('확인 중');
 return <View style={{gap:22}}>
  <TravelMascot/>
  {!!p.error&&<Notice message={p.error} retry={p.onRetryRecords} retryLabel={t('목록 다시 불러오기')}/>}
   <View style={{borderTopWidth:1,borderBottomWidth:1,borderColor:c.line,paddingVertical:16,flexDirection:'row'}}>
    {([[t('여행 기록'),p.records.length,p.onJournal],[t('방문 시·도'),p.visited.length,p.onMap]] as const).map(([label,count,open])=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label+' '+countLabel(count)} onPress={open} style={{flex:1,alignItems:'center',justifyContent:'center'}}><Text style={s.title}>{countsReady?count:'—'}</Text><Text style={s.muted}>{label}</Text></Pressable>)}
   </View>
   <Pressable accessibilityRole="button" accessibilityLabel={t("지역 스탬프 보기")} onPress={p.onStamps} style={{backgroundColor:c.warm,padding:16,borderRadius:14,gap:8}}>
     <View style={[s.row,{justifyContent:'space-between'}]}><View style={[s.row,{gap:8}]}><Image accessible={false} source={iconAssets[iconTheme].stamps} resizeMode="contain" style={{width:28,height:28}}/><Text style={s.heading}>{t("여행 스탬프")}</Text></View><Text style={s.muted}>{countLabel(p.visited.length)} / {provinceFeatures.length}　›</Text></View>
     {countsReady&&p.visited.length>0&&<View style={[s.row,{flexWrap:'wrap'}]}>{p.visited.slice(0,3).map(code=>{
      const art=uiAssets.stamps[code as keyof typeof uiAssets.stamps];
      return <View key={code} style={[s.row,{gap:4}]}>{!!art&&<Image source={art} resizeMode="contain" style={{width:36,height:36}}/>}<Text style={s.muted}>{provinceLabels[code]?.name}</Text></View>;
     })}</View>}
   </Pressable>
  <View style={[s.row,{flexWrap:'wrap'}]}><Action label={t("내 여행 전체")} onPress={p.onJournal}/><Action label={t("지도 펼치기")} onPress={p.onMap}/><Action label={t("여행 피드")} onPress={p.onFeed}/></View>
  {p.owner&&<View style={{gap:6}}>
   <Pressable accessibilityRole="button" accessibilityLabel={t("임시저장 보기")} onPress={p.onDrafts} style={[s.row,{justifyContent:'space-between'}]}><Text style={s.text}>{t("이어서 쓰기")}</Text><Text style={s.muted}>{draftCount===null?t(countFailed?'확인 실패':'확인 중'):msg`임시저장 ${draftCount}개`}　›</Text></Pressable>
   {countFailed&&<Notice message={t('임시저장 개수를 확인하지 못했어요.')} retry={()=>retryCount(n=>n+1)} retryLabel={t('임시저장 개수 다시 확인')}/>}
  </View>}
 </View>;
}
