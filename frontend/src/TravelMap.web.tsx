import React,{useEffect,useState} from 'react';
import {ActivityIndicator,View} from 'react-native';
import {t} from './translate';
import {scheduleMapRetry} from './mapRetry';
import type {TravelMapProps} from './provinces';

type MapModule=typeof import('./SvgTravelMap');
let loaded:MapModule|undefined;
const loadMap=()=>import('./SvgTravelMap').then(module=>(loaded=module));
export function preloadMap(){if(!loaded)void loadMap().catch(()=>{});}

export default function TravelMap(props:TravelMapProps){
 const [module,setModule]=useState(loaded);
 useEffect(()=>{
  if(module)return;
  let active=true,attempt=0,cancel:(()=>void)|undefined;
  function load(){
   void loadMap().then(next=>{if(active)setModule(next);}).catch(()=>{
    if(active)cancel=scheduleMapRetry(attempt++,load);
   });
  }
  load();
  return()=>{active=false;cancel?.();};
 },[module]);
 const MapScreen=module?.default;
 return <View style={{flex:props.fullScreen?1:undefined,height:props.fullScreen?undefined:320,minHeight:0}}>
  {MapScreen?<MapScreen {...props}/>:!props.onCanvasReady&&<ActivityIndicator accessibilityLabel={t('지도 준비 중')}/>}
 </View>;
}
