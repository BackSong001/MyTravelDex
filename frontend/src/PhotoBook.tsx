import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Modal,Platform,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import Text from './FontText';
import Pressable from './Feedback';
import {JournalIcon} from './Journal';
import {journalRegion,type JournalOrder} from './journalRecords';
import {setPreference,usePreferences} from './preferences';
import {bookType,printPlace} from './AlbumPage';
import {PrintReader,PrintTile,usePrintLayout,nativeBackdrop,usePrintBackdrop,type Print,type PrintSource} from './PhotoWall';
import {Action,IconAction} from './SocialUI';
import {useThemeColors} from './ThemeContext';
import {msg,t} from './translate';
import type {ArchiveActions,ArchivePosition} from './RegionalArchive';
import type {TravelApi} from './api';
import type {JournalOperation} from './bulkJournal';

type Props=ArchiveActions&{
 api:TravelApi;photos:Print[];owner?:string;position:ArchivePosition;order:JournalOrder;scopeLabel:string;
 onPosition:(p:ArchivePosition)=>void;monthHeader:React.ReactNode;tools:React.ReactNode;footer:React.ReactNode;children:(manage?:()=>void)=>React.ReactNode;
};

export default function PhotoBook({api,photos,owner,order,scopeLabel,position,onPosition,tools,footer,monthHeader,onBulk,onOpen,onVisibility,visibilityBusy,visibilityErrors,children}:Props){
 const c=useThemeColors(),{width,fontScale}=useWindowDimensions();
 const wide=width>=1000&&fontScale<1.5;
 const [selecting,setSelecting]=useState(false),[selected,select]=useState<Set<string>>(()=>new Set());
 const [pending,confirm]=useState<JournalOperation|null>(null),[working,work]=useState(false),[message,report]=useState('');
 const live=useRef(true),locked=useRef(false),source=useRef<PrintSource|undefined>(undefined);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const covers=useMemo(()=>photos.filter(p=>p.index===0),[photos]);
 const {albumLayout,language}=usePreferences(),tiles=albumLayout==='tiles',byRegion=order.startsWith('region');
 const {rows,gap,padding,noteRatio,measure,tileWidth}=usePrintLayout(covers,albumLayout);
 const groups=useMemo(()=>{
  if(!tiles)return [];
  const monthName=new Intl.DateTimeFormat(language,{year:'numeric',month:'long',timeZone:'UTC'});
  const grouped=new Map<string,Print[]>();
  for(const print of covers){
   const key=byRegion?journalRegion(print.record):print.record.start_date.slice(0,7);
   const group=grouped.get(key);
   if(group)group.push(print);else grouped.set(key,[print]);
  }
  return Array.from(grouped,([key,prints])=>({key,prints,label:byRegion?key:monthName.format(new Date(key+'-01T00:00:00Z'))}));
 },[tiles,covers,byRegion,language]);
 const owned=useMemo(()=>covers.filter(p=>owner&&p.record.owner_id===owner).map(p=>p.record),[covers,owner]);
 const targets=owned.filter(record=>selected.has(record.id));
 function toggle(ids:string[]){
  if(locked.current||pending||!ids.length)return;
  setSelecting(true);
  select(previous=>{
   const remove=ids.every(id=>previous.has(id)),next=new Set(previous);
   for(const id of ids){if(remove)next.delete(id);else next.add(id);}
   return next;
  });
  report('');
 }
 function cancelSelection(){if(locked.current)return;setSelecting(false);select(new Set());confirm(null);report('');}
 async function run(){
  if(!pending||locked.current||!targets.length)return;
  locked.current=true;work(true);
  try{
   const {done,failed}=await onBulk(targets.map(r=>r.id),pending);
   if(!live.current)return;
   select(new Set(failed));confirm(null);report(failed.length?msg`${done.length}개 완료 · ${failed.length}개를 다시 시도해 주세요.`:msg`${done.length}개 완료`);
  }catch{if(live.current){confirm(null);report(t('처리 결과를 확인하지 못했어요. 다시 시도해 주세요.'));}}
  finally{locked.current=false;if(live.current)work(false);}
 }
 usePrintBackdrop(!!pending);
 const reader=position.reader;
 const manage=owned.length?()=>setSelecting(true):undefined;
 function groupCheckbox(ids:string[],label:string,caption:string){
  if(!ids.length)return null;
  const count=ids.filter(id=>selected.has(id)).length;
  const checked=count===ids.length?true:count>0?'mixed':false;
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{checked}} aria-checked={checked}
   disabled={working||!!pending} onPress={()=>toggle(ids)} style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,paddingHorizontal:6}}>
   <View style={{width:19,height:19,borderRadius:5,borderWidth:1,borderColor:checked?c.focus:c.muted,backgroundColor:checked?c.focus:c.paper,alignItems:'center',justifyContent:'center'}}>
    {checked===true?<JournalIcon name="check" color={c.paper} size={15}/>:checked==='mixed'?<View style={{width:9,height:2,backgroundColor:c.paper}}/>:null}
   </View><Text style={{fontSize:14,fontWeight:'600'}}>{caption}</Text>
  </Pressable>;
 }
 function renderPrint(photo:Print,width:number,ratio:number){
  const r=photo.record,placeName=printPlace(r.locations),isOwner=!!owner&&r.owner_id===owner;
  const dateLabel=(tiles&&byRegion?r.start_date:r.start_date?.slice(5))?.replaceAll('-','.');
  return <View key={r.id} testID={'album-record-'+r.id} style={{width,minWidth:0}}>
   <PrintTile photo={photo} api={api} ratio={ratio} padding={padding} noteRatio={noteRatio} lifted={reader?.origin===photo.id}
    caption={<View style={{flex:1,minWidth:0,gap:2}}>{!!placeName&&<Text numberOfLines={tiles?2:undefined} style={{fontSize:13,fontWeight:'600'}}>{placeName}</Text>}
     <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:4}}>
      {!!dateLabel&&<Text accessibilityLabel={t('여행일')+' '+r.start_date} style={{fontSize:12,color:c.muted}}>{dateLabel}</Text>}
      {tiles&&r.visibility==='private'&&<View accessible accessibilityLabel={t('비공개')}><JournalIcon name="lock" size={13} color={c.muted}/></View>}
     </View></View>}
    selected={selecting&&isOwner?selected.has(r.id):undefined} onSelect={()=>toggle([r.id])}
    onHold={isOwner?()=>toggle([r.id]):undefined} disabled={working||!!pending||(selecting&&!isOwner)} blurred={Platform.OS!=='web'&&!!reader}
    onOpen={(p,img)=>{source.current=img;onPosition({...position,reader:p});}}/>
  </View>;
 }
 return <View style={{width:'100%',gap:12,filter:nativeBackdrop&&(reader||pending)?'blur(5px)':undefined}}>
  {selecting?<View style={[{gap:4,paddingVertical:4,backgroundColor:c.paper,borderBottomWidth:1,borderColor:c.line},Platform.OS==='web'&&({position:'sticky',top:0,zIndex:2} as any)]}>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
    <View style={{flex:1,minWidth:0}}>
     <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{fontSize:18,fontWeight:'700'}}>{msg`선택한 내 여행 ${targets.length}건`}</Text>
     <Text style={{color:c.muted,fontSize:13}}>{scopeLabel}</Text>
    </View>
    {groupCheckbox(owned.map(r=>r.id),t('전체 선택'),t('전체 선택'))}
    <IconAction icon="close" disabled={working} label={t('관리 닫기')} onPress={cancelSelection}/>
   </View>
   <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6}}>
    <Action label={t('공개')} accessibilityLabel={t('선택 공개')} disabled={!targets.length||working} onPress={()=>confirm('public')}/>
    <Action label={t('비공개')} accessibilityLabel={t('선택 비공개')} disabled={!targets.length||working} onPress={()=>confirm('private')}/>
    <Action label={t('삭제')} accessibilityLabel={t('선택 삭제')} disabled={!targets.length||working} onPress={()=>confirm('delete')}/>
    {targets.length===1&&<IconAction icon="write" label={msg`${targets[0].title||t('제목 없는 여행')} 수정`} disabled={working} onPress={()=>onOpen(targets[0],'edit')}/>}
   </View>
  </View>:tools}
  {!selecting&&<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:8}}>
   <View style={{flexDirection:'row',maxWidth:'100%',flexWrap:'wrap',borderRadius:10,backgroundColor:c.warm,padding:2}}>
    {(['album','tiles'] as const).map(mode=>{
     const active=mode===albumLayout;
     return <Pressable key={mode} accessibilityRole="button" accessibilityLabel={t(mode==='tiles'?'타일 보기':'사진첩 보기')}
      accessibilityState={{selected:active}} aria-pressed={active} onPress={()=>setPreference('albumLayout',mode)}
      style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingHorizontal:9,borderRadius:8,backgroundColor:active?c.sheet:'transparent'}}>
      <JournalIcon name={mode==='tiles'?'grid':'album'} size={16} color={active?c.ink:c.muted}/>
      <Text style={{fontSize:14,fontWeight:active?'700':'500',color:active?c.ink:c.muted}}>{t(mode==='tiles'?'타일':'사진첩')}</Text>
     </Pressable>;
    })}
   </View>
   {manage&&<Pressable accessibilityRole="button" accessibilityLabel={t('사진첩 관리')} onPress={manage}
    style={{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:6}}>
    <JournalIcon name="select" size={17}/><Text style={{fontSize:14,fontWeight:'600'}}>{t('관리')}</Text>
   </Pressable>}
  </View>}
  {selecting&&!!message&&<Text accessibilityLiveRegion="polite">{message}</Text>}
  {children(manage)}
  <View style={{flexDirection:wide&&!tiles?'row':'column',alignItems:wide&&!tiles?'flex-start':'stretch',gap:wide&&!tiles?26:4}}>{!selecting&&monthHeader}
  <View testID="album-paper" onLayout={e=>measure(e.nativeEvent.layout.width)} style={[{flex:wide&&!tiles?1:undefined,minWidth:0,gap:tiles?22:gap+12},wide&&tiles&&{flexDirection:'row',flexWrap:'wrap',columnGap:'4%'}]}>
   {tiles?groups.map(({key,label,prints})=><View key={key} testID={'archive-group-'+key} style={{width:wide&&prints.length<=2?'48%':'100%',gap:8}}>
    <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',columnGap:8,minHeight:42}}>
     <Text accessibilityRole="header" style={{color:c.ink,fontSize:20,fontWeight:'700'}}>{label}</Text>
     <Text style={{color:c.muted,fontSize:13}}>{msg`여행 ${prints.length}개`}</Text>
     <View style={{flex:1}}/>
     {selecting&&groupCheckbox(prints.filter(p=>p.record.owner_id===owner).map(p=>p.record.id),msg`${label} 묶음 선택`,t('선택'))}
    </View>
    <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'flex-start',gap}}>
     {prints.map(photo=>renderPrint(photo,tileWidth,1))}
    </View>
   </View>):rows.map(row=><View key={row[0].photo.id} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-evenly',gap}}>
    {row.map(({photo,width,ratio})=>renderPrint(photo,width,ratio))}
   </View>)}
  </View>
  </View>
  {!selecting&&footer}
  {!!pending&&<Modal transparent visible animationType="none" onRequestClose={()=>{if(!locked.current)confirm(null);}}>
   <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:20}}>
    <View style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(30,30,27,.40)'},Platform.OS==='web'&&({backdropFilter:'blur(5px)'} as any)]}/>
    <View style={{maxHeight:'88%',width:'100%',maxWidth:440,backgroundColor:c.sheet,padding:20,gap:16}}>
     <Text accessibilityRole="header" style={{fontFamily:bookType,fontSize:23,fontWeight:'700'}}>{pending==='delete'?msg`선택한 여행 ${targets.length}개를 삭제할까요?`:pending==='public'?msg`선택한 여행 ${targets.length}개를 공개할까요?`:msg`선택한 여행 ${targets.length}개를 비공개로 바꿀까요?`}</Text>
     {pending==='delete'&&<Text style={{color:c.error}}>{t('삭제한 여행과 사진은 복구할 수 없어요.')}</Text>}
     {pending==='public'&&<Text style={{color:c.muted}}>{t('공개하면 다른 사람도 공개 피드에서 이 여행을 볼 수 있어요.')}</Text>}
     <ScrollView style={{flexGrow:0,borderTopWidth:1,borderColor:c.line}} contentContainerStyle={{paddingVertical:12,gap:7}}>
      {targets.map(r=><Text key={r.id} style={{fontWeight:'600'}}>{r.title||t('제목 없는 여행')}</Text>)}
     </ScrollView>
     <View style={{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:8}}>
      <Action label={t('취소')} disabled={working} onPress={()=>confirm(null)}/>
      <Action primary destructive={pending==='delete'} label={t(pending==='delete'?'삭제 확인':pending==='public'?'공개 확인':'비공개 확인')} disabled={working||!targets.length} onPress={()=>void run()}/>
     </View>
    </View>
   </View>
  </Modal>}
  {reader&&<PrintReader canViewMap region={position.region||undefined} source={source.current} api={api} prints={photos} position={reader} onChange={next=>onPosition({...position,reader:next})} onDetail={onOpen}
   actions={r=>owner&&r.owner_id===owner?<View style={{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',flexWrap:'wrap'}}>
    <IconAction icon="write" label={msg`${r.title||t('제목 없는 여행')} 수정`} onPress={()=>onOpen(r,'edit')}/>
    <Action disabled={visibilityBusy.has(r.id)} label={visibilityErrors[r.id]?t('다시 시도'):r.visibility==='private'?t('공개로 변경'):t('비공개로 변경')} onPress={()=>onVisibility(r,visibilityErrors[r.id]?.target??(r.visibility==='private'?'public':'private'))}/>
    <IconAction icon="trash" color={c.error} label={msg`${r.title||t('제목 없는 여행')} 삭제`} onPress={()=>onOpen(r,'delete')}/>
    {!!visibilityErrors[r.id]&&<Text accessibilityRole="alert" style={{color:c.error}}>{visibilityErrors[r.id].message}</Text>}
   </View>:null}/>}
 </View>;
}
