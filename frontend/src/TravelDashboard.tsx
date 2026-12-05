import {usePreferences} from './preferences';
import {iconAssets} from './iconAssets';
import {t,msg} from './translate';
import TravelMascot from './TravelMascot';
import React,{useEffect,useMemo,useState} from 'react';
import {Image,View,useWindowDimensions} from 'react-native';
import {JournalIcon} from './Journal';
import {usePrints} from './PhotoWall';
import {bookType} from './AlbumPage';
import {provinceFeatures} from './provinces';
import {useThemeColors} from './ThemeContext';
import Text from './FontText';
import Pressable from './Feedback';
import {Action,Notice,SocialPhoto,useSocialStyles} from './SocialUI';
import {temporaryReadFailure,type TravelApi} from './api';
import {DASHBOARD_PHOTO_LIMIT,dashboardTileLayout,recentUploadPrints,recentUploadRecords} from './dashboardPhotos';

type Props={onVoice?:()=>void;onCreate:()=>void;onDraw:()=>void;onOpen:(record:any)=>void;owner?:string;records:any[];ready:boolean;error:string;refresh:number;onRetryRecords:()=>void;onJournal:()=>void;visited:string[];onStamps:()=>void;onMap:()=>void;onFeed:()=>void;onDrafts:()=>void;api:TravelApi};
export default function TravelDashboard(p:Props){
 const {iconTheme}=usePreferences(),{width,fontScale}=useWindowDimensions();
 const wide=width>=900&&fontScale<1.5,stackedHint=fontScale>=1.35;
 const s=useSocialStyles(),c=useThemeColors();
 const [draftCount,setDraftCount]=useState<number|null>(null);
 const [countFailed,setCountFailed]=useState(false),[attempt,retryCount]=useState(0);
 const [gridWidth,setGridWidth]=useState(0);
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
 const [identity,setIdentity]=useState(''),[guestRecords,setGuestRecords]=useState<any[]>([]),[guestReady,setGuestReady]=useState(!!p.owner);
 const [leadError,setLeadError]=useState(''),[leadAttempt,retryLead]=useState(0);
 useEffect(()=>{
  let live=true;setLeadError('');
  if(!p.owner)setGuestReady(false);
  const request=p.owner?p.api.request('/rest/v1/profiles?select=display_name&id=eq.'+p.owner):
   p.api.request('/rest/v1/travel_records?select=id,owner_id,title,start_date,created_at,status,visibility&status=eq.complete&visibility=eq.public&order=created_at.desc,id.desc&limit='+DASHBOARD_PHOTO_LIMIT);
  void request.then(rows=>{if(!live)return;if(p.owner)setIdentity(rows[0]?.display_name??'');else{setGuestRecords(Array.isArray(rows)?rows:[]);setGuestReady(true);}}).catch(e=>{if(live){if(!temporaryReadFailure(e)){setIdentity('');setGuestRecords([]);}if(!p.owner)setGuestReady(true);setLeadError(t('불러오지 못했어요. 다시 시도해 주세요.'));}});
  return()=>{live=false;};
 },[p.api,p.owner,leadAttempt,p.refresh]);
 const recentRecords=useMemo(()=>p.owner?recentUploadRecords(p.records):recentUploadRecords(guestRecords),[p.owner,p.records,guestRecords]);
 const recent=usePrints(p.api,recentRecords,p.owner);
 const recentPrints=useMemo(()=>recentUploadPrints(recent.prints),[recent.prints]);
 const fallbackWidth=Math.max(180,(wide?Math.floor(width*0.44):width)-36);
 const {columns,gap,tileSize}=dashboardTileLayout(gridWidth||fallbackWidth,fontScale);
 const photosLoading=!recentPrints.length&&(recent.loading||(p.owner?!p.ready&&!p.error:!guestReady&&!leadError));
 const showEmptyPhotos=!photosLoading&&!recentPrints.length&&!p.error&&!leadError&&!recent.error;
 function link(label:string,icon:'stamps'|'destination'|'album'|'map'|'feed',onPress:()=>void,hint?:string,a11y=label){
  return <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:54,paddingVertical:6,borderBottomWidth:1,borderColor:c.line}}>
   <Image source={iconAssets[iconTheme][icon]} accessible={false} resizeMode="contain" style={{width:28,height:28}}/>
   <View style={{flex:1,minWidth:0,flexDirection:stackedHint?'column':'row',alignItems:stackedHint?'flex-start':'center',justifyContent:'space-between',gap:stackedHint?2:8}}>
    <Text style={[s.text,{fontWeight:'600'}]}>{label}</Text>
    {!!hint&&<Text style={s.muted}>{hint}</Text>}
   </View>
   <JournalIcon name="next" size={16} color={c.muted}/>
  </Pressable>;
 }
 const heading=p.owner&&<Text accessibilityRole="header" style={{fontFamily:bookType,fontSize:wide?28:23,lineHeight:wide?36:30,color:c.ink,fontWeight:'700'}}>{identity?msg`${identity}의 여행`:t('나의 여행일기')}</Text>;
 const summaryActions=<View style={{gap:10}}>
  <Action primary label={t('새 여행 기록')} onPress={p.onCreate}/>
  {p.onVoice&&<Action label={t('실시간 음성 기록')} onPress={p.onVoice}/>}
  {p.owner&&<View style={{flexDirection:'row',borderTopWidth:1,borderBottomWidth:1,borderColor:c.line,paddingVertical:10}}>
   {([[t('여행 기록'),p.records.length,p.onJournal],[t('방문 시·도'),p.visited.length,p.onMap]] as const).map(([label,count,open],index)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label+' '+countLabel(count)} onPress={open} style={{flex:1,minHeight:48,paddingHorizontal:8,justifyContent:'center',borderLeftWidth:index?1:0,borderColor:c.line}}>
    <Text style={{fontFamily:bookType,fontSize:28,lineHeight:34,fontWeight:'700',color:c.ink}}>{countsReady?count:'—'}</Text>
    <Text style={s.muted}>{label}</Text>
   </Pressable>)}
  </View>}
 </View>;
 const recentSection=<View testID="dashboard-recent-photos" onLayout={e=>{const w=Math.floor(e.nativeEvent.layout.width);if(w>0&&w!==gridWidth)setGridWidth(w);}} style={{gap:8}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:36,gap:8}}>
   <Text accessibilityRole="header" style={{fontSize:16,lineHeight:22,fontWeight:'700',color:c.ink}}>{t('최근 올린 사진')}</Text>
   {(recentPrints.length>0||(!!p.owner&&p.records.length>0))&&<Pressable accessibilityRole="button" accessibilityLabel={t('최근 사진 전체 보기')} onPress={p.owner?p.onJournal:p.onFeed} style={{minHeight:40,paddingLeft:8,flexDirection:'row',alignItems:'center',gap:2}}>
    <Text style={{fontSize:13,lineHeight:18,fontWeight:'600',color:c.muted}}>{t('전체 보기')}</Text>
    <JournalIcon name="next" size={14} color={c.muted}/>
   </Pressable>}
  </View>
  {photosLoading&&<View accessible accessibilityRole="progressbar" accessibilityLabel={t('사진 불러오는 중')} style={{flexDirection:'row',gap}}>
   {Array.from({length:columns},(_,i)=><View key={i} style={{width:tileSize,height:tileSize,borderRadius:6,backgroundColor:c.warm,borderWidth:1,borderColor:c.line}}/>)}
  </View>}
  {recentPrints.length>0&&<View style={{flexDirection:'row',flexWrap:'wrap',gap}}>
   {recentPrints.map(print=>{
    const title=print.record.title||t('제목 없는 여행');
    const label=msg`${title} 사진 ${print.index+1}`;
    return <Pressable key={print.id} testID={'dashboard-photo-'+print.id} accessibilityRole="button" accessibilityLabel={label} onPress={()=>p.onOpen(print.record)}
     style={({pressed})=>({width:tileSize,height:tileSize,borderRadius:6,overflow:'hidden',borderWidth:1,borderColor:c.line,backgroundColor:c.warm,opacity:pressed?.82:1})}>
     <SocialPhoto api={p.api} id={print.id} fit="cover" label={label} style={{width:'100%',height:'100%'}}/>
    </Pressable>;
   })}
  </View>}
  {showEmptyPhotos&&<View style={{paddingVertical:14,paddingHorizontal:14,borderRadius:10,backgroundColor:c.warm}}>
   <Text style={s.muted}>{t(p.owner?'아직 올린 여행 사진이 없어요. 첫 여행 사진을 남겨보세요.':'아직 공개된 여행 사진이 없어요.')}</Text>
  </View>}
  {!!recent.error&&<Notice message={recent.error} retry={recent.retry}/>}
 </View>;
 const directory=<View style={{borderTopWidth:1,borderColor:c.line}}>
  {p.owner&&link(t('이어서 쓰기'),'album',p.onDrafts,draftCount===null?t(countFailed?'확인 실패':'확인 중'):msg`임시저장 ${draftCount}개`,t('임시저장 보기'))}
  {countFailed&&<Notice message={t('임시저장 개수를 확인하지 못했어요.')} retry={()=>retryCount(n=>n+1)} retryLabel={t('임시저장 개수 다시 확인')}/>}
  {link(t('여행 스탬프'),'stamps',p.onStamps,p.owner?countLabel(p.visited.length)+' / '+provinceFeatures.length:undefined,t('지역 스탬프 보기'))}
  {link(t('어디로 가봥?'),'destination',p.onDraw,t('다음 여행지 뽑기'))}
  {p.owner&&link(t('내 여행 전체'),'album',p.onJournal)}
  {link(t('지도 펼치기'),'map',p.onMap)}
  {link(t('여행 피드'),'feed',p.onFeed)}
 </View>;
 return <View style={{gap:16}}>
  {!wide&&heading}
  {!!p.error&&<Notice message={p.error} retry={p.onRetryRecords} retryLabel={t('목록 다시 불러오기')}/>}
  {!!leadError&&<Notice message={leadError} retry={()=>retryLead(n=>n+1)}/>}
  {wide?<View style={{flexDirection:'row',alignItems:'flex-start',gap:36}}>
   <View style={{flex:1.05,minWidth:0,gap:16}}>
    <TravelMascot owner={p.owner} api={p.api}/>
   </View>
   <View style={{flex:1,minWidth:0,gap:18}}>
    {heading}
    {summaryActions}
    {recentSection}
    {directory}
   </View>
  </View>:<>
   <TravelMascot owner={p.owner} api={p.api}/>
   {summaryActions}
   {recentSection}
   {directory}
  </>}
 </View>;
}
