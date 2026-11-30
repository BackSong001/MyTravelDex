import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Modal,Platform,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import Text from './FontText';
import Pressable from './Feedback';
import {JournalIcon} from './Journal';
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
 api:TravelApi;items:any[];photos:Print[];owner?:string;position:ArchivePosition;
 onPosition:(p:ArchivePosition)=>void;monthHeader:React.ReactNode;tools:React.ReactNode;footer:React.ReactNode;children:(manage?:()=>void)=>React.ReactNode;
};

export default function PhotoBook({api,items,photos,owner,position,onPosition,tools,footer,monthHeader,onBulk,onOpen,onVisibility,visibilityBusy,visibilityErrors,children}:Props){
 const c=useThemeColors(),{width,fontScale}=useWindowDimensions();
 const wide=width>=1000&&fontScale<1.5;
 const [selecting,setSelecting]=useState(false),[selected,select]=useState<string[]>([]);
 const [pending,confirm]=useState<JournalOperation|null>(null),[working,work]=useState(false),[message,report]=useState('');
 const live=useRef(true),locked=useRef(false),source=useRef<PrintSource|undefined>(undefined);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const covers=useMemo(()=>photos.filter(p=>p.index===0),[photos]);
 const {albumLayout}=usePreferences(),tiles=albumLayout==='tiles';
 const {rows,gap,padding,noteRatio,measure}=usePrintLayout(covers,albumLayout);
 const targets=items.filter(r=>owner&&r.owner_id===owner&&selected.includes(r.id));
 function toggle(id:string){
  if(locked.current||pending)return;
  setSelecting(true);select(ids=>ids.includes(id)?ids.filter(key=>key!==id):[...ids,id]);report('');
 }
 function cancelSelection(){if(locked.current)return;setSelecting(false);select([]);confirm(null);report('');}
 async function run(){
  if(!pending||locked.current||!targets.length)return;
  locked.current=true;work(true);
  try{
   const {done,failed}=await onBulk(targets.map(r=>r.id),pending);
   if(!live.current)return;
   select(failed);confirm(null);report(failed.length?msg`${done.length}개 완료 · ${failed.length}개를 다시 시도해 주세요.`:msg`${done.length}개 완료`);
  }catch{if(live.current){confirm(null);report(t('처리 결과를 확인하지 못했어요. 다시 시도해 주세요.'));}}
  finally{locked.current=false;if(live.current)work(false);}
 }
 usePrintBackdrop(!!pending);
 const reader=position.reader;
 const manage=items.some(r=>owner&&r.owner_id===owner)?()=>setSelecting(true):undefined;
 return <View style={{width:'100%',gap:12,filter:nativeBackdrop&&(reader||pending)?'blur(5px)':undefined}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:8}}>
   {selecting?<Text accessibilityRole="header" style={{fontSize:18,fontWeight:'700'}}>{msg`선택한 내 여행 ${targets.length}건`}</Text>:tools}
   {selecting?<View style={{flexDirection:'row',flexWrap:'wrap'}}>
    {targets.length===1&&<IconAction icon="write" label={msg`${targets[0].title||t('제목 없는 여행')} 수정`} disabled={working} onPress={()=>onOpen(targets[0],'edit')}/>}
    <IconAction icon="lock" label={t('선택 비공개')} disabled={!targets.length||working} onPress={()=>confirm('private')}/>
    <IconAction icon="trash" label={t('선택 삭제')} color={c.error} disabled={!targets.length||working} onPress={()=>confirm('delete')}/>
    <IconAction icon="close" disabled={working} label={t('관리 닫기')} onPress={cancelSelection}/>
   </View>:null}
  </View>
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
  <View style={{flexDirection:wide?'row':'column',alignItems:wide?'flex-start':'stretch',gap:wide?26:4}}>{monthHeader}
  <View testID="album-paper" onLayout={e=>measure(e.nativeEvent.layout.width)} style={{flex:wide?1:undefined,minWidth:0,gap:tiles?gap:gap+12}}>
   {rows.map(row=><View key={row[0].photo.id} style={{flexDirection:'row',alignItems:tiles?'flex-start':'center',justifyContent:tiles?'flex-start':'space-evenly',gap}}>
    {row.map(({photo,width:tileWidth,ratio})=>{
     const r=photo.record,placeName=printPlace(r.locations);
     const dateLabel=r.start_date?.slice(5).replace('-','.');
     const owned=!!owner&&r.owner_id===owner;
     return <View key={r.id} testID={'album-record-'+r.id} style={{width:tileWidth,minWidth:0}}>
      <PrintTile photo={photo} api={api} ratio={ratio} padding={padding} noteRatio={noteRatio} lifted={reader?.origin===photo.id}
       caption={<View style={{flex:1,minWidth:0,gap:2}}>{!!placeName&&<Text numberOfLines={tiles?2:undefined} style={{fontSize:13,fontWeight:'600'}}>{placeName}</Text>}
        {!!dateLabel&&<Text accessibilityLabel={t('여행일')+' '+r.start_date} style={{fontSize:12,color:c.muted}}>{dateLabel}</Text>}</View>}
       selected={selecting&&owned?selected.includes(r.id):undefined} onSelect={()=>toggle(r.id)}
       onHold={owned?()=>toggle(r.id):undefined} disabled={working||!!pending||(selecting&&!owned)} blurred={Platform.OS!=='web'&&!!reader}
       onOpen={(p,img)=>{source.current=img;onPosition({...position,reader:p});}}/>
     </View>;
    })}
   </View>)}
  </View>
  </View>
  {!selecting&&footer}
  {!!pending&&<Modal transparent visible animationType="none" onRequestClose={()=>{if(!locked.current)confirm(null);}}>
   <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:20}}>
    <View style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(30,30,27,.40)'},Platform.OS==='web'&&({backdropFilter:'blur(5px)'} as any)]}/>
    <View style={{maxHeight:'88%',width:'100%',maxWidth:440,backgroundColor:c.sheet,padding:20,gap:16}}>
     <Text accessibilityRole="header" style={{fontFamily:bookType,fontSize:23,fontWeight:'700'}}>{pending==='delete'?msg`선택한 여행 ${targets.length}개를 삭제할까요?`:msg`선택한 여행 ${targets.length}개를 비공개로 바꿀까요?`}</Text>
     {pending==='delete'&&<Text style={{color:c.error}}>{t('삭제한 여행과 사진은 복구할 수 없어요.')}</Text>}
     <ScrollView style={{flexGrow:0,borderTopWidth:1,borderColor:c.line}} contentContainerStyle={{paddingVertical:12,gap:7}}>
      {targets.map(r=><Text key={r.id} style={{fontWeight:'600'}}>{r.title||t('제목 없는 여행')}</Text>)}
     </ScrollView>
     <View style={{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:8}}>
      <Action label={t('취소')} disabled={working} onPress={()=>confirm(null)}/>
      <Action primary destructive={pending==='delete'} label={t(pending==='delete'?'삭제 확인':'비공개 확인')} disabled={working||!targets.length} onPress={()=>void run()}/>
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
