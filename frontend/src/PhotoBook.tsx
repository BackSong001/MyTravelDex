import React,{useEffect,useId,useMemo,useRef,useState} from 'react';
import {Animated,Easing,Image,PanResponder,Platform,StyleSheet,View,useWindowDimensions} from 'react-native';
import Svg,{ClipPath,Defs,G,Image as SvgImage,LinearGradient,Path,Rect,Stop} from 'react-native-svg';
import Pressable,{useReducedMotion} from './Feedback';
import Text from './FontText';
import {bookType,LocationImprint,PaperSkeleton} from './AlbumPage';
import {IconAction} from './SocialUI';
import {JournalIcon} from './Journal';
import {useThemeColors} from './ThemeContext';
import {msg,t} from './translate';
import type {Print} from './PhotoWall';
import type {TravelApi} from './api';

type Turn={from:string;to:string;step:number};
type Side='left'|'right';
type Props={
 api:TravelApi;pages:Print[];photo?:string;back:boolean;
 onChange:(photo:string,back:boolean)=>void;onDetail:(record:any)=>void;onExit:()=>void;
};

// 양쪽 반장은 같은 사진의 좌표계를 공유한다. 제본선에서 크롭이 다시 시작되지 않는다.
function Leaf({uri,w,h,side}:{uri?:string;w:number;h:number;side?:Side}){
 const id=useId().replace(/[^a-zA-Z0-9]/g,'');
 const half=w/2,edge=Math.min(13,h*.045),bend=h*.029;
 const shape=`M 0 ${edge} Q 0 0 ${edge} 1 Q ${w*.26} 0 ${half} ${bend} Q ${w*.74} 0 ${w-edge} 1 Q ${w} 0 ${w} ${edge} V ${h-edge} Q ${w} ${h} ${w-edge} ${h-1} Q ${w*.73} ${h} ${half} ${h-bend} Q ${w*.27} ${h} ${edge} ${h-1} Q 0 ${h} 0 ${h-edge} Z`;
 return <Svg accessible={false} width={side?half:w} height={h} viewBox={`${side==='right'?half:0} 0 ${side?half:w} ${h}`}>
  <Defs>
   <ClipPath id={'leaf'+id}><Path d={shape}/></ClipPath>
   <LinearGradient id={'crease'+id} x1="0%" x2="100%" y1="0%" y2="0%">
    <Stop offset="0" stopColor="#FFF8E9" stopOpacity=".04"/><Stop offset=".43" stopColor="#fff" stopOpacity=".02"/>
    <Stop offset=".498" stopColor="#34271D" stopOpacity=".23"/><Stop offset=".504" stopColor="#FFFAEE" stopOpacity=".12"/>
    <Stop offset=".58" stopColor="#fff" stopOpacity="0"/><Stop offset="1" stopColor="#2F2115" stopOpacity=".04"/>
   </LinearGradient>
  </Defs>
  <G clipPath={'url(#leaf'+id+')'}>
   <Rect width={w} height={h} fill="#ECE7DB"/>
   {!!uri&&<SvgImage href={{uri}} x={0} y={0} width={w} height={h} preserveAspectRatio="xMidYMid slice"/>}
   <Rect width={w} height={h} fill={'url(#crease'+id+')'}/>
  </G>
  <Path d={shape} fill="none" stroke="#483A2D" strokeWidth=".8"/>
 </Svg>;
}

function usePageImages(api:TravelApi,prev?:string,id?:string,next?:string){
 const cache=useMemo(()=>new Map<string,Promise<string>>(),[api]);
 const [state,setState]=useState<{api:TravelApi;urls:Record<string,string|null>}>({api,urls:{}});
 const [attempt,repeat]=useState(0);
 useEffect(()=>{
  let active=true;
  const wanted=[prev,id,next].filter((key):key is string=>!!key);
  for(const key of cache.keys())if(!wanted.includes(key))cache.delete(key);
  setState(s=>({api,urls:Object.fromEntries(Object.entries(s.api===api?s.urls:{}).filter(([key])=>wanted.includes(key)))}));
  for(const key of wanted){
   let asset=cache.get(key);
   if(!asset){
    asset=api.photoUrl(key).then(async uri=>{await new Promise<void>((ok,fail)=>Image.getSize(uri,()=>ok(),fail));return uri;});
    cache.set(key,asset);
   }
   const publish=(uri:string|null)=>{if(active)setState(s=>({api,urls:{...s.urls,[key]:uri}}));};
   void asset.then(publish,()=>publish(null));
  }
  return()=>{active=false;};
 },[api,cache,prev,id,next,attempt]);
 return {urls:state.api===api?state.urls:{},retry:()=>{if(id){cache.delete(id);repeat(n=>n+1);}}};
}

export default function PhotoBook({api,pages,photo,back,onChange,onDetail,onExit}:Props){
 const c=useThemeColors(),{height}=useWindowDimensions(),reduced=useReducedMotion();
 const [available,setAvailable]=useState(0);
 const index=Math.max(0,pages.findIndex(p=>p.id===photo)),page=pages[index];
 const {urls,retry}=usePageImages(api,pages[index-1]?.id,page?.id,pages[index+1]?.id);
 const [turn,setTurn]=useState<Turn|null>(null),lock=useRef(false),progress=useRef(new Animated.Value(0)).current;
 const live=useRef({page,api,onChange});live.current={page,api,onChange};
 const ignoreTap=useRef(false),lastWheel=useRef(0);
 useEffect(()=>()=>{progress.stopAnimation();lock.current=false;},[api,page?.id,reduced,progress]);
 useEffect(()=>{setTurn(null);lock.current=false;},[api,page?.id,reduced]);
 function move(step:number){
  const next=pages[index+step];
  if(!page||!next||lock.current)return;
  if(reduced){onChange(next.id,false);return;}
  lock.current=true;progress.setValue(0);setTurn({from:page.id,to:next.id,step});
  Animated.timing(progress,{toValue:1,duration:360,easing:Easing.inOut(Easing.cubic),useNativeDriver:Platform.OS!=='web'}).start(({finished})=>{
   if(finished&&live.current.page?.id===page.id&&live.current.api===api)live.current.onChange(next.id,false);
   lock.current=false;setTurn(null);
  });
 }
 const moveRef=useRef(move);moveRef.current=move;
 const swipe=useMemo(()=>PanResponder.create({
  onMoveShouldSetPanResponderCapture:(_,g)=>Math.abs(g.dx)>14&&Math.abs(g.dx)>Math.abs(g.dy)*1.55,
  onPanResponderGrant:()=>{ignoreTap.current=true;},
  onPanResponderRelease:(_,g)=>{if(Math.abs(g.dx)>=38)moveRef.current(g.dx<0?1:-1);},
 }),[]);
 const ready=!!page;
 useEffect(()=>{
  if(!ready||Platform.OS!=='web')return;
  const frame=requestAnimationFrame(()=>document.getElementById('book-info')?.focus({preventScroll:true}));
  return()=>cancelAnimationFrame(frame);
 },[ready]);
 if(!page)return null;
 const record=page.record,title=record.title||t('제목 없는 여행');
 const uri=urls[page.id],w=Math.min(676,Math.max(0,available*.72)),h=w/(available>=650?1.55:1.2);
 const sheet=turn?.from===page.id?turn:null;
 const flip=()=>{if(!lock.current)onChange(page.id,!back);};
 const label=back?t('사진 앞면 보기'):t('사진 정보 보기');
 return <View testID="open-photo-book" onLayout={e=>setAvailable(e.nativeEvent.layout.width)} style={{alignItems:'center',paddingTop:Math.min(104,height*.103),paddingBottom:36}}
  {...(Platform.OS==='web'?{onKeyDown:(e:any)=>{
   if(e.defaultPrevented)return;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1);}
   if(e.key==='Escape'){e.preventDefault();if(back)onChange(page.id,false);else onExit();}
  }}:{})}>
  {w>0&&<View testID="print-surface" {...swipe.panHandlers} onTouchStart={()=>{ignoreTap.current=false;}}
   {...(Platform.OS==='web'?{onWheel:(e:any)=>{
    if(Math.abs(e.deltaX)<=35||Math.abs(e.deltaX)<=Math.abs(e.deltaY)||Date.now()-lastWheel.current<360)return;
    lastWheel.current=Date.now();move(e.deltaX>0?1:-1);
   }}:{})}
   style={{width:'100%',minHeight:h+32,alignItems:'center',justifyContent:'center',...(Platform.OS==='web'?{touchAction:'pan-y' as const}:{})}}>
   {back&&!sheet?<View role="group" accessibilityLabel={t('사진 정보')} style={{width:'100%',maxWidth:660,padding:24,backgroundColor:c.warm,gap:16,minHeight:h}}>
    <View style={{width:34,height:2,backgroundColor:'#754331'}}/>
    <Text accessibilityRole="header" style={{fontSize:26,fontWeight:'700',fontFamily:bookType}}>{title}</Text>
    {!!record.content&&<Text style={{fontSize:16,lineHeight:25}}>{record.content}</Text>}
    <Text style={{marginTop:12,color:c.muted}}>{t('여행 기간')}</Text><Text>{record.start_date}{record.end_date!==record.start_date?' — '+record.end_date:''}</Text>
    <LocationImprint recordId={record.id} place={record.locations} postcard/>
    <Pressable accessible={false} focusable={false} onPress={()=>{if(!ignoreTap.current)flip();}} style={StyleSheet.absoluteFill}/>
   </View>:<View style={{width:w,height:h,alignItems:'center',justifyContent:'center'}}>
    {(['left','right'] as const).map(side=>{
     return <React.Fragment key={side}>
      {[2,1].map(depth=><View key={depth} style={{position:'absolute',width:w*(1+.10*depth),height:h*(.94-.05*depth),backgroundColor:depth===2?'#EAE6DC':'#F6F3EC',borderColor:'#80776B',borderWidth:1,borderRadius:10,[side]:-w*(.06+.057*depth)}}/>)}
     </React.Fragment>;
    })}
    {[-1,1].map(dir=>{const neighbor=pages[index+dir],url=neighbor&&urls[neighbor.id];return url&&<Image key={dir} accessible={false} resizeMode="cover" source={{uri:url}} style={{position:'absolute',left:w*.09*dir,width:w,height:h*.94,borderWidth:1,borderColor:'#847767',borderRadius:9}}/>;})}
    <View accessibilityRole={uri?'image':undefined} accessibilityLabel={uri?msg`${title} 사진 ${page.index+1}`:undefined} testID={uri?'book-image':undefined} style={{width:w,height:h,flexDirection:'row',shadowColor:'#322719',shadowOpacity:.23,shadowRadius:7,shadowOffset:{width:0,height:5}}}>
     {sheet?(['left','right'] as const).map(side=>{
      const held=side===(sheet.step>0?'left':'right');
      return <Leaf key={side} side={side} uri={urls[held?sheet.from:sheet.to]??undefined} w={w} h={h}/>;
     }):<Leaf uri={uri??undefined} w={w} h={h}/>}
     {sheet&&<View testID="turning-leaf" pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[false,true].map(incoming=>{
       const side:Side=incoming===(sheet.step>0)?'left':'right';
       const right=side==='right',edgeOn=right?'-90deg':'90deg';
       const angles=incoming?[edgeOn,edgeOn,'0deg']:['0deg',edgeOn,edgeOn];
       const rotateY=progress.interpolate({inputRange:[0,.5,1],outputRange:angles});
       return <Animated.View key={side} style={{position:'absolute',left:right?w/2:0,top:0,width:w/2,height:h,transformOrigin:right?'left center':'right center',transform:[{perspective:w*2},{rotateY}]}}>
        <Leaf side={side} uri={urls[incoming?sheet.to:sheet.from]??undefined} w={w} h={h}/>
       </Animated.View>;
      })}
     </View>}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={msg`${title} 사진 ${page.index+1} 정보`} onPressIn={()=>{ignoreTap.current=false;}} onPress={()=>{if(!ignoreTap.current)flip();}} style={StyleSheet.absoluteFill}/>
    {uri===undefined&&<View pointerEvents="none" style={{position:'absolute',width:'72%'}}><PaperSkeleton label={t('사진 불러오는 중')}/></View>}
    {uri===null&&<View style={{position:'absolute',padding:8,backgroundColor:c.paper}}><Text accessibilityRole="alert">{t('사진을 불러오지 못했어요.')}</Text><Pressable accessibilityRole="button" onPress={retry} style={{justifyContent:'center'}}><Text>{t('사진 다시 불러오기')}</Text></Pressable></View>}
   </View>}
  </View>}
  <View style={{marginTop:Math.min(72,height*.065),flexDirection:'row',alignItems:'center',gap:14}}>
   <IconAction icon="back" label={t('이전 사진')} disabled={!index||!!sheet} onPress={()=>move(-1)}/>
   <Text accessibilityLiveRegion="polite" style={{fontFamily:bookType,fontSize:15,color:c.muted}}>{index+1} / {pages.length}</Text>
   <IconAction icon="next" label={t('다음 사진')} disabled={index===pages.length-1||!!sheet} onPress={()=>move(1)}/>
  </View>
  <Pressable nativeID="book-info" accessibilityRole="button" accessibilityLabel={label} accessibilityState={{expanded:back}} onPress={flip} style={{flexDirection:'row',alignItems:'center',gap:8,marginTop:12,paddingHorizontal:12}}>
   <JournalIcon name={back?'album':'map'} size={18}/><Text style={{fontSize:14}}>{back?t('사진 앞면'):t('사진 정보')}</Text>
  </Pressable>
  {back&&<Pressable accessibilityRole="button" onPress={()=>onDetail(record)} style={{justifyContent:'center'}}><Text>{t('상세 보기')}</Text></Pressable>}
 </View>;
}
