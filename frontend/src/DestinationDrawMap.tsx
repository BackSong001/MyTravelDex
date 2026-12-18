import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Animated,Easing,Image,Platform,StyleSheet,View} from 'react-native';
import Svg,{Circle,Path} from 'react-native-svg';
import {geoMercator,type GeoProjection} from 'd3-geo';
import Text from './FontText';
import Pressable from './Feedback';
import TileSurface from './TileSurface';
import type {TileCamera} from './TileSurface.types';
import {osmDrawFilters,osmMapStyle} from './osmMapStyle';
import {createFlyTrajectory} from './mapCameraMotion';
import {scaleToZoom,zoomToScale} from './tileCamera';
import {districtSource,fitProjection,regionPath,regions} from './regions';
import type {Destination} from './destinationDraw';
import type {Attraction} from './rankAttractions';
import {t} from './translate';

type Point=[number,number];
export type DrawAttractionPin={place:Attraction;thumbnail?:string|null};

const web=Platform.OS==='web';
const SCAN_FILL='#F43F5E';
const SCAN_STROKE='#E11D48';
const WINNER_LIGHT='#7C3AED';
const MAX_ZOOM=16.5;

// GPU 가속 CSS 키프레임 (웹 전용, 1회만 주입)
let cssInjected=false;
function ensureDrawKeyframes(){
  if(!web||cssInjected||typeof document==='undefined')return;
  cssInjected=true;
  const style=document.createElement('style');
  style.id='mtd-draw-effects-css';
  style.textContent=`
    @keyframes mtd-draw-shockwave {
      0% { transform: translate(-50%,-50%) scale(0.22); opacity: 0.9; }
      70% { opacity: 0.35; }
      100% { transform: translate(-50%,-50%) scale(3.1); opacity: 0; }
    }
    @keyframes mtd-draw-sparkle {
      0% { transform: translate(-50%,-50%) translate(0px,0px) scale(0.4) rotate(0deg); opacity: 1; }
      65% { opacity: 1; }
      100% { transform: translate(-50%,-50%) translate(var(--dx),var(--dy)) scale(1.15) rotate(var(--rot)); opacity: 0; }
    }
    @keyframes mtd-draw-pop {
      0% { transform: scale(0.72) translateY(8px); opacity: 0; }
      68% { transform: scale(1.06) translateY(-2px); opacity: 1; }
      100% { transform: scale(1) translateY(0px); opacity: 1; }
    }
    @keyframes mtd-draw-pin-pop {
      0% { transform: translate(-50%,-100%) scale(0.55) translateY(10px); opacity: 0; }
      70% { transform: translate(-50%,-100%) scale(1.08) translateY(-2px); opacity: 1; }
      100% { transform: translate(-50%,-100%) scale(1) translateY(0px); opacity: 1; }
    }
    @keyframes mtd-draw-pulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.45); opacity: 0.45; }
    }
  `;
  document.head.appendChild(style);
}

const SPARKLES=Array.from({length:14},(_,i)=>{
  const angle=(i/14)*Math.PI*2+(i%2?0.12:-0.08);
  const dist=54+(i%3)*26;
  const colors=['#7C3AED','#F43F5E','#FBBF24','#38BDF8','#A78BFA','#FB7185'];
  return {
    id:i,
    dx:Math.round(Math.cos(angle)*dist),
    dy:Math.round(Math.sin(angle)*dist),
    rot:Math.round((i%2?1:-1)*(110+(i*37)%140)),
    size:i%3===0?9:i%3===1?7:6,
    shape:i%3===0?'diamond':'dot',
    color:colors[i%colors.length],
    delay:(i%4)*35,
  };
});

// 44px 이내로 겹치는 핀(같은 건물·인접 명소)만 번호 순서(1→2→3) 그대로 가로로 나란히 펼쳐 가려짐과 순서 뒤바뀜을 방지한다.
function layoutAttractionPins(items:{pin:DrawAttractionPin;x:number;y:number;index:number}[]){
  const n=items.length;
  const visited=new Array<boolean>(n).fill(false);
  const result=items.map(item=>({...item}));
  const threshold=44,gap=44;
  for(let i=0;i<n;i++){
    if(visited[i])continue;
    const group:number[]=[i];
    visited[i]=true;
    for(let q=0;q<group.length;q++){
      const cur=group[q];
      for(let j=0;j<n;j++){
        if(visited[j])continue;
        if(Math.hypot(items[cur].x-items[j].x,items[cur].y-items[j].y)<threshold){
          visited[j]=true;
          group.push(j);
        }
      }
    }
    if(group.length>1){
      group.sort((a,b)=>items[a].index-items[b].index);
      const cx=group.reduce((sum,idx)=>sum+items[idx].x,0)/group.length;
      const cy=group.reduce((sum,idx)=>sum+items[idx].y,0)/group.length;
      const startX=cx-((group.length-1)*gap)/2;
      group.forEach((idx,pos)=>{
        result[idx].x=startX+pos*gap;
        result[idx].y=cy;
      });
    }
  }
  return result;
}

function NativeScanDot({reduced}:{reduced:boolean}){
  const pulse=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    if(reduced)return;
    const loop=Animated.loop(Animated.sequence([
      Animated.timing(pulse,{toValue:1,duration:240,easing:Easing.inOut(Easing.ease),useNativeDriver:true}),
      Animated.timing(pulse,{toValue:0,duration:240,easing:Easing.inOut(Easing.ease),useNativeDriver:true}),
    ]));
    loop.start();
    return ()=>loop.stop();
  },[reduced,pulse]);
  return <Animated.View style={[s.scanDot,{
    opacity:pulse.interpolate({inputRange:[0,1],outputRange:[1,0.45]}),
    transform:[{scale:pulse.interpolate({inputRange:[0,1],outputRange:[1,1.45]})}],
  }]}/>;
}

function NativeWinnerPill({label,reduced}:{label:string;reduced:boolean}){
  const anim=useRef(new Animated.Value(reduced?1:0)).current;
  useEffect(()=>{
    if(reduced){anim.setValue(1);return;}
    anim.setValue(0);
    Animated.timing(anim,{toValue:1,duration:380,easing:Easing.out(Easing.back(1.6)),useNativeDriver:true}).start();
  },[label,reduced,anim]);
  return <Animated.View style={[s.winnerPill,{
    opacity:anim.interpolate({inputRange:[0,0.4,1],outputRange:[0,1,1]}),
    transform:[
      {translateY:anim.interpolate({inputRange:[0,1],outputRange:[8,0]})},
      {scale:anim.interpolate({inputRange:[0,1],outputRange:[0.72,1]})},
    ],
  }]}>
    <Text style={s.winnerPillStar}>✦</Text>
    <Text style={s.winnerPillText}>{label}</Text>
  </Animated.View>;
}

function NativeBurstEffect({x,y}:{x:number;y:number}){
  const wave1=useRef(new Animated.Value(0)).current;
  const wave2=useRef(new Animated.Value(0)).current;
  const spAnims=useRef(SPARKLES.map(()=>new Animated.Value(0))).current;
  useEffect(()=>{
    wave1.setValue(0);wave2.setValue(0);
    spAnims.forEach(a=>a.setValue(0));
    const anim=Animated.parallel([
      Animated.timing(wave1,{toValue:1,duration:780,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
      Animated.sequence([
        Animated.delay(110),
        Animated.timing(wave2,{toValue:1,duration:920,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
      ]),
      ...spAnims.map((a,i)=>Animated.sequence([
        Animated.delay(SPARKLES[i].delay),
        Animated.timing(a,{toValue:1,duration:860,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
      ])),
    ]);
    anim.start();
    return ()=>anim.stop();
  },[wave1,wave2,spAnims]);
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden',zIndex:5}]}>
    <Animated.View style={[s.shockwave,{
      left:x-26,top:y-26,borderColor:WINNER_LIGHT,
      opacity:wave1.interpolate({inputRange:[0,0.7,1],outputRange:[0.9,0.35,0]}),
      transform:[{scale:wave1.interpolate({inputRange:[0,1],outputRange:[0.22,3.1]})}],
    }]}/>
    <Animated.View style={[s.shockwave,{
      left:x-26,top:y-26,borderColor:'#F43F5E',
      opacity:wave2.interpolate({inputRange:[0,0.7,1],outputRange:[0.9,0.35,0]}),
      transform:[{scale:wave2.interpolate({inputRange:[0,1],outputRange:[0.22,3.1]})}],
    }]}/>
    {SPARKLES.map((sp,i)=>{
      const a=spAnims[i];
      return <Animated.View key={sp.id} style={[s.sparkle,{
        left:x-sp.size/2,top:y-sp.size/2,width:sp.size,height:sp.size,
        borderRadius:sp.shape==='dot'?sp.size/2:2,backgroundColor:sp.color,
        opacity:a.interpolate({inputRange:[0,0.65,1],outputRange:[1,1,0]}),
        transform:[
          {translateX:a.interpolate({inputRange:[0,1],outputRange:[0,sp.dx]})},
          {translateY:a.interpolate({inputRange:[0,1],outputRange:[0,sp.dy]})},
          {scale:a.interpolate({inputRange:[0,1],outputRange:[0.4,1.15]})},
          {rotate:a.interpolate({inputRange:[0,1],outputRange:['0deg',`${sp.rot}deg`]})},
        ],
      }]}/>;
    })}
  </View>;
}

function AttractionThumbPin({
  pin,index,x,y,reduced,onPress,
}:{
  pin:DrawAttractionPin;index:number;x:number;y:number;reduced:boolean;onPress:()=>void;
}){
  const [imgFailed,setImgFailed]=useState(false);
  const pop=useRef(new Animated.Value(web||reduced?1:0)).current;
  useEffect(()=>{
    if(web||reduced){pop.setValue(1);return;}
    pop.setValue(0);
    const anim=Animated.sequence([
      Animated.delay(index*85),
      Animated.timing(pop,{toValue:1,duration:420,easing:Easing.out(Easing.back(1.5)),useNativeDriver:true}),
    ]);
    anim.start();
    return ()=>anim.stop();
  },[pin.place.id,index,reduced,pop]);
  const uri=pin.thumbnail&&!imgFailed?pin.thumbnail:null;
  const webAnim=web&&!reduced?({
    animationName:'mtd-draw-pin-pop',
    animationDuration:'420ms',
    animationTimingFunction:'cubic-bezier(0.22,1,0.36,1)',
    animationDelay:`${index*85}ms`,
    animationFillMode:'both',
  } as any):undefined;
  const nativeAnim=!web&&!reduced?{
    opacity:pop.interpolate({inputRange:[0,0.4,1],outputRange:[0,1,1]}),
    transform:[
      {translateX:-20},
      {translateY:pop.interpolate({inputRange:[0,1],outputRange:[-28,-38]})},
      {scale:pop.interpolate({inputRange:[0,1],outputRange:[0.55,1]})},
    ],
  }:undefined;
  const Container=web?View:Animated.View;
  return <Container style={[s.pinAnchor,{left:x,top:y,zIndex:10-index},webAnim,nativeAnim]}>
    <Pressable testID={`draw-attraction-pin-${index+1}`} accessibilityRole="button" accessibilityLabel={`${index+1}. ${pin.place.name}`} onPress={onPress} style={s.pinWrap}>
      <View style={s.pinFrame}>
        {uri
          ? <Image source={{uri}} resizeMode="cover" onError={()=>setImgFailed(true)} style={s.pinImage}/>
          : <View style={s.pinFallback}><Text style={s.pinFallbackNum}>{index+1}</Text></View>}
        <View style={s.pinBadge}><Text style={s.pinBadgeText}>{index+1}</Text></View>
      </View>
      <View style={s.pinTail}/>
    </Pressable>
  </Container>;
}

type Props={
  active?:Destination;
  result?:Destination;
  running:boolean;
  reduced:boolean;
  attractions:readonly DrawAttractionPin[];
  onSelectAttraction?:(place:Attraction)=>void;
  onNationalReady?:()=>void;
};

export default function DestinationDrawMap({active,result,running,reduced,attractions,onSelectAttraction,onNationalReady}:Props){
  useEffect(()=>{ensureDrawKeyframes();},[]);
  const canLoadTiles=!web||(typeof window!=='undefined'&&/^https?:$/.test(window.location.protocol));
  const [size,setSize]=useState({width:360,height:320});
  const [measured,setMeasured]=useState(false);
  const [tileFailed,setTileFailed]=useState(false);
  const [moving,setMoving]=useState(false);
  const [burstKey,setBurstKey]=useState(0);
  const [pullVignette,setPullVignette]=useState(0);

  const hostRef=useRef<View>(null);
  const onNationalReadyRef=useRef(onNationalReady);
  onNationalReadyRef.current=onNationalReady;
  const motionCamera=useRef<((camera:TileCamera,afterPaint:()=>void)=>void)|null>(null);
  const animFrame=useRef<number|null>(null);
  const animVersion=useRef(0);

  const base=useMemo(()=>fitProjection(regions,size.width,size.height),[size.width,size.height]);
  const targetProjection=useMemo(()=>{
    if(!result)return base;
    const ids=new Set(result.members.map(m=>m.id));
    const matched=districtSource.filter(f=>ids.has(f.properties.code));
    if(!matched.length)return base;
    const fitted=fitProjection(matched,size.width,size.height);
    const midpoint:Point=[size.width/2,size.height/2];
    const center=fitted.invert!(midpoint)!;
    // 당첨 지역과 주변 3개 명소 핀이 여유롭게 들어오도록 약간 여유 배율(0.76)을 적용하고 줌 범위를 제한한다.
    const desiredZoom=Math.max(8.2,Math.min(12.2,scaleToZoom(fitted.scale()*0.76)));
    return geoMercator().center(center).scale(zoomToScale(desiredZoom)).translate(midpoint);
  },[result,base,size.width,size.height]);

  const [projection,setProjection]=useState<GeoProjection>(()=>base);
  const liveProjection=useRef<GeoProjection>(base);

  const lockBoundsProjection=result?targetProjection:base;
  const constrain=useCallback((p:GeoProjection)=>{
    const midpoint:Point=[size.width/2,size.height/2];
    const center=p.invert!(midpoint);
    if(!center||!center.every(Number.isFinite))return lockBoundsProjection;
    const minScale=lockBoundsProjection.scale();
    const maxScale=Math.max(minScale,zoomToScale(MAX_ZOOM));
    const clampedScale=Math.max(minScale,Math.min(maxScale,p.scale()));
    if(clampedScale<=minScale*(1+1e-6))return lockBoundsProjection;
    // 확대된 뷰포트가 선택 지역(또는 전국) 초기 프레임 밖으로 벗어나지 않도록 중심 좌표를 클램프한다.
    const pt=lockBoundsProjection(center as Point);
    if(!pt)return lockBoundsProjection;
    const halfW=(size.width*(minScale/clampedScale))/2;
    const halfH=(size.height*(minScale/clampedScale))/2;
    const cx=Math.max(halfW,Math.min(size.width-halfW,pt[0]));
    const cy=Math.max(halfH,Math.min(size.height-halfH,pt[1]));
    const clampedCenter=lockBoundsProjection.invert!([cx,cy]);
    if(!clampedCenter||!clampedCenter.every(Number.isFinite))return lockBoundsProjection;
    return geoMercator().center(clampedCenter as Point).scale(clampedScale).translate(midpoint);
  },[lockBoundsProjection,size.width,size.height]);

  const stopFly=useCallback(()=>{
    animVersion.current++;
    if(animFrame.current!==null){cancelAnimationFrame(animFrame.current);animFrame.current=null;}
    setMoving(false);
    setPullVignette(0);
  },[]);

  const commitProjection=useCallback((next:GeoProjection)=>{
    const constrained=constrain(next);
    liveProjection.current=constrained;
    setProjection(()=>constrained);
  },[constrain]);

  const zoomAround=useCallback((factor:number,anchor?:Point)=>{
    if(running)return;
    stopFly();
    const cur=liveProjection.current;
    const midpoint:Point=[size.width/2,size.height/2];
    const pt=anchor??midpoint;
    const geo=cur.invert!(pt);
    const minScale=lockBoundsProjection.scale();
    const maxScale=Math.max(minScale,zoomToScale(MAX_ZOOM));
    const nextScale=Math.max(minScale,Math.min(maxScale,cur.scale()*factor));
    const next=geoMercator().center(cur.center()).scale(nextScale).translate(cur.translate());
    if(geo){
      const at=next(geo);
      if(at)next.translate([next.translate()[0]+pt[0]-at[0],next.translate()[1]+pt[1]-at[1]]);
    }
    commitProjection(next);
  },[running,stopFly,size.width,size.height,lockBoundsProjection,commitProjection]);

  // 웹 마우스 휠 확대·축소, 드래그 이동, 모바일 핀치 줌
  useEffect(()=>{
    if(!web)return;
    const el=hostRef.current as unknown as HTMLElement|null;
    if(!el||typeof el.addEventListener!=='function')return;
    let dragging=false,lastX=0,lastY=0;
    let pinchDist=0,pinchScale=0,pinchAnchor:Point|null=null;

    const onWheel=(e:WheelEvent)=>{
      if(running)return;
      e.preventDefault();
      const rect=el.getBoundingClientRect();
      const factor=Math.exp(-e.deltaY*0.0022);
      zoomAround(factor,[e.clientX-rect.left,e.clientY-rect.top]);
    };
    const onPointerDown=(e:PointerEvent)=>{
      if(running||e.pointerType==='touch')return;
      const target=e.target as HTMLElement|null;
      if(target?.closest?.('[role="button"],button'))return;
      dragging=true;lastX=e.clientX;lastY=e.clientY;
      stopFly();
      el.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove=(e:PointerEvent)=>{
      if(!dragging)return;
      const dx=e.clientX-lastX,dy=e.clientY-lastY;
      lastX=e.clientX;lastY=e.clientY;
      const cur=liveProjection.current;
      const tr=cur.translate();
      commitProjection(geoMercator().center(cur.center()).scale(cur.scale()).translate([tr[0]+dx,tr[1]+dy]));
    };
    const onPointerUp=()=>{dragging=false;};

    const touchDist=(t:TouchList)=>Math.hypot(t[1].clientX-t[0].clientX,t[1].clientY-t[0].clientY);
    const onTouchStart=(e:TouchEvent)=>{
      if(running)return;
      const target=e.target as HTMLElement|null;
      if(target?.closest?.('[role="button"],button'))return;
      if(e.touches.length===1){
        dragging=true;lastX=e.touches[0].clientX;lastY=e.touches[0].clientY;
        pinchDist=0;
        stopFly();
      }else if(e.touches.length>=2){
        dragging=false;
        stopFly();
        pinchDist=touchDist(e.touches);
        pinchScale=liveProjection.current.scale();
        const rect=el.getBoundingClientRect();
        pinchAnchor=[(e.touches[0].clientX+e.touches[1].clientX)/2-rect.left,(e.touches[0].clientY+e.touches[1].clientY)/2-rect.top];
      }
    };
    const onTouchMove=(e:TouchEvent)=>{
      if(running)return;
      if(e.touches.length===1&&dragging){
        e.preventDefault();
        const dx=e.touches[0].clientX-lastX,dy=e.touches[0].clientY-lastY;
        lastX=e.touches[0].clientX;lastY=e.touches[0].clientY;
        const cur=liveProjection.current;
        const tr=cur.translate();
        commitProjection(geoMercator().center(cur.center()).scale(cur.scale()).translate([tr[0]+dx,tr[1]+dy]));
      }else if(e.touches.length>=2&&pinchDist>0&&pinchAnchor){
        e.preventDefault();
        const ratio=touchDist(e.touches)/pinchDist;
        const cur=liveProjection.current;
        const geo=cur.invert!(pinchAnchor);
        const minScale=lockBoundsProjection.scale();
        const maxScale=Math.max(minScale,zoomToScale(MAX_ZOOM));
        const nextScale=Math.max(minScale,Math.min(maxScale,pinchScale*ratio));
        const next=geoMercator().center(cur.center()).scale(nextScale).translate(cur.translate());
        if(geo){
          const at=next(geo);
          if(at)next.translate([next.translate()[0]+pinchAnchor[0]-at[0],next.translate()[1]+pinchAnchor[1]-at[1]]);
        }
        commitProjection(next);
      }
    };
    const onTouchEnd=(e:TouchEvent)=>{
      if(e.touches.length===0){dragging=false;pinchDist=0;pinchAnchor=null;}
    };

    el.addEventListener('wheel',onWheel,{passive:false});
    el.addEventListener('pointerdown',onPointerDown);
    el.addEventListener('pointermove',onPointerMove);
    el.addEventListener('pointerup',onPointerUp);
    el.addEventListener('pointercancel',onPointerUp);
    el.addEventListener('touchstart',onTouchStart,{passive:true});
    el.addEventListener('touchmove',onTouchMove,{passive:false});
    el.addEventListener('touchend',onTouchEnd);
    return ()=>{
      el.removeEventListener('wheel',onWheel);
      el.removeEventListener('pointerdown',onPointerDown);
      el.removeEventListener('pointermove',onPointerMove);
      el.removeEventListener('pointerup',onPointerUp);
      el.removeEventListener('pointercancel',onPointerUp);
      el.removeEventListener('touchstart',onTouchStart);
      el.removeEventListener('touchmove',onTouchMove);
      el.removeEventListener('touchend',onTouchEnd);
    };
  },[running,zoomAround,stopFly,commitProjection,lockBoundsProjection]);

  // 컨테이너 크기 변경 시 현재 상태(전국 vs 당첨)에 맞춰 투영 동기화
  useLayoutEffect(()=>{
    const next=result?targetProjection:base;
    liveProjection.current=next;
    setProjection(()=>next);
  },[size.width,size.height]);

  // 당첨 확정 또는 리셋 시 포물선 flyTo 줌인/복귀
  useEffect(()=>{
    animVersion.current++;
    if(animFrame.current!==null){cancelAnimationFrame(animFrame.current);animFrame.current=null;}
    const goal=result?targetProjection:base;
    const start=liveProjection.current;
    const midpoint:Point=[size.width/2,size.height/2];
    const from=start.invert!(midpoint) as Point|null;
    const to=goal.invert!(midpoint) as Point|null;
    if(!from||!to||reduced||!canLoadTiles||tileFailed){
      liveProjection.current=goal;
      setProjection(()=>goal);
      setMoving(false);
      setPullVignette(0);
      if(result)setBurstKey(k=>k+1);
      else onNationalReadyRef.current?.();
      return;
    }
    const scaleRatio=goal.scale()/start.scale();
    if(Math.abs(scaleRatio-1)<1e-4&&Math.hypot(from[0]-to[0],from[1]-to[1])<1e-4){
      liveProjection.current=goal;
      setProjection(()=>goal);
      setMoving(false);
      setPullVignette(0);
      if(result)setBurstKey(k=>k+1);
      else onNationalReadyRef.current?.();
      return;
    }
    const version=animVersion.current;
    const trajectory=createFlyTrajectory(from,to,start.scale(),goal.scale(),size.width,size.height,{
      compact:!web||size.width<640,
      provinceFit:false,
      homeMap:true,
      retargeting:false,
    });
    const duration=result?trajectory.duration:Math.min(680,Math.round(trajectory.duration*0.58));
    const intermediate=geoMercator().translate(midpoint);
    const begun=performance.now();
    setMoving(true);
    const step=()=>{
      if(version!==animVersion.current)return;
      const elapsed=performance.now()-begun;
      const progress=Math.min(1,elapsed/duration);
      if(progress>=1){
        liveProjection.current=goal;
        setProjection(()=>goal);
        setMoving(false);
        setPullVignette(0);
        animFrame.current=null;
        if(result)setBurstKey(k=>k+1);
        else onNationalReadyRef.current?.();
        return;
      }
      const {center,scale,pullIntensity}=trajectory.sample(progress);
      const nextP=intermediate.center(center).scale(scale);
      liveProjection.current=nextP;
      setPullVignette(pullIntensity);
      if(motionCamera.current){
        motionCamera.current({center,zoom:scaleToZoom(scale)},()=>{});
      }else{
        setProjection(()=>geoMercator().center(center).scale(scale).translate(midpoint));
      }
      animFrame.current=requestAnimationFrame(step);
    };
    animFrame.current=requestAnimationFrame(step);
    return ()=>{
      animVersion.current++;
      if(animFrame.current!==null){cancelAnimationFrame(animFrame.current);animFrame.current=null;}
    };
  },[result?.id,reduced,canLoadTiles,tileFailed]);

  const tileStyle=useMemo(()=>measured&&canLoadTiles&&!tileFailed?osmMapStyle(web):null,[measured,canLoadTiles,tileFailed]);
  const winnerCodes=useMemo(()=>result?result.members.map(m=>m.id):[],[result]);
  const drawFilters=useMemo(()=>osmDrawFilters(winnerCodes),[winnerCodes]);
  const tileCamera=useMemo<TileCamera>(()=>{
    const center=projection.invert!([size.width/2,size.height/2]) as Point;
    return {center,zoom:scaleToZoom(projection.scale())};
  },[projection,size.width,size.height]);

  // 추첨 중(running) 전국 지도 위에서 0ms 지연으로 현재 스캔 중인 시군구 윤곽을 점멸 표시
  const scanShapes=useMemo(()=>{
    if(!running||!active)return [];
    const ids=new Set(active.members.map(m=>m.id));
    return districtSource.filter(f=>ids.has(f.properties.code)).map(f=>({
      code:f.properties.code,
      ...regionPath(f,projection),
    }));
  },[running,active?.id,projection]);
  const scanPoint=useMemo(()=>running&&active?projection([active.point[0],active.point[1]]):null,[running,active?.id,projection]);

  // 당첨 도착 후 중심 좌표(버스트 이펙트) 및 추천 명소 3곳 화면 좌표 계산 (확대·이동 시 실시간 추적)
  const winnerPoint=useMemo(()=>result&&!moving?projection([result.point[0],result.point[1]]):null,[result?.id,moving,projection]);
  const attractionPins=useMemo(()=>{
    if(!result||moving||!attractions.length)return [];
    const projected=attractions.map((pin,index)=>{
      const pt=projection([pin.place.longitude,pin.place.latitude]);
      return pt?{pin,x:pt[0],y:pt[1],index}:null;
    }).filter((v):v is {pin:DrawAttractionPin;x:number;y:number;index:number}=>!!v);
    return layoutAttractionPins(projected);
  },[result?.id,moving,attractions,projection]);

  return <View ref={hostRef} testID="draw-map" accessibilityLabel={t('대한민국 여행지 추첨 지도')} style={[s.root,web?({touchAction:'none',cursor:running?'default':'grab'} as any):undefined]} onLayout={e=>{
    const {width,height}=e.nativeEvent.layout;
    if(width>0&&height>0){
      setMeasured(true);
      setSize(prev=>Math.abs(prev.width-width)<1&&Math.abs(prev.height-height)<1?prev:{width,height});
    }
  }}>
    {tileStyle&&<TileSurface
      primary={false}
      style={tileStyle}
      camera={tileCamera}
      motionCamera={motionCamera}
      filters={drawFilters}
      labelsVisible={!!result&&!moving}
      onFailure={()=>setTileFailed(true)}
    />}

    {/* 추첨 중 0ms 스캔 하이라이트 + 레이더 펄스 (실제 OSM WebGL 위에 픽셀 정합) */}
    {running&&!!scanShapes.length&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,{zIndex:4}]}>
      <Svg width={size.width} height={size.height}>
        {scanShapes.map(shape=><Path key={shape.code} d={shape.d} transform={shape.transform}
          fill={SCAN_FILL} fillOpacity={0.34} stroke={SCAN_STROKE} strokeWidth={2.2} strokeLinejoin="round"/>)}
        {scanPoint&&<>
          <Circle cx={scanPoint[0]} cy={scanPoint[1]} r={16} fill={SCAN_FILL} fillOpacity={0.2} stroke={SCAN_STROKE} strokeWidth={1.5}/>
          <Circle cx={scanPoint[0]} cy={scanPoint[1]} r={5} fill={SCAN_STROKE} stroke="#FFFFFF" strokeWidth={2}/>
        </>}
      </Svg>
    </View>}

    {/* 포물선 줌인 중 주변부 깊이 비네트 (웹 CSS + 네이티브 틴트) */}
    {pullVignette>0.02&&(web
      ? <View pointerEvents="none" style={[StyleSheet.absoluteFill,{
          backgroundImage:`radial-gradient(circle at 50% 50%, rgba(15,23,42,0) 42%, rgba(109,40,217,${(pullVignette*0.18).toFixed(3)}) 100%)`,
        } as any]}/>
      : <View pointerEvents="none" style={[StyleSheet.absoluteFill,{zIndex:4,backgroundColor:'#4C1D95',opacity:Number((pullVignette*0.12).toFixed(3))}]}/>)}

    {/* 당첨 도착 시 충격파 링 + 14개 기하학 스파클 버스트 (웹 CSS + 네이티브 Animated) */}
    {!reduced&&burstKey>0&&winnerPoint&&!moving&&(web
      ? <View key={burstKey} pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden',zIndex:5}]}>
          <View style={[s.shockwave,{left:winnerPoint[0],top:winnerPoint[1],borderColor:WINNER_LIGHT,animationName:'mtd-draw-shockwave',animationDuration:'780ms',animationTimingFunction:'cubic-bezier(0.16,1,0.3,1)',animationFillMode:'forwards'} as any]}/>
          <View style={[s.shockwave,{left:winnerPoint[0],top:winnerPoint[1],borderColor:'#F43F5E',animationName:'mtd-draw-shockwave',animationDuration:'920ms',animationDelay:'110ms',animationTimingFunction:'cubic-bezier(0.16,1,0.3,1)',animationFillMode:'forwards'} as any]}/>
          {SPARKLES.map(sp=><View key={sp.id} style={[s.sparkle,{
            left:winnerPoint[0],top:winnerPoint[1],width:sp.size,height:sp.size,
            borderRadius:sp.shape==='dot'?sp.size/2:2,backgroundColor:sp.color,
            ['--dx' as any]:`${sp.dx}px`,['--dy' as any]:`${sp.dy}px`,['--rot' as any]:`${sp.rot}deg`,
            animationName:'mtd-draw-sparkle',animationDuration:'860ms',animationDelay:`${sp.delay}ms`,
            animationTimingFunction:'cubic-bezier(0.16,1,0.3,1)',animationFillMode:'forwards',
          } as any]}/>)}
        </View>
      : <NativeBurstEffect key={burstKey} x={winnerPoint[0]} y={winnerPoint[1]}/>)}

    {/* 당첨 지역 확대 지도 위 추천 명소 3곳 썸네일 핀 */}
    {!moving&&result&&!!attractionPins.length&&<View pointerEvents="box-none" style={[StyleSheet.absoluteFill,{zIndex:6}]}>
      {attractionPins.map(item=><AttractionThumbPin key={item.pin.place.id} pin={item.pin} index={item.index}
        x={item.x} y={item.y} reduced={reduced} onPress={()=>onSelectAttraction?.(item.pin.place)}/>)}
    </View>}

    {/* 상단 플로팅 라이브 스캔 티커 / 당첨 배지 */}
    {running&&active&&<View pointerEvents="none" style={[s.topOverlay,{zIndex:7}]}>
      <View style={s.scanPill}>
        {web
          ? <View style={[s.scanDot,!reduced?({animationName:'mtd-draw-pulse',animationDuration:'480ms',animationIterationCount:'infinite'} as any):undefined]}/>
          : <NativeScanDot reduced={reduced}/>}
        <Text style={s.scanPillText}>{active.label}</Text>
      </View>
    </View>}
    {!running&&!moving&&result&&<View pointerEvents="none" style={[s.topOverlay,{zIndex:7}]}>
      {web
        ? <View style={[s.winnerPill,!reduced?({animationName:'mtd-draw-pop',animationDuration:'380ms',animationTimingFunction:'cubic-bezier(0.22,1,0.36,1)',animationFillMode:'both'} as any):undefined]}>
            <Text style={s.winnerPillStar}>✦</Text>
            <Text style={s.winnerPillText}>{result.label}</Text>
          </View>
        : <NativeWinnerPill label={result.label} reduced={reduced}/>}
    </View>}

    {/* 우하단 지도 확대/축소 버튼 */}
    {!running&&(()=>{
      const atMin=projection.scale()<=lockBoundsProjection.scale()*1.01;
      const atMax=projection.scale()>=Math.max(lockBoundsProjection.scale(),zoomToScale(MAX_ZOOM))*0.99;
      return <View style={s.zoomControls}>
        <Pressable testID="draw-zoom-in" accessibilityRole="button" accessibilityLabel={t('지도 확대')} disabled={atMax} onPress={()=>zoomAround(1.6)} style={[s.zoomBtn,atMax&&{opacity:0.35}]}>
          <Text style={s.zoomBtnText}>+</Text>
        </Pressable>
        <View style={s.zoomDivider}/>
        <Pressable testID="draw-zoom-out" accessibilityRole="button" accessibilityLabel={t('지도 축소')} disabled={atMin} onPress={()=>zoomAround(1/1.6)} style={[s.zoomBtn,atMin&&{opacity:0.35}]}>
          <Text style={s.zoomBtnText}>−</Text>
        </Pressable>
      </View>;
    })()}

    {/* 좌하단 OSM 출처 표기 */}
    <View pointerEvents="none" style={s.attributionWrap}>
      <Text style={s.attributionText}>© OpenStreetMap</Text>
    </View>
  </View>;
}

const s=StyleSheet.create({
  root:{width:'100%',height:'100%',backgroundColor:'#AED9EC',position:'relative',overflow:'hidden'},
  shockwave:{position:'absolute',width:52,height:52,borderRadius:26,borderWidth:2.5,opacity:0},
  sparkle:{position:'absolute',opacity:0},
  topOverlay:{position:'absolute',top:12,left:12,right:12,alignItems:'center'},
  scanPill:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:14,paddingVertical:7,borderRadius:999,backgroundColor:'rgba(15,23,42,0.82)',borderWidth:1,borderColor:'rgba(255,255,255,0.18)'},
  scanDot:{width:8,height:8,borderRadius:4,backgroundColor:'#F43F5E'},
  scanPillText:{color:'#FFFFFF',fontSize:14,fontWeight:'700'},
  winnerPill:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:15,paddingVertical:7,borderRadius:999,backgroundColor:'rgba(109,40,217,0.92)',borderWidth:1.5,borderColor:'rgba(255,255,255,0.55)',shadowColor:'#4C1D95',shadowOpacity:0.28,shadowRadius:10,shadowOffset:{width:0,height:4}},
  winnerPillStar:{color:'#FDE68A',fontSize:13,fontWeight:'700'},
  winnerPillText:{color:'#FFFFFF',fontSize:14,fontWeight:'700'},
  pinAnchor:{position:'absolute',transform:[{translateX:-20},{translateY:-38}]},
  pinWrap:{alignItems:'center'},
  pinFrame:{width:40,height:32,borderRadius:6,backgroundColor:'#FFFFFF',borderWidth:2,borderColor:'#7C3AED',overflow:'hidden',shadowColor:'#1E1B4B',shadowOpacity:0.26,shadowRadius:5,shadowOffset:{width:0,height:2},elevation:4},
  pinImage:{width:'100%',height:'100%'},
  pinFallback:{flex:1,backgroundColor:'#EDE9FE',alignItems:'center',justifyContent:'center'},
  pinFallbackNum:{color:'#6D28D9',fontSize:13,fontWeight:'800'},
  pinBadge:{position:'absolute',top:1.5,left:1.5,minWidth:15,height:15,borderRadius:7.5,backgroundColor:'#7C3AED',alignItems:'center',justifyContent:'center',paddingHorizontal:2.5},
  pinBadgeText:{color:'#FFFFFF',fontSize:9.5,fontWeight:'800'},
  pinTail:{width:0,height:0,borderLeftWidth:4.5,borderRightWidth:4.5,borderTopWidth:6,borderLeftColor:'transparent',borderRightColor:'transparent',borderTopColor:'#7C3AED',marginTop:-1},
  zoomControls:{position:'absolute',right:10,bottom:10,backgroundColor:'rgba(255,255,255,0.94)',borderRadius:10,borderWidth:1,borderColor:'rgba(15,23,42,0.12)',overflow:'hidden',shadowColor:'#0F172A',shadowOpacity:0.12,shadowRadius:6,shadowOffset:{width:0,height:2},zIndex:10},
  zoomBtn:{width:34,height:34,alignItems:'center',justifyContent:'center'},
  zoomBtnText:{color:'#1E293B',fontSize:18,fontWeight:'700',lineHeight:20},
  zoomDivider:{height:1,backgroundColor:'rgba(15,23,42,0.1)'},
  attributionWrap:{position:'absolute',left:8,bottom:8,paddingHorizontal:6,paddingVertical:2,borderRadius:4,backgroundColor:'rgba(255,255,255,0.78)'},
  attributionText:{color:'#475569',fontSize:10},
});
