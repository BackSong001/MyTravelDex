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
import type {JournalOperation} from './bulkJournal';

export type ArchivePosition={region:string;month?:string;reader?:PrintPosition|null};
export type ArchiveActions={
 onOpen:(record:any,intent?:'edit'|'delete')=>void;
 onVisibility:(record:any,target:'private'|'public')=>void;
 visibilityBusy:ReadonlySet<string>;
 visibilityErrors:Record<string,{target:'private'|'public';message:string}>;
 onBulk:(ids:string[],op:JournalOperation)=>Promise<{done:string[];failed:string[]}>;
};
type Props=ArchiveActions&{
 api:TravelApi;records:any[];owner?:string;loading:boolean;failed:boolean;
 position:ArchivePosition|null;onPosition:(next:ArchivePosition|null)=>void;
 query:string;onQuery:(q:string)=>void;order:JournalOrder;onOrder:(o:JournalOrder)=>void;tiles:boolean;
 filtered:string;onClearFilter:()=>void;onMine?:()=>void;
 drafts:boolean;onDrafts:()=>void;onStamps:()=>void;onCreate:()=>void;onSettings:()=>void;
};
type Panel='regions'|'search'|'sort'|'months'|'tools';
type ToolRef=React.ElementRef<typeof Pressable>;
function Tool({icon,label,caption=label,onPress,expanded,buttonRef}:{icon:string;label:string;caption?:string;onPress:()=>void;expanded?:boolean;buttonRef?:React.Ref<ToolRef>}){
 return <Pressable ref={buttonRef} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
  {...(expanded!==undefined&&{accessibilityState:{expanded},'aria-expanded':expanded})}
  style={{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:5,maxWidth:'100%'}}>
  <JournalIcon name={icon} size={18}/>{!!caption&&<Text style={{fontSize:14,flexShrink:1,fontWeight:expanded?'700':'500'}}>{caption}</Text>}
 </Pressable>;
}
export default function RegionalArchive(props:Props){
 const {api,records,owner,position,onPosition,loading,drafts,query,onQuery,tiles}=props;
 const c=useThemeColors(),region=position?.region??'';
 const [panel,setPanel]=useState<Panel|null>(null);
 const opener=useRef<Panel>('regions');
 const returnTo=useRef<Panel|null>(null);
 const triggers=useRef<Partial<Record<Panel,ToolRef|null>>>({});
 const completed=useMemo(()=>records.filter(r=>r.status==='complete'&&!drafts),[records,drafts]);
 const {width,fontScale}=useWindowDimensions();
 const inRegion=useMemo(()=>region?completed.filter(r=>journalRegion(r)===region):completed,[completed,region]);
 const months=useMemo(()=>[...new Set(inRegion.map(r=>String(r.start_date??'').slice(0,7)).filter(Boolean))].sort().reverse(),[inRegion]);
 const month=position?.month??(tiles?'':months[0]??'');
 const items=useMemo(()=>month?inRegion.filter(r=>r.start_date?.startsWith(month)):inRegion,[inRegion,month]);
 const wide=width>=1000&&fontScale<1.5;
 const {prints,error,retry,loading:reading}=usePrints(api,items,owner);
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
  return <View style={{width:'100%',flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:4,borderBottomWidth:1,borderColor:c.line}}>
   {drafts?<IconAction icon="back" label={t('완료된 여행 보기')} onPress={props.onDrafts}/>:<BrandMark/>}
   <Text accessibilityRole="header" style={{flex:1,minWidth:84,fontSize:21,fontWeight:'700'}}>{t(drafts?'임시저장':'여행도감')}</Text>
   {!drafts&&<Tool icon="down" label={t('지역 필터')} caption={region||props.filtered||t('전체 지역')} expanded={panel==='regions'} buttonRef={el=>{triggers.current.regions=el;}} onPress={()=>openPanel('regions')}/>}
   {!drafts&&<Tool icon="more" label={t('도감 도구')} caption="" expanded={panel==='tools'} buttonRef={el=>{triggers.current.tools=el;}} onPress={()=>openPanel('tools')}/>}
  </View>;
 };
 const actions=(inSheet:boolean,manage?:()=>void)=><View style={{flexDirection:inSheet?'column':'row',alignItems:inSheet?'stretch':'center',flexWrap:inSheet?'nowrap':'wrap',gap:4,borderTopWidth:1,borderColor:c.line}}>
  <Tool icon="search" label={t('여행 찾기')} buttonRef={el=>{if(!inSheet)triggers.current.search=el;}} onPress={()=>openPanel('search')}/>
  {(inSheet||!tiles)&&<Tool icon="filter" label={t('정렬')} buttonRef={el=>{if(!inSheet)triggers.current.sort=el;}} onPress={()=>openPanel('sort')}/>}
  <Tool icon="plus" label={t('새 여행 기록')} onPress={()=>{setPanel(null);props.onCreate();}}/>
  {!!owner&&<Tool icon="write" label={t('임시저장 복구')} onPress={()=>{setPanel(null);props.onDrafts();}}/>}
  <Tool icon="stamp" label={t('스탬프 도감')} onPress={()=>{setPanel(null);props.onStamps();}}/>
  {manage&&<Tool icon="select" label={t('사진첩 관리')} onPress={()=>{setPanel(null);manage();}}/>}
 </View>;
 return <View testID="travel-album" style={{alignSelf:'center',width:'100%',maxWidth:978,gap:6,backgroundColor:c.paper}}>
  {drafts&&header()}
  {drafts?<View style={{gap:6}}>
   {loading&&!records.length?<PaperSkeleton label={t('여행 기록 불러오는 중')}/>:records.filter(r=>r.status==='draft').map(r=>
    <Pressable key={r.id} accessibilityRole="button" onPress={()=>props.onOpen(r)} style={{paddingVertical:12,borderBottomWidth:1,borderColor:c.line}}>
     <Text style={{fontWeight:'600'}}>{r.title||t('제목 없는 여행')}</Text><Text style={{color:c.muted}}>{r.start_date}</Text>
    </Pressable>)}
   {!loading&&!props.failed&&!records.some(r=>r.status==='draft')&&<Text>{t('아직 표시할 내용이 없어요.')}</Text>}
  </View>:<PhotoBook key={JSON.stringify([region,position?.month??null])} api={api} photos={prints} owner={owner} position={position??{region:''}} onPosition={onPosition} order={props.order}
    scopeLabel={[region||props.filtered||t('전체 지역'),month?month.replace('-','.'):t('전체 기간'),query.trim()].filter(Boolean).join(' · ')}
    onOpen={props.onOpen} onBulk={props.onBulk} onVisibility={props.onVisibility} visibilityBusy={props.visibilityBusy} visibilityErrors={props.visibilityErrors} tools={header()} footer={actions(false)} monthHeader={tiles?<View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8,borderBottomWidth:1,borderColor:c.line}}>
     <Tool icon="down" label={t('월 필터')} caption={month?month.replace('-','.'):t('전체 기간')} expanded={panel==='months'} buttonRef={el=>{triggers.current.months=el;}} onPress={()=>openPanel('months')}/>
     <Tool icon="filter" label={t('정렬')} caption={t(props.order.startsWith('region')?'지역순':'여행일순')} expanded={panel==='sort'} buttonRef={el=>{triggers.current.sort=el;}} onPress={()=>openPanel('sort')}/>
     <Text style={{marginLeft:'auto',fontSize:13,color:c.muted}}>{msg`여행 ${items.length}개`}</Text>
    </View>:!!months.length&&<View style={{minWidth:wide?125:0,marginBottom:6}}>
    <Text style={{color:c.focus,fontSize:13}}>{month.slice(0,4)}</Text>
    <View style={{flexDirection:wide?'column':'row',alignItems:wide?'flex-start':'center',flexWrap:'wrap',gap:8}}>
     <Pressable accessibilityRole="button" accessibilityLabel={t('월 필터')} ref={el=>{triggers.current.months=el;}} onPress={()=>openPanel('months')} style={{flexDirection:'row',alignItems:'baseline',gap:5}}>
      <Text style={{fontFamily:bookType,fontSize:wide?70:54,lineHeight:wide?78:62,color:c.ink}}>{month?Number(month.slice(5)):t('전체')}</Text>{!!month&&<Text>{t('월')}</Text>}
     </Pressable>
     <Text style={{color:c.muted,fontSize:13}}>{msg`여행 ${items.length}개`}</Text>
     {months.length>1&&<View style={{marginLeft:wide?0:'auto'}}><Tool icon="next" label={t('다른 달')} caption={(months[months.indexOf(month)+1]??months[0]).replace('-','.')} onPress={()=>onPosition({region,month:months[months.indexOf(month)+1]??months[0]})}/></View>}
    </View>
   </View>}>{manage=><>
   {panel&&<TravelSheet title={t(({regions:'지역 필터',months:'월 필터',search:'여행 찾기',sort:'정렬',tools:'도감 도구'})[panel])} onClose={closePanel} maxWidth={520}>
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
    {panel==='search'&&<View style={{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:c.line}}>
     <TextInput autoFocus accessibilityLabel={t('여행 검색')} value={query} onChangeText={onQuery} placeholder={t('제목, 한줄평, 지역 또는 장소 검색')} placeholderTextColor={c.muted} style={{flex:1,minWidth:0,minHeight:48,color:c.ink,fontSize:16}}/>
     <IconAction icon="close" label={t('검색어 지우기')} onPress={()=>onQuery('')}/>
    </View>}
    {panel==='sort'&&journalOrders.map(([id,label])=><Pressable key={id} accessibilityRole="radio" accessibilityState={{checked:props.order===id}} aria-checked={props.order===id} onPress={()=>props.onOrder(id)}
     style={{flexDirection:'row',alignItems:'center',gap:10}}><Text>{props.order===id?'●':'○'}</Text><Text>{t(label)}</Text></Pressable>)}
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:14}}>
     <Tool icon="more" label={t('설정')} onPress={()=>{setPanel(null);props.onSettings();}}/>
     {props.onMine&&<Tool icon="account" label={t('내 여행')} onPress={()=>{setPanel(null);props.onMine?.();}}/>}
     {(filtered||panel==='sort')&&<Tool icon="filter" label={t('정렬·검색 초기화')} onPress={()=>{props.onOrder('start_desc');reset();}}/>}

    </View>
    </ScrollView></TravelSheet>}
   {!!query&&panel!=='search'&&<Tool icon="close" label={t('검색어 지우기')} caption={query+' ×'} onPress={()=>onQuery('')}/>}
   {!!error&&<Notice message={error} retry={retry}/>}
   {!prints.length&&!props.failed&&!error&&(loading||reading?<PaperSkeleton label={t('사진 불러오는 중')} photo/>:
    <View style={{alignItems:'center',paddingVertical:40,gap:12}}>
     <Text>{query?t('검색 결과가 없어요'):region||props.filtered?t('이 지역에는 아직 여행 기록이 없어요.'):t('아직 표시할 내용이 없어요.')}</Text>
     {filtered&&<Tool icon="back" label={t('전체 여행 보기')} onPress={reset}/>}
    </View>)}
  </>}</PhotoBook>}
 </View>;
}
