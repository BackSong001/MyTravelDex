import {t,msg} from './translate';
import React,{useMemo,useRef,useState,useEffect,useLayoutEffect} from 'react';
import {Animated,Easing,Image,View,ScrollView,StyleSheet,PanResponder,Platform,useWindowDimensions,AccessibilityInfo,findNodeHandle} from 'react-native';
import Svg,{Path,G,Circle,Line,Rect,Image as SvgImage,Text as SvgText,TSpan} from 'react-native-svg';
import {geoMercator,type GeoProjection} from 'd3-geo';
import Text from './FontText';
import {JournalIcon,MapDrawButton,ThemedMapIcon} from './Journal';
import {EventPin,MapBenefits,eventPinName,pinEvents,useEventMap} from './benefits/MapBenefits';
import {benefitUrl} from './benefits/useBenefits';
import {eventLine} from './benefits/BenefitCard';
import Pressable,{useReducedMotion} from './Feedback';
import PhotoSummarySheet from './PhotoSummarySheet';
import TravelSheet from './TravelSheet';
import {clusterPhotos,separateOwnerPins,latestRecords,photoClusterDistance} from './photoMap';
import {useThemeColors} from './ThemeContext';
import {districts,regions,regionAt,recordRegion,regionPath,projectedBounds,fitProjection,legacyCodes} from './regions';
import {homeMainlands,homeIslands,homeArea,homeAreaAt} from './homeMapAreas';
import {mapRecords,type TravelMapProps,type MapNavigation} from './provinces';
import {osmProvinces} from './osmAtlas';
import {japanRegionAt,japanHeaderLabel} from './japanRegions';
import {osmMapStyle,osmFilters,streetZoom} from './osmMapStyle';
export {osmMapStyle};
import MapAttribution from './MapAttribution';
import TileSurface from './TileSurface';
import type {CameraFly,CameraPaint,NativeMapAnnotation} from './TileSurface.types';
import {scheduleMapRetry} from './mapRetry';
import WorldOverview from './WorldOverview';

import TileBoundary from './TileBoundary';

import {detailAfterZoom,atlasCamera,outsideAtlas,scaleToZoom,zoomToScale} from './tileCamera';
import {createFlyTrajectory} from './mapCameraMotion';
import {usePhotoGroupMotion} from './usePhotoGroupMotion';
import {regionLabelAnchor} from './mapLabels';

const webMap=Platform.OS==='web';
// RN Web은 button 역할의 G를 HTML button으로 바꾸므로 실제 SVG 그룹을 유지한다.
const PinGroup=(webMap?'g':G) as typeof G;
const PhotoPrint=React.memo(function PhotoPrint({id,count,source,color,thick,land}:{id:string;count:number;source?:string;color:string;thick:boolean;land:string}){
 const badgeWidth=Math.max(20,String(count).length*8+9);
 return <>
  <Path testID={`map-pin-tail-${id}`} d="M-5,-13 L0,0 L5,-13Z" fill={color}/>
  <Rect x={-23} y={-49} width={46} height={38} rx={2} fill="#FFF" stroke={color} strokeWidth={thick?2.5:1}/>
  {source?<SvgImage href={{uri:source}} x={-20} y={-46} width={40} height={30} preserveAspectRatio="xMidYMid slice"/>:<Rect x={-20} y={-46} width={40} height={30} fill={land}/>}
  {count>1&&<><Rect x={26-badgeWidth} y={-54} width={badgeWidth} height={19} rx={8} fill="#202720" stroke="#FFF" strokeWidth={1.4}/><SvgText x={26-badgeWidth/2} y={-40} textAnchor="middle" fill="#FFF" fontSize={12} fontWeight="700">{String(count)}</SvgText></>}
 </>;
});
type Point=[number,number];
type NativeOverlayTransform={ratio:number;tx:number;ty:number};
type AnimXY={x:Animated.Value;y:Animated.Value};
const nativePinStyles=StyleSheet.create({
 layer:{...StyleSheet.absoluteFillObject,zIndex:1,overflow:'hidden'},
 pinHost:{position:'absolute',left:-23,top:-49,width:46,alignItems:'center'},
 pinFrame:{width:46,height:38,borderRadius:3,backgroundColor:'#FFFFFF',padding:2,overflow:'hidden'},
 pinImage:{width:'100%',height:'100%'},
 pinTail:{width:0,height:0,marginTop:-1,borderLeftWidth:5,borderRightWidth:5,borderTopWidth:12,borderLeftColor:'transparent',borderRightColor:'transparent'},
 pinBadge:{position:'absolute',top:-6,right:-6,minWidth:20,height:19,borderRadius:9.5,borderWidth:1.4,borderColor:'#FFFFFF',alignItems:'center',justifyContent:'center',paddingHorizontal:4},
 pinBadgeText:{color:'#FFFFFF',fontSize:11,fontWeight:'700',lineHeight:13},
 labelHost:{position:'absolute',width:120,alignItems:'center'},
 labelText:{fontWeight:'600',textAlign:'center',color:'#7D868B',textShadowColor:'#FFFFFF',textShadowOffset:{width:0,height:0},textShadowRadius:3},
 destHost:{position:'absolute',width:180,alignItems:'center'},
});
// 네이티브 이동 중 React setState와 전체 화면 SVG 재래스터화 없이 각 핀·라벨의 Animated.Value만 직접 갱신해 60fps를 유지한다.
const NativeMotionOverlay=React.memo(function NativeMotionOverlay({
 controller,size,baseRatio,baseTx,baseTy,showOutline,geography,eventOutlines,labels,photoGroups,eventPins,destinationPoint,destination,
 covers,ownerColors,selectedRecordId,summary,pressedPhoto,reduced,c,onCoordinate,fullScreen,entries,p,lat,lng,onCenterChange,
}:{
 controller:{current:((next:NativeOverlayTransform|null)=>void)|null};
 size:{width:number;height:number};
 baseRatio:number;baseTx:number;baseTy:number;
 showOutline:boolean;geography:React.ReactNode;
 eventOutlines:readonly {code:string;d:string;transform?:string;strokeScale:number}[];
 labels:readonly {code:string;anchor:Point;x:number;y:number;fontSize:number;lines:readonly string[]}[];
 photoGroups:readonly {x:number;y:number;anchorX:number;anchorY:number;opacity:number;records:any[]}[];
 eventPins:readonly {group:any;x:number;y:number;badgeCount?:number;mergedCountry?:boolean}[];
 destinationPoint:Point|null;destination:{kind?:string;label?:string}|null;
 covers:Record<string,string>;ownerColors?:Record<string,string>;selectedRecordId?:string|null;summary:readonly string[];
 pressedPhoto:string|null;reduced:boolean;c:any;onCoordinate?:any;fullScreen?:boolean;entries:readonly any[];p:GeoProjection;
 lat?:number|string|null;lng?:number|string|null;onCenterChange?:any;
}){
 const nodesRef=useRef(new Map<string,AnimXY>());
 const getNode=(key:string,initX:number,initY:number)=>{
  let node=nodesRef.current.get(key);
  if(!node){
   node={x:new Animated.Value(initX),y:new Animated.Value(initY)};
   nodesRef.current.set(key,node);
  }
  return node;
 };
 const snapRef=useRef({baseRatio,baseTx,baseTy,labels,photoGroups,eventPins,destinationPoint});
 snapRef.current={baseRatio,baseTx,baseTy,labels,photoGroups,eventPins,destinationPoint};
 useLayoutEffect(()=>{
  const liveKeys=new Set<string>();
  for(const lb of labels){
   const key='l:'+lb.code;liveKeys.add(key);
   const n=getNode(key,0,0);n.x.setValue(0);n.y.setValue(0);
  }
  for(const g of photoGroups){
   const key='p:'+g.records[0].id;liveKeys.add(key);
   const n=getNode(key,g.x,g.y);n.x.setValue(g.x);n.y.setValue(g.y);
  }
  for(const ep of eventPins){
   const key='e:'+ep.group.records[0].id;liveKeys.add(key);
   const n=getNode(key,ep.x,ep.y);n.x.setValue(ep.x);n.y.setValue(ep.y);
  }
  if(destinationPoint){
   liveKeys.add('dest');
   const n=getNode('dest',0,0);n.x.setValue(0);n.y.setValue(0);
  }
  for(const key of Array.from(nodesRef.current.keys()))if(!liveKeys.has(key))nodesRef.current.delete(key);
 },[labels,photoGroups,eventPins,destinationPoint,baseRatio,baseTx,baseTy]);
 useLayoutEffect(()=>{
  const apply=(next:NativeOverlayTransform|null)=>{
   if(!next)return;
   const snap=snapRef.current;
   const dk=snap.baseRatio?next.ratio/snap.baseRatio:1;
   const ddx=next.tx-snap.baseTx*dk;
   const ddy=next.ty-snap.baseTy*dk;
   for(const lb of snap.labels){
    const n=nodesRef.current.get('l:'+lb.code);if(!n)continue;
    n.x.setValue(lb.anchor[0]*dk+ddx-lb.anchor[0]);
    n.y.setValue(lb.anchor[1]*dk+ddy-lb.anchor[1]);
   }
   for(const g of snap.photoGroups){
    const n=nodesRef.current.get('p:'+g.records[0].id);if(!n)continue;
    n.x.setValue(g.anchorX*dk+ddx+(g.x-g.anchorX));
    n.y.setValue(g.anchorY*dk+ddy+(g.y-g.anchorY));
   }
   for(const ep of snap.eventPins){
    const n=nodesRef.current.get('e:'+ep.group.records[0].id);if(!n)continue;
    n.x.setValue(ep.x*dk+ddx);
    n.y.setValue(ep.y*dk+ddy);
   }
   if(snap.destinationPoint){
    const n=nodesRef.current.get('dest');
    if(n){
     n.x.setValue(snap.destinationPoint[0]*dk+ddx-snap.destinationPoint[0]);
     n.y.setValue(snap.destinationPoint[1]*dk+ddy-snap.destinationPoint[1]);
    }
   }
  };
  controller.current=apply;
  return()=>{if(controller.current===apply)controller.current=null;};
 },[controller]);
 const needSvg=showOutline||eventOutlines.length>0||!!onCoordinate||!fullScreen;
 return <View pointerEvents="none" style={nativePinStyles.layer}>
  {needSvg&&<Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${size.width} ${size.height}`} accessible={false}>
   {showOutline&&<><Rect testID="map-overview-cover" width={size.width} height={size.height} fill="#AED9EC"/>{geography}</>}
   {!!eventOutlines.length&&<G pointerEvents="none" transform={`translate(${baseTx},${baseTy}) scale(${baseRatio})`}>{eventOutlines.map(f=><Path key={f.code} testID={'event-district-'+f.code} d={f.d} transform={f.transform} fill="none" stroke={eventLine} strokeWidth={1.25/(baseRatio*f.strokeScale)} strokeLinejoin="round"/>)}</G>}
   {(onCoordinate||!fullScreen)&&<>{entries.map(record=>{const point=p([Number(record.locations.longitude),Number(record.locations.latitude)]);return point?<Circle key={record.id} testID={`map-location-${record.id}`} cx={point[0]} cy={point[1]} r={6} fill={c.primary} stroke="#FFFFFF" strokeWidth={2}/>:null;})}{!onCenterChange&&lat!=null&&lng!=null&&!entries.some(r=>Number(r.locations.latitude)===Number(lat)&&Number(r.locations.longitude)===Number(lng))&&p([Number(lng),Number(lat)])&&<Circle cx={p([Number(lng),Number(lat)])![0]} cy={p([Number(lng),Number(lat)])![1]} r={9} fill={c.primary} stroke="#FFFFFF" strokeWidth={3}/>}</>}
  </Svg>}
  {labels.map(label=>{
   const node=getNode('l:'+label.code,0,0);
   const lineHeight=label.fontSize+2;
   return <Animated.View key={label.code} style={[nativePinStyles.labelHost,{left:label.x-60,top:label.y-(label.lines.length*lineHeight)/2,transform:[{translateX:node.x},{translateY:node.y}]}]}>
    <Text testID={`map-label-${label.code}`} style={[nativePinStyles.labelText,{fontSize:label.fontSize,lineHeight}]}>{label.lines.join('\n')}</Text>
   </Animated.View>;
  })}
  {photoGroups.map(g=>{
   const record=g.records[0],active=g.records.some(r=>r.id===selectedRecordId||summary.includes(r.id));
   const color=ownerColors?.[record.owner_id]??(active?c.focus:c.ink);
   const thick=active||!!ownerColors?.[record.owner_id];
   const count=g.records.length,source=covers[record.id];
   const node=getNode('p:'+record.id,g.x,g.y);
   const pressed=pressedPhoto===record.id&&!reduced;
   return <Animated.View key={record.id} testID={'map-photo-'+record.id} style={[nativePinStyles.pinHost,{opacity:g.opacity,transform:[{translateX:node.x},{translateY:node.y},{scale:pressed?1.04:1}]}]}>
    <View style={[nativePinStyles.pinFrame,{borderWidth:thick?2.5:1,borderColor:color}]}>
     {source?<Image source={{uri:source}} fadeDuration={0} resizeMode="cover" style={[nativePinStyles.pinImage,{backgroundColor:c.map.landDefault}]}/>:<View style={[nativePinStyles.pinImage,{backgroundColor:c.map.landDefault}]}/>}
    </View>
    <View style={[nativePinStyles.pinTail,{borderTopColor:color}]}/>
    {count>1&&<View style={[nativePinStyles.pinBadge,{backgroundColor:'#202720'}]}><Text style={nativePinStyles.pinBadgeText}>{String(count)}</Text></View>}
   </Animated.View>;
  })}
  {destinationPoint&&(()=>{
   const node=getNode('dest',0,0),isDevice=destination?.kind==='device';
   return <Animated.View testID={isDevice?'map-current-location':'map-destination'} style={[nativePinStyles.destHost,{left:destinationPoint[0]-90,top:destinationPoint[1]-34,transform:[{translateX:node.x},{translateY:node.y}]}]}>
    <Text numberOfLines={1} style={{fontSize:14,fontWeight:'700',color:c.ink,textShadowColor:c.sheet,textShadowRadius:2}}>◎ {destination?.label}</Text>
    <View style={{width:14,height:14,borderRadius:7,backgroundColor:isDevice?'#2563EB':c.primary,borderWidth:2,borderColor:'#FFFFFF',marginTop:4}}/>
   </Animated.View>;
  })()}
  {eventPins.map(({group,x,y,badgeCount})=>{
   const id=group.records[0].id,count=badgeCount??group.records.length;
   const photo=group.records[0]?.event?.venue?.photo;
   const source=photo?benefitUrl(photo):undefined;
   const node=getNode('e:'+id,x,y);
   return <Animated.View key={id} testID={'event-pin-'+id} style={[nativePinStyles.pinHost,{transform:[{translateX:node.x},{translateY:node.y}]}]}>
    <View style={[nativePinStyles.pinFrame,{borderWidth:2.5,borderColor:'#DC2626'}]}>
     {source?<Image source={{uri:source}} fadeDuration={0} resizeMode="cover" style={[nativePinStyles.pinImage,{backgroundColor:'#FEE2E2'}]}/>:<View style={[nativePinStyles.pinImage,{backgroundColor:'#FEE2E2'}]}/>}
    </View>
    <View style={[nativePinStyles.pinTail,{borderTopColor:'#DC2626'}]}/>
    {count>1&&<View style={[nativePinStyles.pinBadge,{backgroundColor:'#DC2626'}]}><Text style={nativePinStyles.pinBadgeText}>{String(count)}</Text></View>}
   </Animated.View>;
  })}
 </View>;
});
function hitPrint(pin:{x:number;y:number},point:Point){return Math.abs(pin.x-point[0])<=27&&point[1]>=pin.y-52&&point[1]<=pin.y+3;}

const eastAsiaCoasts:Point[]=[[120.38,36.07],[130.4,33.59]]; // 칭다오와 후쿠오카
type Touch={identifier:string|number;pageX:number;pageY:number};
type Gesture={base:GeoProjection;latest:GeoProjection;points:Point[];last:Point[];ids:string;moved:boolean;hadMultiTouch:boolean;lastMove:{point:Point;time:number}|null;velocity:Point};
const maxTapZooms=3;
const emptyNavigation=():MapNavigation=>({province:null,selected:null,camera:null,detail:false,island:null,tapZoomCount:0,fitScale:null,labelRevealed:false,regionOffset:0,recordOffset:0});
export default function TravelMap({onCanvasReady,records,covers={},authors={},ownerColors,selectedRecordId,onPhotoOpen,onPhotoGroup,onHome,onSelect,onRegion,onCoordinate,onCenterChange,lockedCenter=false,resetSeq,active=true,focus,onDraw,fullScreen,navigation,navigationOwner,homeMap=false}:TravelMapProps){
 const [background,setBackground]=useState<'initial'|'ready'|'failed'|'recovering'>('initial');
 const retryAttempt=useRef(0);
 const failed=background==='failed',fallback=failed||background==='recovering',showOutline=webMap?background!=='ready':fallback;
 useEffect(()=>{
  if(failed)return scheduleMapRetry(retryAttempt.current++,()=>setBackground('recovering'));
 },[failed]);

 const [measured,setMeasured]=useState(Platform.OS!=='web');
 useEffect(()=>{if(background==='ready'&&measured)onCanvasReady?.();},[background,measured,onCanvasReady]);
 const [moving,setMoving]=useState(false),[pressedPhoto,setPressedPhoto]=useState<string|null>(null);
 const [worldCovered,setWorldCovered]=useState(false);
 const movingRef=useRef(false);
 const setMovingState=(next:boolean)=>{movingRef.current=next;setMoving(next);};
 const reduced=useReducedMotion(),animation=useRef<number|null>(null),animationVersion=useRef(0),[summary,updateSummary]=useState<string[]>(()=>navigation?.current?.summaryIds??[]);
 const [finder,setFinder]=useState(false);
 const viewport=useWindowDimensions(),labelFont=12*viewport.fontScale;
 const c=useThemeColors(),host=useRef<View>(null),underlay=useRef<SVGSVGElement>(null);
 const [size,setSize]=useState(()=>!webMap&&fullScreen?{width:viewport.width||390,height:Math.max(300,(viewport.height||800)-120)}:{width:320,height:300}),[view,setView]=useState(()=>navigation?.current??emptyNavigation());
 const live=useRef(view),owner=useRef(navigationOwner),regionList=useRef<ScrollView>(null);
 const motionCamera=useRef<CameraPaint|null>(null);
 const cameraFly=useRef<CameraFly|null>(null);
 const nativeOverlayRef=useRef<((next:NativeOverlayTransform|null)=>void)|null>(null);
 const vignetteRef=useRef<HTMLDivElement|null>(null);
 const [tapRipple,setTapRipple]=useState<{x:number;y:number;key:number}|null>(null);
 const rippleAnim=useRef(new Animated.Value(0)).current;
 const rippleSeq=useRef(0);
 const labelPopAnim=useRef(new Animated.Value(1)).current;
 const setPullVignette=(intensity:number)=>{
  if(webMap&&vignetteRef.current)vignetteRef.current.style.opacity=intensity>0.005?String(+(intensity*0.85).toFixed(3)):'0';
 };
 const triggerRipple=(pt:Point)=>{
  if(current.current.reduced)return;
  const key=++rippleSeq.current;
  setTapRipple({x:pt[0],y:pt[1],key});
  rippleAnim.stopAnimation();
  rippleAnim.setValue(0);
  Animated.timing(rippleAnim,{toValue:1,duration:440,easing:Easing.out(Easing.cubic),useNativeDriver:!webMap}).start(({finished})=>{
   if(finished&&rippleSeq.current===key)setTapRipple(null);
  });
 };
 const eventOutlinesRef=useRef<SVGGElement|null>(null);
 const pinNodesRef=useRef(new Map<string,SVGGElement>());
 const eventPinNodesRef=useRef(new Map<string,SVGGElement>());
 const labelNodesRef=useRef(new Map<string,SVGGElement>());
 const destNodeRef=useRef<SVGGElement|null>(null);
 const motionStateRef=useRef<{
  base:GeoProjection;ratio:number;tx:number;ty:number;
  pins:readonly {id:string;x:number;y:number;anchorX:number;anchorY:number}[];
  eventPins:readonly {id:string;x:number;y:number}[];
  labels:readonly {code:string;anchor:Point}[];
  dest:Point|null;
 }|null>(null);
 const syncOverlayDom=(nextP:GeoProjection)=>{
  const snap=motionStateRef.current;if(!snap)return;
  const baseOrigin=snap.base([0,0])!,nextOrigin=nextP([0,0])!;
  const nextRatio=nextP.scale()/snap.base.scale();
  const nextTx=nextOrigin[0]-baseOrigin[0]*nextRatio,nextTy=nextOrigin[1]-baseOrigin[1]*nextRatio;
  const dk=nextRatio/snap.ratio,ddx=nextTx-snap.tx*dk,ddy=nextTy-snap.ty*dk;
  if(eventOutlinesRef.current)eventOutlinesRef.current.setAttribute('transform',`translate(${nextTx},${nextTy}) scale(${nextRatio})`);
  for(const pin of snap.pins){
   const el=pinNodesRef.current.get(pin.id);if(!el)continue;
   const nx=pin.anchorX*dk+ddx+(pin.x-pin.anchorX),ny=pin.anchorY*dk+ddy+(pin.y-pin.anchorY);
   el.setAttribute('transform',`translate(${nx},${ny})`);
  }
  for(const ep of snap.eventPins){
   const el=eventPinNodesRef.current.get(ep.id);if(!el)continue;
   el.setAttribute('transform',`translate(${ep.x*dk+ddx-ep.x},${ep.y*dk+ddy-ep.y})`);
  }
  for(const lb of snap.labels){
   const el=labelNodesRef.current.get(lb.code);if(!el)continue;
   el.setAttribute('transform',`translate(${lb.anchor[0]*dk+ddx-lb.anchor[0]},${lb.anchor[1]*dk+ddy-lb.anchor[1]})`);
  }
  if(destNodeRef.current&&snap.dest){
   const [x,y]=snap.dest;
   destNodeRef.current.setAttribute('transform',`translate(${x*dk+ddx-x},${y*dk+ddy-y})`);
  }
 };
 const cameraFrame=useRef<number|null>(null),pendingCamera=useRef(false),cancelWheel=useRef<(()=>void)|undefined>(undefined);
 const pendingTouches=useRef<Touch[]|null>(null),touchMoveRaf=useRef<number|null>(null);
 const flushTouchMove=()=>{
  if(touchMoveRaf.current!==null){cancelAnimationFrame(touchMoveRaf.current);touchMoveRaf.current=null;}
  const queued=pendingTouches.current;
  if(queued){pendingTouches.current=null;handlers.current.updateGesture(queued);}
 };
 const scheduleTouchMove=(touches:readonly Touch[])=>{
  if(webMap){handlers.current.updateGesture(touches);return;}
  const copied:Touch[]=touches.map(t=>({identifier:t.identifier,pageX:t.pageX,pageY:t.pageY}));
  if(touchMoveRaf.current===null){
   handlers.current.updateGesture(copied);
   touchMoveRaf.current=requestAnimationFrame(()=>{
    touchMoveRaf.current=null;
    const queued=pendingTouches.current;
    if(queued){pendingTouches.current=null;handlers.current.updateGesture(queued);}
   });
  }else{
   pendingTouches.current=copied;
  }
 };
 const publishCamera=()=>{if(cameraFrame.current!==null)cancelAnimationFrame(cameraFrame.current);cameraFrame.current=null;pendingCamera.current=false;nativeOverlayRef.current?.(null);setView(live.current);};
 const flushDrag=()=>{flushTouchMove();if(pendingCamera.current)publishCamera();};
 const pauseAnimation=()=>{cancelWheel.current?.();animationVersion.current++;if(animation.current!==null)cancelAnimationFrame(animation.current);animation.current=null;if(touchMoveRaf.current!==null){cancelAnimationFrame(touchMoveRaf.current);touchMoveRaf.current=null;}pendingTouches.current=null;setPullVignette(0);flushDrag();};
 const stopAnimation=()=>{pauseAnimation();setMovingState(false);};
 useEffect(()=>()=>stopAnimation(),[]);
 useEffect(()=>{if(reduced)stopAnimation();},[reduced]);
 useLayoutEffect(()=>{stopAnimation();gesture.current=null;setPressedPhoto(null);setFinder(false);},[homeMap]);
 const restored=useRef(false);
 const remember=(patch:Partial<MapNavigation>)=>{live.current={...live.current,...patch};if(navigation)navigation.current=live.current;};
 const change=(patch:Partial<MapNavigation>)=>{remember(patch);setView(live.current);};
 const setSummary=(ids:string[])=>{updateSummary(ids);change({summaryIds:ids,...(!ids.length?{summaryExpanded:false,summaryOffset:0}:{})});};
 const {province,selected,camera,island}=view;
 useLayoutEffect(()=>{if(owner.current!==navigationOwner){owner.current=navigationOwner;gesture.current=null;stopAnimation();setPressedPhoto(null);setSummary([]);change(emptyNavigation());restored.current=false;}},[navigationOwner]);
 const previousFinder=useRef(false),finderOpen=useRef(finder);
 finderOpen.current=finder;
 useEffect(()=>{
  if(!finder)restored.current=false;
  const closed=previousFinder.current&&!finder;previousFinder.current=finder;
  if(webMap||!closed||summary.length)return;
  const frame=requestAnimationFrame(()=>{const node=findNodeHandle(host.current);if(node!=null)AccessibilityInfo.setAccessibilityFocus(node);});
  return()=>cancelAnimationFrame(frame);
 },[finder,summary.length]);
 const entries=useMemo(()=>mapRecords(records,!!onCoordinate),[records,!!onCoordinate]);
 const indexed=useMemo(()=>entries.map(record=>({record,region:recordRegion(record.mapBoundary??record.locations),island:homeIslands.find(f=>f.properties.code===(record.mapBoundary??record.locations).island_code)})),[entries]);
 const features=regions;
 const correction=focus??(onCoordinate||!fullScreen?entries[0]?.locations:undefined),lat=correction?.latitude,lng=correction?.longitude;
 const base=useMemo(()=>measured?fitProjection(features,size.width,size.height):geoMercator(),[features,size,measured]);
 const externalFocus=(!homeMap||!!focus?.kind) && lng!=null && lat!=null && outsideAtlas(Number(lng),Number(lat));
 const constrain=(projection:GeoProjection)=>{
  const midpoint:[number,number]=[size.width/2,size.height/2];
  const center=projection.invert!(midpoint);
  if(!center||!center.every(Number.isFinite))return projection;
  const bounded=atlasCamera(center,projection.scale(),size.width,size.height,externalFocus);
  return geoMercator().center(bounded.center).scale(bounded.scale).translate(midpoint);
 };
 const prepared=useRef<{camera:MapNavigation['camera'];p:GeoProjection;base:GeoProjection;externalFocus:boolean}|null>(null);
 const p=useMemo(()=>{
  const last=prepared.current;
  if(last&&last.camera===camera&&last.base===base&&last.externalFocus===externalFocus)return last.p;
  return constrain(camera?geoMercator().center(camera.center).scale(camera.scale).translate([size.width/2,size.height/2]):base);
 },[base,camera,size,externalFocus]);
 const mapZoom=scaleToZoom(p.scale()),fitZoom=scaleToZoom(base.scale()),national=!(view.detail??(!!province||mapZoom>=fitZoom+1));

 // 이동 중에도 새 권한·기록은 바로 반영하고, 배치 계산에 쓰는 투영만 고정한다.
 const settled=useRef({p,base,national,labelsVisible:false});
 const hold=moving&&settled.current.base===base;
 const layoutP=hold?settled.current.p:p,layoutNational=hold?settled.current.national:national;
 // z>=7.0 이상 확대 시 시군구 경계·지명과 세부 지명을 숨기지 않고 바로 표기한다.
 const labelsVisible=mapZoom>=7.0||!!view.labelRevealed;
 useLayoutEffect(()=>{if(!hold)settled.current={p,base,national,labelsVisible};},[hold,p,base,national,labelsVisible]);
 const tileCamera=useMemo(()=>({center:p.invert!([size.width/2,size.height/2]) as Point,zoom:scaleToZoom(p.scale())}),[p,size]);
 const ratio=p.scale()/base.scale(),origin=p([0,0])!,baseOrigin=base([0,0])!,tx=origin[0]-baseOrigin[0]*ratio,ty=origin[1]-baseOrigin[1]*ratio;
 const layoutRatio=layoutP.scale()/base.scale(),layoutOrigin=layoutP([0,0])!;
 const layoutX=layoutOrigin[0]-baseOrigin[0]*layoutRatio,layoutY=layoutOrigin[1]-baseOrigin[1]*layoutRatio;
 const mainEvents=!!(homeMap&&fullScreen&&onDraw);
 const eventMap=useEventMap(mainEvents&&measured,focus?.eventId,base,layoutRatio);
 const geometryBounds=useMemo(()=>{return new Map((measured?[...regions,...(finder?districts:[])]:[]).map(f=>[f.properties.code,projectedBounds(f,base)]));},[base,finder,measured]);
 const intersects=(b:number[][]|undefined,padX=0,padY=0)=>!!b&&b[1][0]*ratio+tx>=-padX&&b[0][0]*ratio+tx<=size.width+padX&&b[1][1]*ratio+ty>=-padY&&b[0][1]*ratio+ty<=size.height+padY;
 const mountTiles=measured&&!failed;
 const tileStyle=useMemo(()=>mountTiles?osmMapStyle(webMap):null,[mountTiles]);
 // 이벤트 세부 시군구 테두리는 이벤트 ON일 때 필터를 미리 적용해 두고, MapLibre OSM 벡터 레이어(minzoom: 8, z=8.0~8.5 페이드)로만 그려 사라짐·어긋남을 원천 제거한다.
 const eventDistrictCodes=useMemo(()=>eventMap.on?eventMap.outlines.map(f=>f.code):[],[eventMap.on,eventMap.outlines]);
 const showSvgEventOutlines=fallback&&!national;
 const filters=useMemo(()=>osmFilters(province,eventDistrictCodes),[province,eventDistrictCodes]);
 const detailCodes=useRef(new Set<string>());
 const visibleDistricts=useMemo(()=>{
  if(!finder||!measured)return [];
  if(!moving){
   const next=new Set<string>();
   for(const region of regions){
    const code=region.properties.code,b=geometryBounds.get(code)!;
    const extent=Math.max((b[1][0]-b[0][0])/Math.max(1,size.width-32),(b[1][1]-b[0][1])/Math.max(1,size.height-32))*ratio;
    if(extent>(detailCodes.current.has(code)?.65:.85))next.add(code);
   }
   detailCodes.current=next;
  }
  return districts.filter(f=>detailCodes.current.has(f.properties.parentCode!)&&intersects(geometryBounds.get(f.properties.code)));
 },[finder,geometryBounds,ratio,tx,ty,size,moving]);
 // 전국 맞춤 화면에서는 가로로 넓은 기기도 지역별 사진을 유지한다.
 const focusedPhoto=focus?.kind==='photo';
 const eastAsiaOverview=!focusedPhoto&&homeMap&&measured&&layoutRatio<=0.75&&regions.every(region=>{
  const b=geometryBounds.get(region.properties.code)!;
  return b[0][0]*layoutRatio+layoutX>=-0.5&&b[0][1]*layoutRatio+layoutY>=-0.5&&
   b[1][0]*layoutRatio+layoutX<=size.width+0.5&&b[1][1]*layoutRatio+layoutY<=size.height+0.5;
 })&&eastAsiaCoasts.every(coordinate=>{
  const point=layoutP(coordinate);
  return point&&point[0]>=0&&point[1]>=0&&point[0]<=size.width&&point[1]<=size.height;
 });
 const countryRecords=useMemo(()=>eastAsiaOverview?latestRecords(indexed.filter(x=>!!x.region).map(x=>x.record)):[],[eastAsiaOverview,indexed]);
 // 많이 줌아웃(eastAsiaOverview)하면 이벤트 사진도 전국 1개로 합쳐 일반 여행 사진 맨 앞에 표기한다.
 const eventPins=useMemo(()=>{
  if(eastAsiaOverview&&eventMap.on&&eventMap.groups.length){
   const mergedRecords=eventMap.groups.flatMap(g=>g.records);
   const centerPt=p(base.invert!([size.width/2,size.height/2])!)!;
   if(centerPt){
    return [{group:{...eventMap.groups[0],records:mergedRecords},x:centerPt[0],y:centerPt[1],badgeCount:mergedRecords.length+countryRecords.length,mergedCountry:true}];
   }
  }
  return eventMap.groups.map(group=>({group,x:group.x*ratio+tx,y:group.y*ratio+ty,badgeCount:undefined as number|undefined,mergedCountry:false}))
   .filter(pt=>!webMap||moving?(pt.x>=-size.width*2&&pt.x<=size.width*3&&pt.y>=-size.height*2&&pt.y<=size.height*3):(pt.x>=-28&&pt.x<=size.width+28&&pt.y>=0&&pt.y<=size.height+54));
 },[eastAsiaOverview,eventMap.on,eventMap.groups,countryRecords.length,p,base,ratio,tx,ty,size,moving]);
 const eventTouch=useRef({pins:eventPins,map:eventMap});eventTouch.current={pins:eventPins,map:eventMap};
 function hitEvent(point:Point){return eventTouch.current.pins.find(pin=>Math.abs(pin.x-point[0])<=27&&point[1]>=pin.y-52&&point[1]<=pin.y+3);}
 const overviewGroups=useMemo(()=>{
  if((homeMap&&onPhotoOpen)||focusedPhoto||eastAsiaOverview||!layoutNational||onCoordinate||!fullScreen)return [];
  return [...homeMainlands,...homeIslands].flatMap(feature=>{
   const isIsland=feature.properties.level==='island';
   const provinceCode=isIsland?feature.properties.parentCode!:feature.properties.code;
   const islandCode=isIsland?feature.properties.code:null;
   const records=latestRecords(indexed.filter(x=>x.region?.properties.parentCode===provinceCode&&(x.island?.properties.code??null)===islandCode).map(x=>x.record));
   return records.length?[{provinceCode,islandCode,records,anchor:regionLabelAnchor(feature).point}]:[];
  });
 },[homeMap,onPhotoOpen,focusedPhoto,eastAsiaOverview,layoutNational,onCoordinate,fullScreen,indexed]);
 const photoPoints=useMemo(()=>{
  if(!measured||onCoordinate||!fullScreen)return [];
  return indexed.filter(x=>eastAsiaOverview?!x.region:(homeMap&&!!onPhotoOpen||focusedPhoto||!x.region||!layoutNational)).map(({record,region,island})=>{
   const lat=Number(record.locations.latitude),lng=Number(record.locations.longitude);
   const [x,y]=base([lng,lat])!;
   const jpArea=!region?japanRegionAt(lat,lng)?.properties.code:undefined;
   return {...record,mapArea:island?.properties.code??region?.properties.parentCode??jpArea??'world',mapProvince:region?.properties.parentCode,mapIsland:island?.properties.code,x,y};
  });
 },[indexed,base,measured,onCoordinate,fullScreen,eastAsiaOverview,homeMap,onPhotoOpen,focusedPhoto,layoutNational]);
 // 평행 이동은 핀 사이 거리를 바꾸지 않는다. 같은 배율에서는 군집을 그대로 옮긴다.
 const coordinateGroups=useMemo(()=>clusterPhotos(photoPoints,photoClusterDistance/layoutRatio,r=>ownerColors?r.mapArea+':'+r.owner_id:r.mapArea),[photoPoints,layoutRatio,ownerColors]);
 const targetPhotoGroups=useMemo<{x:number;y:number;records:any[];provinceCode?:string;islandCode?:string|null;country?:boolean}[]>(()=>{
  if(!measured||onCoordinate||!fullScreen)return [];
  const points=coordinateGroups.map(g=>({...g,x:g.x*layoutRatio+layoutX,y:g.y*layoutRatio+layoutY}));
  if(eastAsiaOverview){
   if(!countryRecords.length)return points;
   const [x,y]=layoutP(base.invert!([size.width/2,size.height/2])!)!;
   const hasMergedEvents=eventMap.on&&eventMap.groups.length>0;
   return [{country:true,x:hasMergedEvents?x-4:x,y:hasMergedEvents?y-3:y,records:countryRecords},...points];
  }
  const overview=overviewGroups.flatMap(({anchor,...group})=>{
   const point=layoutP(anchor as [number,number]);
   return point?[{...group,x:point[0],y:point[1]}]:[];
  });
  return [...overview,...points];
 },[countryRecords,eastAsiaOverview,eventMap.on,eventMap.groups.length,overviewGroups,coordinateGroups,layoutRatio,layoutX,layoutY,layoutP,base,size,onCoordinate,fullScreen,measured]);
 const inFrame=(pin:{x:number;y:number})=>pin.x>=0&&pin.y>=0&&pin.x<=size.width&&pin.y<=size.height;
 // 이동 중에는 화면 밖 주변 핀도 DOM에 유지해 비행·드래그 시 사진이 사라졌다가 도착 후 뿅 나타나는 현상을 없앤다.
 const inRenderFrame=(pin:{x:number;y:number})=>moving
  ?(pin.x>=-size.width*2&&pin.x<=size.width*3&&pin.y>=-size.height*2&&pin.y<=size.height*3)
  :inFrame(pin);
 const layoutPins=useMemo(()=>{
  if(!ownerColors||eastAsiaOverview)return targetPhotoGroups;
  const visible=targetPhotoGroups.filter(inFrame);
  return [...separateOwnerPins(visible,size.width,size.height),...targetPhotoGroups.filter(g=>!inFrame(g))];
 },[targetPhotoGroups,ownerColors,eastAsiaOverview,size]);
 const k=ratio/layoutRatio,dx=tx-layoutX*k,dy=ty-layoutY*k;
 const pins=useMemo(()=>layoutPins.map(g=>{
  const ax='anchorX' in g?Number(g.anchorX):g.x,ay='anchorY' in g?Number(g.anchorY):g.y;
  const x=ax*k+dx,y=ay*k+dy;
  return {...g,anchorX:x,anchorY:y,x:x+(g.x-ax),y:y+(g.y-ay)};
 }).filter(inRenderFrame),[layoutPins,k,dx,dy,size,moving]);
 const photoGroups=usePhotoGroupMotion(pins,reduced||hold||!webMap);
 // 시·도 지역명은 항상 고유 지리 중심(regionLabelAnchor)에 직접 고정해 이동 전·중·후 어긋남·재배치를 방지한다.
 const activeProvinceLabel=useMemo(()=>{
  const feature=province&&!island?homeArea(province):undefined;
  if(!feature)return null;
  const {point}=regionLabelAnchor(feature);
  const name=feature.properties.name;
  const suffix=name.match(/^(.*?)(특별자치도|특별자치시|특별시|광역시)$/);
  const lines=suffix?[suffix[1],suffix[2]]:[name];
  return {code:feature.properties.code,point:point as Point,lines,fontSize:labelFont};
 },[province,island,labelFont]);
 const labels=useMemo(()=>{
  if(!activeProvinceLabel)return [];
  const projected=p(activeProvinceLabel.point);
  if(!projected||!Number.isFinite(projected[0])||!Number.isFinite(projected[1]))return [];
  return [{code:activeProvinceLabel.code,anchor:projected as Point,x:projected[0],y:projected[1],fontSize:activeProvinceLabel.fontSize,lines:activeProvinceLabel.lines}];
 },[activeProvinceLabel,p]);
 const groupsRef=useRef(photoGroups);groupsRef.current=photoGroups;
 const outlineFeatures=webMap||fallback?osmProvinces:regions;
 const drawOutline=webMap||showOutline;
 const paths=useMemo(()=>(measured&&drawOutline?outlineFeatures:[]).map(f=>({f,...regionPath(f,base),bounds:projectedBounds(f,base)})),[base,drawOutline,outlineFeatures,measured]);
 // 같은 배율로 이동할 때는 보이는 시도의 기존 SVG 요소를 재사용한다.
 const strokeRatio=webMap?1:ratio;
 const provincePaths=useMemo(()=>paths.map(({f,d,transform,strokeScale,bounds})=>({bounds,element:(
  <Path key={f.properties.code} testID={`map-region-${f.properties.code}`} d={d} transform={transform} fill="#F2EFE7" stroke="#B2C0C1" vectorEffect={webMap?"non-scaling-stroke":undefined} strokeWidth={webMap?1:1/(strokeRatio*strokeScale)} fillRule="evenodd"/>
 )})),[paths,strokeRatio]);
 // WebGL이 지도를 덮은 뒤에는 이동 종료 시점에도 숨겨진(opacity: 0) 배경 SVG(세계 321개 폴리곤+시도 16개)를 다시 그리지 않는다.
 const skipHiddenUnderlay=webMap&&!showOutline&&worldCovered;
 const lastGeography=useRef<React.ReactNode>(null);
 if(!skipHiddenUnderlay||!lastGeography.current){
  lastGeography.current=drawOutline&&measured&&<>
   {(webMap||fallback)&&<WorldOverview base={base} scale={ratio} x={tx} y={ty} width={size.width} height={size.height}/>}
   <G transform={`translate(${tx},${ty}) scale(${ratio})`}>
    {provincePaths.filter(({bounds})=>intersects(bounds)).map(({element})=>element)}
    {province&&paths.filter(({f})=>f.properties.code===province).map(({f,d,transform,strokeScale})=><Path key={f.properties.code} testID="map-selection" pointerEvents="none" d={d} transform={transform} fill="#3B82F6" fillOpacity={.18} stroke="#2563EB" vectorEffect={webMap?"non-scaling-stroke":undefined} strokeWidth={webMap?2:2/(ratio*strokeScale)} fillRule="evenodd"/>)}
   </G>
  </>;
 }
 const geography=lastGeography.current;
 // 공통 Mercator 변환으로 제스처마다 경계 경로를 다시 생성하지 않는다.
 const current=useRef({p,size,onCoordinate,onCenterChange,lockedCenter,onSelect,entries,reduced});
 current.current={p:camera===live.current.camera?p:current.current.p,size,onCoordinate,onCenterChange,lockedCenter,onSelect,entries,reduced};
 // FR-LOCATION-PIN-01: 중앙 핀 모드는 사용자가 지도 조작을 마친 뒤의 화면 중심만 알린다.
 const emitCenter=()=>{
  const {p,size,onCenterChange}=current.current;if(!onCenterChange)return;
  const center=p.invert!([size.width/2,size.height/2]);
  if(center&&center.every(Number.isFinite)&&Math.abs(center[0])<=180&&Math.abs(center[1])<=90)onCenterChange(center[1],center[0]);
 };
 const gesture=useRef<Gesture|null>(null),lastMultiTouchEnd=useRef(0),position=useRef({x:0,y:0});
 const measurePosition=()=>{
  if(Platform.OS==='web'){
   const rect=(host.current as unknown as HTMLElement|null)?.getBoundingClientRect();
   if(rect)position.current={x:rect.left+window.scrollX,y:rect.top+window.scrollY};
  }else host.current?.measure((_x,_y,_w,_h,x,y)=>{position.current={x,y};});};
 const touch=(t:Pick<Touch,'pageX'|'pageY'>):Point=>[t.pageX-position.current.x,t.pageY-position.current.y];
 const saveCamera=(projection:GeoProjection,userZoom=false,schedule=false,clearCamera=false)=>{
  projection=constrain(projection);const {size}=current.current,center=projection.invert!([size.width/2,size.height/2]);
  if(!center||!center.every(Number.isFinite))return;
  let patch:Partial<MapNavigation>={};
  if(userZoom){
   const detail=detailAfterZoom(live.current.detail??!national,fitZoom,scaleToZoom(projection.scale()),scaleToZoom(current.current.p.scale()));
   const previous=current.current.p.scale(),next=projection.scale(),threshold=live.current.fitScale??base.scale();
   const labelRevealed=detail&&next>threshold*(1+1e-6)&&(live.current.labelRevealed===true||next>previous*(1+1e-6));
   patch={detail,labelRevealed,...(!detail?{province:null,selected:null,island:null,fitScale:null,tapZoomCount:0,summaryIds:[],summaryExpanded:false,summaryOffset:0}:{})};
   if(!detail&&live.current.summaryIds?.length)updateSummary([]);
  }
  const camera=clearCamera?null:{center,scale:projection.scale()};
  current.current.p=projection;prepared.current={camera,p:projection,base,externalFocus};remember({...patch,camera});
  if(schedule){
   if(webMap&&motionCamera.current){
    pendingCamera.current=true;
    motionCamera.current({center,zoom:scaleToZoom(projection.scale())},()=>syncOverlayDom(projection));
    if(userZoom&&patch.province===null)publishCamera();
   }else if(!webMap&&motionCamera.current){
    // 네이티브 정상 모드에서는 핀·라벨이 MapLibre GL ViewAnnotation으로 함께 이동하므로 카메라만 60fps로 갱신한다.
    pendingCamera.current=true;
    if(nativeOverlayRef.current){
     const baseOrigin=base([0,0])!,nextOrigin=projection([0,0])!;
     const nextRatio=projection.scale()/base.scale();
     const nextTx=nextOrigin[0]-baseOrigin[0]*nextRatio,nextTy=nextOrigin[1]-baseOrigin[1]*nextRatio;
     motionCamera.current({center,zoom:scaleToZoom(projection.scale())},()=>nativeOverlayRef.current?.({ratio:nextRatio,tx:nextTx,ty:nextTy}));
    }else{
     motionCamera.current({center,zoom:scaleToZoom(projection.scale())},()=>{});
    }
    if(userZoom&&patch.province===null)publishCamera();
   }else{
    pendingCamera.current=true;
    if(motionCamera.current)motionCamera.current({center,zoom:scaleToZoom(projection.scale())},flushDrag);
    else if(cameraFrame.current===null)cameraFrame.current=requestAnimationFrame(flushDrag);
   }
  }else publishCamera();
 };
 const fly=(target:GeoProjection,{provinceFit=false,onComplete,clearCamera=false}:{provinceFit?:boolean;onComplete?:()=>void;clearCamera?:boolean}={})=>{
  const retargeting=movingRef.current||animation.current!==null;
  pauseAnimation();
  if(reduced){saveCamera(target,false,false,clearCamera);setMovingState(false);onComplete?.();return;}
  const version=animationVersion.current,start=current.current.p;
  const midpoint:Point=[size.width/2,size.height/2];
  const from=start.invert!(midpoint)!,to=target.invert!(midpoint)!;
  const startScale=start.scale(),scaleRatio=target.scale()/startScale;
  if(Math.abs(scaleRatio-1)<1e-10&&Math.hypot(from[0]-to[0],from[1]-to[1])<1e-9){
   saveCamera(target,false,false,clearCamera);setMovingState(false);onComplete?.();return;
  }
  const intermediate=geoMercator().translate(midpoint);
  const trajectory=createFlyTrajectory(from as Point,to as Point,startScale,target.scale(),size.width,size.height,{
   compact:!webMap||size.width<640,provinceFit,homeMap,retargeting,
  });
  const begun=performance.now();
  let lastNativeTick=0;
  setMovingState(true);
  const frame=()=>{
   if(version!==animationVersion.current)return;
   const now=performance.now();
   const t=Math.min(1,(now-begun)/trajectory.duration);
   if(t===1){
    setPullVignette(0);saveCamera(target,false,false,clearCamera);animation.current=null;setMovingState(false);onComplete?.();return;
   }
   if(!webMap&&now-lastNativeTick<14){animation.current=requestAnimationFrame(frame);return;}
   lastNativeTick=now;
   const {center,scale,pullIntensity}=trajectory.sample(t);
   setPullVignette(pullIntensity);
   saveCamera(intermediate.center(center).scale(scale),false,true);
   animation.current=requestAnimationFrame(frame);
  };
  animation.current=requestAnimationFrame(frame);
 };
 const fling=(vx:number,vy:number)=>{
  if(reduced)return false;
  const speed=Math.hypot(vx,vy);
  if(speed<0.18)return false;
  pauseAnimation();
  const version=animationVersion.current,start=current.current.p;
  const midpoint:Point=[size.width/2,size.height/2];
  const duration=Math.min(420,Math.max(220,Math.round(220+speed*140)));
  // 총 미끄러짐 거리(px): 지수 감속 적분 (1 - e^-k)/k
  const totalDx=Math.max(-size.width*0.45,Math.min(size.width*0.45,vx*duration*0.26));
  const totalDy=Math.max(-size.height*0.45,Math.min(size.height*0.45,vy*duration*0.26));
  const startCenter=start.center(),startScale=start.scale(),startTranslate=start.translate();
  const begun=performance.now();
  let lastNativeTick=0;
  setMovingState(true);
  const frame=()=>{
   if(version!==animationVersion.current)return;
   const now=performance.now();
   const t=Math.min(1,(now-begun)/duration);
   if(t<1&&!webMap&&now-lastNativeTick<14){animation.current=requestAnimationFrame(frame);return;}
   lastNativeTick=now;
   const progress=(1-Math.exp(-4.6*t))/(1-Math.exp(-4.6));
   const next=geoMercator().center(startCenter).scale(startScale).translate([startTranslate[0]+totalDx*progress,startTranslate[1]+totalDy*progress]);
   if(t===1){
    saveCamera(next,false,false);animation.current=null;setMovingState(false);handlers.current.emitCenter();return;
   }
   saveCamera(next,false,true);
   animation.current=requestAnimationFrame(frame);
  };
  animation.current=requestAnimationFrame(frame);
  return true;
 };
 const tapZoomCount=()=>live.current.tapZoomCount??(live.current.province?1:0);
 const choose=(code:string,visiblePin?:Point)=>{
  const feature=[...regions,...districts,...homeIslands].find(f=>f.properties.code===code);if(!feature)return;
  const isIsland=feature.properties.level==='island',provinceCode=feature.properties.level==='province'?code:feature.properties.parentCode;
  const fitFeature=feature.properties.level==='province'?homeArea(code)!:feature;
  let target=fitProjection([fitFeature],size.width,size.height);
  if(visiblePin&&feature.properties.level==='province'){
   const at=target(visiblePin);
   if(at&&(at[0]<0||at[0]>size.width||at[1]<0||at[1]>size.height)){
    // 본토 맞춤 밖의 먼섬도 같은 시·도 배율에서 다시 누를 수 있게 한다.
    target=geoMercator().center(visiblePin).scale(target.scale()).translate([size.width/2,size.height/2]);
   }
  }
  const sameProvince=provinceCode===live.current.province;
  let count=1;
  if(homeMap&&sameProvince){
   count=tapZoomCount();
   if(count>=maxTapZooms&&target.scale()>current.current.p.scale()){
    // 다른 하위 지역으로 이동할 때도 자동 확대 한도를 유지한다.
    const midpoint:Point=[size.width/2,size.height/2];
    target=geoMercator().center(target.invert!(midpoint)!).translate(midpoint).scale(current.current.p.scale());
   }else if(target.scale()>current.current.p.scale()*1.000001)count++;
  }
  setMovingState(true);
  change({...(homeMap?{tapZoomCount:count}:{}),province:provinceCode,selected:feature.properties.level==='district'?code:null,island:isIsland?code:null,recordOffset:0,detail:true,fitScale:target.scale(),labelRevealed:false});
  fly(target,{provinceFit:feature.properties.level==='province'});
 };
 const updateGesture=(touches:readonly Touch[])=>{
  const g=gesture.current;if(!g||!touches.length)return;
  const sorted=[...touches].sort((a,b)=>String(a.identifier).localeCompare(String(b.identifier))),ids=sorted.map(t=>t.identifier).join(','),points=sorted.map(touch);
  if(points.length>1){g.hadMultiTouch=true;g.moved=true;lastMultiTouchEnd.current=performance.now();}
  // 손가락 수/ID 전환은 현재 투영에서 다시 시작하고 이후 release를 선택으로 처리하지 않는다.
  if(ids!==g.ids){
   setPressedPhoto(null);setMovingState(true);
   if(g.hadMultiTouch)lastMultiTouchEnd.current=performance.now();
   g.base=g.latest;g.points=g.last=points;g.ids=ids;g.moved=true;g.lastMove=null;g.velocity=[0,0];return;
  }
  if(points.every(([x,y],i)=>x===g.last[i][0]&&y===g.last[i][1]))return;
  const a=g.points[0],b=points[0];g.last=points;
  // 위치 고정 모드에서는 1손가락 이동을 차단하고 2손가락 핀치 줌만 허용한다.
  if(current.current.lockedCenter&&points.length<2)return;
  if(!g.moved){
   if(points.length===1&&Math.hypot(b[0]-a[0],b[1]-a[1])<=6)return;
   g.moved=true;setPressedPhoto(null);setMovingState(true);
  }
  const now=performance.now();
  if(points.length===1&&!g.hadMultiTouch){
   if(g.lastMove){
    const dt=Math.max(8,now-g.lastMove.time);
    const vx=(b[0]-g.lastMove.point[0])/dt,vy=(b[1]-g.lastMove.point[1])/dt;
    g.velocity=[vx*0.65+g.velocity[0]*0.35,vy*0.65+g.velocity[1]*0.35];
   }
   g.lastMove={point:b,time:now};
  }else{g.lastMove=null;g.velocity=[0,0];}
  let scale=g.base.scale(),from=a,to=b;
  if(points.length>1){const dist=(v:Point[])=>Math.hypot(v[1][0]-v[0][0],v[1][1]-v[0][1]);scale=Math.max(30,Math.min(zoomToScale(18),scale*dist(points)/Math.max(1,dist(g.points))));from=[(a[0]+g.points[1][0])/2,(a[1]+g.points[1][1])/2];to=[(b[0]+points[1][0])/2,(b[1]+points[1][1])/2];}
  if(current.current.lockedCenter){
   const fixed=g.base.invert!([current.current.size.width/2,current.current.size.height/2]);
   if(!fixed)return;
   const next=geoMercator().center(fixed).scale(scale).translate([current.current.size.width/2,current.current.size.height/2]);
   saveCamera(next,Math.abs(next.scale()-g.latest.scale())>1e-6,true);g.latest=current.current.p;return;
  }
  const anchor=g.base.invert!(from),next=geoMercator().center(g.base.center()).scale(scale).translate(g.base.translate());if(!anchor)return;
  const at=next(anchor)!;next.translate([next.translate()[0]+to[0]-at[0],next.translate()[1]+to[1]-at[1]]);saveCamera(next,Math.abs(next.scale()-g.latest.scale())>1e-6,true);g.latest=current.current.p;
 };
 const country=()=>{previousDestination.current=false;onHome?.();pauseAnimation();gesture.current=null;setPressedPhoto(null);setFinder(false);setSummary([]);const start=live.current.camera;setMovingState(true);change({...emptyNavigation(),camera:start});fly(base,{clearCamera:true});regionList.current?.scrollTo({x:0,y:0,animated:false});};
 const overseasNeedsZoom=(group:typeof photoGroups[number])=>homeMap&&!focusedPhoto&&!group.country&&!group.provinceCode&&!group.records[0]?.mapProvince&&mapZoom<streetZoom-0.5;
 const photoToCenter=(group:typeof photoGroups[number])=>homeMap&&!focusedPhoto&&!group.provinceCode&&group.records.length===1?group.records[0]:undefined;
 const regionForPin=(group:typeof photoGroups[number]):string|undefined=>{
  if(focusedPhoto||group.country)return;
  const parent=group.provinceCode??group.records[0].mapProvince;
  if(homeMap&&parent&&(national||(province?parent!==province:mapZoom<streetZoom)))return parent;
  if(photoToCenter(group)||(onPhotoOpen&&(!homeMap||(!national&&!province))))return;
  const targetIsland=group.islandCode??group.records[0].mapIsland??null;
  if(!parent)return;
  if(parent===province){
   if(!national&&targetIsland===(island??null))return;
   if(homeMap&&tapZoomCount()>=maxTapZooms)return;
  }
  return targetIsland??parent;
 };
 const photoExtent=(records:typeof entries)=>{
  const points=records.map(record=>[Number(record.locations.longitude),Number(record.locations.latitude)] as Point);
  const first=points[0];
  if(!first||!points.some(([x,y])=>x!==first[0]||y!==first[1]))return null;
  const padding=Math.min(50,size.width/4,size.height/4);
  const target=geoMercator().fitExtent([[padding,padding],[size.width-padding,size.height-padding]],{type:'MultiPoint',coordinates:points});
  return Number.isFinite(target.scale())?constrain(target):null;
 };
 const fitPhotos=(chosen:typeof entries)=>{
  if(!chosen.length)return;
  const {longitude,latitude}=chosen[0].locations;
  const target=photoExtent(chosen)??geoMercator().center([Number(longitude),Number(latitude)]).scale(Math.max(base.scale(),p.scale())).translate([size.width/2,size.height/2]);
  fly(target);
 };
 const clusterTarget=(group:typeof photoGroups[number])=>{
  if(!homeMap||tapZoomCount()>=maxTapZooms||group.records.length<2)return null;
  const target=photoExtent(group.records);
  if(!target)return null;
  // 군집은 최신 사진을 기준으로 묶인다. 같은 기준점에서 마커가 풀릴 만큼만 확대한다.
  const projectRecord=(r:typeof entries[number])=>target([Number(r.locations.longitude),Number(r.locations.latitude)])!;
  const anchor=projectRecord(group.records[0]);
  let spread=0;
  for(const record of group.records){
   const [x,y]=projectRecord(record);
   spread=Math.max(spread,Math.hypot(x-anchor[0],y-anchor[1]));
  }
  if(spread<photoClusterDistance)return null;
  const scale=target.scale()*Math.min(1,88/spread);
  return scale>p.scale()*1.01?target.scale(scale):null;
 };
 const activatePhoto=(group:typeof photoGroups[number])=>{
  if(group.country){country();return;}
  stopAnimation();setFinder(false);
  const region=regionForPin(group);
  if(region){
   const location=group.records[0].locations;
   setSummary([]);choose(region,homeMap?[Number(location.longitude),Number(location.latitude)]:undefined);return;
  }
  const target=clusterTarget(group);
  if(target){change({tapZoomCount:tapZoomCount()+1});setSummary([]);fly(target);return;}
  if(overseasNeedsZoom(group)){
   const record=group.records[0];
   const center:Point=[Number(record.locations.longitude),Number(record.locations.latitude)];
   const previousScale=current.current.p.scale(),scale=Math.max(previousScale,zoomToScale(streetZoom));
   change({province:null,island:null,selected:null,recordOffset:0,
    detail:true,fitScale:scale,labelRevealed:true,tapZoomCount:scale>previousScale?Math.min(maxTapZooms,tapZoomCount()+1):tapZoomCount()});
   setSummary([]);
   fly(geoMercator().center(center).scale(scale).translate([size.width/2,size.height/2]));
   return;
  }
  const record=photoToCenter(group);
  if(record){
   const center:Point=[Number(record.locations.longitude),Number(record.locations.latitude)];
   const previousScale=current.current.p.scale(),scale=Math.max(previousScale,zoomToScale(streetZoom));
   const count=record.mapProvince===province?tapZoomCount():0;
   change({province:record.mapProvince??null,island:record.mapIsland??null,selected:null,recordOffset:0,
    detail:true,fitScale:scale,labelRevealed:true,tapZoomCount:scale>previousScale?Math.min(maxTapZooms,count+1):count});
   fly(geoMercator().center(center).scale(scale).translate([size.width/2,size.height/2]));
  }
  if(onPhotoOpen&&group.records.length===1){setSummary([]);onPhotoOpen(group.records[0]);}
  else if(onPhotoGroup)onPhotoGroup(group.records,()=>fitPhotos(group.records));
  else setSummary(group.records.map(r=>r.id));
 };
 const activateEvent=(event:typeof eventPins[number])=>{
  if(event.mergedCountry){country();return;}
  stopAnimation();setFinder(false);
  const records=event.group.records;
  const first=records[0]?.event;
  const parent=first?(regionAt(first.venue.latitude,first.venue.longitude,osmProvinces)?.properties.code??first.benefit.provinceCode):undefined;
  if(homeMap&&parent&&(national||(province?parent!==province:mapZoom<streetZoom))){
   setSummary([]);
   choose(parent,[first.venue.longitude,first.venue.latitude]);
   return;
  }
  // 일반 사진 핀(clusterTarget)과 동일하게 2개 이상 묶인 이벤트 핀은 먼저 마커가 풀릴 만큼 확대한다.
  if(homeMap&&tapZoomCount()<maxTapZooms&&records.length>=2){
   const pts=records.map((r:any)=>[r.event.venue.longitude,r.event.venue.latitude] as Point);
   if(pts.some(([x,y])=>x!==pts[0][0]||y!==pts[0][1])){
    const pad=Math.min(50,size.width/4,size.height/4);
    const fitted=geoMercator().fitExtent([[pad,pad],[size.width-pad,size.height-pad]],{type:'MultiPoint',coordinates:pts});
    const constrained=Number.isFinite(fitted.scale())?constrain(fitted):null;
    if(constrained){
     const anchor=constrained(pts[0])!;
     let spread=0;
     for(const pt of pts){const [x,y]=constrained(pt)!;spread=Math.max(spread,Math.hypot(x-anchor[0],y-anchor[1]));}
     const nextScale=spread>=47?constrained.scale()*Math.min(1,88/spread):0;
     if(nextScale>p.scale()*1.01){
      change({tapZoomCount:tapZoomCount()+1,detail:true,labelRevealed:true});
      setSummary([]);
      fly(constrained.scale(nextScale));
      return;
     }
    }
   }
  }
  // 아직 세부 지도(streetZoom=12) 미만이면 2차 클릭에서 먼저 세부 지도로 확대하고, 이미 확대된 상태(3차 클릭)에서 상세 시트를 연다.
  if(homeMap&&first){
   const center:Point=[first.venue.longitude,first.venue.latitude];
   const previousScale=current.current.p.scale(),scale=Math.max(previousScale,zoomToScale(streetZoom));
   if(scale>previousScale*1.01){
    const count=parent===province?tapZoomCount():0;
    change({province:parent??null,island:null,selected:null,recordOffset:0,
     detail:true,fitScale:scale,labelRevealed:true,tapZoomCount:Math.min(maxTapZooms,count+1)});
    fly(geoMercator().center(center).scale(scale).translate([size.width/2,size.height/2]));
    return;
   }
  }
  pinEvents(event.group,eventTouch.current.map);
 };
 const centerOn=(coordinate:Point)=>fly(geoMercator().center(coordinate).scale(current.current.p.scale()).translate([size.width/2,size.height/2]),{onComplete:emitCenter});
 const handlers=useRef({updateGesture,choose,activatePhoto,activateEvent,country,centerOn,emitCenter,fling,triggerRipple});handlers.current={updateGesture,choose,activatePhoto,activateEvent,country,centerOn,emitCenter,fling,triggerRipple};
 const isBuffering=!webMap&&mountTiles&&background==='initial';
 const bufferingRef=useRef(isBuffering);bufferingRef.current=isBuffering;
 const flyLockUntil=useRef(0);
 const responder=useMemo(()=>PanResponder.create({
  onStartShouldSetPanResponder:()=>!bufferingRef.current,onMoveShouldSetPanResponder:()=>!bufferingRef.current,
  onPanResponderGrant:e=>{if(bufferingRef.current)return;const wasFlying=animation.current!==null;pauseAnimation();if(wasFlying)flyLockUntil.current=performance.now()+220;const point=touch(e.nativeEvent);const touches=[...e.nativeEvent.touches].sort((a,b)=>String(a.identifier).localeCompare(String(b.identifier))),points=touches.map(touch);const multi=touches.length>1;if(multi)lastMultiTouchEnd.current=performance.now();setPressedPhoto(!multi&&!current.current.lockedCenter&&!hitEvent(point)&&!current.current.reduced?[...groupsRef.current].reverse().find(g=>hitPrint(g,point))?.records[0].id??null:null);gesture.current={base:current.current.p,latest:current.current.p,points,last:points,ids:touches.map(t=>t.identifier).join(','),moved:multi,hadMultiTouch:multi,lastMove:points.length===1&&!current.current.lockedCenter?{point:points[0],time:performance.now()}:null,velocity:[0,0]};if(multi)setMovingState(true);},
  onPanResponderStart:e=>handlers.current.updateGesture(e.nativeEvent.touches),
  onPanResponderMove:e=>scheduleTouchMove(e.nativeEvent.touches),
  onPanResponderEnd:e=>{
   flushTouchMove();
   const {touches,changedTouches}=e.nativeEvent;
   if(gesture.current?.hadMultiTouch||touches.length>1)lastMultiTouchEnd.current=performance.now();
   if(webMap&&'type' in e.nativeEvent){
    // dragstart·touchcancel에는 출발점이 전달될 수 있다. 마지막으로 그린 위치를 유지한다.
    if(e.nativeEvent.type!=='mouseup'&&e.nativeEvent.type!=='touchend')return;
    if(changedTouches.length)handlers.current.updateGesture([...touches,...changedTouches]);
   }
   handlers.current.updateGesture(touches);
  },
  onPanResponderRelease:e=>{
   const g=gesture.current;gesture.current=null;flushDrag();setPressedPhoto(null);
   if(g?.hadMultiTouch)lastMultiTouchEnd.current=performance.now();
   const afterPinch=g?.hadMultiTouch||performance.now()-lastMultiTouchEnd.current<260;
   if(g?.moved||afterPinch){
    const fresh=!afterPinch&&!current.current.lockedCenter&&g?.lastMove&&performance.now()-g.lastMove.time<90;
    if(fresh&&handlers.current.fling(g.velocity[0],g.velocity[1]))return;
    setMovingState(false);handlers.current.emitCenter();return;
   }
   if(!g||current.current.lockedCenter||bufferingRef.current||performance.now()<flyLockUntil.current){setMovingState(false);return;}
   if(Platform.OS==='web')measurePosition();
   const tapped=touch(e.nativeEvent.changedTouches?.[0]??e.nativeEvent),event=hitEvent(tapped);
   if(event){setMovingState(false);e.preventDefault();handlers.current.activateEvent(event);return;}
   const group=[...groupsRef.current].reverse().find(g=>hitPrint(g,tapped));if(group&&!current.current.onCoordinate){
    // touchend 뒤의 브라우저 합성 클릭이 방금 열린 요약의 버튼을 누르지 않게 한다.
    if(Platform.OS==='web'&&'type' in e.nativeEvent&&e.nativeEvent.type==='touchend')e.preventDefault();
    handlers.current.activatePhoto(group);
    if(animation.current===null)setMovingState(false);
    return;
   }
   const coordinate=current.current.p.invert!(tapped);if(!coordinate||!coordinate.every(Number.isFinite)||Math.abs(coordinate[0])>180||Math.abs(coordinate[1])>90){setMovingState(false);return;}
   if(current.current.onCenterChange){handlers.current.centerOn(coordinate as Point);return;}
   if(current.current.onCoordinate){
    setMovingState(false);
    const point=tapped,{p,entries,onSelect}=current.current;
    const pin=entries.map(record=>({record,point:p([Number(record.locations.longitude),Number(record.locations.latitude)])!})).filter(x=>x.point).map(x=>({...x,distance:Math.hypot(x.point[0]-point[0],x.point[1]-point[1])})).filter(x=>x.distance<=18).sort((a,b)=>a.distance-b.distance)[0];
    if(pin&&onSelect){onSelect(pin.record);return;}
    current.current.onCoordinate(coordinate[1],coordinate[0]);return;
   }
   const area=regionAt(coordinate[1],coordinate[0],osmProvinces);
   if(area){handlers.current.triggerRipple(tapped);const island=homeAreaAt(coordinate[1],coordinate[0]);handlers.current.choose(island?.properties.level==='island'&&island.properties.parentCode===area.properties.code?island.properties.code:area.properties.code);}
   else setMovingState(false);
  },onPanResponderTerminate:()=>{if(gesture.current?.hadMultiTouch)lastMultiTouchEnd.current=performance.now();gesture.current=null;flushDrag();setPressedPhoto(null);setMovingState(false);},
 }),[]);
 const [mapRevealed,setMapRevealed]=useState(active);
 const prevResetSeq=useRef(resetSeq??0);
 useEffect(()=>{
  if(active)setMapRevealed(true);
  else{stopAnimation();gesture.current=null;setPressedPhoto(null);setMovingState(false);}
 },[active]);
 useEffect(()=>{
  if(resetSeq==null||resetSeq===prevResetSeq.current)return;
  prevResetSeq.current=resetSeq;
  if(focus)return;
  previousDestination.current=false;stopAnimation();gesture.current=null;setPressedPhoto(null);setFinder(false);setSummary([]);
  change(emptyNavigation());
  regionList.current?.scrollTo({x:0,y:0,animated:false});
 },[resetSeq,focus]);
 const destination=focus?.label?focus:null;
 const previousDestination=useRef(false);
 const lastDestinationFit=useRef<{destination:typeof destination;view:MapNavigation}|null>(null);
 useEffect(()=>{
  const clearing=previousDestination.current&&!destination;previousDestination.current=!!destination;
  if(!destination)lastDestinationFit.current=null;
  if(destination){
   if(homeMap&&destination.kind==='device'&&!measured)return;
   // 크기만 바뀐 경우 이미 사용자가 조작한 지도 상태를 덮어쓰지 않는다.
   if(lastDestinationFit.current?.destination===destination&&lastDestinationFit.current.view!==live.current)return;
   stopAnimation();gesture.current=null;setPressedPhoto(null);setFinder(false);updateSummary([]);
   let camera:MapNavigation['camera']={center:[destination.longitude,destination.latitude],scale:destination.kind?zoomToScale(15):16000};
   if(destination.bounds){
    const [west,south,east,north]=destination.bounds;
    const fitted=geoMercator().fitExtent([[24,24],[Math.max(25,size.width-24),Math.max(25,size.height-24)]],{type:'MultiPoint',coordinates:[[west,south],[east,north]]});
    camera={center:fitted.invert!([size.width/2,size.height/2]) as [number,number],scale:fitted.scale()};
   }
   if(homeMap&&destination.kind==='device'){
    if(!webMap&&!reduced&&cameraFly.current?.({center:camera.center,zoom:scaleToZoom(camera.scale)},850)){
     change({...emptyNavigation(),detail:true,labelRevealed:true,camera});
    }else{
     const previous=live.current.camera;
     change({...emptyNavigation(),detail:true,labelRevealed:true,camera:previous});
     fly(geoMercator().center(camera.center).scale(camera.scale).translate([size.width/2,size.height/2]));
    }
   }else change({...emptyNavigation(),detail:true,labelRevealed:!!destination.kind,camera});
   lastDestinationFit.current={destination,view:live.current};
  }else if(clearing&&homeMap&&!onCoordinate){
   stopAnimation();updateSummary([]);change(emptyNavigation());
  }else if(lat!=null&&lng!=null&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lng))){
   stopAnimation();change({detail:true,labelRevealed:!onCoordinate,camera:{center:[Number(lng),Number(lat)],scale:onCoordinate?70000:zoomToScale(15)}});
  }
 },[lat,lng,!!onCoordinate,destination,homeMap,homeMap&&destination?.kind==='device'&&measured,destination?.bounds?size.width:0,destination?.bounds?size.height:0]);
 const destinationPoint=destination&&!onCoordinate&&destination.kind!=='photo'&&destination.kind!=='event'?p([destination.longitude,destination.latitude]):null;
 const useGlPins=!webMap&&!fallback&&mountTiles;
 const prevAnnotationsRef=useRef<NativeMapAnnotation[]|undefined>(undefined);
 // Android 정상 모드에서는 모든 핀·이벤트 핀·라벨·목적지를 MapLibre OpenGL ViewAnnotation으로 렌더해 지도와 0ms 동기화한다.
 // 스와이프 종료마다 좌표(1e-6 이내)와 속성이 동일하면 기존 배열·항목 참조를 재사용해 네이티브 setLngLat 재호출을 0회로 차단한다.
 const nativeAnnotations=useMemo<NativeMapAnnotation[]|undefined>(()=>{
  if(!useGlPins){prevAnnotationsRef.current=undefined;return undefined;}
  const items:NativeMapAnnotation[]=[];
  const valid=(pt:[number,number]|null|undefined):pt is [number,number]=>!!pt&&Number.isFinite(pt[0])&&Number.isFinite(pt[1])&&Math.abs(pt[0])<=180&&Math.abs(pt[1])<=90;
  if(activeProvinceLabel&&valid(activeProvinceLabel.point)){
   items.push({kind:'label',id:'l:'+activeProvinceLabel.code,lngLat:activeProvinceLabel.point,text:activeProvinceLabel.lines.join('\n'),fontSize:activeProvinceLabel.fontSize,lineHeight:activeProvinceLabel.fontSize+2,testID:'map-label-'+activeProvinceLabel.code});
  }
  const marginX=size.width*2,marginY=size.height*2;
  for(const g of layoutPins){
   if(g.x<-marginX||g.x>size.width+marginX||g.y<-marginY||g.y>size.height+marginY)continue;
   const pt=layoutP.invert!([g.x,g.y]) as [number,number]|null;
   if(!valid(pt))continue;
   const record=g.records[0],active=g.records.some(r=>r.id===selectedRecordId||summary.includes(r.id));
   const color=ownerColors?.[record.owner_id]??(active?c.focus:c.ink);
   const thick=active||!!ownerColors?.[record.owner_id];
   items.push({kind:'photo',id:'p:'+record.id,lngLat:pt,uri:covers[record.id],color,thick,count:g.records.length,land:c.map.landDefault,badgeBg:'#202720',testID:'map-photo-'+record.id});
  }
  if(destination&&!onCoordinate&&destination.kind!=='photo'&&destination.kind!=='event'){
   const pt:[number,number]=[destination.longitude,destination.latitude];
   if(valid(pt)){
    const isDevice=destination.kind==='device';
    items.push({kind:'dest',id:'dest',lngLat:pt,label:destination.label??'',color:isDevice?'#2563EB':c.primary,ink:c.ink,sheet:c.sheet,testID:isDevice?'map-current-location':'map-destination'});
   }
  }
  if(eastAsiaOverview&&eventMap.on&&eventMap.groups.length){
   const mergedRecords=eventMap.groups.flatMap(g=>g.records);
   const centerPt=base.invert!([size.width/2,size.height/2]) as [number,number]|null;
   if(valid(centerPt)){
    const first=eventMap.groups[0].records[0];
    const photo=first?.event?.venue?.photo;
    items.push({kind:'event',id:'e:'+first.id,lngLat:centerPt,uri:photo?benefitUrl(photo):undefined,count:mergedRecords.length+countryRecords.length,testID:'event-pin-'+first.id});
   }
  }else if(eventMap.on&&eventMap.groups.length){
   for(const group of eventMap.groups){
    const pt=base.invert!([group.x,group.y]) as [number,number]|null;
    if(!valid(pt))continue;
    const first=group.records[0],photo=first?.event?.venue?.photo;
    items.push({kind:'event',id:'e:'+first.id,lngLat:pt,uri:photo?benefitUrl(photo):undefined,count:group.records.length,testID:'event-pin-'+first.id});
   }
  }
  const prev=prevAnnotationsRef.current;
  if(prev&&prev.length===items.length&&prev.every((a,i)=>{
   const b=items[i];
   if(a.kind!==b.kind||a.id!==b.id||a.testID!==b.testID||Math.abs(a.lngLat[0]-b.lngLat[0])>=1e-6||Math.abs(a.lngLat[1]-b.lngLat[1])>=1e-6)return false;
   if(a.kind==='photo'&&b.kind==='photo')return a.uri===b.uri&&a.count===b.count&&a.color===b.color&&a.thick===b.thick&&a.land===b.land&&a.badgeBg===b.badgeBg;
   if(a.kind==='event'&&b.kind==='event')return a.uri===b.uri&&a.count===b.count;
   if(a.kind==='label'&&b.kind==='label')return a.text===b.text&&a.fontSize===b.fontSize&&a.lineHeight===b.lineHeight;
   if(a.kind==='dest'&&b.kind==='dest')return a.label===b.label&&a.color===b.color&&a.ink===b.ink&&a.sheet===b.sheet;
   return false;
  }))return prev;
  prevAnnotationsRef.current=items;
  return items;
 },[useGlPins,activeProvinceLabel,layoutPins,layoutP,size.width,size.height,selectedRecordId,summary,ownerColors,c,covers,destination,onCoordinate,eastAsiaOverview,eventMap.on,eventMap.groups,base,countryRecords.length]);
 useLayoutEffect(()=>{
  if(!webMap)return;
  motionStateRef.current={
   base,ratio,tx,ty,
   pins:photoGroups.map(g=>({id:g.records[0].id,x:g.x,y:g.y,anchorX:g.anchorX,anchorY:g.anchorY})),
   eventPins:eventPins.map(({group,x,y})=>({id:group.records[0].id,x,y})),
   labels:labels.map(l=>({code:l.code,anchor:l.anchor})),
   dest:destinationPoint?(destinationPoint as Point):null,
  };
  if(eventOutlinesRef.current)eventOutlinesRef.current.setAttribute('transform',`translate(${tx},${ty}) scale(${ratio})`);
  for(const el of eventPinNodesRef.current.values())el.removeAttribute('transform');
  for(const el of labelNodesRef.current.values())el.removeAttribute('transform');
  if(destNodeRef.current)destNodeRef.current.removeAttribute('transform');
 },[base,ratio,tx,ty,photoGroups,eventPins,labels,destinationPoint]);
 const zoom=(factor:number,wheel=false)=>{if(!wheel){gesture.current=null;stopAnimation();}const projection=current.current.p,center=projection.invert!([size.width/2,size.height/2])!;saveCamera(geoMercator().center(center).scale(Math.max(30,Math.min(zoomToScale(18),projection.scale()*factor))).translate([size.width/2,size.height/2]),true,wheel);};
 const wheelZoom=useRef(zoom);wheelZoom.current=zoom;
 useEffect(()=>{
  if(!webMap)return;
  const canvas=host.current as unknown as HTMLElement;
  let frame=0,pending:number[]=[],end:ReturnType<typeof setTimeout>|undefined;
  const cancel=()=>{if(frame)cancelAnimationFrame(frame);frame=0;pending=[];clearTimeout(end);end=undefined;};
  cancelWheel.current=cancel;
  const flush=()=>{
   const steps=pending;pending=[];frame=0;
   // 방향이 바뀌는 순서를 보존해야 최대·최소 배율에서 역방향 입력이 정확하다.
   for(const delta of steps)wheelZoom.current(1.25**(-delta/120),true);
  };
  const wheel=(event:WheelEvent)=>{
   event.preventDefault();
   if(!event.deltaY)return;
   const unit=event.deltaMode===1?16:event.deltaMode===2?canvas.clientHeight:1;
   const delta=Math.max(-120,Math.min(120,event.deltaY*unit));
   if(end===undefined){gesture.current=null;stopAnimation();}
   setMovingState(true);clearTimeout(end);
   end=setTimeout(()=>{end=undefined;flushDrag();setMovingState(false);handlers.current.emitCenter();},100);
   if(!frame){
    wheelZoom.current(1.25**(-delta/120),true);
    frame=requestAnimationFrame(flush);
   }else if(pending.length&&Math.sign(pending[pending.length-1])===Math.sign(delta))pending[pending.length-1]+=delta;
   else pending.push(delta);
  };
  const suspend=()=>{
   if(!document.hidden)return;
   if(frame)cancelAnimationFrame(frame);
   flush();stopAnimation();gesture.current=null;setPressedPhoto(null);
  };
  const blockSafariGesture=(event:Event)=>{event.preventDefault();};
  canvas.addEventListener('wheel',wheel,{passive:false});
  canvas.addEventListener('gesturestart',blockSafariGesture,{passive:false});
  canvas.addEventListener('gesturechange',blockSafariGesture,{passive:false});
  document.addEventListener('visibilitychange',suspend);
  return ()=>{canvas.removeEventListener('wheel',wheel);canvas.removeEventListener('gesturestart',blockSafariGesture);canvas.removeEventListener('gesturechange',blockSafariGesture);document.removeEventListener('visibilitychange',suspend);cancel();cancelWheel.current=undefined;};
 },[]);
 const japanName=japanHeaderLabel(tileCamera.center[1],tileCamera.center[0],tileCamera.zoom,t);
 const activeName=japanName
  ??(island?homeIslands.find(f=>f.properties.code===island)?.properties.name
  :selected==='other'?t('해외·지역 미배정')
  :selected?districts.find(d=>d.properties.code===selected)?.properties.name
  :province?regions.find(r=>r.properties.code===province)?.properties.name
  :t('대한민국'));
 useEffect(()=>{
  if(reduced)return;
  labelPopAnim.stopAnimation();
  labelPopAnim.setValue(0);
  Animated.timing(labelPopAnim,{toValue:1,duration:180,easing:Easing.out(Easing.cubic),useNativeDriver:!webMap}).start();
 },[activeName,reduced]);
 const button=(label:string,action:()=>void,active=false,display=label)=><Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active}} onPress={action} style={{minWidth:48,minHeight:48,padding:10,borderRadius:10,justifyContent:'center',backgroundColor:active?c.primary:c.surface,borderWidth:1,borderColor:c.line}}><Text style={{color:active?c.onPrimary:c.ink,fontSize:13,textAlign:'center'}}>{display}</Text></Pressable>;
 const mapControls=useMemo(()=>{
  const reset=()=>handlers.current.country();
  const labelStyle={opacity:labelPopAnim.interpolate({inputRange:[0,1],outputRange:[0.62,1]}),transform:[{scale:labelPopAnim.interpolate({inputRange:[0,1],outputRange:[0.94,1]})}]};
  if(lockedCenter){
   return <>
    <View style={{position:'absolute',bottom:3,left:4,right:66,alignItems:'flex-start',zIndex:1}}><MapAttribution/></View>
    <View style={{position:'absolute',zIndex:2,right:10,bottom:10,gap:6}}>
     <Pressable accessibilityRole="button" accessibilityLabel={t('지도 확대')} onPress={()=>zoom(1.6)} style={{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:c.surface,borderWidth:1,borderColor:c.line}}>
      <Text style={{fontSize:20,fontWeight:'700',color:c.ink}}>+</Text>
     </Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel={t('지도 축소')} onPress={()=>zoom(1/1.6)} style={{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:c.surface,borderWidth:1,borderColor:c.line}}>
      <Text style={{fontSize:20,fontWeight:'700',color:c.ink}}>−</Text>
     </Pressable>
    </View>
   </>;
  }
  return <>
   <View style={{position:'absolute',bottom:3,left:4,right:66,alignItems:'flex-start',zIndex:1}}><MapAttribution/></View>
   <View pointerEvents="box-none" style={{position:'absolute',zIndex:1,top:homeMap?68:10,left:10,right:66,flexDirection:'row',alignItems:'center'}}>
    <Animated.View style={[labelStyle,{alignSelf:'flex-start',backgroundColor:c.surface,borderWidth:1,borderColor:c.line,borderRadius:12,paddingHorizontal:12,paddingVertical:6}]}>
     <Text testID="map-region-name" numberOfLines={1} style={{color:c.ink,fontSize:13,fontWeight:'600'}}>{activeName}</Text>
    </Animated.View>
   </View>
   <View style={{position:'absolute',zIndex:2,right:10,bottom:10}}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('지도 홈')} onPress={reset} style={{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:c.surface,borderWidth:1,borderColor:c.line}}>
     <ThemedMapIcon name="home" size={28}/>
    </Pressable>
   </View>
  </>;
 },[homeMap,lockedCenter,activeName,c,labelPopAnim]);
 const drawButton=useMemo(()=>homeMap&&onDraw?<MapDrawButton onPress={onDraw}/>:null,[homeMap,onDraw]);
 const restoreRegionScroll=()=>{if(!restored.current){restored.current=true;regionList.current?.scrollTo({y:live.current.regionOffset,animated:false});}};
 const regionItems=finder&&<>
      {[...regions,...visibleDistricts,...homeIslands].map(f=><React.Fragment key={f.properties.code}>{button(msg`${f.properties.name} · ${indexed.filter(x=>f.properties.level==='province'?x.region?.properties.parentCode===f.properties.code:f.properties.level==='island'?x.island?.properties.code===f.properties.code:x.region?.properties.code===f.properties.code).length}개`,()=>{choose(f.properties.code);setFinder(false);},selected===f.properties.code)}</React.Fragment>)}{button(t('해외·지역 미배정'),()=>{stopAnimation();change({province:null,selected:'other',island:null,tapZoomCount:0,recordOffset:0});},selected==='other')}
 </>;
 const panel=finder&&<>
    <View style={{flexDirection:'row',alignItems:'center',gap:6,padding:6}}>{button(t('지도 확대'),()=>zoom(1.5),false,'＋')}{button(t('지도 축소'),()=>zoom(1/1.5),false,'−')}<Text style={{flex:1,color:c.muted,fontSize:11}}>{onCoordinate?t('지도를 눌러 위치 선택'):t('지역이나 사진을 선택하세요')}</Text></View>
    {!onCoordinate&&<>
     <ScrollView horizontal style={{height:56,flexGrow:0,flexShrink:0}}>{photoGroups.map(g=><React.Fragment key={g.records[0].id}>{button(g.country?msg`전체 여행 · ${g.records.length}개 · 대한민국 전국 보기`:msg`${g.records[0].title||t('여행')} · ${g.records.length}개 ${regionForPin(g)||clusterTarget(g)||overseasNeedsZoom(g)?t('지역 확대'):onPhotoOpen&&g.records.length===1?t('사진 보기'):t('요약')}`,()=>activatePhoto(g))}</React.Fragment>)}</ScrollView>
     {eventPins.map(({group})=><React.Fragment key={group.records[0].id}>{button(eventPinName(group),()=>{setFinder(false);pinEvents(group,eventMap);})}</React.Fragment>)}
     <View style={{gap:6,padding:6}}>{regionItems}</View>
     <View style={{minHeight:50,paddingHorizontal:6}}>{onRegion&&<Pressable accessibilityRole="button" accessibilityLabel={t("선택한 지역 도감에서 보기")} disabled={!province&&selected!=='other'} onPress={()=>{setFinder(false);if(selected==='other')onRegion('',t('해외·지역 미배정'),'other');else if(province)onRegion(legacyCodes[province],activeName??'',selected??undefined);}}><Text style={{color:province?c.ink:c.muted}}>{t("선택한 지역 도감에서 보기")}</Text></Pressable>}</View>
    </>}
 </>;
 return <View testID="svg-travel-map" style={{flex:fullScreen?1:undefined,height:fullScreen?undefined:320,minHeight:0,backgroundColor:c.surface,borderRadius:fullScreen?0:16,overflow:'hidden'}}>
  <View style={{flex:1,minHeight:0,flexDirection:'column'}}>
   <View ref={host} nativeID={homeMap?'travel-photo-map-canvas':undefined} testID="svg-map-canvas" accessible accessibilityRole={Platform.OS!=='web'?'button':undefined} accessibilityLabel={msg`지도 지역 및 사진 목록${Platform.OS==='web'?t('. Enter 또는 Space 키로 열기'):''}`} accessibilityKeyShortcuts={Platform.OS==='web'?'Enter Space':undefined} accessibilityHint={t("활성화하거나 Enter 또는 Space 키로 지도 도구 열기")} accessibilityActions={[{name:'activate',label:'지도 도구 열기'}]} onAccessibilityAction={e=>{if(e.nativeEvent.actionName==='activate')setFinder(true);}} {...responder.panHandlers} onLayout={e=>{const {width,height}=e.nativeEvent.layout;if(width&&height){setMeasured(true);setSize(previous=>previous.width===width&&previous.height===height?previous:{width,height});}measurePosition();}} onTouchStart={measurePosition} {...(Platform.OS==='web'?{role:'application',tabIndex:0,onClick:(e:any)=>{if(e.detail===0){e.preventDefault();e.stopPropagation();setFinder(true);}},onKeyDown:(e:any)=>{if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?1/1.5:1.5);return;}if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(!e.repeat)setFinder(true);}},onPointerDown:measurePosition} as any:{})} style={{flex:1,minHeight:120,height:fullScreen?undefined:260,backgroundColor:'#AED9EC',...(Platform.OS==='web'?{touchAction:'none',userSelect:'none'} as any:{})}}>
    {webMap&&<svg ref={underlay} aria-hidden="true" data-testid={showOutline?'map-overview-cover':undefined} style={{position:'absolute',inset:0,pointerEvents:'none'}} width="100%" height="100%" viewBox={`0 0 ${size.width} ${size.height}`}>{geography}</svg>}
    {mountTiles&&tileStyle&&<TileBoundary onFailure={()=>setBackground('failed')}><TileSurface primary={homeMap&&!!fullScreen} active={active} style={tileStyle} filters={filters} labelsVisible={labelsVisible} camera={tileCamera} motionCamera={motionCamera} cameraFly={cameraFly} annotations={nativeAnnotations} revealSeq={mapRevealed?1:0} onWorldCoverage={covered=>{if(underlay.current)underlay.current.style.opacity=covered?'0':'1';setWorldCovered(covered);}} onReady={()=>{retryAttempt.current=0;setBackground('ready');}} onFailure={()=>setBackground('failed')}/></TileBoundary>}
    {webMap?<Svg style={{position:'relative',zIndex:1}} width="100%" height="100%" viewBox={`0 0 ${size.width} ${size.height}`} accessible={false}>
     {showSvgEventOutlines&&!!eventMap.outlines.length&&<PinGroup ref={eventOutlinesRef as any} pointerEvents="none" transform={`translate(${tx},${ty}) scale(${ratio})`}>{eventMap.outlines.filter(f=>intersects(f.bounds,moving?size.width*2:0,moving?size.height*2:0)).map(f=><Path key={f.code} testID={'event-district-'+f.code} d={f.d} transform={f.transform} fill="none" stroke={eventLine} strokeWidth={1.25} vectorEffect="non-scaling-stroke" strokeLinejoin="round"/>)}</PinGroup>}
     <G pointerEvents="none" accessible={false}>{labels.map(label=><PinGroup key={label.code} ref={((el:SVGGElement|null)=>{if(el)labelNodesRef.current.set(label.code,el);else labelNodesRef.current.delete(label.code);}) as any}>
     {Math.hypot(label.x-label.anchor[0],label.y-label.anchor[1])>label.fontSize&&<Line x1={label.anchor[0]} y1={label.anchor[1]} x2={label.x} y2={label.y} stroke={c.muted} strokeWidth={.7} opacity={.5}/>}
     {[true,false].map(halo=><SvgText key={String(halo)} testID={halo?undefined:`map-label-${label.code}`} x={label.x} y={label.y-(label.lines.length-1)*(label.fontSize+2)/2+label.fontSize*.35} fontSize={label.fontSize} fontFamily="sans-serif" fontWeight="500" textAnchor="middle" fill={halo?'#FFFFFF':'#7D868B'} stroke={halo?'#FFFFFF':'none'} strokeWidth={halo?3:0} strokeLinejoin="round">{label.lines.map((line,i)=><TSpan key={i} x={label.x} dy={i?label.fontSize+2:0}>{line}</TSpan>)}</SvgText>)}
    </PinGroup>)}</G>{onCoordinate||!fullScreen?<>{entries.map(record=>{const point=p([Number(record.locations.longitude),Number(record.locations.latitude)]);return point?<Circle key={record.id} testID={`map-location-${record.id}`} cx={point[0]} cy={point[1]} r={6} fill={c.primary} stroke="#FFFFFF" strokeWidth={2}/>:null;})}{!onCenterChange&&lat!=null&&lng!=null&&!entries.some(r=>Number(r.locations.latitude)===Number(lat)&&Number(r.locations.longitude)===Number(lng))&&p([Number(lng),Number(lat)])&&<Circle cx={p([Number(lng),Number(lat)])![0]} cy={p([Number(lng),Number(lat)])![1]} r={9} fill={c.primary} stroke="#FFFFFF" strokeWidth={3}/>}</>:null}{photoGroups.map(g=>{
     const record=g.records[0],active=g.records.some(r=>r.id===selectedRecordId||summary.includes(r.id));
     const color=ownerColors?.[record.owner_id]??(active?c.focus:c.ink);
     return <PinGroup key={record.id} ref={((el:SVGGElement|null)=>{if(el)pinNodesRef.current.set(record.id,el);else pinNodesRef.current.delete(record.id);}) as any} pointerEvents="none" opacity={g.opacity}
      {...(onPhotoOpen?{id:'map-pin-'+record.id,role:'button',tabIndex:0,'aria-label':(record.title||t('여행'))+' · '+g.records.length+' · '+(g.country?t('대한민국 전국 보기'):regionForPin(g)||overseasNeedsZoom(g)?t('지역 확대'):g.records.length===1?t('사진 보기'):t('사진 묶음')),onKeyDown:(e:React.KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();activatePhoto(g);}}} as any:{})} data-testid={'map-photo-'+record.id}
      transform={`translate(${g.x},${g.y})${pressedPhoto===record.id&&!reduced?' scale(1.04)':''}`}>
      <PhotoPrint id={record.id} count={g.records.length} source={covers[record.id]} color={color} thick={active||!!ownerColors?.[record.owner_id]} land={c.map.landDefault}/>
     </PinGroup>;
    })}{destinationPoint&&<PinGroup ref={destNodeRef as any} pointerEvents="none" testID={destination?.kind==='device'?'map-current-location':'map-destination'}>{destination?.kind==='device'&&<Circle cx={destinationPoint[0]} cy={destinationPoint[1]} r={15} fill="#3979D3" opacity={.22}/>}<Circle cx={destinationPoint[0]} cy={destinationPoint[1]} r={7} fill={destination?.kind==='device'?'#2563EB':c.primary} stroke="#FFFFFF" strokeWidth={2}/><SvgText x={destinationPoint[0]} y={destinationPoint[1]-14} textAnchor="middle" fill={c.ink} stroke={c.sheet} strokeWidth={.3} fontSize={16}>◎ {destination?.label}</SvgText></PinGroup>}{eventPins.map(ep=><PinGroup key={ep.group.records[0].id} ref={((el:SVGGElement|null)=>{if(el)eventPinNodesRef.current.set(ep.group.records[0].id,el);else eventPinNodesRef.current.delete(ep.group.records[0].id);}) as any}><EventPin group={ep.group} x={ep.x} y={ep.y} badgeCount={ep.badgeCount} open={()=>activateEvent(ep)}/></PinGroup>)}</Svg>:(!useGlPins||!!onCoordinate||!fullScreen)&&<NativeMotionOverlay controller={nativeOverlayRef} size={size} baseRatio={ratio} baseTx={tx} baseTy={ty} showOutline={showOutline} geography={geography} eventOutlines={showSvgEventOutlines?eventMap.outlines.filter(f=>intersects(f.bounds,moving?size.width*2:0,moving?size.height*2:0)):[]} labels={useGlPins?[]:labels} photoGroups={useGlPins?[]:photoGroups} eventPins={useGlPins?[]:eventPins} destinationPoint={useGlPins?null:destinationPoint?(destinationPoint as Point):null} destination={destination} covers={covers} ownerColors={ownerColors} selectedRecordId={selectedRecordId} summary={summary} pressedPhoto={pressedPhoto} reduced={reduced} c={c} onCoordinate={onCoordinate} fullScreen={fullScreen} entries={entries} p={p} lat={lat} lng={lng} onCenterChange={onCenterChange}/>}
     {webMap&&<div ref={vignetteRef} aria-hidden="true" style={{position:'absolute',inset:0,pointerEvents:'none',zIndex:2,opacity:0,background:'radial-gradient(circle at 50% 50%, rgba(15,23,42,0) 54%, rgba(15,23,42,0.16) 100%)',willChange:'opacity'}}/>}
     {isBuffering&&<View pointerEvents="auto" style={{position:'absolute',inset:0,zIndex:5,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(245,248,250,0.35)'}}><View style={{paddingHorizontal:14,paddingVertical:10,borderRadius:20,backgroundColor:c.surface,borderWidth:1,borderColor:c.line,flexDirection:'row',alignItems:'center',gap:8}}><Text style={{color:c.ink,fontSize:13,fontWeight:'600'}}>{t('지도 준비 중')}</Text></View></View>}
     {tapRipple&&<Animated.View key={tapRipple.key} pointerEvents="none" testID="map-tap-ripple" style={{position:'absolute',zIndex:2,left:tapRipple.x-28,top:tapRipple.y-28,width:56,height:56,borderRadius:28,borderWidth:2.5,borderColor:'#2563EB',backgroundColor:'rgba(59,130,246,0.14)',opacity:rippleAnim.interpolate({inputRange:[0,0.2,1],outputRange:[0.58,0.44,0]}),transform:[{scale:rippleAnim.interpolate({inputRange:[0,1],outputRange:[0.28,2.35]})}]}}/>}
     {onCenterChange&&<View pointerEvents="none" testID="map-center-pin" style={{position:'absolute',zIndex:2,left:size.width/2-11,top:size.height/2-11,width:22,height:22,borderRadius:11,backgroundColor:c.primary,borderWidth:3,borderColor:'#FFFFFF'}}/>}
     {lockedCenter&&!onCenterChange&&!entries.length&&destination&&<View pointerEvents="none" testID="map-locked-pin" style={{position:'absolute',zIndex:2,left:size.width/2-11,top:size.height/2-11,width:22,height:22,borderRadius:11,backgroundColor:c.primary,borderWidth:3,borderColor:'#FFFFFF'}}/>}

   </View>
    {mapControls}
    {drawButton&&<View style={{position:'absolute',zIndex:2,right:10,bottom:122}}>{drawButton}</View>}
    {mainEvents&&<View pointerEvents="box-none" style={{position:'absolute',left:10,bottom:34,maxWidth:'78%',flexDirection:'row',alignItems:'center',gap:6}}><MapBenefits map={eventMap}/></View>}
    {finder&&<TravelSheet rail={homeMap&&!!onPhotoOpen} title={t('지역 찾기')} onClose={()=>setFinder(false)} maxWidth={520} height={viewport.height*.75}>
     <ScrollView ref={regionList} testID="map-region-options" keyboardShouldPersistTaps="handled" onContentSizeChange={restoreRegionScroll} scrollEventThrottle={16} onScroll={e=>{if(finderOpen.current)remember({regionOffset:e.nativeEvent.contentOffset.y});}}>{panel}</ScrollView>
    </TravelSheet>}
  </View>
  {!!summary.length&&<PhotoSummarySheet expanded={view.summaryExpanded??false} offset={view.summaryOffset??0} onExpanded={value=>change({summaryExpanded:value})} onScroll={value=>remember({summaryOffset:value})} ids={summary} records={entries} covers={covers} authors={authors} onClose={()=>setSummary([])} onSelect={record=>{if(onPhotoOpen)onPhotoOpen(record);else onSelect?.(record);}} onFit={()=>{const chosen=entries.filter(r=>summary.includes(r.id));fitPhotos(chosen);setSummary([]);}}/>}

 </View>;
}
