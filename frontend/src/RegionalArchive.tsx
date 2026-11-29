import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Image,Platform,View,useWindowDimensions} from 'react-native';
import Text from './FontText';
import Pressable from './Feedback';
import {Action,IconAction,Notice} from './SocialUI';
import {bookType,PaperSkeleton} from './AlbumPage';
import type {TravelApi} from './api';
import {PrintReader,PrintTile,usePrints,type Print,type PrintSource,type PrintPosition} from './PhotoWall';
import Postmark,{archiveInk} from './Postmark';
import {JournalIcon} from './Journal';
import {useThemeColors} from './ThemeContext';
import {msg,t} from './translate';
import {journalRegion} from './journalRecords';
import {provinceLabels} from './provinces';
import type {JournalOperation} from './bulkJournal';

export type ArchivePosition={region:string;origin?:string;print?:PrintPosition|null};
type Props={
 api:TravelApi;
 records:any[];covers:Record<string,string>;owner?:string;loading:boolean;restricted:boolean;
 position:ArchivePosition|null;onPosition:(next:ArchivePosition|null)=>void;onOpen:(record:any)=>void;
 onBulk:(ids:string[],op:JournalOperation)=>Promise<{done:string[];failed:string[]}>;
 onSearch:()=>void;onMore:()=>void;onRetryCover:(record:any)=>Promise<void>;
};

function IndexEntry({record,uri,label,id,large=false,single=false,wide=false,title,caption,onPress,retry,loading}:{
 record?:any;uri?:string;label:string;id:string;large?:boolean;single?:boolean;wide?:boolean;title:string;caption?:string;
 onPress:()=>void;retry:Props['onRetryCover'];loading:boolean;
}){
 const c=useThemeColors(),[failed,setFailed]=useState(false),[working,setWorking]=useState(false);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>setFailed(false),[record?.id,uri]);
 const date=record?.start_date,ink=archiveInk(c.paper!=='#FFFFFF');
 const hasPhoto=!!uri&&!failed;
 const photo=<View style={{aspectRatio:large?(wide?1.62:1.43):single?1:1.58,backgroundColor:c.warm,justifyContent:'center',alignItems:'center'}}>
  {hasPhoto?<Image key={attempt} accessible={false} source={{uri}} onError={()=>setFailed(true)} resizeMode="cover" style={{width:'100%',height:'100%'}}/>:
    record&&loading?<PaperSkeleton label={t('사진 불러오는 중')}/>:<JournalIcon name="album" size={24} color={c.muted}/>}
 </View>;
 const words=<View style={{flexShrink:1,gap:large?10:3,paddingHorizontal:large?10:0,paddingVertical:large?8:3}}>
  <Text style={{fontFamily:large?bookType:undefined,fontSize:large?27:18,lineHeight:large?36:25,fontWeight:'700',color:c.ink}}>{title}</Text>
  {!!caption&&<Text style={{fontSize:13,lineHeight:19,color:c.muted}}>{caption}</Text>}
 </View>;
 return <View testID={large?'recent-postcard':undefined}>
  <Pressable nativeID={id} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
   style={large?{padding:5,borderColor:c.line,borderWidth:1,backgroundColor:c.paper==='#FFFFFF'?'#FFFCF5':c.sheet}:single?{flexDirection:'row',alignItems:'center',gap:16}:undefined}>
   {single?<View style={{width:'39%'}}>{photo}</View>:photo}
   {large?<View style={{minHeight:76,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:4,flexWrap:'wrap'}}>
    {words}<Postmark place={record?.locations?.place_name} date={date}/>
   </View>:words}
  </Pressable>
  {!!record&&!hasPhoto&&!loading&&<Pressable accessibilityRole="button" disabled={working} onPress={async()=>{
   if(working)return;setWorking(true);
   try{await retry(record);setAttempt(n=>n+1);setFailed(false);}
   catch{setFailed(true);}finally{setWorking(false);}
  }} style={{justifyContent:'center',alignSelf:'flex-start'}}><Text style={{color:ink}}>{t('대표사진 다시 불러오기')}</Text></Pressable>}
 </View>;
}

export default function RegionalArchive({api,records,covers,owner,loading,restricted,position,onPosition,onOpen,onBulk,onSearch,onMore,onRetryCover}:Props){
 const c=useThemeColors(),{width,fontScale}=useWindowDimensions();
 const [all,showAll]=useState(false),[manage,setManage]=useState(false);
 const origin=useRef<string|null>(null);
 const groups=useMemo(()=>{
  const map=new Map<string,any[]>();
  for(const record of records){
   if(record.status!=='complete')continue;
   const name=journalRegion(record);
   if(!map.has(name))map.set(name,[]);
   map.get(name)!.push(record);
  }
  return map;
 },[records]);
 const latest=useMemo(()=>records.reduce((best,r)=>r.status==='complete'&&(!best||r.start_date>best.start_date)?r:best,null),[records]);
 const region=position?.region,items=region?groups.get(region)??[]:[];
 const allRegions=Array.from(new Set([...groups.keys(),...Object.values(provinceLabels).map(p=>p.name)]));
 const names=!restricted&&(all||!groups.size)?allRegions:Array.from(groups.keys());
 const single=width<=340||fontScale>=1.5,wide=width>=900&&!single;
 const heading={fontFamily:bookType,fontSize:wide?50:38,lineHeight:wide?64:52,fontWeight:'700' as const,color:c.ink};
 const section={fontFamily:bookType,fontSize:26,fontWeight:'700' as const,color:c.ink};
 function enter(name:string,id:string){origin.current=id;setManage(false);onPosition({region:name,origin:id});}
 useEffect(()=>{
  if(region||!origin.current||Platform.OS!=='web')return;
  const id=origin.current;origin.current=null;
  const frame=requestAnimationFrame(()=>document.getElementById(id)?.focus({preventScroll:true}));
  return ()=>cancelAnimationFrame(frame);
 },[region]);
 if(!region)return <View style={{gap:18}}>
  <View style={{flexDirection:'row',alignItems:'center',borderBottomWidth:1,borderColor:c.line,paddingBottom:10}}>
   <Text accessibilityRole="header" style={[heading,{flex:1}]}>{t('여행도감')}</Text>
   <IconAction icon="search" label={t('여행 찾기')} onPress={onSearch}/><IconAction icon="more" label={t('도감 도구')} onPress={onMore}/>
  </View>
  {loading&&!records.length?<PaperSkeleton label={t('여행 기록 불러오는 중')} photo/>:<View style={{flexDirection:wide?'row':'column',alignItems:'stretch',gap:wide?56:28}}>
   {!!latest&&<View style={[{gap:14},wide&&{flex:1.62,minWidth:0}]}>
    <Text accessibilityRole="header" style={{fontSize:14,color:archiveInk(c.paper!=='#FFFFFF'),fontWeight:'700'}}>{t('최근 여행')}</Text>
    <IndexEntry large wide={wide} record={latest} uri={covers[latest.id]} id="dex-recent" title={latest.locations?.place_name||latest.title||t('제목 없는 여행')}
     caption={latest.start_date?.replaceAll('-','.')} label={msg`${latest.title||t('제목 없는 여행')} 최근 여행 열기`} loading={loading} retry={onRetryCover}
     onPress={()=>enter(journalRegion(latest),'dex-recent')}/>
   </View>}
   <View testID="region-index" style={[{gap:12},wide&&{flex:1,minWidth:0}]}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
     <Text accessibilityRole="header" style={[section,{flex:1}]}>{t('지역별로 보기')}</Text>
     {!restricted&&groups.size>0&&groups.size<allRegions.length&&<IconAction icon="filter" label={all?t('기록 있는 지역만 보기'):t('모든 지역 보기')} selected={all} onPress={()=>showAll(!all)}/>}
    </View>
    {names.map((name,index)=>{
     if(!single&&index%2)return null;
     const pair=names.slice(index,index+(single?1:2));
     return <View key={name} style={{flexDirection:'row',gap:12,marginBottom:6}}>
      {pair.map(name=>{const record=groups.get(name)?.[0],id='dex-region-'+name;return <View key={name} style={{flex:1,minWidth:0}}>
       <IndexEntry record={record} uri={covers[record?.id]} id={id} single={single} title={name} caption={record?.locations?.place_name||record?.title||t('아직 기록 없음')}
        label={msg`${name} 사진첩 열기`} loading={loading} retry={onRetryCover} onPress={()=>enter(name,id)}/>
      </View>;})}
      {!single&&pair.length===1&&<View style={{flex:1}}/>}
     </View>;
    })}
   </View>
  </View>}
 </View>;
 const owned=items.filter(r=>r.owner_id===owner&&r.status==='complete');
 return <View style={{gap:16}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('여행도감으로')} onPress={()=>{origin.current=position.origin||'dex-region-'+region;setManage(false);onPosition(null);}} style={{flexDirection:'row',alignItems:'center',gap:6}}>
    <JournalIcon name="back" size={22}/><Text style={{color:c.muted}}>{t('여행도감')}</Text></Pressable>
   {owner&&!!owned.length&&<IconAction icon={manage?'close':'more'} label={manage?t('관리 닫기'):t('사진첩 관리')} onPress={()=>setManage(!manage)}/>}
  </View>
  <Text accessibilityRole="header" accessibilityLabel={manage?t('여행 관리'):msg`${region} 사진첩`} style={[heading,{borderBottomWidth:1,borderColor:c.line,paddingBottom:16}]}>{manage?t('여행 관리'):region}</Text>
  {manage?<BookManagement key={region} items={owned} covers={covers} onBulk={onBulk}/>:
   items.length?<RegionalPrints key={region} region={region} api={api} owner={owner} records={items} position={position.print??null} onChange={print=>onPosition({...position,region,print})} onOpen={onOpen}/>:
   loading?<PaperSkeleton label={t('여행 기록 불러오는 중')}/>:<Text style={{color:c.muted,paddingVertical:24}}>{t('이 지역에는 아직 여행 기록이 없어요.')}</Text>}
 </View>;
}

function RegionalPrints({region,api,owner,records,position,onChange,onOpen}:{region:string;api:TravelApi;owner?:string;records:any[];position:PrintPosition|null;onChange:(p:PrintPosition|null)=>void;onOpen:(r:any)=>void}){
 const source=useRef<PrintSource|undefined>(undefined);
 const {prints,error,retry,loading}=usePrints(api,records,owner);
 const c=useThemeColors(),{width,fontScale}=useWindowDimensions(),wide=width>=900&&fontScale<1.5;
 const byRecord=useMemo(()=>{const groups=new Map<string,Print[]>();for(const p of prints){if(!groups.has(p.record.id))groups.set(p.record.id,[]);groups.get(p.record.id)!.push(p);}return groups;},[prints]);
 const open=(p:PrintPosition,image?:PrintSource)=>{source.current=image;onChange(p);};
 return <View style={{gap:20}}>
  {loading&&<PaperSkeleton label={t('사진 불러오는 중')} photo/>}
  {!!error&&<Notice message={error} retry={retry}/>}
  {Array.from(byRecord.values(),family=>{
   const record=family[0].record;
   return <View key={record.id} testID={'trip-layout-'+record.id} style={{gap:16}}>
    {family.filter((_,i)=>i%3===0).map((lead,i)=>{
     const side=family.slice(i*3+1,i*3+3);
     return <View key={lead.id} style={{flexDirection:wide?'row':'column',gap:wide?18:12}}>
      <View style={wide?{flex:1.55,minWidth:0}:undefined}><PrintTile photo={lead} api={api} ratio={wide?1.52:1.39} onOpen={open}/></View>
      {!!side.length&&<View style={[{flexDirection:'row',gap:12,alignItems:'flex-start'},wide&&{flex:1,minWidth:0}]}>
       {side.map((p,j)=><View key={p.id} style={{flex:j===0?.82:1,minWidth:0,marginTop:j===0?0:wide?52:30}}>
        <PrintTile photo={p} api={api} ratio={side.length===1?(wide?.95:1.65):j===0?.68:1.3} onOpen={open}/>
        {j===side.length-1&&<Text style={{marginTop:8,fontSize:12,color:c.muted}}>{String(i*3+1).padStart(2,'0')} — {String(i*3+side.length+1).padStart(2,'0')}</Text>}
       </View>)}

      </View>}
     </View>;
    })}
    <View style={{borderTopWidth:1,borderColor:c.line,paddingVertical:14,gap:5}}>
     <Text style={{color:c.muted,fontSize:12}}>{t('여행')}</Text>
     <Pressable accessibilityRole="button" accessibilityLabel={msg`${record.title||t('제목 없는 여행')} 상세 보기`} onPress={()=>onOpen(record)} style={{justifyContent:'center'}}>
      <Text style={{fontFamily:bookType,fontSize:22,fontWeight:'700'}}>{record.title||t('제목 없는 여행')}</Text>
     </Pressable>
    </View>
   </View>;
  })}
  {position&&<PrintReader region={region} source={source.current} api={api} prints={prints} position={position} onChange={onChange} onDetail={onOpen}/>}
 </View>;
}

function BookManagement({items,covers,onBulk}:{items:any[];covers:Props['covers'];onBulk:Props['onBulk']}){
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
  <Text style={{fontSize:15,fontWeight:'700',color:archiveInk(c.paper!=='#FFFFFF')}}>{msg`선택한 내 여행 ${targets.length}건`}</Text>
  {items.map(r=><Pressable disabled={!!pending||working} key={r.id} accessibilityRole="checkbox" aria-checked={selected.includes(r.id)} accessibilityState={{checked:selected.includes(r.id)}} accessibilityLabel={r.title||t('제목 없는 여행')}
   onPress={()=>{select(ids=>ids.includes(r.id)?ids.filter(id=>id!==r.id):[...ids,r.id]);report('');}}
   style={{flexDirection:'row',alignItems:'center',gap:12,borderBottomWidth:1,borderColor:c.line}}>
   <View style={{width:74,aspectRatio:1.22,backgroundColor:c.warm}}>{!!covers[r.id]&&<Image accessible={false} source={{uri:covers[r.id]}} style={{width:'100%',height:'100%'}}/>}</View>
   <View style={{flex:1,gap:4}}><Text style={{fontWeight:'700'}}>{r.title||t('제목 없는 여행')}</Text><Text style={{color:c.muted,fontSize:13}}>{r.start_date}</Text></View>
   <Text style={{fontSize:20,color:c.ink}}>{selected.includes(r.id)?'☑':'□'}</Text>
  </Pressable>)}
  {pending?<><Text accessibilityRole="header" style={{fontSize:17,fontWeight:'700',color:c.ink}}>{pending==='delete'?msg`선택한 여행 ${targets.length}개를 삭제할까요?`:msg`선택한 여행 ${targets.length}개를 비공개로 바꿀까요?`}</Text>
   <Text style={{color:c.muted}}>{targets.map(r=>r.title||t('제목 없는 여행')).join(' · ')}</Text>
   {pending==='delete'&&<Text style={{color:c.error}}>{t('삭제한 여행과 사진은 복구할 수 없어요.')}</Text>}
   <Action label={pending==='delete'?t('삭제 확인'):t('비공개 확인')} primary disabled={working||!targets.length} onPress={()=>void run()}/><Action label={t('취소')} disabled={working} onPress={()=>confirm(null)}/>
   </>:<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Action label={t('선택 비공개')} disabled={!targets.length} onPress={()=>confirm('private')}/><Action label={t('선택 삭제')} disabled={!targets.length} onPress={()=>confirm('delete')}/></View>}
  {!!message&&<Text accessibilityLiveRegion="polite" style={{color:c.ink}}>{message}</Text>}
 </View>;
}
