import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Platform,ScrollView,View,useWindowDimensions} from 'react-native';
import Text from './FontText';
import {LocationPicker} from './DeferredScreens';
import {IconAction,Notice,Action,SocialPhoto,SocialAvatar} from './SocialUI';
import TravelMap from './TravelMap';
import {ReviewText,usePrints} from './PhotoWall';
import type {TravelApi} from './api';
import {validCoordinates} from './domain';
import type {TravelMapProps} from './provinces';
import {useThemeColors} from './ThemeContext';
import {t,msg} from './translate';
import TravelSheet from './TravelSheet';
import {PhotoSummaryList} from './PhotoSummarySheet';
import Pressable from './Feedback';
import {ThemedMapIcon} from './Journal';

type Focus=NonNullable<TravelMapProps['focus']>;
let lastDeviceCoords:{latitude:number;longitude:number;at:number}|null=null;
function metersBetween(a:{latitude:number;longitude:number},b:{latitude:number;longitude:number}){
 const rad=Math.PI/180,dx=(b.longitude-a.longitude)*Math.cos(((a.latitude+b.latitude)/2)*rad)*111320,dy=(b.latitude-a.latitude)*110540;
 return Math.hypot(dx,dy);
}
function MapReader({api,record,author,identity,color,expanded,expand,onDetail}:{api:TravelApi;record:any;author:string;identity?:any;color?:string;expanded:boolean;expand:(value:boolean)=>void;onDetail:(r:any)=>void}){
 const records=useMemo(()=>[record],[record]);
 const {prints,error,retry,loading}=usePrints(api,records,api.viewerId);
 const [photoId,setPhoto]=useState(''),[back,flip]=useState(false);
 const {height}=useWindowDimensions(),c=useThemeColors();
 const index=Math.max(0,prints.findIndex(p=>p.id===photoId)),current=prints[index];
 const start=useRef<{x:number;y:number}|null>(null),swiped=useRef(false);
 const place=record.locations?.place_name||record.locations?.address||t('여행 위치'),title=record.title||t('제목 없는 여행');
 const wasExpanded=useRef(expanded);
 useEffect(()=>{
  if(expanded===wasExpanded.current)return;
  wasExpanded.current=expanded;
  if(Platform.OS==='web'){
   const id=requestAnimationFrame(()=>document.getElementById(expanded?'map-photo-stage':'map-photo-expand')?.focus({preventScroll:true}));
   return ()=>cancelAnimationFrame(id);
  }
 },[expanded]);
 function begin(x:number,y:number){start.current={x,y};swiped.current=false;}
 function finish(x:number,y:number){
  const point=start.current;start.current=null;if(!point)return;
  const dx=x-point.x,dy=y-point.y;
  if(Math.hypot(dx,dy)>12)swiped.current=true;
  if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.35)move(index+(dx<0?1:-1));
 }
 function move(next:number){if(!prints[next])return;setPhoto(prints[next].id);flip(false);}
 function toggle(){if(!swiped.current)flip(!back);swiped.current=false;}
 const date=record.start_date+(record.end_date&&record.end_date!==record.start_date?' — '+record.end_date:'');
 return <ScrollView style={!expanded?{flexGrow:0,flexShrink:1}:undefined} keyboardShouldPersistTaps="handled" testID="map-photo-sheet" contentContainerStyle={{paddingHorizontal:16,paddingBottom:12,gap:8}} {...(Platform.OS==='web'?{onKeyDown:(e:any)=>{
   if(!expanded||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();move(index+(e.key==='ArrowRight'?1:-1));
  }}:{})}>
   {current?<>{!expanded?<Pressable nativeID="map-photo-expand" accessibilityRole="button" accessibilityLabel={t('사진 펼치기')} onPress={()=>expand(true)} style={{gap:8,paddingVertical:8}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
     <SocialPhoto api={api} id={current.id} label={title} style={{width:78,height:64}}/>
     <View style={{flex:1,minWidth:0,gap:5}}><Text style={{fontWeight:'700',color:c.ink,fontSize:18}}>{title}</Text>
      <View style={{flexDirection:'row',alignItems:'center',gap:5}}><SocialAvatar api={api} author={identity} size={22}/><Text style={{flexShrink:1,color:color??c.muted,fontSize:13}}>{author}</Text></View>
     </View>
    </View>
    <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:5,borderTopWidth:1,borderColor:c.line,paddingTop:8}}><Text style={{flexGrow:1,color:c.muted,fontSize:13}}>{date}</Text>
     <Text style={{color:c.ink,fontWeight:'600'}}>{index>0?index+1+'/'+prints.length+' · ':''}{msg`사진 ${prints.length}장 보기`}　›</Text></View>
   </Pressable>:<>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:6}}><Text style={{color:color??c.muted,fontWeight:'600'}}>{author}</Text><Text accessibilityLiveRegion="polite">{index+1} / {prints.length}</Text></View>
    <View nativeID="map-photo-stage" {...(Platform.OS==='web'?{
     tabIndex:-1,style:{touchAction:'pan-y'},
     onPointerDown:(e:React.PointerEvent)=>begin(e.nativeEvent.clientX,e.nativeEvent.clientY),
     onPointerUp:(e:React.PointerEvent)=>finish(e.nativeEvent.clientX,e.nativeEvent.clientY),
     onPointerCancel:()=>{start.current=null;},
    } as any:{
     onTouchStart:(e:any)=>begin(e.nativeEvent.pageX,e.nativeEvent.pageY),
     onTouchEnd:(e:any)=>{const point=e.nativeEvent.changedTouches?.[0]??e.nativeEvent;finish(point.pageX,point.pageY);},
    })}>
     {back?<Pressable testID="map-photo-back" accessibilityRole="button" accessibilityLabel={t('사진 앞면으로 뒤집기')} onPress={toggle} style={{padding:18,minHeight:Math.min(height*.39,320),gap:8,borderWidth:1,borderColor:c.line}}>
      <Text style={{fontWeight:'700',fontSize:21}}>{title}</Text>{!!record.content&&<ReviewText value={record.content}/>}<Text>{date}</Text><Text>{record.locations?.address||place}</Text>{!!record.created_at&&<Text>{t('기록한 날')}　{record.created_at.slice(0,10)}</Text>}
     </Pressable>:<SocialPhoto api={api} id={current.id} variant={api.viewerId===record.owner_id?'original':'thumbnail'} fit="contain" label={title} style={{width:'100%',height:Math.max(100,Math.min(height*.39,320))}}
      frame={image=><Pressable accessibilityRole="button" accessibilityLabel={t('사진 뒤집기')} onPress={toggle} style={{flex:1,width:'100%'}}>{image}</Pressable>}/>}
    </View>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><IconAction icon="back" label={t('이전 사진')} disabled={index===0} onPress={()=>move(index-1)}/>
     <Action label={t(back?'사진 앞면 보기':'사진 정보 보기')} onPress={()=>flip(!back)}/><IconAction icon="next" label={t('다음 사진')} disabled={index===prints.length-1} onPress={()=>move(index+1)}/></View>
    {prints.length>1&&<ScrollView horizontal contentContainerStyle={{gap:6}}>{prints.map((photo,i)=><Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={msg`사진 ${i+1} 미리보기`} accessibilityState={{selected:i===index}} onPress={()=>move(i)} style={{padding:2,borderWidth:1,borderColor:i===index?c.ink:c.line}}><SocialPhoto api={api} id={photo.id} label="" style={{width:48,height:44}}/></Pressable>)}</ScrollView>}
   </>}
   {expanded&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Action label={t('사진 접기')} onPress={()=>expand(!expanded)}/><Action label={t('상세 보기')} onPress={()=>onDetail(record)}/></View>}</>:loading?<ActivityIndicator accessibilityLabel={t('사진 불러오는 중')}/>:<Notice message={error||t('이 사진을 볼 수 없어요.')} retry={retry}/>}
  </ScrollView>;
}

export default function PhotoMapView({api,onReset,...props}:TravelMapProps&{api:TravelApi;onReset:()=>void}){
 const c=useThemeColors();
 const [opened,setOpened]=useState<string|null>(null),[pointFocus,setPointFocus]=useState<Focus>(),[locating,setLocating]=useState(false),[locationError,setLocationError]=useState('');
 const gps=useRef(0);
 const {height,fontScale}=useWindowDimensions();
 const [expanded,expand]=useState(false),[group,setGroup]=useState<string[]>([]);
 const origin=useRef(''),opener=useRef<Element|null>(null),fit=useRef<()=>void>(()=>{});
 const remember=(r:any)=>{origin.current=r.id;if(Platform.OS==='web')opener.current=document.activeElement;expand(false);};
 const openPhoto=React.useCallback((r:any)=>{remember(r);setGroup([]);setOpened(r.id);},[]);
 const openGroup=React.useCallback((rows:any[],onFit:()=>void)=>{remember(rows[0]);fit.current=onFit;setOpened(null);setGroup(rows.map(r=>r.id));},[]);
 const grouped=useMemo(()=>{
  if(!group.length)return [];
  const rows=new Map(props.records.map(r=>[r.id,r]));
  return group.map(id=>rows.get(id)).filter(Boolean);
 },[group,props.records]);
 function dismiss(){
  setOpened(null);setGroup([]);expand(false);
  if(Platform.OS==='web'){
   const id=origin.current,previous=opener.current;
   requestAnimationFrame(()=>{
    const canvas=document.getElementById('travel-photo-map-canvas'),active=document.activeElement;
    if(active&&active!==document.body&&active!==canvas&&active!==previous)return;
    (document.getElementById('map-pin-'+id)??canvas)?.focus({preventScroll:true});
   });
  }
 }
 useEffect(()=>()=>{gps.current++;},[]);
 const record=opened?props.records.find(r=>r.id===opened):undefined;
 useEffect(()=>{if(opened&&!record||group.length&&!grouped.length)dismiss();},[opened,record,group.length,grouped.length]);
 const prevResetSeq=useRef(props.resetSeq??0);
 useEffect(()=>{
  if(props.resetSeq==null||props.resetSeq===prevResetSeq.current)return;
  prevResetSeq.current=props.resetSeq;
  if(!props.focus){setGroup([]);gps.current++;setLocating(false);setLocationError('');setPointFocus(undefined);setOpened(null);expand(false);}
 },[props.resetSeq,props.focus]);
 function reset(){setGroup([]);gps.current++;setLocating(false);setLocationError('');setPointFocus(undefined);setOpened(null);onReset();}
 async function locate(){
  const version=++gps.current;setLocating(true);setLocationError('');
  const applyDevice=(coords:{latitude:number;longitude:number})=>{
   lastDeviceCoords={latitude:coords.latitude,longitude:coords.longitude,at:Date.now()};
   onReset();setOpened(null);setPointFocus({latitude:coords.latitude,longitude:coords.longitude,label:t('내 위치'),kind:'device'});
  };
  try{
   if(Platform.OS==='web'){
    if(!navigator.geolocation)throw Error(t('현재 위치를 확인하지 못했어요.'));
    const coords=await new Promise<GeolocationCoordinates>((resolve,reject)=>navigator.geolocation.getCurrentPosition(pos=>resolve(pos.coords),err=>reject(Error(t(err.code===1?'위치 권한을 허용해 주세요.':'현재 위치를 확인하지 못했어요.'))),{timeout:15000}));
    if(version!==gps.current)return;
    if(!validCoordinates(coords.latitude,coords.longitude))throw Error(t('현재 위치를 확인하지 못했어요.'));
    applyDevice(coords);
    return;
   }
   const Location=await import('expo-location');
   if(version!==gps.current)return;
   const existing=await Location.getForegroundPermissionsAsync();
   if(version!==gps.current)return;
   if(!existing.granted){
    const permission=await Location.requestForegroundPermissionsAsync();
    if(version!==gps.current)return;
    if(!permission.granted)throw Error(t('위치 권한을 허용해 주세요.'));
   }
   let quick=lastDeviceCoords&&Date.now()-lastDeviceCoords.at<180000?lastDeviceCoords:null;
   if(!quick){
    const known=await Location.getLastKnownPositionAsync({maxAge:300000,requiredAccuracy:1000}).catch(()=>null);
    if(version!==gps.current)return;
    if(known&&validCoordinates(known.coords.latitude,known.coords.longitude))quick={latitude:known.coords.latitude,longitude:known.coords.longitude,at:Date.now()};
   }
   if(quick){
    // 캐시된 최신 기기 위치로 즉시 비행하고, 정밀 위치는 백그라운드에서 보정한다.
    applyDevice(quick);
    setLocating(false);
    void Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}).then(fresh=>{
     if(version!==gps.current||!validCoordinates(fresh.coords.latitude,fresh.coords.longitude))return;
     lastDeviceCoords={latitude:fresh.coords.latitude,longitude:fresh.coords.longitude,at:Date.now()};
     if(metersBetween(quick!,fresh.coords)>60)applyDevice(fresh.coords);
    }).catch(()=>{});
    return;
   }
   // 첫 콜드 고정은 빠른 네트워크/셀 위치와 Balanced를 경합해 5초 지연을 막는다.
   const fastFix=Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Low}).then(p=>p.coords);
   const balancedFix=Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}).then(p=>p.coords);
   const timeout=new Promise<never>((_,reject)=>setTimeout(()=>reject(Error(t('현재 위치를 확인하지 못했어요.'))),7000));
   const coords=await Promise.race([Promise.any([fastFix,balancedFix]),timeout]);
   if(version!==gps.current)return;
   if(!validCoordinates(coords.latitude,coords.longitude))throw Error(t('현재 위치를 확인하지 못했어요.'));
   applyDevice(coords);
  }catch(e){if(version===gps.current)setLocationError(e instanceof Error?e.message:t('현재 위치를 확인하지 못했어요.'));}
  finally{if(version===gps.current)setLocating(false);}
 }
 return <>
  <TravelMap {...props} focus={props.focus??pointFocus}
   onHome={reset} selectedRecordId={record?.id??group[0]} onPhotoOpen={openPhoto} onPhotoGroup={openGroup}/>
  {props.homeMap&&<LocationPicker api={api} searchScope={api.viewerId?'places':'regions'} onConfirm={place=>{
   reset();
   setPointFocus({latitude:place.latitude,longitude:place.longitude,label:place.name||place.place_name,kind:'place'});
  }}/>}
  <View style={{position:'absolute',zIndex:2,right:10,bottom:66,width:48,height:48,alignItems:'center',justifyContent:'center',borderRadius:24,backgroundColor:c.surface,borderWidth:1,borderColor:c.line}}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('내 위치')} disabled={locating} onPress={locate} style={{width:'100%',height:'100%',alignItems:'center',justifyContent:'center',opacity:locating?0.75:1}}>
    {locating?<ActivityIndicator size="small" color={c.primary}/>:<ThemedMapIcon name="locate" size={30}/>}
   </Pressable>
  </View>
  {!!locationError&&<View style={{position:'absolute',zIndex:2,left:12,bottom:84,maxWidth:'72%',backgroundColor:c.surface,borderRadius:12,padding:10}}>
   <Text accessibilityRole="alert">{locationError}</Text>
   <Action label={t('닫기')} onPress={()=>setLocationError('')}/>
  </View>}
  {(record||grouped.length>0)&&<TravelSheet rail fitContent={!!record&&!expanded} shade={expanded?.19:.095} title={record?(record.locations?.place_name||record.locations?.address||t('여행 위치')):msg`여행 ${grouped.length}개`} onClose={dismiss} maxWidth={expanded?680:520}
   height={expanded?Math.min(700,height*.785):Math.min(height*.76,(record?239:130+64*Math.min(grouped.length,3))+Math.max(0,fontScale-1)*105)}>
   {record?<MapReader key={record.id} {...{api,record,expanded,expand}} identity={props.authors?.[record.owner_id]} color={props.ownerColors?.[record.owner_id]} author={props.authors?.[record.owner_id]?.display_name||(record.owner_id===api.viewerId?t('내 여행'):t('여행자'))} onDetail={r=>props.onSelect?.(r)}/>:<>
    <PhotoSummaryList rows={grouped} covers={props.covers??{}} authors={props.authors??{}} onSelect={r=>{setOpened(r.id);expand(false);}}/>
    <View style={{flexDirection:'row',justifyContent:'space-evenly'}}><Action label={t(expanded?'요약 작게 보기':'요약 크게 보기')} onPress={()=>expand(!expanded)}/><Action label={t('이 기록들 전체 보기')} onPress={()=>{dismiss();fit.current();}}/></View>
   </>}
  </TravelSheet>}
 </>;
}
