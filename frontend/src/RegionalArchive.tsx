import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Platform,TextInput,ScrollView,View,useWindowDimensions} from 'react-native';
import Text from './FontText';
import Pressable from './Feedback';
import {IconAction,Notice} from './SocialUI';
import {bookType,PaperSkeleton} from './AlbumPage';
import PhotoBook from './PhotoBook';
import TravelSheet from './TravelSheet';
import type {TravelApi} from './api';
import {usePrints,type PrintPosition} from './PhotoWall';
import {BrandMark,JournalIcon} from './Journal';
import {useThemeColors} from './ThemeContext';
import {t,msg} from './translate';
import {journalRegion,journalOrders,type JournalOrder} from './journalRecords';
import {provinceLabels} from './provinces';
import {catalogProvinces} from './stampOrder';
import type {JournalOperation} from './bulkJournal';
import {PhotoSplashGate} from './TravelSplash';
import {prefetchPhoto} from './photoPrefetch';
import {peekCachedPhoto} from './photoDiskCache';
const albumSplashSeen=new Set<string>();

export type ArchivePosition={region:string;month?:string;reader?:PrintPosition|null};
export type ArchiveActions={
 onOpen:(record:any,intent?:'edit'|'delete')=>void;
 onVisibility:(record:any,target:'private'|'public')=>void;
 visibilityBusy:ReadonlySet<string>;
 visibilityErrors:Record<string,{target:'private'|'public';message:string}>;
 onBulk:(ids:string[],op:JournalOperation)=>Promise<{done:string[];failed:string[]}>;
};
type Props=ArchiveActions&{
 api:TravelApi;records:any[];owner?:string;authors?:Record<string,any>;ownGroups?:Record<string,any[]>;ownRecords?:any[];ownConfirmed?:boolean;loading:boolean;failed:boolean;
 position:ArchivePosition|null;onPosition:(next:ArchivePosition|null)=>void;
 query:string;onQuery:(q:string)=>void;order:JournalOrder;onOrder:(o:JournalOrder)=>void;tiles:boolean;
 filtered:string;onClearFilter:()=>void;onMine?:()=>void;
 onStamps:()=>void;onCreate:()=>void;onSettings:()=>void;
};
type Panel='regions'|'sort'|'months'|'tools';
type ToolRef=React.ElementRef<typeof Pressable>;
function Tool({icon,label,caption=label,onPress,expanded,buttonRef}:{icon:string;label:string;caption?:string;onPress:()=>void;expanded?:boolean;buttonRef?:React.Ref<ToolRef>}){
 return <Pressable ref={buttonRef} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
  {...(expanded!==undefined&&{accessibilityState:{expanded},'aria-expanded':expanded})}
  style={{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:5,maxWidth:'100%'}}>
  <JournalIcon name={icon} size={18}/>{!!caption&&<Text style={{fontSize:14,flexShrink:1,fontWeight:expanded?'700':'500'}}>{caption}</Text>}
 </Pressable>;
}
export default function RegionalArchive(props:Props){
 const {api,records,owner,position,onPosition,loading,query,onQuery,tiles}=props;
 const c=useThemeColors(),region=position?.region??'';
 const [panel,setPanel]=useState<Panel|null>(null);
 const opener=useRef<Panel>('regions');
 const returnTo=useRef<Panel|null>(null);
 const triggers=useRef<Partial<Record<Panel,ToolRef|null>>>({});
 const completed=useMemo(()=>records.filter(r=>r.status==='complete'),[records]);
 const {width,fontScale}=useWindowDimensions();
 const inRegion=useMemo(()=>region?completed.filter(r=>journalRegion(r)===region):completed,[completed,region]);
 const months=useMemo(()=>[...new Set(inRegion.map(r=>String(r.start_date??'').slice(0,7)).filter(Boolean))].sort().reverse(),[inRegion]);
 const month=position?.month??'';
 const items=useMemo(()=>month?inRegion.filter(r=>r.start_date?.startsWith(month)):inRegion,[inRegion,month]);
 const provinces=useMemo(()=>catalogProvinces(props.ownConfirmed&&props.ownGroups?props.ownGroups:{},props.ownConfirmed&&props.ownRecords?props.ownRecords:[]),[props.ownConfirmed,props.ownGroups,props.ownRecords]);
 const {prints,error,retry,loading:reading}=usePrints(api,items,owner);
 const splashKey=`${api.url}|${owner??'guest'}`;
 const [albumPhotosReady,setAlbumPhotosReady]=useState(()=>albumSplashSeen.has(splashKey));
 const leadAlbumIds=useMemo(()=>prints.filter(p=>p.index===0).slice(0,4).map(p=>p.id),[prints]);
 const leadAlbumKey=leadAlbumIds.join(',');
 useEffect(()=>{
  if(albumPhotosReady||albumSplashSeen.has(splashKey))return;
  if(props.failed||error){setAlbumPhotosReady(true);return;}
  if(Platform.OS!=='web'&&leadAlbumIds.length&&leadAlbumIds.every(id=>!!peekCachedPhoto(api.viewerId,id,'thumbnail'))){
   setAlbumPhotosReady(true);
   return;
  }
  if(loading||reading)return;
  if(!leadAlbumIds.length){setAlbumPhotosReady(true);return;}
  let live=true;
  void Promise.allSettled(leadAlbumIds.map(id=>prefetchPhoto(api,id,'thumbnail'))).finally(()=>{
   if(live)setAlbumPhotosReady(true);
  });
  return()=>{live=false;};
 },[albumPhotosReady,splashKey,props.failed,error,loading,reading,leadAlbumKey,api]);
 const names=useMemo(()=>Array.from(new Set([...completed.map(journalRegion),...Object.values(provinceLabels).map(p=>p.name)])),[completed]);
 function openPanel(next:Panel){
  if(!panel)opener.current=next;
  setPanel(next);
 }
 function closePanel(){
  returnTo.current=opener.current;
  setPanel(null);
 }
 useEffect(()=>{
  const focus=returnTo.current;
  if(panel||!focus||Platform.OS!=='web')return;
  returnTo.current=null;
  const frame=requestAnimationFrame(()=>(triggers.current[focus]??triggers.current.tools)?.focus());
  return ()=>cancelAnimationFrame(frame);
 },[panel]);
 function choose(name:string){onPosition({region:name,month:position?.month});closePanel();}
 function reset(){
  onQuery('');props.onClearFilter();onPosition(null);closePanel();
 }

 const filtered=!!(query||region||props.filtered||position?.month);
 const header=()=>{
  return <View style={{width:'100%',gap:8,paddingBottom:8,borderBottomWidth:1,borderColor:c.line}}>
   <View style={{width:'100%',flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:4}}>
    <BrandMark/>
    <Text accessibilityRole="header" style={{flex:1,minWidth:84,fontSize:21,fontWeight:'700'}}>{t('여행도감')}</Text>
    <Tool icon="down" label={t('지역 필터')} caption={region||props.filtered||t('전체 지역')} expanded={panel==='regions'} buttonRef={el=>{triggers.current.regions=el;}} onPress={()=>openPanel('regions')}/>
    <Tool icon="more" label={t('도감 도구')} caption="" expanded={panel==='tools'} buttonRef={el=>{triggers.current.tools=el;}} onPress={()=>openPanel('tools')}/>
   </View>
   <View style={{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,minHeight:44,borderRadius:12,borderWidth:1,borderColor:c.line,backgroundColor:c.surface}}>
    <JournalIcon name="search" size={18} color={c.muted}/>
    <TextInput accessibilityLabel={t('여행 검색')} value={query} onChangeText={onQuery} placeholder={t('위치, 날짜, 여행제목, 여행평 검색')} placeholderTextColor={c.muted} returnKeyType="search" style={{flex:1,minWidth:0,minHeight:40,color:c.ink,fontSize:15}}/>
    {!!query&&<IconAction icon="close" label={t('검색어 지우기')} onPress={()=>onQuery('')}/>}
   </View>
  </View>;
 };
 const actions=(inSheet:boolean,manage?:()=>void)=><View style={{flexDirection:inSheet?'column':'row',alignItems:inSheet?'stretch':'center',flexWrap:inSheet?'nowrap':'wrap',gap:4,borderTopWidth:1,borderColor:c.line}}>
  {(inSheet||!tiles)&&<Tool icon="filter" label={t('정렬')} buttonRef={el=>{if(!inSheet)triggers.current.sort=el;}} onPress={()=>openPanel('sort')}/>
  }
  <Tool icon="plus" label={t('새 여행 기록')} onPress={()=>{setPanel(null);props.onCreate();}}/>
  <Tool icon="stamp" label={t('스탬프 도감')} onPress={()=>{setPanel(null);props.onStamps();}}/>
  {manage&&<Tool icon="select" label={t('사진첩 관리')} onPress={()=>{setPanel(null);manage();}}/>}
 </View>;
 return <PhotoSplashGate ready={albumPhotosReady} skip={albumSplashSeen.has(splashKey)} label={t('사진 불러오는 중')} maxWaitMs={6000} onShown={()=>{albumSplashSeen.add(splashKey);}}><View testID="travel-album" style={{alignSelf:'center',width:'100%',maxWidth:978,minHeight:420,gap:6,backgroundColor:c.paper}}>
  <PhotoBook key={JSON.stringify([region,position?.month??null])} api={api} photos={prints} owner={owner} authors={props.authors} provinces={provinces} activeRegion={region||props.filtered} onSelectRegion={name=>{if(props.filtered)props.onClearFilter();onPosition({region:region===name?'':name,month:position?.month});}} onStamps={props.onStamps} position={position??{region:''}} onPosition={onPosition} order={props.order}
    scopeLabel={[region||props.filtered||t('전체 지역'),month?month.replace('-','.'):t('전체 기간'),query.trim()].filter(Boolean).join(' · ')}
    onOpen={props.onOpen} onBulk={props.onBulk} onVisibility={props.onVisibility} visibilityBusy={props.visibilityBusy} visibilityErrors={props.visibilityErrors} tools={header()} footer={actions(false)} monthHeader={<View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8,borderBottomWidth:1,borderColor:c.line}}>
     <Tool icon="down" label={t('월 필터')} caption={month?month.replace('-','.'):t('전체 기간')} expanded={panel==='months'} buttonRef={el=>{triggers.current.months=el;}} onPress={()=>openPanel('months')}/>
     <Tool icon="filter" label={t('정렬')} caption={t(props.order.startsWith('region')?'지역순':'여행일순')} expanded={panel==='sort'} buttonRef={el=>{triggers.current.sort=el;}} onPress={()=>openPanel('sort')}/>
     <Text style={{marginLeft:'auto',fontSize:13,color:c.muted}}>{msg`여행 ${items.length}개`}</Text>
    </View>}>{manage=><>
   {panel&&<TravelSheet title={t(({regions:'지역 필터',months:'월 필터',sort:'정렬',tools:'도감 도구'})[panel])} onClose={closePanel} maxWidth={520}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18,gap:10}}>
    {panel==='tools'&&<>{actions(true,manage)}<Tool icon="down" label={t('월 필터')} onPress={()=>openPanel('months')}/></>}
    {panel==='months'&&['',...months].map(value=><Pressable accessibilityRole="button" key={value} accessibilityState={{selected:value===month}} onPress={()=>{onPosition({region,month:value});closePanel();}} style={{justifyContent:'center',borderBottomWidth:1,borderColor:c.line}}>
     <Text>{value?value.replace('-','.'):t('전체 기간')}</Text></Pressable>)}
    {panel==='regions'&&<View style={{flexDirection:'row',flexWrap:'wrap',columnGap:10}}>
     {['',...names].map(name=><Pressable key={name} accessibilityRole="button" accessibilityState={{selected:region===name}}
      onPress={()=>{if(props.filtered)props.onClearFilter();choose(name);}} style={{paddingHorizontal:9,justifyContent:'center'}}>
      <Text style={{color:region===name?c.ink:c.muted,fontWeight:region===name?'700':'400'}}>{name||t('전체 지역')}</Text>
     </Pressable>)}
    </View>}
    {panel==='sort'&&journalOrders.map(([id,label])=><Pressable key={id} accessibilityRole="radio" accessibilityState={{checked:props.order===id}} aria-checked={props.order===id} onPress={()=>props.onOrder(id)}
     style={{flexDirection:'row',alignItems:'center',gap:10}}><Text>{props.order===id?'●':'○'}</Text><Text>{t(label)}</Text></Pressable>)}
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:14}}>
     <Tool icon="more" label={t('설정')} onPress={()=>{setPanel(null);props.onSettings();}}/>
     {props.onMine&&<Tool icon="account" label={t('내 여행')} onPress={()=>{setPanel(null);props.onMine?.();}}/>}
     {(filtered||panel==='sort')&&<Tool icon="filter" label={t('정렬·검색 초기화')} onPress={()=>{props.onOrder('start_desc');reset();}}/>}

    </View>
    </ScrollView></TravelSheet>}
   {!!error&&<Notice message={error} retry={retry}/>}
   {!prints.length&&!props.failed&&!error&&(loading||reading?<PaperSkeleton label={t('사진 불러오는 중')} photo/>:
    <View style={{alignItems:'center',paddingVertical:40,gap:12}}>
     <Text>{query?t('검색 결과가 없어요'):region||props.filtered?t('이 지역에는 아직 여행 기록이 없어요.'):t('아직 표시할 내용이 없어요.')}</Text>
     {filtered&&<Tool icon="back" label={t('전체 여행 보기')} onPress={reset}/>}
    </View>)}
  </>}</PhotoBook>
 </View></PhotoSplashGate>;
}
