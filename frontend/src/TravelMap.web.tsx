import React,{useEffect,useState} from 'react';
import {ActivityIndicator,View} from 'react-native';
import {t} from './translate';
import {scheduleMapRetry} from './mapRetry';
import type {TravelMapProps} from './provinces';

type MapModule=typeof import('./SvgTravelMap');
let loaded:MapModule|undefined;
const loadMap=()=>import('./SvgTravelMap').then(module=>(loaded=module));
export function preloadMap(){
 if(!loaded)void loadMap().catch(()=>{});
 void import('./webAtlas').catch(()=>{});
}

const isIosWebKit=typeof navigator!=='undefined'&&(/iP(?:hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));

export function prepareMapOnIdle(){
 if(isIosWebKit)return;
 const connection=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection;
 if(connection?.saveData||['slow-2g','2g'].includes(connection?.effectiveType??''))return;
 let active=true,cancel:(()=>void)|undefined;
 function whenIdle(job:()=>void){
  cancel?.();
  if(!active||document.hidden)return;
  if(typeof window.requestIdleCallback==='function'){
   const id=window.requestIdleCallback(job);
   cancel=()=>window.cancelIdleCallback(id);
  }else{
   const id=window.setTimeout(job,1200);
   cancel=()=>window.clearTimeout(id);
  }
 }
 const schedule=()=>whenIdle(()=>{
  void Promise.all([loadMap(),import('./webAtlas')]).then(([screen,renderer])=>{
   whenIdle(()=>renderer.preparePublicAtlas(()=>screen.osmMapStyle(true)));
  }).catch(()=>{});
 });
 schedule();
 document.addEventListener('visibilitychange',schedule);
 return ()=>{active=false;cancel?.();document.removeEventListener('visibilitychange',schedule);};
}

export default function TravelMap(props:TravelMapProps){
 const [module,setModule]=useState(loaded);
 useEffect(()=>{
  if(module)return;
  void import('./webAtlas').catch(()=>{});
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
