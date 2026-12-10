import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {View} from 'react-native';
import type {CameraRef} from '@maplibre/maplibre-react-native';
import type {TileCamera,TileSurfaceProps} from './TileSurface.types';

const LAYOUT_VISIBLE={visibility:'visible' as const};
const LAYOUT_NONE={visibility:'none' as const};

const TileLayers=React.memo(function TileLayers({
 filters,labelsVisible,symbolIds,
}:{
 filters?:TileSurfaceProps['filters'];
 labelsVisible?:boolean;
 symbolIds:string[];
}){
 const {Layer}=require('@maplibre/maplibre-react-native');
 const layout=labelsVisible===false?LAYOUT_NONE:LAYOUT_VISIBLE;
 return <>
  {Object.entries(filters??{}).map(([id,filter])=><Layer key={id} id={id} type={id.endsWith('-line')?'line':'fill'} filter={filter}/>)}
  {symbolIds.map(id=><Layer key={id} id={id} type="symbol" layout={layout}/>)}
 </>;
});

function sameCamera(a:TileCamera|null,b:TileCamera){
 return !!a&&Math.abs(a.zoom-b.zoom)<1e-6&&Math.abs(a.center[0]-b.center[0])<1e-7&&Math.abs(a.center[1]-b.center[1])<1e-7;
}

export default React.memo(function TileSurface(p:TileSurfaceProps){
 const {Map,Camera}=require('@maplibre/maplibre-react-native');
 const camera=useRef<CameraRef>(null),ready=useRef(false),lastCamera=useRef<TileCamera|null>(null);
 const initial=useRef(p.camera).current;
 const style=useMemo(()=>JSON.stringify({...p.style,layers:p.style.layers.map(l=>l.type==='symbol'?{...l,layout:{...l.layout,visibility:'none'}}:l)}),[p.style]);
 const symbolIds=useMemo(()=>p.style.layers.filter(l=>l.type==='symbol').map(l=>l.id),[p.style]);
 const applyCamera=useCallback((next:TileCamera)=>{
  if(!ready.current||sameCamera(lastCamera.current,next))return;
  lastCamera.current=next;
  camera.current?.jumpTo({...next,bearing:0,pitch:0});
 },[]);
 useEffect(()=>{
  const slot=p.motionCamera;
  if(!slot)return;
  const move=(next:TileCamera,paint:()=>void)=>{applyCamera(next);paint();};
  slot.current=move;
  return()=>{if(slot.current===move)slot.current=null;};
 },[p.motionCamera,applyCamera]);
 useLayoutEffect(()=>{applyCamera(p.camera);},[p.camera,applyCamera]);
 return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{position:'absolute',inset:0}}><Map style={{flex:1}} mapStyle={style} preferredFramesPerSecond={120} touchRotate={false} touchPitch={false} attribution={false} onDidFailLoadingMap={p.onFailure} onDidFinishRenderingMapFully={()=>{if(ready.current)p.onReady?.();}} onDidFinishLoadingStyle={()=>{ready.current=true;lastCamera.current=null;applyCamera(p.camera);}}>
  <Camera ref={camera} initialViewState={initial} maxZoom={18}/>
  <TileLayers filters={p.filters} labelsVisible={p.labelsVisible} symbolIds={symbolIds}/>
 </Map></View>;
});
