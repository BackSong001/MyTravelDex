import React,{memo,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Image,Platform,StyleSheet,View} from 'react-native';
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
import {districts as drawDistricts,drawProjection,type Destination} from './destinationDraw';
import type {Attraction} from './rankAttractions';
import {MAP_ATTRIBUTION} from './mapDataVersion';
import {t} from './translate';

type Point=[number,number];
export type DrawAttractionPin={place:Attraction;thumbnail?:string|null};

const web=Platform.OS==='web';
const SCAN_FILL='#F43F5E';
const SCAN_STROKE='#E11D48';
const WINNER_COLOR='#6D28D9';
const WINNER_LIGHT='#7C3AED';
const FALLBACK_LAND='#D5B6EB';

function frame(bounds:number[],padding:number){
  const [left,top,right,bottom]=bounds;
  return [left-padding,top-padding,right-left+padding*2,bottom-top+padding*2];
}
const nationalFrame=frame([
  Math.min(...drawDistricts.map(d=>d.frame[0])),
  Math.min(...drawDistricts.map(d=>d.frame[1])),
  Math.max(...drawDistricts.map(d=>d.frame[2])),
  Math.max(...drawDistricts.map(d=>d.frame[3])),
],10);

const FallbackLand=memo(function FallbackLand(){
  return <>{regions.map(region=>{
    const {d,transform}=regionPath(region,drawProjection);
    return <Path key={region.properties.code} d={d} transform={transform} fill={FALLBACK_LAND}
      fillRule="evenodd" stroke="#FFFFFF" strokeWidth={0.55} vectorEffect="non-scaling-stroke"/>;
  })}</>;
});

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

// 인접한 3개 명소 썸네일 핀과 하단 이름 라벨이 겹치지 않도록 가로·세로 최소 간격을 확보한다.
function spreadPins(items:{pin:DrawAttractionPin;x:number;y:number;index:number}[],width:number,height:number){
  const placed=items.map(item=>({...item}));
  const minX=82,minY=76;
  for(let pass=0;pass<10;pass++){
    for(let i=0;i<placed.length;i++){
      for(let j=i+1;j<placed.length;j++){
        const dx=placed[j].x-placed[i].x,dy=placed[j].y-placed[i].y;
        const overlapX=minX-Math.abs(dx),overlapY=minY-Math.abs(dy);
        if(overlapX>0&&overlapY>0){
          if(overlapX<overlapY){
            const dir=dx>=0?1:-1;
            placed[i].x-=dir*overlapX*0.52;placed[j].x+=dir*overlapX*0.52;
          }else{
            const dir=dy>=0?1:-1;
            placed[i].y-=dir*overlapY*0.52;placed[j].y+=dir*overlapY*0.52;
          }
        }
      }
    }
  }
  const padX=44,padTop=72,padBottom=34;
  for(const item of placed){
    item.x=Math.max(padX,Math.min(width-padX,item.x));
    item.y=Math.max(padTop,Math.min(height-padBottom,item.y));
  }
  return placed;
}

function AttractionThumbPin({
  pin,index,x,y,reduced,onPress,
}:{
  pin:DrawAttractionPin;index:number;x:number;y:number;reduced:boolean;onPress:()=>void;
}){
  const [imgFailed,setImgFailed]=useState(false);
  const uri=pin.thumbnail&&!imgFailed?pin.thumbnail:null;
  const webAnim=web&&!reduced?({
    animationName:'mtd-draw-pin-pop',
    animationDuration:'420ms',
    animationTimingFunction:'cubic-bezier(0.22,1,0.36,1)',
    animationDelay:`${index*85}ms`,
    animationFillMode:'both',
  } as any):undefined;
  return <View style={[s.pinAnchor,{left:x,top:y},webAnim]}>
    <Pressable testID={`draw-attraction-pin-${index+1}`} accessibilityRole="button" accessibilityLabel={`${index+1}. ${pin.place.name}`} onPress={onPress} style={s.pinWrap}>
      <View style={s.pinFrame}>
        {uri
          ? <Image source={{uri}} resizeMode="cover" onError={()=>setImgFailed(true)} style={s.pinImage}/>
          : <View style={s.pinFallback}><Text style={s.pinFallbackNum}>{index+1}</Text></View>}
        <View style={s.pinBadge}><Text style={s.pinBadgeText}>{index+1}</Text></View>
      </View>
      <View style={s.pinTail}/>
      <View style={s.pinLabelPill}>
        <Text numberOfLines={1} style={s.pinLabelText}>{pin.place.name}</Text>
      </View>
    </Pressable>
  </View>;
}

type Props={
  active?:Destination;
  result?:Destination;
  running:boolean;
  reduced:boolean;
  attractions:readonly DrawAttractionPin[];
  onSelectAttraction?:(place:Attraction)=>void;
};

export default function DestinationDrawMap({active,result,running,reduced,attractions,onSelectAttraction}:Props){
  useEffect(()=>{ensureDrawKeyframes();},[]);
  const canLoadTiles=!web||(typeof window!=='undefined'&&/^https?:$/.test(window.location.protocol));
  const [size,setSize]=useState({width:360,height:320});
  const [measured,setMeasured]=useState(false);
  const [tileFailed,setTileFailed]=useState(false);
  const [tileReady,setTileReady]=useState(false);
  const [moving,setMoving]=useState(false);
  const [burstKey,setBurstKey]=useState(0);
  const [pullVignette,setPullVignette]=useState(0);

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
      return;
    }
    const scaleRatio=goal.scale()/start.scale();
    if(Math.abs(scaleRatio-1)<1e-4&&Math.hypot(from[0]-to[0],from[1]-to[1])<1e-4){
      liveProjection.current=goal;
      setProjection(()=>goal);
      setMoving(false);
      setPullVignette(0);
      if(result)setBurstKey(k=>k+1);
      return;
    }
    const version=animVersion.current;
    const trajectory=createFlyTrajectory(from,to,start.scale(),goal.scale(),size.width,size.height,{
      compact:!web||size.width<640,
      provinceFit:false,
      homeMap:true,
      retargeting:false,
    });
    const intermediate=geoMercator().translate(midpoint);
    const begun=performance.now();
    setMoving(true);
    const step=()=>{
      if(version!==animVersion.current)return;
      const elapsed=performance.now()-begun;
      const progress=Math.min(1,elapsed/trajectory.duration);
      if(progress>=1){
        liveProjection.current=goal;
        setProjection(()=>goal);
        setMoving(false);
        setPullVignette(0);
        animFrame.current=null;
        if(result)setBurstKey(k=>k+1);
        return;
      }
      const {center,scale,pullIntensity}=trajectory.sample(progress);
      const nextP=intermediate.center(center).scale(scale);
      liveProjection.current=nextP;
      setPullVignette(pullIntensity);
      if(web&&motionCamera.current){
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
      ...regionPath(f,base),
    }));
  },[running,active?.id,base]);
  const scanPoint=useMemo(()=>running&&active?base([active.point[0],active.point[1]]):null,[running,active?.id,base]);

  // 당첨 도착 후 중심 좌표(버스트 이펙트) 및 추천 명소 3곳 화면 좌표 계산
  const winnerPoint=useMemo(()=>result&&!moving?targetProjection([result.point[0],result.point[1]]):null,[result?.id,moving,targetProjection]);
  const attractionPins=useMemo(()=>{
    if(!result||moving||!attractions.length)return [];
    const projected=attractions.map((pin,index)=>{
      const pt=targetProjection([pin.place.longitude,pin.place.latitude]);
      return pt?{pin,x:pt[0],y:pt[1],index}:null;
    }).filter((v):v is {pin:DrawAttractionPin;x:number;y:number;index:number}=>!!v);
    return spreadPins(projected,size.width,size.height);
  },[result?.id,moving,attractions,targetProjection,size.width,size.height]);

  // 기존 E2E(TC-DRAW-001, TC-DRAW-008) 및 WebGL 폴백용 viewBox 계산
  const fallbackBox=useMemo(()=>{
    if(!result)return nationalFrame;
    const span=Math.max(result.frame[2]-result.frame[0],result.frame[3]-result.frame[1]);
    return frame(result.frame,Math.max(span*.18,1));
  },[result]);
  const showFallback=!canLoadTiles||!tileReady||tileFailed;
  const fallbackStroke=fallbackBox[3]*.005;

  return <View style={s.root} onLayout={e=>{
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
      onReady={()=>setTileReady(true)}
      onFailure={()=>{setTileFailed(true);setTileReady(false);}}
    />}

    {/* 폴백 SVG 및 기존 E2E 계약(draw-map, draw-highlight) 유지 레이어 */}
    <View pointerEvents="none" style={[StyleSheet.absoluteFill,{opacity:showFallback?1:0}]}>
      <Svg testID="draw-map" width="100%" height="100%" viewBox={fallbackBox.join(' ')} accessibilityLabel={t('대한민국 여행지 추첨 지도')}>
        <FallbackLand/>
        {active&&<Path testID="draw-highlight" accessibilityLabel={active.label} d={active.path}
          fill={result?WINNER_COLOR:FALLBACK_LAND} fillRule="evenodd" stroke={WINNER_COLOR} strokeWidth={fallbackStroke}/>}
      </Svg>
    </View>

    {/* 추첨 중 0ms 스캔 하이라이트 + 레이더 펄스 (실제 OSM WebGL 위에 픽셀 정합) */}
    {!showFallback&&running&&!!scanShapes.length&&<View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={size.width} height={size.height}>
        {scanShapes.map(shape=><Path key={shape.code} d={shape.d} transform={shape.transform}
          fill={SCAN_FILL} fillOpacity={0.34} stroke={SCAN_STROKE} strokeWidth={2.2} strokeLinejoin="round"/>)}
        {scanPoint&&<>
          <Circle cx={scanPoint[0]} cy={scanPoint[1]} r={16} fill={SCAN_FILL} fillOpacity={0.2} stroke={SCAN_STROKE} strokeWidth={1.5}/>
          <Circle cx={scanPoint[0]} cy={scanPoint[1]} r={5} fill={SCAN_STROKE} stroke="#FFFFFF" strokeWidth={2}/>
        </>}
      </Svg>
    </View>}

    {/* 포물선 줌인 중 주변부 깊이 비네트 */}
    {web&&pullVignette>0.02&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,{
      backgroundImage:`radial-gradient(circle at 50% 50%, rgba(15,23,42,0) 42%, rgba(109,40,217,${(pullVignette*0.18).toFixed(3)}) 100%)`,
    } as any]}/>}

    {/* 당첨 도착 시 충격파 링 + 14개 기하학 스파클 버스트 */}
    {web&&!reduced&&burstKey>0&&winnerPoint&&!moving&&<View key={burstKey} pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden'}]}>
      <View style={[s.shockwave,{left:winnerPoint[0],top:winnerPoint[1],borderColor:WINNER_LIGHT,animationName:'mtd-draw-shockwave',animationDuration:'780ms',animationTimingFunction:'cubic-bezier(0.16,1,0.3,1)',animationFillMode:'forwards'} as any]}/>
      <View style={[s.shockwave,{left:winnerPoint[0],top:winnerPoint[1],borderColor:'#F43F5E',animationName:'mtd-draw-shockwave',animationDuration:'920ms',animationDelay:'110ms',animationTimingFunction:'cubic-bezier(0.16,1,0.3,1)',animationFillMode:'forwards'} as any]}/>
      {SPARKLES.map(sp=><View key={sp.id} style={[s.sparkle,{
        left:winnerPoint[0],top:winnerPoint[1],width:sp.size,height:sp.size,
        borderRadius:sp.shape==='dot'?sp.size/2:2,backgroundColor:sp.color,
        ['--dx' as any]:`${sp.dx}px`,['--dy' as any]:`${sp.dy}px`,['--rot' as any]:`${sp.rot}deg`,
        animationName:'mtd-draw-sparkle',animationDuration:'860ms',animationDelay:`${sp.delay}ms`,
        animationTimingFunction:'cubic-bezier(0.16,1,0.3,1)',animationFillMode:'forwards',
      } as any]}/>)}
    </View>}

    {/* 당첨 지역 확대 지도 위 추천 명소 3곳 썸네일 핀 */}
    {!showFallback&&!moving&&result&&!!attractionPins.length&&<View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {attractionPins.map(item=><AttractionThumbPin key={item.pin.place.id} pin={item.pin} index={item.index}
        x={item.x} y={item.y} reduced={reduced} onPress={()=>onSelectAttraction?.(item.pin.place)}/>)}
    </View>}

    {/* 상단 플로팅 라이브 스캔 티커 / 당첨 배지 */}
    {running&&active&&<View pointerEvents="none" style={s.topOverlay}>
      <View style={s.scanPill}>
        <View style={[s.scanDot,web&&!reduced?({animationName:'mtd-draw-pulse',animationDuration:'480ms',animationIterationCount:'infinite'} as any):undefined]}/>
        <Text style={s.scanPillText}>{active.label}</Text>
      </View>
    </View>}
    {!running&&!moving&&result&&<View pointerEvents="none" style={s.topOverlay}>
      <View style={[s.winnerPill,web&&!reduced?({animationName:'mtd-draw-pop',animationDuration:'380ms',animationTimingFunction:'cubic-bezier(0.22,1,0.36,1)',animationFillMode:'both'} as any):undefined]}>
        <Text style={s.winnerPillStar}>✦</Text>
        <Text style={s.winnerPillText}>{result.label}</Text>
      </View>
    </View>}

    {/* 좌하단 OSM 출처 표기 */}
    <View pointerEvents="none" style={s.attributionWrap}>
      <Text style={s.attributionText}>{showFallback?MAP_ATTRIBUTION:'© OpenStreetMap'}</Text>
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
  pinAnchor:{position:'absolute',transform:[{translateX:-24},{translateY:-56}],zIndex:5},
  pinWrap:{alignItems:'center'},
  pinFrame:{width:48,height:40,borderRadius:7,backgroundColor:'#FFFFFF',borderWidth:2.2,borderColor:'#7C3AED',overflow:'hidden',shadowColor:'#1E1B4B',shadowOpacity:0.28,shadowRadius:6,shadowOffset:{width:0,height:3},elevation:4},
  pinImage:{width:'100%',height:'100%'},
  pinFallback:{flex:1,backgroundColor:'#EDE9FE',alignItems:'center',justifyContent:'center'},
  pinFallbackNum:{color:'#6D28D9',fontSize:15,fontWeight:'800'},
  pinBadge:{position:'absolute',top:2,left:2,minWidth:16,height:16,borderRadius:8,backgroundColor:'#7C3AED',alignItems:'center',justifyContent:'center',paddingHorizontal:3},
  pinBadgeText:{color:'#FFFFFF',fontSize:10,fontWeight:'800'},
  pinTail:{width:0,height:0,borderLeftWidth:5,borderRightWidth:5,borderTopWidth:7,borderLeftColor:'transparent',borderRightColor:'transparent',borderTopColor:'#7C3AED',marginTop:-1},
  pinLabelPill:{marginTop:2,maxWidth:88,paddingHorizontal:6,paddingVertical:2,borderRadius:6,backgroundColor:'rgba(255,255,255,0.94)',borderWidth:1,borderColor:'rgba(109,40,217,0.22)'},
  pinLabelText:{color:'#1E1B4B',fontSize:10,fontWeight:'700',textAlign:'center'},
  attributionWrap:{position:'absolute',left:8,bottom:8,paddingHorizontal:6,paddingVertical:2,borderRadius:4,backgroundColor:'rgba(255,255,255,0.78)'},
  attributionText:{color:'#475569',fontSize:10},
});
