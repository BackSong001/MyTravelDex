import {t,msg} from './translate';
import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Platform,StyleSheet,View,useWindowDimensions} from 'react-native';
import Text from './FontText';
import DestinationAttractions,{getDestinationAttractions,useAttractionThumbnails} from './DestinationAttractions';
import DestinationDrawMap from './DestinationDrawMap';
import Pressable,{useReducedMotion} from './Feedback';
import {useThemeColors} from './ThemeContext';
import {JournalIcon} from './Journal';
import {provinceLabels} from './provinces';
import {isDestinationVisited,areas,districts,drawDelays,eligibleDestinations,pickDestination,type Destination,type DrawMode} from './destinationDraw';
import type {Attraction} from './rankAttractions';

type Props={owner?:string;visited:ReadonlySet<string>|null;stamps:readonly string[]|null;failed?:boolean;onRegion:(district:Destination)=>void;onAlbum?:(id:string)=>void;onDrawStart?:()=>void};

export default function DestinationDraw({owner,visited,stamps,failed,onRegion,onAlbum,onDrawStart}:Props){
  const c=useThemeColors(),reduced=useReducedMotion(),{height,width,fontScale}=useWindowDimensions();
  const wide=width>=900&&fontScale<1.5;
  const [mode,setMode]=useState<DrawMode>('nation'),[area,setArea]=useState('수도권');
  const [choosing,setChoosing]=useState(false),rangeButton=useRef<View>(null);
  const rangeLabel=t(mode==='nation'?'전국 랜덤':mode==='unvisited'?'미방문 지역':area);
  const [active,setActive]=useState<Destination>(),[result,setResult]=useState<Destination>();
  const [running,setRunning]=useState(false);
  const [selectedAttraction,setSelectedAttraction]=useState<Attraction|null>(null);
  const pendingWinner=useRef<Destination|undefined>(undefined);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),locked=useRef(false);
  const candidates=useMemo(()=>eligibleDestinations(mode,area,owner?visited:null),[mode,area,owner,visited]);

  useLayoutEffect(()=>{
    pendingWinner.current=undefined;setActive(undefined);setResult(undefined);setRunning(false);setSelectedAttraction(null);locked.current=false;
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
    locked.current=true;pendingWinner.current=winner;onDrawStart?.();setResult(undefined);setSelectedAttraction(null);
    if(reduced||candidates.length===1){finish(winner);return;}
    setRunning(true);
    let previous:Destination|undefined;
    const step=(index:number)=>{
      if(index===drawDelays.length){finish(winner);return;}
      previous=pickDestination(candidates.filter(d=>d!==previous));
      setActive(previous);
      timer.current=setTimeout(()=>step(index+1),drawDelays[index]);
    };
    step(0);
  }

  const places=useMemo(()=>getDestinationAttractions(result),[result]);
  const thumbnails=useAttractionThumbnails(places);
  const attractionPins=useMemo(()=>places.map(place=>({place,thumbnail:thumbnails[place.id]??null})),[places,thumbnails]);

  const option=(label:string,selected:boolean,choose:()=>void,disabled=false)=><Pressable key={label} accessibilityRole="radio" accessibilityLabel={label}
    accessibilityState={{checked:selected,disabled:disabled||running}} aria-checked={selected} disabled={disabled||running} onPress={()=>{
      choose();setChoosing(false);if(Platform.OS==='web')rangeButton.current?.focus();
    }} style={{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:14,backgroundColor:selected?c.warm:c.sheet}}>
    <Text style={{color:disabled?c.muted:c.ink}}>{label}</Text>{selected&&<JournalIcon name="check" size={16} color={c.focus}/>}</Pressable>;

  const unknown=!owner?t('로그인하면 내 방문 기록을 확인할 수 있어요.'):failed?t('방문 기록을 불러오지 못했어요.'):!visited?t('방문 기록 확인 중…'):'';
  const label=running?t('추첨 중…'):result?t('다시 뽑기'):t('여행지 뽑기');
  const drawButton=<Pressable accessibilityRole="button" accessibilityLabel={label} disabled={running||!candidates.length} onPress={draw}
    style={[s.drawBtn,{backgroundColor:c.coral,opacity:running||!candidates.length?0.7:1}]}>
    <Text style={{textAlign:'center',fontSize:17,color:c.onPrimary,fontWeight:'700'}}>{label}</Text>
  </Pressable>;

  const stamp=result&&stamps?.includes(result.province);
  const visitedCount=result&&visited?result.members.filter(m=>visited.has(m.id)).length:0;

  const mapHeight=wide?Math.max(420,Math.min(580,height*.64)):Math.max(280,Math.min(400,height*.44));
  const mapCard=<View style={[s.mapFrame,{height:mapHeight,borderColor:result?'rgba(109,40,217,0.35)':'#CBD5E1'}]}>
    <DestinationDrawMap
      active={active}
      result={result}
      running={running}
      reduced={reduced}
      attractions={attractionPins}
      onSelectAttraction={place=>setSelectedAttraction(place)}
    />
  </View>;

  const rangePicker=<View style={{gap:10}}>
    <View style={{borderWidth:1,borderColor:c.line,borderRadius:12,overflow:'hidden'}}>
      <Pressable ref={rangeButton} accessibilityRole="button" accessibilityLabel={t('추첨 권역')+' · '+rangeLabel} accessibilityState={{expanded:choosing}} aria-expanded={choosing} disabled={running} onPress={()=>setChoosing(value=>!value)}
        style={{minHeight:50,paddingHorizontal:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,backgroundColor:c.sheet}}>
        <Text style={{color:c.muted}}>{t('추첨 권역')}</Text>
        <Text style={{color:c.ink,fontWeight:'600',flex:1,textAlign:'right'}}>{rangeLabel}</Text>
        <View style={{transform:[{rotate:choosing?'180deg':'0deg'}]}}><JournalIcon name="down" size={16}/></View>
      </Pressable>
      {choosing&&<View accessibilityRole="radiogroup" accessibilityLabel={t('추첨 모드')} style={{borderTopWidth:1,borderColor:c.line}}>
        {option(t('전국 랜덤'),mode==='nation',()=>setMode('nation'))}
        {option(t('미방문 지역'),mode==='unvisited',()=>setMode('unvisited'),!owner||!visited)}
        {Object.keys(areas).map(name=>option(t(name),mode==='area'&&area===name,()=>{
          setArea(name);
          setMode('area');
        }))}
      </View>}
    </View>
    {!!unknown&&<Text style={{color:c.muted,fontSize:13}}>{unknown}</Text>}
    <Text accessibilityLiveRegion="polite" style={{color:c.muted,fontSize:13}}>{!districts.length?t('지도 데이터를 확인할 수 없어요.'):!candidates.length&&visited?t('후보가 없어요. 전국 랜덤을 선택해 주세요.'):msg`추첨 후보 · ${candidates.length}곳`}</Text>
  </View>;

  const resultCard=result?<View accessibilityLiveRegion="polite" style={[s.resultCard,{backgroundColor:c.sheet,borderColor:c.line}]}>
    <View style={{gap:4}}>
      <Text style={{color:c.muted,fontSize:13}}>{t('이번 여행지는')}</Text>
      <Text testID="destination-result" accessibilityRole="header" style={{fontSize:25,color:c.ink,fontWeight:'800'}}>{result.label}</Text>
    </View>
    <View style={{gap:4}}>
      <Text style={{color:c.ink,fontSize:14}}>{visited?(isDestinationVisited(result,visited)?t('방문 완료 · 다시 떠나볼까요?'):visitedCount?t('일부 방문 · 아직 가보지 않은 지역을 만나보세요.'):t('미방문 · 첫 여행을 떠나볼까요?')):t('방문 여부 미확인')}</Text>
      {visited&&result.members.length>1&&<Text style={{color:c.muted,fontSize:13}}>{t('하위 지역 방문 ·')} {visitedCount}/{result.members.length}</Text>}
      <Text style={{color:c.muted,fontSize:13}}>{provinceLabels[result.province].name} {t('스탬프 ·')} {stamps?(stamp?t('획득'):t('미획득 · 여행을 기록하고 모아 보세요.')):t('확인 전')}</Text>
    </View>
    <View style={s.actionRow}>
      <Pressable accessibilityRole="button" onPress={()=>onRegion(result)} style={[s.actionChip,{backgroundColor:c.warm,borderColor:c.line}]}>
        <Text style={{color:c.ink,fontWeight:'600',fontSize:14}}>{t('지도에서 보기')}</Text>
      </Pressable>
      {onAlbum&&<Pressable accessibilityRole="button" onPress={()=>onAlbum(result.province)} style={[s.actionChip,{backgroundColor:c.warm,borderColor:c.line}]}>
        <Text style={{color:c.ink,fontWeight:'600',fontSize:14}}>{t('지역 도감 보기')}</Text>
      </Pressable>}
    </View>
    <DestinationAttractions
      key={result.id}
      destination={result}
      places={places}
      thumbnails={thumbnails}
      selected={selectedAttraction}
      onSelect={setSelectedAttraction}
    />
    {drawButton}
  </View>:null;

  if(wide){
    return <View style={{flexDirection:'row',gap:28,alignItems:'flex-start'}}>
      <View style={{flex:1,minWidth:0,gap:14}}>
        {resultCard}
        {rangePicker}
        {!result&&drawButton}
      </View>
      <View style={{flex:1.35,minWidth:0}}>{mapCard}</View>
    </View>;
  }

  // 모바일 우선: 상단 히어로 OSM 지도 → 추첨 버튼/권역 → 당첨 결과 & 추천 명소 3곳
  return <View style={{gap:14}}>
    {mapCard}
    {!result&&drawButton}
    {resultCard}
    {rangePicker}
  </View>;
}

const s=StyleSheet.create({
  mapFrame:{borderRadius:16,overflow:'hidden',backgroundColor:'#AED9EC',borderWidth:1.5,shadowColor:'#1E1B4B',shadowOpacity:0.08,shadowRadius:12,shadowOffset:{width:0,height:4}},
  drawBtn:{paddingVertical:15,paddingHorizontal:18,borderRadius:14},
  resultCard:{padding:16,borderRadius:16,borderWidth:1,gap:10},
  actionRow:{flexDirection:'row',flexWrap:'wrap',gap:10},
  actionChip:{minHeight:42,paddingHorizontal:14,borderRadius:10,borderWidth:1,justifyContent:'center'},
});
