import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {alwaysVisibleSymbols} from './osmMapStyle';
import {Image,StyleSheet,View} from 'react-native';
import type {CameraRef} from '@maplibre/maplibre-react-native';
import Text from './FontText';
import type {NativeMapAnnotation,TileCamera,TileSurfaceProps} from './TileSurface.types';

const LAYOUT_VISIBLE={visibility:'visible' as const};
const LAYOUT_NONE={visibility:'none' as const};
const FILL_FILTERS=new Set(['selected-fill','selected-detail-fill','draw-winner-fill-overview','draw-winner-fill-detail']);
const LINE_FILTERS=new Set(['selected-line','selected-detail-line','event-district-overview','event-district-line','draw-winner-halo-overview','draw-winner-halo-detail','draw-winner-line-overview','draw-winner-line-detail']);
const styleJsonCache=new WeakMap<TileSurfaceProps['style'],string>();

const pinStyles=StyleSheet.create({
 pinBox:{width:60,height:58,paddingTop:7,alignItems:'center'},
 pinFrame:{width:46,height:38,borderRadius:3,backgroundColor:'#FFFFFF',padding:2,overflow:'hidden'},
 pinImage:{width:'100%',height:'100%'},
 pinTail:{width:0,height:0,marginTop:-1,borderLeftWidth:5,borderRightWidth:5,borderTopWidth:12,borderLeftColor:'transparent',borderRightColor:'transparent'},
 pinBadge:{position:'absolute',top:1,right:1,minWidth:20,height:19,borderRadius:9.5,borderWidth:1.4,borderColor:'#FFFFFF',alignItems:'center',justifyContent:'center',paddingHorizontal:4},
 pinBadgeText:{color:'#FFFFFF',fontSize:11,fontWeight:'700',lineHeight:13},
 labelBox:{width:140,height:38,alignItems:'center',justifyContent:'center'},
 labelText:{fontWeight:'600',textAlign:'center',color:'#7D868B',textShadowColor:'#FFFFFF',textShadowOffset:{width:0,height:0},textShadowRadius:3},
 destBox:{width:180,height:50,alignItems:'center',justifyContent:'flex-end',paddingBottom:2},
 destDot:{width:14,height:14,borderRadius:7,borderWidth:2,borderColor:'#FFFFFF',marginTop:4},
});

function sameLngLat(a:[number,number],b:[number,number]){
 return Math.abs(a[0]-b[0])<1e-6&&Math.abs(a[1]-b[1])<1e-6;
}

function sameAnnotation(a:NativeMapAnnotation,b:NativeMapAnnotation){
 if(a===b)return true;
 if(a.kind!==b.kind||a.id!==b.id||a.testID!==b.testID||!sameLngLat(a.lngLat,b.lngLat))return false;
 if(a.kind==='photo'&&b.kind==='photo')return a.uri===b.uri&&a.count===b.count&&a.color===b.color&&a.thick===b.thick&&a.land===b.land&&a.badgeBg===b.badgeBg;
 if(a.kind==='event'&&b.kind==='event')return a.uri===b.uri&&a.count===b.count;
 if(a.kind==='label'&&b.kind==='label')return a.text===b.text&&a.fontSize===b.fontSize&&a.lineHeight===b.lineHeight;
 if(a.kind==='dest'&&b.kind==='dest')return a.label===b.label&&a.color===b.color&&a.ink===b.ink&&a.sheet===b.sheet;
 return false;
}

const NativeAnnotationPin=React.memo(function NativeAnnotationPin({item,revealSeq}:{item:NativeMapAnnotation;revealSeq?:number}){
 const {ViewAnnotation}=require('@maplibre/maplibre-react-native');
 const [rev,setRev]=useState(0);
 const timerRef=useRef<ReturnType<typeof setTimeout>|null>(null);
 const timer2Ref=useRef<ReturnType<typeof setTimeout>|null>(null);
 const revealedOnce=useRef((revealSeq??0)>0);
 // Fabric + MapLibre offscreenAnnotationViewContainer(0x0) 환경에서는 refresh()가 0x0 NPE를 유발하므로,
 // 이미지 로드·속성 변경·최초 지도 표시 시 래퍼 너비를 1dp 토글해 Fabric이 정상 크기로 onLayoutChange(refreshBitmap)를 안전하게 트리거하게 한다.
 const bumpLayout=useCallback((withRetry=false)=>{
  if(timerRef.current)clearTimeout(timerRef.current);
  if(timer2Ref.current){clearTimeout(timer2Ref.current);timer2Ref.current=null;}
  timerRef.current=setTimeout(()=>{
   timerRef.current=null;
   setRev(n=>n+1);
  },48);
  if(withRetry){
   timer2Ref.current=setTimeout(()=>{
    timer2Ref.current=null;
    setRev(n=>n+1);
   },200);
  }
 },[]);
 useEffect(()=>{
  const mountTimer=setTimeout(()=>setRev(n=>n+1),90);
  return()=>{clearTimeout(mountTimer);if(timerRef.current)clearTimeout(timerRef.current);if(timer2Ref.current)clearTimeout(timer2Ref.current);};
 },[]);
 const prevReveal=useRef(revealSeq);
 useEffect(()=>{
  if(prevReveal.current!==revealSeq){
   prevReveal.current=revealSeq;
   if(!revealedOnce.current&&(revealSeq??0)>0){
    revealedOnce.current=true;
    bumpLayout(true);
   }
  }
 },[revealSeq,bumpLayout]);
 const visualKey=item.kind==='photo'
  ?`${item.uri??''}|${item.count}|${item.color}|${item.thick}|${item.badgeBg}`
  :item.kind==='event'
   ?`${item.uri??''}|${item.count}`
   :item.kind==='label'
    ?`${item.text}|${item.fontSize}`
    :`${item.label}|${item.color}`;
 const prevKey=useRef(visualKey);
 useEffect(()=>{
  if(prevKey.current!==visualKey){prevKey.current=visualKey;bumpLayout();}
 },[visualKey,bumpLayout]);
 if(!ViewAnnotation)return null;
 const anchor=item.kind==='label'?'center':'bottom';
 const jitter=rev%2;
 return <ViewAnnotation id={item.id} lngLat={item.lngLat} anchor={anchor}>
  {item.kind==='photo'?<View collapsable={false} testID={item.testID} style={[pinStyles.pinBox,{width:60+jitter}]}>
   <View style={[pinStyles.pinFrame,{borderWidth:item.thick?2.5:1,borderColor:item.color}]}>
    {item.uri?<Image source={{uri:item.uri}} fadeDuration={0} resizeMode="cover" onLoad={()=>bumpLayout(!revealedOnce.current)} style={[pinStyles.pinImage,{backgroundColor:item.land}]}/>:<View style={[pinStyles.pinImage,{backgroundColor:item.land}]}/>}
   </View>
   <View style={[pinStyles.pinTail,{borderTopColor:item.color}]}/>
   {item.count>1&&<View style={[pinStyles.pinBadge,{backgroundColor:item.badgeBg}]}><Text style={pinStyles.pinBadgeText}>{String(item.count)}</Text></View>}
  </View>:item.kind==='event'?<View collapsable={false} testID={item.testID} style={[pinStyles.pinBox,{width:60+jitter}]}>
   <View style={[pinStyles.pinFrame,{borderWidth:2.5,borderColor:'#DC2626'}]}>
    {item.uri?<Image source={{uri:item.uri}} fadeDuration={0} resizeMode="cover" onLoad={()=>bumpLayout(false)} style={[pinStyles.pinImage,{backgroundColor:'#FEE2E2'}]}/>:<View style={[pinStyles.pinImage,{backgroundColor:'#FEE2E2'}]}/>}
   </View>
   <View style={[pinStyles.pinTail,{borderTopColor:'#DC2626'}]}/>
   {item.count>1&&<View style={[pinStyles.pinBadge,{backgroundColor:'#DC2626'}]}><Text style={pinStyles.pinBadgeText}>{String(item.count)}</Text></View>}
  </View>:item.kind==='label'?<View collapsable={false} style={[pinStyles.labelBox,{width:140+jitter}]}>
   <Text testID={item.testID} style={[pinStyles.labelText,{fontSize:item.fontSize,lineHeight:item.lineHeight}]}>{item.text}</Text>
  </View>:<View collapsable={false} testID={item.testID} style={[pinStyles.destBox,{width:180+jitter}]}>
   <Text numberOfLines={1} style={{fontSize:14,fontWeight:'700',color:item.ink,textShadowColor:item.sheet,textShadowRadius:2}}>◎ {item.label}</Text>
   <View style={{width:28,height:28,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:item.color==='#2563EB'?'rgba(37,99,235,0.22)':'transparent'}}>
    <View style={[pinStyles.destDot,{backgroundColor:item.color}]}/>
   </View>
  </View>}
 </ViewAnnotation>;
},(prev,next)=>prev.revealSeq===next.revealSeq&&sameAnnotation(prev.item,next.item));

function serializeStyle(raw:TileSurfaceProps['style']){
 const cached=styleJsonCache.get(raw);
 if(cached)return cached;
 const json=JSON.stringify({...raw,layers:raw.layers.map(l=>l.type==='symbol'&&!alwaysVisibleSymbols.has(l.id)?{...l,layout:{...l.layout,visibility:'none'}}:l)});
 styleJsonCache.set(raw,json);
 return json;
}

const TileLayers=React.memo(function TileLayers({
 filters,labelsVisible,symbolIds,
}:{
 filters?:TileSurfaceProps['filters'];
 labelsVisible?:boolean;
 symbolIds:string[];
}){
 const {Layer}=require('@maplibre/maplibre-react-native');
 const layout=labelsVisible===false?LAYOUT_NONE:LAYOUT_VISIBLE;
 const filterSig=useMemo(()=>JSON.stringify(filters??null),[filters]);
 const activeFillFilters=useMemo(()=>Object.entries(filters??{}).filter(([id])=>FILL_FILTERS.has(id)),[filterSig]);
 const activeLineFilters=useMemo(()=>Object.entries(filters??{}).filter(([id])=>LINE_FILTERS.has(id)),[filterSig]);
 return <>
  {activeFillFilters.map(([id,filter])=><Layer key={id} id={id} type="fill" filter={filter}/>)}
  {activeLineFilters.map(([id,filter])=><Layer key={id} id={id} type="line" filter={filter}/>)}
  {symbolIds.map(id=><Layer key={id} id={id} type="symbol" layout={layout}/>)}
 </>;
});

function sameCamera(a:TileCamera|null,b:TileCamera){
 return !!a&&Math.abs(a.zoom-b.zoom)<1e-6&&Math.abs(a.center[0]-b.center[0])<1e-7&&Math.abs(a.center[1]-b.center[1])<1e-7;
}

export default React.memo(function TileSurface(p:TileSurfaceProps){
 const {Map,Camera}=require('@maplibre/maplibre-react-native');
 const camera=useRef<CameraRef>(null),ready=useRef(false),announced=useRef(false),lastCamera=useRef<TileCamera|null>(null);
 const [styleReady,setStyleReady]=useState(false);
 const pendingCam=useRef<TileCamera|null>(null),camRaf=useRef<number|null>(null),readyFallback=useRef<ReturnType<typeof setTimeout>|null>(null);
 const initial=useRef(p.camera).current;
 const style=useMemo(()=>serializeStyle(p.style),[p.style]);
 const symbolIds=useMemo(()=>p.style.layers.filter(l=>l.type==='symbol'&&!alwaysVisibleSymbols.has(l.id)).map(l=>l.id),[p.style]);
 const applyCamera=useCallback((next:TileCamera)=>{
  if(!ready.current||sameCamera(lastCamera.current,next))return;
  lastCamera.current=next;
  camera.current?.jumpTo({...next,bearing:0,pitch:0});
 },[]);
 const flushCam=useCallback(()=>{
  camRaf.current=null;
  const next=pendingCam.current;
  if(!next)return;
  pendingCam.current=null;
  applyCamera(next);
 },[applyCamera]);
 const markReady=useCallback(()=>{
  if(!ready.current||announced.current)return;
  announced.current=true;
  if(readyFallback.current){clearTimeout(readyFallback.current);readyFallback.current=null;}
  p.onReady?.();
 },[p.onReady]);
 useEffect(()=>()=>{if(readyFallback.current)clearTimeout(readyFallback.current);},[]);
 useEffect(()=>{
  const slot=p.motionCamera;
  if(!slot)return;
  // 리딩+트레일링 rAF 병합으로 120Hz 드래그 시에도 vsync당 최대 1회 jumpTo만 전송한다.
  const move=(next:TileCamera,paint:()=>void)=>{
   if(camRaf.current===null){
    applyCamera(next);
    camRaf.current=requestAnimationFrame(flushCam);
   }else{
    pendingCam.current=next;
   }
   paint();
  };
  slot.current=move;
  return()=>{
   if(slot.current===move)slot.current=null;
   if(camRaf.current!==null){cancelAnimationFrame(camRaf.current);camRaf.current=null;}
   pendingCam.current=null;
  };
 },[p.motionCamera,applyCamera,flushCam]);
 useEffect(()=>{
  const slot=p.cameraFly;
  if(!slot)return;
  const flyToNative=(next:TileCamera,duration:number)=>{
   if(!ready.current||!camera.current)return false;
   if(camRaf.current!==null){cancelAnimationFrame(camRaf.current);camRaf.current=null;}
   pendingCam.current=null;
   if(sameCamera(lastCamera.current,next))return true;
   lastCamera.current=next;
   camera.current.flyTo({...next,bearing:0,pitch:0,duration});
   return true;
  };
  slot.current=flyToNative;
  return()=>{if(slot.current===flyToNative)slot.current=null;};
 },[p.cameraFly]);
 useLayoutEffect(()=>{
  pendingCam.current=null;
  if(camRaf.current!==null){cancelAnimationFrame(camRaf.current);camRaf.current=null;}
  applyCamera(p.camera);
 },[p.camera,applyCamera]);
 return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{position:'absolute',inset:0}}><Map androidView="texture" style={{flex:1}} mapStyle={style} preferredFramesPerSecond={60} touchRotate={false} touchPitch={false} logo={false} attribution={false} onDidFailLoadingMap={p.onFailure} onDidFinishRenderingMapFully={markReady} onDidFinishLoadingStyle={()=>{ready.current=true;lastCamera.current=null;applyCamera(p.camera);setStyleReady(true);if(!announced.current&&!readyFallback.current)readyFallback.current=setTimeout(markReady,3200);}}>
  <Camera ref={camera} initialViewState={initial} maxZoom={18}/>
  <TileLayers filters={p.filters} labelsVisible={p.labelsVisible} symbolIds={symbolIds}/>
  {styleReady&&p.annotations?.map(item=><NativeAnnotationPin key={item.id} item={item} revealSeq={p.revealSeq}/>)}
 </Map></View>;
});
