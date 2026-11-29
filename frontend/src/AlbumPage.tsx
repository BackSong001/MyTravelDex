import React,{useEffect,useRef,useState} from 'react';
import {Platform,View} from 'react-native';
import Text from './FontText';
import Pressable from './Feedback';
import {useThemeColors} from './ThemeContext';
import {t} from './translate';

import {temporaryReadFailure,type TravelApi} from './api';
export const bookType=Platform.select({ios:'Georgia',android:'serif',web:'Georgia, "NanumMyeongjo", "AppleMyungjo", serif'});

export function PaperSkeleton({label,photo=false}:{label:string;photo?:boolean}){
 const c=useThemeColors();
 return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={{padding:16,width:'100%',gap:12}}>
  {photo&&<View style={{height:120,backgroundColor:c.warm,borderRadius:4}}/>}
  <View style={{width:'68%',height:14,backgroundColor:c.line,borderRadius:3}}/>
  <View style={{width:'43%',height:10,backgroundColor:c.warm,borderRadius:3}}/>
  <Text style={{fontSize:13,color:c.muted}}>{label}</Text>
 </View>;
}

type PrintedPlace={place_name?:string;address?:string;city_name?:string;region_name?:string;country_name?:string};
export function printPlace(place?:PrintedPlace){
 return place?.place_name||place?.address||place?.city_name||place?.region_name;
}
export function LocationImprint({place,recordId,api,onUnavailable,postcard=false}:{postcard?:boolean;place?:PrintedPlace;recordId:string;api?:TravelApi;onUnavailable?:()=>void}){
 const c=useThemeColors(),[attempt,retry]=useState(0);
 const unavailable=useRef(onUnavailable);unavailable.current=onUnavailable;
 const scope=JSON.stringify([api?.url,api?.viewerId,recordId]);
 const [lookup,setLookup]=useState<{scope:string;place?:PrintedPlace;failed?:boolean}|null>(null);
 useEffect(()=>{
  if(!api)return;
  let active=true;
  const q=new URLSearchParams({id:'eq.'+recordId,status:'eq.complete',visibility:'eq.public',select:'locations(place_name,address,city_name,region_name,country_name)'});
  void api.request('/rest/v1/travel_records?'+q)
   .then(rows=>{
    if(!Array.isArray(rows))throw new Error('Invalid location response');
    if(active){setLookup({scope,place:rows[0]?.locations});if(!rows.length)unavailable.current?.();}
   })
   .catch(error=>{if(active)setLookup(previous=>({scope,failed:true,place:temporaryReadFailure(error)&&previous?.scope===scope?previous.place:undefined}));});
  return()=>{active=false;};
 },[api,recordId,scope,attempt]);
 const result=lookup?.scope===scope?lookup:null;
 const location=api?result?.place:place;
 const name=location?.place_name?.trim();
 const address=location?.address?.trim()||[...new Set([location?.country_name,location?.region_name,location?.city_name].map(part=>part?.trim()).filter(Boolean))].join(' ');
 if(postcard&&!api&&!name&&!address)return null;
 return <View role={postcard?'group':undefined} accessibilityLabel={postcard?t('대표 장소'):undefined} style={{paddingVertical:6,gap:5,alignItems:'flex-start'}}>
  <Text style={{color:c.muted,fontSize:13,fontWeight:'600'}}>{postcard?t('대표 장소'):t('여행 위치')}</Text>
  {api&&!result?<Text style={{color:c.muted}}>{t('위치 확인 중')}</Text>:null}
  {result?.failed&&
   <><Text style={{color:c.muted}}>{t('위치를 불러오지 못했어요.')}</Text><Pressable accessibilityRole="button" onPress={()=>retry(x=>x+1)} style={{justifyContent:'center'}}><Text style={{color:c.ink,textDecorationLine:'underline'}}>{t('위치 다시 불러오기')}</Text></Pressable></>}
  {(!api||result)&&<>{!!name&&<Text style={{fontSize:18,color:c.ink,fontWeight:'700'}}>{name}</Text>}{!!address&&address!==name&&<Text style={{fontSize:14,color:c.muted}}>{address}</Text>}{!result?.failed&&!name&&!address&&<Text style={{color:c.muted}}>{t('위치 정보 없음')}</Text>}</>}
 </View>;
}
