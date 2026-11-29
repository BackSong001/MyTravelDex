import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Platform,View} from 'react-native';
import {ApiError,temporaryReadFailure,type TravelApi} from './api';
import {validCoordinates} from './domain';
import Pressable from './Feedback';
import Text from './FontText';
import {JournalIcon} from './Journal';
import {Notice} from './SocialUI';
import TravelMap from './TravelMap';
import {useThemeColors} from './ThemeContext';
import {t} from './translate';

async function readPhotoPin(api:TravelApi,recordId:string,ownerId:string,photoId:string){
 const own=!!api.viewerId&&ownerId===api.viewerId;
 const query=new URLSearchParams({id:'eq.'+recordId,status:'eq.complete',select:'id,owner_id,title,status,locations(latitude,longitude,source,place_name)'});
 if(!own)query.set('visibility','eq.public');
 const [record]=await api.request('/rest/v1/travel_records?'+query);
 if(!record||record.owner_id!==ownerId)return null;
 const place=record.locations;
 if(!place||place.source==='google'||place.latitude==null||place.longitude==null||!validCoordinates(Number(place.latitude),Number(place.longitude)))throw Error(t('이 사진의 여행 위치를 볼 수 없어요.'));
 const photos=await api.request('/rest/v1/'+(own?'photos':'public_photos')+'?'+new URLSearchParams({id:'eq.'+photoId,travel_record_id:'eq.'+recordId,select:'id'}));
 if(!photos.length)return null;
 const url=await api.photoUrl(photoId);
 return {records:[record],covers:{[recordId]:url},focus:{latitude:Number(place.latitude),longitude:Number(place.longitude),label:place.place_name||record.title||t('사진'),kind:'photo' as const}};
}

type Props={api:TravelApi;recordId:string;ownerId:string;photoId:string;onClose:()=>void;onPhoto:()=>void;accessLost:React.MutableRefObject<boolean>};

export default function PhotoLocationMap({api,recordId,ownerId,photoId,onClose,onPhoto,accessLost}:Props){
 const c=useThemeColors(),close=useRef<React.ElementRef<typeof Pressable>>(null);
 const [pin,setPin]=useState<Awaited<ReturnType<typeof readPhotoPin>>>(null);
 const [error,setError]=useState(''),[attempt,retry]=useState(0);
 useEffect(()=>{if(Platform.OS==='web')close.current?.focus();},[]);
 useEffect(()=>{
  let current=true;
  setError('');
  void readPhotoPin(api,recordId,ownerId,photoId).then(result=>{
   if(!current)return;
   accessLost.current=result===null;
   setPin(previous=>{
    if(previous&&result&&previous.focus.latitude===result.focus.latitude&&previous.focus.longitude===result.focus.longitude)
     return {...result,focus:previous.focus};
    return result;
   });
   if(!result)setError(t('이 사진의 여행 위치를 볼 수 없어요.'));
  }).catch(e=>{
   if(!current)return;
   if(!temporaryReadFailure(e))setPin(null);
   if(e instanceof ApiError&&[401,403,404].includes(e.status))accessLost.current=true;
   setError(e.message);
  });
  return()=>{current=false;};
 },[api,recordId,ownerId,photoId,attempt,accessLost]);
 return <View testID="photo-location-map" style={{width:'94%',maxWidth:880,height:'86%',maxHeight:780,overflow:'hidden',borderRadius:16,backgroundColor:c.surface}}>
  <View style={{flexDirection:'row',alignItems:'center',paddingLeft:18,paddingRight:4,borderBottomWidth:1,borderColor:c.line}}>
   <Text accessibilityRole="header" numberOfLines={2} style={{flex:1,fontSize:18,fontWeight:'600',color:c.ink}}>{pin?.focus.label||t('여행 위치')}</Text>
   <Pressable ref={close} accessibilityRole="button" accessibilityLabel={t('지도 닫기')} onPress={onClose} style={{alignItems:'center',justifyContent:'center'}}><JournalIcon name="close" size={22}/></Pressable>
  </View>
  {pin&&<TravelMap fullScreen {...pin} onPhotoOpen={onPhoto}/>}
  {(error||!pin)?<View style={{flex:pin?0:1,padding:16,justifyContent:'center'}}>
   {error?<Notice message={error} retry={()=>retry(n=>n+1)}/>:<ActivityIndicator accessibilityLabel={t('사진 위치 불러오는 중')}/>}
  </View>:null}
 </View>;
}
