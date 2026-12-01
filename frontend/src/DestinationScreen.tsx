import {t,msg} from './translate';
import {MAP_ATTRIBUTION} from './mapDataVersion';
import React,{memo,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Platform,View,useWindowDimensions} from 'react-native';
import Svg,{Circle,Path} from 'react-native-svg';
import Text from './FontText';
import DestinationAttractions from './DestinationAttractions';
import Pressable,{useReducedMotion} from './Feedback';
import {useThemeColors} from './ThemeContext';
import {JournalIcon} from './Journal';
import {provinceLabels} from './provinces';
import {destinationGeometry} from './regionalAssets';
import {regions,regionPath,legacyCodes} from './regions';
import {isDestinationVisited,destinationPath,drawProjection,project,areas,districts,drawDelays,eligibleDestinations,pickDestination,type Destination,type DrawMode} from './destinationDraw';

function frame(bounds:number[],padding:number){
  const [left,top,right,bottom]=bounds;
  return [left-padding,top-padding,right-left+padding*2,bottom-top+padding*2];
}
const nationalFrame=frame([Math.min(...districts.map(d=>d.frame[0])),Math.min(...districts.map(d=>d.frame[1])),
  Math.max(...districts.map(d=>d.frame[2])),Math.max(...districts.map(d=>d.frame[3]))],10);
const landColor='#D5B6EB';
const winnerColor='#67477F';
const Land=memo(function Land(){
  return <>{regions.map(region=>{
    const {d,transform}=regionPath(region,drawProjection);
    return <Path key={region.properties.code} d={d} transform={transform} fill={landColor}
      fillRule="evenodd" stroke="#FFFFFF" strokeWidth={0.55} vectorEffect="non-scaling-stroke"/>;
  })}</>;
});

function DrawMap({active,result,reduced}:{active?:Destination;result?:Destination;reduced:boolean}){
  const c=useThemeColors(),[progress,setProgress]=useState(0);
  useLayoutEffect(()=>{
    if(!result||reduced){setProgress(1);return;}
    setProgress(0);
    let handle:number,start:number|undefined;
    function advance(time:number){
      start??=time;
      const t=Math.min(1,(time-start)/360);
      setProgress(1-(1-t)**3);
      if(t<1)handle=requestAnimationFrame(advance);
    }
    handle=requestAnimationFrame(advance);
    return ()=>cancelAnimationFrame(handle);
  },[result,reduced]);
  const [precise,setPrecise]=useState<{destination:Destination;path:string}|null>(null);
  useEffect(()=>{
    if(!result)return;
    let active=true;
    const province=regions.find(f=>legacyCodes[f.properties.code]===result.province)!;
    destinationGeometry(province.properties.code,new Set(result.members.map(m=>m.id))).then(shapes=>{
      if(active)setPrecise({destination:result,path:shapes.map(destinationPath).join('')});
    }).catch(()=>{/* 표시 자산을 읽지 못하면 기존 추첨 윤곽을 유지한다. */});
    return()=>{active=false;};
  },[result]);
  const highlighted=result&&precise?.destination===result?precise.path:active?.path;
  if(!districts.length)return null;
  const span=result?Math.max(result.frame[2]-result.frame[0],result.frame[3]-result.frame[1]):0;
  const end=result?frame(result.frame,Math.max(span*.18,1)):nationalFrame;
  const progressRatio=result&&!reduced?progress:1;
  const box=nationalFrame.map((n,i)=>n+(end[i]-n)*progressRatio);
  const point=active?project(active.point):null,stroke=box[3]*.005;
  return <Svg testID="draw-map" width="100%" height="100%" viewBox={box.join(' ')} accessibilityLabel={t("대한민국 여행지 추첨 지도")}>
    <Land/>
    {active&&<Path testID="draw-highlight" accessibilityLabel={active.label} d={highlighted}
      fill={result?winnerColor:landColor} fillRule="evenodd" stroke={winnerColor} strokeWidth={stroke}/>}
    {point&&(!result||progressRatio<1)&&<Circle cx={point[0]} cy={point[1]} r={stroke*(result?2+progressRatio*9:3)} fill={c.warm} fillOpacity={.28} stroke={c.focus} strokeWidth={stroke*.6}/>}
  </Svg>;
}

type Props={owner?:string;visited:ReadonlySet<string>|null;stamps:readonly string[]|null;failed?:boolean;onRegion:(district:Destination)=>void;onAlbum?:(id:string)=>void;onDrawStart?:()=>void};
export default function DestinationDraw({owner,visited,stamps,failed,onRegion,onAlbum,onDrawStart}:Props){
  const c=useThemeColors(),reduced=useReducedMotion(),{height,width,fontScale}=useWindowDimensions();
  const wide=width>=900&&fontScale<1.5;
  const [mode,setMode]=useState<DrawMode>('nation'),[area,setArea]=useState('수도권');
  const [choosing,setChoosing]=useState(false),rangeButton=useRef<View>(null);
  const rangeLabel=t(mode==='nation'?'전국 랜덤':mode==='unvisited'?'미방문 지역':area);
  const [active,setActive]=useState<Destination>(),[result,setResult]=useState<Destination>();
  const [running,setRunning]=useState(false);
  const pendingWinner=useRef<Destination|undefined>(undefined);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),locked=useRef(false);
  const candidates=useMemo(()=>eligibleDestinations(mode,area,owner?visited:null),[mode,area,owner,visited]);
  useLayoutEffect(()=>{
    pendingWinner.current=undefined;setActive(undefined);setResult(undefined);setRunning(false);locked.current=false;
    return ()=>{clearTimeout(timer.current);locked.current=false;};
  },[owner,candidates]);
  useLayoutEffect(()=>{
    const winner=pendingWinner.current;
    if(reduced&&winner){
      clearTimeout(timer.current);
      finish(winner);
    }
  },[reduced]);
  function finish(winner:Destination){
    pendingWinner.current=undefined;
    setActive(winner);setResult(winner);setRunning(false);locked.current=false;
  }
  function draw(){
    if(locked.current)return;
    const winner=pickDestination(candidates);
    if(!winner)return;
    locked.current=true;pendingWinner.current=winner;onDrawStart?.();setResult(undefined);
    if(reduced||candidates.length===1){finish(winner);return;}
    setRunning(true);
    let previous:Destination|undefined;
    const step=(index:number)=>{
      if(index===drawDelays.length){finish(winner);return;}
      previous=pickDestination(candidates.filter(d=>d!==previous));
      setActive(previous);
      timer.current=setTimeout(()=>step(index+1),drawDelays[index]);
    }
    step(0);
  }
  const option=(label:string,selected:boolean,choose:()=>void,disabled=false)=><Pressable key={label} accessibilityRole="radio" accessibilityLabel={label}
    accessibilityState={{checked:selected,disabled:disabled||running}} aria-checked={selected} disabled={disabled||running} onPress={()=>{
      choose();setChoosing(false);if(Platform.OS==='web')rangeButton.current?.focus();
    }} style={{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:14,backgroundColor:selected?c.warm:c.sheet}}>
    <Text style={{color:disabled?c.muted:c.ink}}>{label}</Text>{selected&&<JournalIcon name="check" size={16} color={c.focus}/>}</Pressable>;
  const unknown=!owner?t('로그인하면 내 방문 기록을 확인할 수 있어요.'):failed?t('방문 기록을 불러오지 못했어요.'):!visited?t('방문 기록 확인 중…'):'';
  const label=running?t('추첨 중…'):result?t('다시 뽑기'):t('여행지 뽑기');
  const drawButton=<Pressable accessibilityRole="button" accessibilityLabel={label} disabled={running||!candidates.length} onPress={draw} style={{backgroundColor:c.coral,padding:15,borderRadius:14}}>
      <Text style={{textAlign:'center',fontSize:18,color:c.onPrimary,fontWeight:'600'}}>{label}</Text></Pressable>;
  const stamp=result&&stamps?.includes(result.province);
  const visitedCount=result&&visited?result.members.filter(m=>visited.has(m.id)).length:0;
  const map=<View style={{gap:4}}>
    <View style={{height:Math.max(184,Math.min(wide?530:320,height*(wide?.6:.33))),borderRadius:8,overflow:'hidden',backgroundColor:'#EBF5FA',borderWidth:1,borderColor:'#D3E8E8'}}>
      <DrawMap active={active} result={result} reduced={reduced}/>
    </View>
    <Text style={{color:c.muted,fontSize:12}}>{MAP_ATTRIBUTION}</Text>
  </View>;
  return <View style={{flexDirection:wide?'row':'column',gap:wide?32:18}}>
   <View style={{gap:12,flex:wide?1:undefined,minWidth:0}}>
    {result&&<View accessibilityLiveRegion="polite" style={{padding:16,borderRadius:16,gap:6,backgroundColor:c.sheet}}>
      <Text style={{color:c.muted}}>{t("이번 여행지는")}</Text>
      <Text testID="destination-result" accessibilityRole="header" style={{fontSize:26,color:c.ink,fontWeight:'700'}}>{result.label}</Text>
      <Text style={{color:c.ink}}>{visited?(isDestinationVisited(result,visited)?t('방문 완료 · 다시 떠나볼까요?'):visitedCount?t('일부 방문 · 아직 가보지 않은 지역을 만나보세요.'):t('미방문 · 첫 여행을 떠나볼까요?')):t('방문 여부 미확인')}</Text>
      {visited&&result.members.length>1&&<Text style={{color:c.muted}}>{t("하위 지역 방문 ·")} {visitedCount}/{result.members.length}</Text>}
      <Text style={{color:c.muted}}>{provinceLabels[result.province].name} {t("스탬프 ·")} {stamps?(stamp?t('획득'):t('미획득 · 여행을 기록하고 모아 보세요.')):t('확인 전')}</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:14}}><Pressable accessibilityRole="button" onPress={()=>onRegion(result)} style={{minHeight:48,justifyContent:'center'}}><Text style={{color:c.ink}}>{t("지도에서 보기")}</Text></Pressable>
      {onAlbum&&<Pressable accessibilityRole="button" onPress={()=>onAlbum(result.province)} style={{minHeight:48,justifyContent:'center'}}><Text style={{color:c.ink}}>{t("지역 도감 보기")}</Text></Pressable>}</View>
      <DestinationAttractions key={result.id} destination={result}/>
      {drawButton}
    </View>}
    <View style={{borderWidth:1,borderColor:c.line,borderRadius:10,overflow:'hidden'}}>
     <Pressable ref={rangeButton} accessibilityRole="button" accessibilityLabel={t('추첨 권역')+' · '+rangeLabel} accessibilityState={{expanded:choosing}} aria-expanded={choosing} disabled={running} onPress={()=>setChoosing(value=>!value)}
      style={{minHeight:52,paddingHorizontal:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,backgroundColor:c.sheet}}>
      <Text style={{color:c.muted}}>{t('추첨 권역')}</Text><Text style={{color:c.ink,fontWeight:'600',flex:1,textAlign:'right'}}>{rangeLabel}</Text>
      <View style={{transform:[{rotate:choosing?'180deg':'0deg'}]}}><JournalIcon name="down" size={16}/></View>
     </Pressable>
     {choosing&&<View accessibilityRole="radiogroup" accessibilityLabel={t("추첨 모드")} style={{borderTopWidth:1,borderColor:c.line}}>
      {option(t('전국 랜덤'),mode==='nation',()=>setMode('nation'))}
      {option(t('미방문 지역'),mode==='unvisited',()=>setMode('unvisited'),!owner||!visited)}
      {Object.keys(areas).map(name=>option(t(name),mode==='area'&&area===name,()=>{
        setArea(name);
        setMode('area');
      }))}
     </View>}
    </View>
    {!!unknown&&<Text style={{color:c.muted}}>{unknown}</Text>}
    <Text accessibilityLiveRegion="polite" style={{color:c.muted}}>{!districts.length?t('지도 데이터를 확인할 수 없어요.'):!candidates.length&&visited?t('후보가 없어요. 전국 랜덤을 선택해 주세요.'):msg`추첨 후보 · ${candidates.length}곳`}</Text>
    {!result&&drawButton}
   </View>
   <View style={{flex:wide?1.35:undefined,minWidth:0}}>{map}</View>
  </View>;
}
