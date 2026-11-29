import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Platform,View} from 'react-native';
import Text from './FontText';
import {LocationPicker} from './DeferredScreens';
import {IconAction,Notice,Action} from './SocialUI';
import TravelMap from './TravelMap';
import {PrintReader,usePrints,type PrintPosition} from './PhotoWall';
import type {TravelApi} from './api';
import {validCoordinates} from './domain';
import type {TravelMapProps} from './provinces';
import {useThemeColors} from './ThemeContext';
import {t} from './translate';

type Focus=NonNullable<TravelMapProps['focus']>;
function MapReader({api,record,author,color,onClose,onDetail}:{api:TravelApi;record:any;author:string;color?:string;onClose:()=>void;onDetail:(r:any)=>void}){
 const records=useMemo(()=>[record],[record]);
 const {prints,loading,error,retry}=usePrints(api,records,api.viewerId);
 const [position,setPosition]=useState<PrintPosition|null>(null);
 const initial=prints[0]?.id;
 const c=useThemeColors();
 if(!initial)return <View style={{position:'absolute',bottom:80,left:12,right:12,zIndex:3,padding:12,backgroundColor:c.surface,borderRadius:12}}>
  {loading?<ActivityIndicator accessibilityLabel={t('사진 불러오는 중')}/>:<Notice message={error||t('이 사진을 볼 수 없어요.')} retry={retry}/>}<Action label={t('닫기')} onPress={onClose}/>
 </View>;
 return <PrintReader api={api} byline={author} bylineColor={color} prints={prints} position={position&&prints.some(p=>p.id===position.photo)?position:{record:record.id,photo:initial,origin:initial,back:false}} onChange={p=>p?setPosition(p):onClose()} onDetail={r=>{onClose();onDetail(r);}}/>;
}

export default function PhotoMapView({api,onReset,...props}:TravelMapProps&{api:TravelApi;onReset:()=>void}){
 const c=useThemeColors();
 const [opened,setOpened]=useState<string|null>(null),[pointFocus,setPointFocus]=useState<Focus>(),[locating,setLocating]=useState(false),[locationError,setLocationError]=useState('');
 const gps=useRef(0);
 useEffect(()=>()=>{gps.current++;},[]);
 const record=opened?props.records.find(r=>r.id===opened):undefined;
 function reset(){gps.current++;setLocating(false);setLocationError('');setPointFocus(undefined);setOpened(null);onReset();}
 async function locate(){
  const version=++gps.current;setLocating(true);setLocationError('');
  try{
   let coords:{latitude:number;longitude:number};
   if(Platform.OS==='web'){
    if(!navigator.geolocation)throw Error(t('현재 위치를 확인하지 못했어요.'));
    coords=await new Promise<GeolocationCoordinates>((resolve,reject)=>navigator.geolocation.getCurrentPosition(pos=>resolve(pos.coords),err=>reject(Error(t(err.code===1?'위치 권한을 허용해 주세요.':'현재 위치를 확인하지 못했어요.'))),{timeout:15000}));
   }else{
    const Location=await import('expo-location');
    if(version!==gps.current)return;
    const permission=await Location.requestForegroundPermissionsAsync();
    if(version!==gps.current)return;
    if(!permission.granted)throw Error(t('위치 권한을 허용해 주세요.'));
    coords=(await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced})).coords;
   }
   if(version!==gps.current)return;
   if(!validCoordinates(coords.latitude,coords.longitude))throw Error(t('현재 위치를 확인하지 못했어요.'));
   onReset();setOpened(null);setPointFocus({latitude:coords.latitude,longitude:coords.longitude,label:t('내 위치'),kind:'device'});
  }catch(e){if(version===gps.current)setLocationError(e instanceof Error?e.message:t('현재 위치를 확인하지 못했어요.'));}
  finally{if(version===gps.current)setLocating(false);}
 }
 return <>
  <TravelMap {...props} focus={props.focus??pointFocus}
   onHome={reset} onPhotoOpen={r=>setOpened(r.id)}/>
  {props.homeMap&&<LocationPicker searchScope={api.viewerId?'places':'regions'} onConfirm={place=>{
   reset();
   setPointFocus({latitude:place.latitude,longitude:place.longitude,label:place.name||place.place_name,kind:'place'});
  }}/>}
  <View style={{position:'absolute',zIndex:2,right:10,bottom:112,width:48,height:48,alignItems:'center',justifyContent:'center',borderRadius:24,backgroundColor:c.surface,borderWidth:1,borderColor:c.line}}>
   <IconAction icon="locate" label={t('내 위치')} disabled={locating} onPress={locate}/>
  </View>
  {!!locationError&&<View style={{position:'absolute',zIndex:2,left:12,bottom:110,maxWidth:'72%',backgroundColor:c.surface,borderRadius:12,padding:10}}>
   <Text accessibilityRole="alert">{locationError}</Text>
   <Action label={t('닫기')} onPress={()=>setLocationError('')}/>
  </View>}
  {record&&<MapReader key={record.id} api={api} record={record} color={props.ownerColors?.[record.owner_id]} author={props.authors?.[record.owner_id]?.display_name||(record.owner_id===api.viewerId?t('내 여행'):t('여행자'))} onClose={()=>{
    setOpened(null);
    if(Platform.OS==='web')requestAnimationFrame(()=>document.getElementById('travel-photo-map-canvas')?.focus({preventScroll:true}));
   }} onDetail={r=>props.onSelect?.(r)}/>}
 </>;
}
