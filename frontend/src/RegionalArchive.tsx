import React,{useMemo,useRef,useState} from 'react';
import {Platform,TextInput,View} from 'react-native';
import Text from './FontText';
import Pressable from './Feedback';
import {IconAction,Notice} from './SocialUI';
import {bookType,PaperSkeleton} from './AlbumPage';
import PhotoBook from './PhotoBook';
import type {TravelApi} from './api';
import {usePrints,type PrintPosition} from './PhotoWall';
import {JournalIcon} from './Journal';
import {useThemeColors} from './ThemeContext';
import {t} from './translate';
import {journalRegion,journalOrders,type JournalOrder} from './journalRecords';
import {provinceLabels} from './provinces';
import type {JournalOperation} from './bulkJournal';

export type ArchivePosition={region:string;reader?:PrintPosition|null};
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
 query:string;onQuery:(q:string)=>void;order:JournalOrder;onOrder:(o:JournalOrder)=>void;
 filtered:string;onClearFilter:()=>void;onMine?:()=>void;
 drafts:boolean;onDrafts:()=>void;onStamps:()=>void;onCreate:()=>void;onSettings:()=>void;
};
function Tool({icon,label,caption=label,onPress}:{icon:string;label:string;caption?:string;onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:5}}>
  <JournalIcon name={icon} size={18}/><Text style={{fontSize:14}}>{caption}</Text>
 </Pressable>;
}
export default function RegionalArchive(props:Props){
 const {api,records,owner,position,onPosition,loading,drafts,query,onQuery}=props;
 const c=useThemeColors(),region=position?.region??'';
 const [panel,setPanel]=useState<'regions'|'search'|'sort'|null>(null);
 const trigger=useRef<React.ElementRef<typeof Pressable>>(null);
 const completed=useMemo(()=>records.filter(r=>r.status==='complete'&&!drafts),[records,drafts]);
 const items=useMemo(()=>region?completed.filter(r=>journalRegion(r)===region):completed,[completed,region]);
 const {prints,error,retry,loading:reading}=usePrints(api,items,owner);
 const names=useMemo(()=>Array.from(new Set([...completed.map(journalRegion),...Object.values(provinceLabels).map(p=>p.name)])),[completed]);
 function choose(name:string){
  onPosition(name?{region:name}:null);setPanel(null);
  if(Platform.OS==='web')requestAnimationFrame(()=>trigger.current?.focus());
 }
 const flip=(next:typeof panel)=>setPanel(current=>current===next?null:next);
 const filters=<Pressable ref={trigger} accessibilityRole="button" accessibilityLabel={t('지역 필터')} accessibilityState={{expanded:panel==='regions'}}
  onPress={()=>flip('regions')} style={{flexDirection:'row',alignItems:'center',gap:10}}>
  <Text style={{fontSize:17,fontWeight:'600'}}>{region||props.filtered||t('전체 지역')}</Text><JournalIcon name="down" size={18}/>
 </Pressable>;
 return <View testID="travel-album" style={{alignSelf:'center',width:'100%',maxWidth:978,gap:6,backgroundColor:c.paper}}>
  <View style={{flexDirection:'row',alignItems:'center'}}>
   {drafts&&<IconAction icon="back" label={t('완료된 여행 보기')} onPress={props.onDrafts}/>}
   <Text accessibilityRole="header" style={{flex:1,fontFamily:bookType,fontSize:30,fontWeight:'700'}}>{t(drafts?'임시저장':'여행도감')}</Text>
   {!!owner&&!drafts&&<IconAction icon="write" label={t('임시저장 복구')} onPress={props.onDrafts}/>}
   <IconAction icon="stamp" label={t('스탬프 도감')} onPress={props.onStamps}/>
  </View>
  {drafts?<View style={{gap:6}}>
   {loading&&!records.length?<PaperSkeleton label={t('여행 기록 불러오는 중')}/>:records.filter(r=>r.status==='draft').map(r=>
    <Pressable key={r.id} accessibilityRole="button" onPress={()=>props.onOpen(r)} style={{paddingVertical:12,borderBottomWidth:1,borderColor:c.line}}>
     <Text style={{fontWeight:'600'}}>{r.title||t('제목 없는 여행')}</Text><Text style={{color:c.muted}}>{r.start_date}</Text>
    </Pressable>)}
   {!loading&&!props.failed&&!records.some(r=>r.status==='draft')&&<Text>{t('아직 표시할 내용이 없어요.')}</Text>}
   <Tool icon="plus" label={t('새 여행 기록')} onPress={props.onCreate}/>
  </View>:<PhotoBook key={region} api={api} items={items} photos={prints} owner={owner} position={position??{region:''}} onPosition={onPosition}
    onOpen={props.onOpen} onBulk={props.onBulk} onVisibility={props.onVisibility} visibilityBusy={props.visibilityBusy} visibilityErrors={props.visibilityErrors} tools={filters}>
   {panel&&<View style={{gap:8,borderTopWidth:1,borderBottomWidth:1,borderColor:c.line,paddingVertical:10}}>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>
     <Tool icon="map" label={t('지역')} onPress={()=>flip('regions')}/>
     <Tool icon="search" label={t('여행 찾기')} onPress={()=>flip('search')}/>
     <Tool icon="filter" label={t('정렬')} onPress={()=>flip('sort')}/>
     <Tool icon="close" label={t('닫기')} onPress={()=>setPanel(null)}/>
    </View>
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
     <Tool icon="plus" label={t('새 여행 기록')} onPress={props.onCreate}/>
     <Tool icon="more" label={t('설정')} onPress={props.onSettings}/>
     {props.onMine&&<Tool icon="account" label={t('내 여행')} onPress={props.onMine}/>}
     {(!!query||!!region||!!props.filtered||panel==='sort')&&<Tool icon="filter" label={t('정렬·검색 초기화')} onPress={()=>{onQuery('');props.onOrder('start_desc');props.onClearFilter();choose('');}}/>}
    </View>
   </View>}
   {!!query&&panel!=='search'&&<Tool icon="close" label={t('검색어 지우기')} caption={query+' ×'} onPress={()=>onQuery('')}/>}
   {!!error&&<Notice message={error} retry={retry}/>}
   {!prints.length&&!props.failed&&!error&&(loading||reading?<PaperSkeleton label={t('사진 불러오는 중')} photo/>:
    <View style={{alignItems:'center',paddingVertical:40,gap:12}}>
     <Text>{query?t('검색 결과가 없어요'):region||props.filtered?t('이 지역에는 아직 여행 기록이 없어요.'):t('아직 표시할 내용이 없어요.')}</Text>
     <Tool icon="plus" label={t('새 여행 기록')} onPress={props.onCreate}/>
    </View>)}
  </PhotoBook>}
 </View>;
}
