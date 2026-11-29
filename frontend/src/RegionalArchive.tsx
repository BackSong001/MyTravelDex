import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Image,Platform,TextInput,View,useWindowDimensions} from 'react-native';
import Text from './FontText';
import Pressable from './Feedback';
import {Action,IconAction,Notice} from './SocialUI';
import {PaperSkeleton} from './AlbumPage';
import PhotoBook from './PhotoBook';
import type {TravelApi} from './api';
import {usePrints} from './PhotoWall';
import {JournalIcon} from './Journal';
import {useThemeColors} from './ThemeContext';
import {msg,t} from './translate';
import {journalRegion,journalOrders,type JournalOrder} from './journalRecords';
import {provinceLabels} from './provinces';
import type {JournalOperation} from './bulkJournal';

export type ArchivePosition={region:string;photo?:string;back?:boolean};
type Actions={
 onOpen:(record:any,intent?:'edit'|'delete')=>void;
 onVisibility:(record:any,target:'private'|'public')=>void;
 visibilityBusy:ReadonlySet<string>;
 visibilityErrors:Record<string,{target:'private'|'public';message:string}>;
 onBulk:(ids:string[],op:JournalOperation)=>Promise<{done:string[];failed:string[]}>;
};
type Props=Actions&{
 api:TravelApi;records:any[];covers:Record<string,string>;owner?:string;loading:boolean;failed:boolean;
 position:ArchivePosition|null;bookmarks:Map<string,string>;onPosition:(next:ArchivePosition|null)=>void;
 query:string;onQuery:(q:string)=>void;order:JournalOrder;onOrder:(o:JournalOrder)=>void;
 filtered:string;onClearFilter:()=>void;onMine?:()=>void;
 drafts:boolean;onDrafts:()=>void;onStamps:()=>void;onCreate:()=>void;onSettings:()=>void;
 onRetryCover:(record:any)=>Promise<void>;
};
function Tool({icon,label,caption=label,onPress}:{icon:string;label:string;caption?:string;onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:5}}>
  <JournalIcon name={icon} size={18}/><Text style={{fontSize:14}}>{caption}</Text>
 </Pressable>;
}
function Volume({name,caption,uri,empty,onPress,retry,loading,label,id}:{name:string;caption:string;uri?:string;empty?:boolean;onPress:()=>void;retry?:()=>Promise<void>;loading:boolean;label:string;id:string}){
 const [failed,fail]=useState(false),[busy,work]=useState(false);
 useEffect(()=>fail(false),[uri]);
 return <View>
  <Pressable nativeID={id} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{paddingRight:3,paddingBottom:4,borderRadius:4,backgroundColor:empty?'#A69F94':'#563829'}}>
   <View style={{borderBottomWidth:3,borderRightWidth:1,borderColor:'#F0E9D9',borderRadius:3}}>
    <View style={{backgroundColor:empty?'#B6B0A5':'#5A382B',borderLeftWidth:8,borderLeftColor:empty?'#9E988D':'#44271E',paddingHorizontal:15,paddingTop:23,paddingBottom:12}}>
     <View style={{aspectRatio:1.05,borderWidth:1.5,borderColor:empty?'#C3BCB1':'#BEA272',backgroundColor:empty?'#E0DCD4':'#775442',marginBottom:9,overflow:'hidden'}}>
      {!!uri&&!failed&&<Image accessible={false} onError={()=>fail(true)} source={{uri}} style={{width:'100%',height:'100%'}} resizeMode="cover"/>}
     </View>
     <Text style={{fontSize:21,fontWeight:'700',color:empty?'#35312B':'#FFFBF3'}}>{name}</Text>
     <Text style={{fontSize:12,lineHeight:19,marginTop:3,color:empty?'#49443D':'#F0DDBB'}}>{caption}</Text>
    </View>
   </View>
  </Pressable>
  {!!retry&&!loading&&(!uri||failed)&&<Pressable accessibilityRole="button" disabled={busy} onPress={async()=>{
   work(true);try{await retry();fail(false);}catch{fail(true);}finally{work(false);}
  }} style={{justifyContent:'center'}}><Text>{t('대표사진 다시 불러오기')}</Text></Pressable>}
 </View>;
}

export default function RegionalArchive(props:Props){
 const {api,records,owner,covers,position,onPosition,onOpen,onBulk,loading,drafts,query,onQuery}=props;
 const c=useThemeColors(),{width,fontScale}=useWindowDimensions(),region=position?.region;
 const [panel,setPanel]=useState<'search'|'sort'|null>(null),[all,setAll]=useState(true),[manage,setManage]=useState(false);
 const {bookmarks}=props,returnFocus=useRef('');
 const completed=useMemo(()=>records.filter(r=>r.status==='complete'&&!drafts),[records,drafts]);
 const {prints,error,retry,loading:reading}=usePrints(api,completed,owner);
 const groups=useMemo(()=>{
  const groups=new Map<string,any[]>();
  for(const record of completed){const label=journalRegion(record);if(!groups.has(label))groups.set(label,[]);groups.get(label)!.push(record);}
  return groups;
 },[completed]);
 const regionalPhotos=useMemo(()=>{
  const byId=new Map(completed.map(r=>[r.id,journalRegion(r)])),pages=new Map<string,typeof prints>();
  for(const photo of prints){const name=byId.get(photo.record.id);if(!name)continue;if(!pages.has(name))pages.set(name,[]);pages.get(name)!.push(photo);}
  return pages;
 },[prints,completed]);
 const names=Array.from(new Set([...groups.keys(),...(!query&&!props.filtered&&all?Object.values(provinceLabels).map(p=>p.name):[])]));
 const items=region?groups.get(region)??[]:[],photos=region?regionalPhotos.get(region)??[]:[];
 const current=photos.find(p=>p.id===position?.photo)??photos[0];
 const owned=items.filter(r=>!!owner&&r.owner_id===owner);
 const cols=width<=340||fontScale>=1.5?1:width>=1100?4:width>=720?3:2;
 function openRegion(name:string){
  returnFocus.current='dex-region-'+name;setManage(false);onPosition({region:name,photo:bookmarks.get(name)});
 }
 function exit(){
  if(region){
   returnFocus.current='dex-region-'+region;
   if(current)bookmarks.set(region,current.id);
  }
  setManage(false);onPosition(null);
 }
 useEffect(()=>{
  if(region||!returnFocus.current||Platform.OS!=='web')return;
  const id=returnFocus.current;returnFocus.current='';
  const frame=requestAnimationFrame(()=>document.getElementById(id)?.focus({preventScroll:true}));
  return()=>cancelAnimationFrame(frame);
 },[region]);
 if(region&&!drafts)return <View>
  <View style={{flexDirection:'row',alignItems:'center',gap:9}}>
   <IconAction icon="back" label={t('여행도감으로')} onPress={exit}/>
   <Text accessibilityRole="header" accessibilityLabel={msg`${region} 사진첩`} style={{flex:1,fontSize:23,fontWeight:'700'}}>{region}</Text>
   {!!owned.length&&<IconAction icon={manage?'close':'more'} label={manage?t('관리 닫기'):t('사진첩 관리')} onPress={()=>setManage(!manage)}/>}
  </View>
  {!manage&&!!error&&<Notice message={error} retry={retry}/>}
  {manage?<BookManagement items={owned} covers={covers} onBulk={onBulk} onOpen={onOpen} onVisibility={props.onVisibility} visibilityBusy={props.visibilityBusy} visibilityErrors={props.visibilityErrors}/>:
   current?<PhotoBook key={region} api={api} pages={photos} photo={current.id} back={!!position?.back} onExit={exit} onDetail={onOpen}
    onChange={(photo,back)=>{bookmarks.set(region,photo);onPosition({region,photo,back});}}/>:
   props.failed||error?null:loading||reading?<PaperSkeleton label={t('사진 불러오는 중')} photo/>:
   <View style={{alignItems:'center',paddingVertical:64,gap:22}}><Text>{t('이 지역에는 아직 여행 기록이 없어요.')}</Text><Tool icon="stamp" label={t('스탬프 도감')} onPress={props.onStamps}/></View>}
 </View>;
 const flipPanel=(next:'search'|'sort')=>setPanel(old=>old===next?null:next);
 const entries=drafts?records.filter(r=>r.status==='draft').map(r=>({id:r.id,name:r.title||t('제목 없는 여행'),record:r})):
  names.map(name=>({id:name,name,record:groups.get(name)?.[0]}));
 return <View testID="regional-bookshelf" style={{gap:18}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:4}}>
   {drafts&&<IconAction icon="back" label={t('완료된 여행 보기')} onPress={props.onDrafts}/>}
   <Text accessibilityRole="header" style={{fontSize:width>=900?36:27,fontWeight:'700',flex:1}}>{drafts?t('임시저장'):t('도감')}</Text>
   <IconAction icon="search" label={t('여행 찾기')} selected={panel==='search'} onPress={()=>flipPanel('search')}/>
   <IconAction icon="filter" label={t('필터')} selected={panel==='sort'} onPress={()=>flipPanel('sort')}/>
  </View>
  {panel==='search'&&<View style={{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:c.line}}>
   <TextInput autoFocus accessibilityLabel={t('여행 검색')} value={query} onChangeText={onQuery} placeholder={t('제목, 한줄평, 지역 또는 장소 검색')} placeholderTextColor={c.muted} style={{flex:1,minWidth:0,minHeight:48,color:c.ink,fontSize:16}}/>
   <IconAction icon="close" label={t('검색어 지우기')} onPress={()=>onQuery('')}/>
  </View>}
  {panel==='sort'&&<View style={{gap:6,borderTopWidth:1,borderBottomWidth:1,borderColor:c.line,paddingVertical:8}}>
   {journalOrders.map(([key,label])=><Pressable key={key} accessibilityRole="radio" accessibilityState={{checked:props.order===key}} aria-checked={props.order===key} onPress={()=>props.onOrder(key)} style={{flexDirection:'row',alignItems:'center',gap:10}}>
    <Text>{props.order===key?'●':'○'}</Text><Text>{t(label)}</Text></Pressable>)}
   <Tool icon="album" label={all?t('기록 있는 지역만 보기'):t('모든 지역 보기')} onPress={()=>setAll(!all)}/>
   <Tool icon="filter" label={t('정렬·검색 초기화')} onPress={()=>{onQuery('');props.onOrder('start_desc');props.onClearFilter();}}/>
   <Tool icon="more" label={t('설정')} onPress={props.onSettings}/>
  </View>}
  {!!props.filtered&&<Tool icon="close" caption={props.filtered+' ×'} label={t('선택 지역 해제')} onPress={props.onClearFilter}/>}
  <View style={{flexDirection:'row',alignItems:'center',gap:18,flexWrap:'wrap'}}>
   <Tool icon="stamp" label={t('스탬프 도감')} caption={t('스탬프')} onPress={props.onStamps}/>
   {!!owner&&!drafts&&<Tool icon="write" label={t('임시저장 복구')} caption={t('초안')} onPress={props.onDrafts}/>}
   <Tool icon="plus" label={t('새 여행 기록')} caption={t('기록 추가')} onPress={props.onCreate}/>
   {props.onMine&&<Tool icon="account" label={t('내 여행')} onPress={props.onMine}/>}
  </View>
  {!!query&&panel!=='search'&&<Tool icon="close" label={t('검색어 지우기')} caption={query+' ×'} onPress={()=>onQuery('')}/>}
  {error&&<Notice message={error} retry={retry}/>}
  {props.failed?null:loading&&!records.length?<PaperSkeleton label={t('여행 기록 불러오는 중')} photo/>:
   entries.length?<View style={{marginTop:10,gap:28}}>{entries.filter((_,i)=>i%cols===0).map((first,index)=><View key={first.id} style={{flexDirection:'row',gap:width>=720?28:18}}>
    {Array.from({length:cols},(_,col)=>{const row=entries[index*cols+col];return <View key={row?.id??col} style={{flex:1,minWidth:0}}>{row&&
     <Volume name={row.name} id={'dex-region-'+row.id} empty={!row.record} label={drafts?row.name:msg`${row.name} 사진첩 열기`}
      caption={drafts?row.record.start_date:!row.record?t('아직 기록 없음'):reading||error?t('사진'):msg`여행 사진 ${regionalPhotos.get(row.name)?.length??0}장`} uri={covers[row.record?.id]} loading={loading} retry={row.record&&!drafts?()=>props.onRetryCover(row.record):undefined}
      onPress={()=>drafts?onOpen(row.record):openRegion(row.name)}/>}</View>;})}
   </View>)}</View>:<Text style={{color:c.muted,paddingVertical:28}}>{query?t('검색 결과가 없어요'):t('아직 표시할 내용이 없어요.')}</Text>}
 </View>;
}

function BookManagement({items,covers,onBulk,onOpen,onVisibility,visibilityBusy,visibilityErrors}:{items:any[];covers:Props['covers']}&Actions){
 const c=useThemeColors(),live=useRef(true),locked=useRef(false);
 const [selected,select]=useState<string[]>([]),[pending,confirm]=useState<JournalOperation|null>(null),[working,work]=useState(false),[message,report]=useState('');
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const targets=items.filter(r=>selected.includes(r.id));
 async function run(){
  if(!pending||locked.current||!targets.length)return;
  locked.current=true;work(true);
  try{
   const {done,failed}=await onBulk(targets.map(r=>r.id),pending);
   if(!live.current)return;
   select(failed);confirm(null);report(failed.length?msg`${done.length}개 완료 · ${failed.length}개를 다시 시도해 주세요.`:msg`${done.length}개 완료`);
  }catch{if(live.current)report(t('처리 결과를 확인하지 못했어요. 다시 시도해 주세요.'));}
  finally{locked.current=false;if(live.current)work(false);}
 }
 return <View style={{gap:12}}>
  <Text style={{fontSize:15,fontWeight:'700',color:c.ink}}>{msg`선택한 내 여행 ${targets.length}건`}</Text>
  {items.map(r=><View key={r.id}><Pressable disabled={!!pending||working} accessibilityRole="checkbox" aria-checked={selected.includes(r.id)} accessibilityState={{checked:selected.includes(r.id)}} accessibilityLabel={r.title||t('제목 없는 여행')}
   onPress={()=>{select(ids=>ids.includes(r.id)?ids.filter(id=>id!==r.id):[...ids,r.id]);report('');}}
   style={{flexDirection:'row',alignItems:'center',gap:12,borderBottomWidth:1,borderColor:c.line}}>
   <View style={{width:74,aspectRatio:1.22,backgroundColor:c.warm}}>{!!covers[r.id]&&<Image accessible={false} source={{uri:covers[r.id]}} style={{width:'100%',height:'100%'}}/>}</View>
   <View style={{flex:1,gap:4}}><Text style={{fontWeight:'700'}}>{r.title||t('제목 없는 여행')}</Text><Text style={{color:c.muted,fontSize:13}}>{r.start_date}</Text></View>
   <Text style={{fontSize:20,color:c.ink}}>{selected.includes(r.id)?'☑':'□'}</Text>
  </Pressable>
   {!pending&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
    <Tool icon="write" label={msg`${r.title||t('제목 없는 여행')} 수정`} caption={t('기록 수정')} onPress={()=>onOpen(r,'edit')}/>
    <Pressable accessibilityRole="button" disabled={working||visibilityBusy.has(r.id)} onPress={()=>onVisibility(r,visibilityErrors[r.id]?.target??(r.visibility==='private'?'public':'private'))} style={{justifyContent:'center'}}><Text>{visibilityErrors[r.id]?t('다시 시도'):r.visibility==='private'?t('공개로 변경'):t('비공개로 변경')}</Text></Pressable>
    <Tool icon="close" label={msg`${r.title||t('제목 없는 여행')} 삭제`} caption={t('기록 삭제')} onPress={()=>onOpen(r,'delete')}/>
   </View>}
   {!!visibilityErrors[r.id]&&<Text accessibilityRole="alert" style={{color:c.error}}>{visibilityErrors[r.id].message}</Text>}
  </View>)}
  {pending?<><Text accessibilityRole="header" style={{fontSize:17,fontWeight:'700',color:c.ink}}>{pending==='delete'?msg`선택한 여행 ${targets.length}개를 삭제할까요?`:msg`선택한 여행 ${targets.length}개를 비공개로 바꿀까요?`}</Text>
   <Text style={{color:c.muted}}>{targets.map(r=>r.title||t('제목 없는 여행')).join(' · ')}</Text>
   {pending==='delete'&&<Text style={{color:c.error}}>{t('삭제한 여행과 사진은 복구할 수 없어요.')}</Text>}
   <Action label={pending==='delete'?t('삭제 확인'):t('비공개 확인')} primary disabled={working||!targets.length} onPress={()=>void run()}/><Action label={t('취소')} disabled={working} onPress={()=>confirm(null)}/>
   </>:<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Action label={t('선택 비공개')} disabled={!targets.length} onPress={()=>confirm('private')}/><Action label={t('선택 삭제')} disabled={!targets.length} onPress={()=>confirm('delete')}/></View>}
  {!!message&&<Text accessibilityLiveRegion="polite" style={{color:c.ink}}>{message}</Text>}
 </View>;
}
