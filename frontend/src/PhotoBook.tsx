import React,{useEffect,useRef,useState} from 'react';
import {Modal,Platform,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import Text from './FontText';
import {bookType} from './AlbumPage';
import {PrintReader,PrintTile,nativeBackdrop,usePrintBackdrop,type Print,type PrintSource} from './PhotoWall';
import {Action,IconAction} from './SocialUI';
import {useThemeColors} from './ThemeContext';
import {msg,t} from './translate';
import type {ArchiveActions,ArchivePosition} from './RegionalArchive';
import type {TravelApi} from './api';
import type {JournalOperation} from './bulkJournal';

type Props=ArchiveActions&{
 api:TravelApi;items:any[];photos:Print[];owner?:string;position:ArchivePosition;
 onPosition:(p:ArchivePosition)=>void;onExit:()=>void;children:React.ReactNode;
};

export default function PhotoBook({api,items,photos,owner,position,onPosition,onExit,onBulk,onOpen,onVisibility,visibilityBusy,visibilityErrors,children}:Props){
 const c=useThemeColors(),{width}=useWindowDimensions(),wide=width>=820;
 const [selecting,setSelecting]=useState(false),[selected,select]=useState<string[]>([]);
 const [pending,confirm]=useState<JournalOperation|null>(null),[working,work]=useState(false),[message,report]=useState('');
 const live=useRef(true),locked=useRef(false),source=useRef<PrintSource|undefined>(undefined);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const covers=photos.filter(p=>p.index===0);
 const page=Math.floor(Math.max(0,covers.findIndex(p=>p.record.id===position.anchor))/3),pages=Math.ceil(covers.length/3);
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
 function turn(delta:number){
  const target=covers[(page+delta)*3];if(target)onPosition({...position,anchor:target.record.id});
 }
 usePrintBackdrop(!!pending);
 const reader=position.reader;
 return <View style={{alignSelf:'center',width:'100%',maxWidth:844,gap:12,filter:nativeBackdrop&&(reader||pending)?'blur(5px)':undefined}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
   <IconAction icon={selecting?'close':'back'} disabled={working} label={t(selecting?'관리 닫기':'여행도감으로')} onPress={selecting?cancelSelection:onExit}/>
   <Text accessibilityRole="header" accessibilityLabel={selecting?t('여행 선택'):msg`${position.region} 사진첩`} style={{flex:1,fontFamily:bookType,fontSize:wide?32:24,fontWeight:'700'}}>{selecting?t('여행 선택'):position.region}</Text>
   {!selecting&&items.some(r=>owner&&r.owner_id===owner)&&<IconAction icon="select" label={t('사진첩 관리')} onPress={()=>setSelecting(true)}/>}
  </View>
  {children}
  {!!covers.length&&<View testID="album-paper" style={{backgroundColor:'#FAF8EF',borderRadius:4,borderWidth:1,borderBottomWidth:4,borderColor:'#D4CFBF',paddingHorizontal:wide?'12%':14,paddingVertical:wide?28:20,gap:wide?24:32}}>
   <View pointerEvents="none" style={{position:'absolute',top:5,bottom:4,left:5,width:1,backgroundColor:'#E4DED1'}}/>
   {covers.slice(page*3,page*3+3).map((photo,index)=>{
    const r=photo.record,place=r.locations,placeName=place?.place_name||place?.address||place?.city_name||place?.region_name;
    const owned=!!owner&&r.owner_id===owner,reverse=index===1;
    const date=r.created_at?new Date(r.created_at):null;
    return <View key={r.id} testID={'album-record-'+r.id} style={{flexDirection:reverse?'row-reverse':'row',alignItems:'center',justifyContent:'space-between',minHeight:wide?188:150,columnGap:wide?52:18}}>
     <View style={{width:wide?'43%':'49%',maxWidth:220}}>
      <PrintTile photo={photo} api={api} selected={selecting&&owned?selected.includes(r.id):undefined} onSelect={()=>toggle(r.id)}
       onHold={owned?()=>toggle(r.id):undefined} disabled={working||!!pending||(selecting&&!owned)} blurred={Platform.OS!=='web'&&!!reader}
       onOpen={(p,img)=>{source.current=img;onPosition({...position,anchor:r.id,reader:p});}}/>
     </View>
     <View style={{flex:1,minWidth:0,gap:4}}>
      {date&&Number.isFinite(date.getTime())&&<><Text style={{fontSize:12,color:'#665F54'}}>{t('작성')}</Text>
       <Text style={{fontSize:14,color:'#5E584F',fontVariant:['tabular-nums']}}>{[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('. ')}</Text></>}
      {!!placeName&&<Text style={{fontSize:wide?22:17,color:'#332D26',fontWeight:'700',fontFamily:bookType}}>{placeName}</Text>}
     </View>
    </View>;
   })}
  </View>}
  {(pages>1||(!selecting&&pages===1))&&<View style={{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:12}}>
   <IconAction icon="back" label={t('이전 지면')} disabled={page===0||!!pending||working} onPress={()=>turn(-1)}/>
   <Text accessibilityLiveRegion="polite" style={{color:c.muted}}>{page+1} / {pages}</Text>
   <IconAction icon="next" label={t('다음 지면')} disabled={page===pages-1||!!pending||working} onPress={()=>turn(1)}/>
  </View>}
  {selecting&&<View style={{gap:6,borderTopWidth:1,borderColor:c.line,paddingTop:4}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:6}}>
    <Text accessibilityLiveRegion="polite" style={{flex:1,fontSize:17,fontWeight:'700'}}>{msg`선택한 내 여행 ${targets.length}건`}</Text>
    <IconAction icon="lock" label={t('선택 비공개')} disabled={!targets.length||working} onPress={()=>confirm('private')}/>
    <IconAction icon="trash" label={t('선택 삭제')} color={c.error} disabled={!targets.length||working} onPress={()=>confirm('delete')}/>
   </View>
   {!!message&&<Text accessibilityLiveRegion="polite">{message}</Text>}
  </View>}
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
  {reader&&<PrintReader region={position.region} source={source.current} api={api} prints={photos} position={reader} onChange={next=>onPosition({...position,reader:next})} onDetail={onOpen}
   actions={r=>owner&&r.owner_id===owner?<View style={{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',flexWrap:'wrap'}}>
    <IconAction icon="write" label={msg`${r.title||t('제목 없는 여행')} 수정`} onPress={()=>onOpen(r,'edit')}/>
    <Action disabled={visibilityBusy.has(r.id)} label={visibilityErrors[r.id]?t('다시 시도'):r.visibility==='private'?t('공개로 변경'):t('비공개로 변경')} onPress={()=>onVisibility(r,visibilityErrors[r.id]?.target??(r.visibility==='private'?'public':'private'))}/>
    <IconAction icon="trash" color={c.error} label={msg`${r.title||t('제목 없는 여행')} 삭제`} onPress={()=>onOpen(r,'delete')}/>
    {!!visibilityErrors[r.id]&&<Text accessibilityRole="alert" style={{color:c.error}}>{visibilityErrors[r.id].message}</Text>}
   </View>:null}/>}
 </View>;
}
