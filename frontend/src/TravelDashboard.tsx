import {usePreferences} from './preferences';
import {iconAssets} from './iconAssets';
import {t,msg} from './translate';
import TravelMascot from './TravelMascot';
import React,{useEffect,useMemo,useState} from 'react';
import {Image,View,useWindowDimensions} from 'react-native';
import {JournalIcon} from './Journal';
import {usePrints} from './PhotoWall';
import {bookType,PaperSkeleton} from './AlbumPage';
import {provinceFeatures} from './provinces';
import {useThemeColors} from './ThemeContext';
import Text from './FontText';
import Pressable from './Feedback';
import {Action,Notice,SocialPhoto,useSocialStyles} from './SocialUI';
import {temporaryReadFailure,type TravelApi} from './api';

type Props={onVoice?:()=>void;onCreate:()=>void;onDraw:()=>void;onOpen:(record:any)=>void;owner?:string;records:any[];ready:boolean;error:string;refresh:number;onRetryRecords:()=>void;onJournal:()=>void;visited:string[];onStamps:()=>void;onMap:()=>void;onFeed:()=>void;onDrafts:()=>void;api:TravelApi};
export default function TravelDashboard(p:Props){
 const {iconTheme}=usePreferences(),{width,fontScale}=useWindowDimensions();
 const wide=width>=900&&fontScale<1.5;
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
 const [identity,setIdentity]=useState(''),[guestRecord,setGuestRecord]=useState<any>(null);
 const [leadError,setLeadError]=useState(''),[leadAttempt,retryLead]=useState(0);
 useEffect(()=>{
  let live=true;setLeadError('');
  const request=p.owner?p.api.request('/rest/v1/profiles?select=display_name&id=eq.'+p.owner):
   p.api.request('/rest/v1/travel_records?select=id,owner_id,title,start_date,status,visibility&status=eq.complete&visibility=eq.public&order=created_at.desc,id.desc&limit=1');
  void request.then(rows=>{if(live){if(p.owner)setIdentity(rows[0]?.display_name??'');else setGuestRecord(rows[0]??null);}}).catch(e=>{if(live){if(!temporaryReadFailure(e)){setIdentity('');setGuestRecord(null);}setLeadError(t('불러오지 못했어요. 다시 시도해 주세요.'));}});
  return()=>{live=false;};
 },[p.api,p.owner,leadAttempt,p.refresh]);
 const latest=useMemo(()=>p.owner?p.records.reduce((a,r)=>!a||String(r.start_date)>String(a.start_date)||r.start_date===a.start_date&&r.created_at>a.created_at?r:a,null):guestRecord,[p.records,p.owner,guestRecord]);
 const heroRows=useMemo(()=>latest?[latest]:[],[latest]);
 const hero=usePrints(p.api,heroRows,p.owner);
 function link(label:string,icon:'stamps'|'destination'|'album'|'map'|'feed',onPress:()=>void,hint?:string,a11y=label){
  return <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:57,borderBottomWidth:1,borderColor:c.line}}>
   <Image source={iconAssets[iconTheme][icon]} accessible={false} resizeMode="contain" style={{width:30,height:30}}/><View style={{flex:1}}><Text style={s.text}>{label}</Text>{!!hint&&<Text style={s.muted}>{hint}</Text>}</View><JournalIcon name="next" size={16}/>
  </Pressable>;
 }
 const links=<View style={{gap:2}}>
  {p.owner&&link(t('내 여행 전체'),'album',p.onJournal)}{link(t('지도 펼치기'),'map',p.onMap)}{link(t('여행 피드'),'feed',p.onFeed)}
 </View>;
 return <View style={{gap:12}}>
  <Text accessibilityRole="header" style={{fontFamily:bookType,fontSize:32,color:c.ink,fontWeight:'700',marginVertical:5}}>{p.owner?(identity?msg`${identity}의 여행`:t('나의 여행일기')):t('여행가봥')}</Text>
  {!!p.error&&<Notice message={p.error} retry={p.onRetryRecords} retryLabel={t('목록 다시 불러오기')}/>}
  {!!leadError&&<Notice message={leadError} retry={()=>retryLead(n=>n+1)}/>}
  <View style={{flexDirection:wide?'row':'column',alignItems:wide?'flex-start':'stretch',gap:wide?44:12}}>
   <View style={{flex:wide?1.55:undefined,minWidth:0,gap:16}}>
  {latest&&<Pressable testID="dashboard-cover" accessibilityRole="button" accessibilityLabel={latest.title||t('제목 없는 여행')} onPress={()=>p.onOpen(latest)} style={{borderWidth:1,borderColor:c.line,padding:5}}>
   {hero.prints[0]?<SocialPhoto api={p.api} id={hero.prints[0].id} label={latest.title||t('대표사진')} style={{width:'100%',aspectRatio:wide?1.75:1.96}}/>:hero.loading?<PaperSkeleton label={t('사진 불러오는 중')} photo/>:null}
   <View style={{flexDirection:'row',alignItems:'center',gap:12,padding:9}}><Text style={{flex:1,fontWeight:'600',fontSize:17,color:c.ink}}>{latest.title||t('제목 없는 여행')}</Text><JournalIcon name="next" size={16}/></View>
  </Pressable>}
  {!!hero.error&&<Notice message={hero.error} retry={hero.retry}/>}
    {wide&&links}
   </View>
   <View style={{flex:wide?1:undefined,minWidth:0,gap:12,borderTopWidth:1,borderColor:c.ink,paddingTop:5}}>
  {p.owner&&<View style={{flexDirection:'row',borderBottomWidth:1,borderColor:c.line,paddingBottom:8}}>
   {([[t('여행 기록'),p.records.length,p.onJournal],[t('방문 시·도'),p.visited.length,p.onMap]] as const).map(([label,count,open])=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label+' '+countLabel(count)} onPress={open} style={{flex:1,paddingHorizontal:4}}><Text style={{fontFamily:bookType,fontSize:36,lineHeight:44,color:c.ink}}>{countsReady?count:'—'}</Text><Text style={s.muted}>{label}</Text></Pressable>)}
  </View>}
  <TravelMascot compact owner={p.owner} api={p.api}/>
  <Action primary label={t('새 여행 기록')} onPress={p.onCreate}/>
  {p.onVoice&&<Action label={t('실시간 음성 기록')} onPress={p.onVoice}/>}
  <View>
   {p.owner&&link(t('이어서 쓰기'),'album',p.onDrafts,draftCount===null?t(countFailed?'확인 실패':'확인 중'):msg`임시저장 ${draftCount}개`,t('임시저장 보기'))}
   {countFailed&&<Notice message={t('임시저장 개수를 확인하지 못했어요.')} retry={()=>retryCount(n=>n+1)} retryLabel={t('임시저장 개수 다시 확인')}/>}
   {link(t('여행 스탬프'),'stamps',p.onStamps,p.owner?countLabel(p.visited.length)+' / '+provinceFeatures.length:undefined,t('지역 스탬프 보기'))}
   {link(t('어디로 가봥?'),'destination',p.onDraw,t('다음 여행지 뽑기'))}
  </View>
   </View>
  </View>
  {!wide&&links}
 </View>;
}
