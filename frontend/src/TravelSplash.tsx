import {t} from './translate';
import {useThemeColors} from './ThemeContext';
import React,{createContext,useContext,useCallback,useEffect,useRef,useState} from 'react';
import {Animated,Easing,Image,Platform,StyleSheet,View} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import Text from './FontText';
import {useReducedMotion} from './Feedback';

const web=Platform.OS==='web';

let splashCssInjected=false;
function ensureSplashKeyframes(){
 if(!web||splashCssInjected||typeof document==='undefined')return;
 splashCssInjected=true;
 const style=document.createElement('style');
 style.id='mtd-splash-css';
 style.textContent=`
  @keyframes mtd-splash-drop {
   0% { transform: translateY(-20px) scale(0.78) rotate(-5deg); opacity: 0; }
   68% { transform: translateY(3px) scale(1.04) rotate(1.5deg); opacity: 1; }
   100% { transform: translateY(0px) scale(1) rotate(0deg); opacity: 1; }
  }
  @keyframes mtd-splash-bob {
   0%, 100% { transform: translateY(0px) rotate(0deg); }
   50% { transform: translateY(-10px) rotate(2.6deg); }
  }
  @keyframes mtd-splash-shadow {
   0%, 100% { transform: scaleX(1); opacity: 0.22; }
   50% { transform: scaleX(0.74); opacity: 0.1; }
  }
  @keyframes mtd-splash-sparkle {
   0%, 100% { transform: scale(0.45) rotate(0deg); opacity: 0.18; }
   50% { transform: scale(1.18) rotate(26deg); opacity: 0.95; }
  }
  @keyframes mtd-splash-brand {
   0% { transform: translateY(10px); opacity: 0; }
   100% { transform: translateY(0px); opacity: 1; }
  }
  @keyframes mtd-splash-dot {
   0%, 80%, 100% { transform: translateY(0px) scale(0.85); opacity: 0.38; }
   40% { transform: translateY(-5px) scale(1.18); opacity: 1; }
  }
 `;
 document.head.appendChild(style);
}

const SPARKLES=[
 {id:'a',top:12,left:14,size:15,color:'#8B5CF6',delay:0},
 {id:'b',top:4,right:18,size:12,color:'#F43F5E',delay:420},
 {id:'c',bottom:28,right:10,size:13,color:'#F59E0B',delay:840},
] as const;

function SparkleStar({size,color}:{size:number;color:string}){
 return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
  <Path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6Z" fill={color}/>
 </Svg>;
}

let splashDropPlayed=false;

export function TravelSplash({label,fade,skipEntrance}:{label:string;fade?:Animated.Value;skipEntrance?:boolean}){
 const reduced=useReducedMotion();
 const colors=useThemeColors();
 const alreadyEntered=useRef(Boolean(skipEntrance||splashDropPlayed||(web&&typeof window!=='undefined'&&Boolean((window as unknown as {__mtdBootAt?:number}).__mtdBootAt)))).current;
 const entrance=useRef(new Animated.Value(reduced||alreadyEntered?1:0)).current;
 const bob=useRef(new Animated.Value(0)).current;
 const sparkle=useRef(new Animated.Value(0)).current;

 useEffect(()=>{
  ensureSplashKeyframes();
  splashDropPlayed=true;
  if(reduced){
   entrance.setValue(1);
   bob.setValue(0);
   sparkle.setValue(0);
   return;
  }
  if(web)return;
  // 네이티브(Android/iOS): UI 스레드(useNativeDriver: true)에서 스프링 착지 + 부유 루프 실행
  const enterAnim=alreadyEntered?null:Animated.spring(entrance,{toValue:1,speed:14,bounciness:9,useNativeDriver:true,isInteraction:false});
  const bobAnim=Animated.loop(Animated.sequence([
   Animated.timing(bob,{toValue:1,duration:800,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}),
   Animated.timing(bob,{toValue:0,duration:800,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}),
  ]));
  const sparkleAnim=Animated.loop(Animated.sequence([
   Animated.timing(sparkle,{toValue:1,duration:750,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}),
   Animated.timing(sparkle,{toValue:0,duration:750,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}),
  ]));
  enterAnim?.start();
  bobAnim.start();
  sparkleAnim.start();
  return ()=>{enterAnim?.stop();bobAnim.stop();sparkleAnim.stop();};
 },[reduced,alreadyEntered,entrance,bob,sparkle]);

 const exitLift=fade?{
  opacity:fade,
  transform:[{scale:fade.interpolate({inputRange:[0,1],outputRange:[1.05,1]})}],
 }:undefined;

 const webDrop=!reduced&&web&&!alreadyEntered?({
  animationName:'mtd-splash-drop',
  animationDuration:'440ms',
  animationTimingFunction:'cubic-bezier(0.22,1,0.36,1)',
  animationFillMode:'both',
 } as any):undefined;
 const webBob=!reduced&&web?({
  animationName:'mtd-splash-bob',
  animationDuration:'1600ms',
  animationDelay:alreadyEntered?'0ms':'440ms',
  animationTimingFunction:'ease-in-out',
  animationIterationCount:'infinite',
 } as any):undefined;
 const webShadow=!reduced&&web?({
  animationName:'mtd-splash-shadow',
  animationDuration:'1600ms',
  animationDelay:alreadyEntered?'0ms':'440ms',
  animationTimingFunction:'ease-in-out',
  animationIterationCount:'infinite',
 } as any):undefined;
 const webBrand=!reduced&&web&&!alreadyEntered?({
  animationName:'mtd-splash-brand',
  animationDuration:'380ms',
  animationDelay:'140ms',
  animationTimingFunction:'cubic-bezier(0.22,1,0.36,1)',
  animationFillMode:'both',
 } as any):undefined;

 const nativeLogoStyle=!web&&!reduced?{
  opacity:entrance,
  transform:[
   {translateY:Animated.add(entrance.interpolate({inputRange:[0,1],outputRange:[-18,0]}),bob.interpolate({inputRange:[0,1],outputRange:[0,-9]}))},
   {scale:entrance.interpolate({inputRange:[0,1],outputRange:[0.82,1]})},
   {rotate:bob.interpolate({inputRange:[0,1],outputRange:['0deg','2.4deg']})},
  ],
 }:undefined;
 const nativeShadowStyle=!web&&!reduced?{
  opacity:bob.interpolate({inputRange:[0,1],outputRange:[0.22,0.11]}),
  transform:[{scaleX:bob.interpolate({inputRange:[0,1],outputRange:[1,0.76]})}],
 }:undefined;
 const nativeBrandStyle=!web&&!reduced?{
  opacity:entrance,
  transform:[{translateY:entrance.interpolate({inputRange:[0,1],outputRange:[10,0]})}],
 }:undefined;

 return <Animated.View testID="travel-splash" accessible={!fade} accessibilityRole="progressbar" accessibilityLabel={label}
  style={[styles.cover,{backgroundColor:colors.paper},exitLift]}>
  <View style={styles.stage}>
   {!reduced&&SPARKLES.map((sp,idx)=><Animated.View key={sp.id} pointerEvents="none" style={[
    styles.sparkle,
    {top:'top' in sp?sp.top:undefined,bottom:'bottom' in sp?sp.bottom:undefined,left:'left' in sp?sp.left:undefined,right:'right' in sp?sp.right:undefined},
    web?({
     animationName:'mtd-splash-sparkle',
     animationDuration:'1450ms',
     animationDelay:`${sp.delay}ms`,
     animationTimingFunction:'ease-in-out',
     animationIterationCount:'infinite',
    } as any):{
     opacity:sparkle.interpolate({inputRange:[0,1],outputRange:idx%2?[0.9,0.2]:[0.2,0.95]}),
     transform:[{scale:sparkle.interpolate({inputRange:[0,1],outputRange:idx%2?[1.1,0.55]:[0.55,1.15]})}],
    },
   ]}>
    <SparkleStar size={sp.size} color={sp.color}/>
   </Animated.View>)}

   <Animated.View style={[webDrop,nativeLogoStyle]}>
    <View style={webBob}>
     <Image accessible={false} source={web?{uri:'/travel-splash.png'}:require('../public/travel-splash.png')} resizeMode="contain" style={styles.logo}/>
    </View>
   </Animated.View>

   <Animated.View pointerEvents="none" style={[styles.shadow,web?({backgroundColor:'transparent',backgroundImage:'radial-gradient(ellipse at center, rgba(109,40,217,0.34) 0%, rgba(109,40,217,0) 72%)'} as any):undefined,webShadow,nativeShadowStyle]}/>
  </View>

  <Animated.View style={[styles.brandBlock,webBrand,nativeBrandStyle]}>
   <Text style={[styles.brand,{color:colors.ink}]}>{t('여행가봥')}</Text>
   {!reduced&&<View style={styles.dots} accessible={false}>
    {[0,1,2].map(i=><View key={i} style={[
     styles.dot,
     {backgroundColor:i===1?'#F43F5E':'#8B5CF6'},
     web?({
      animationName:'mtd-splash-dot',
      animationDuration:'1100ms',
      animationDelay:`${i*140}ms`,
      animationTimingFunction:'ease-in-out',
      animationIterationCount:'infinite',
     } as any):undefined,
    ]}/>)}
   </View>}
  </Animated.View>
 </Animated.View>;
}

export const AppReady=createContext(false);

export function AlbumOpening({seen,leftInset}:{seen:React.MutableRefObject<boolean>;leftInset:number}){
 const ready=useContext(AppReady),reduced=useReducedMotion(),c=useThemeColors();
 const progress=useRef(new Animated.Value(0)).current;
 const [finished,finish]=useState(()=>seen.current);
 useEffect(()=>{
  if(!ready||finished)return;
  seen.current=true;
  if(reduced){finish(true);return;}
  const motion=Animated.timing(progress,{toValue:1,duration:280,easing:Easing.linear,useNativeDriver:true,isInteraction:false});
  motion.start(({finished:done})=>{if(done)finish(true);});
  return ()=>motion.stop();
 },[seen,ready,finished,reduced,progress]);
 if(!ready||finished||reduced)return null;
 return <View testID="album-opening" pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
  style={[StyleSheet.absoluteFill,{left:leftInset,zIndex:3,flexDirection:'row',overflow:'hidden'}]}>
  {[true,false].map(left=><Animated.View key={String(left)} style={{
   width:left?'48%':'52%',backgroundColor:c.paper,
   borderRightWidth:left?StyleSheet.hairlineWidth:0,borderColor:c.line,
   transformOrigin:left?'right center':'left center',
   transform:[{scaleX:progress.interpolate({inputRange:[0,180/280,1],outputRange:[1,left ? 0.23 : 0.33,0]})}],
   opacity:progress.interpolate({inputRange:[0,180/280,1],outputRange:[1,1,0]})
  }}/>)}
 </View>;
}

export function useSplashMinimumElapsed(){
 const [elapsed,setElapsed]=useState(false);
 useEffect(()=>{
  const timer=setTimeout(()=>setElapsed(true),1200);
  return ()=>clearTimeout(timer);
 },[]);
 return elapsed;
}

export function ScreenEntrance({label,children,onShown,waitForMinimum=true,skip=false}:{label:string;onShown?:()=>void;waitForMinimum?:boolean;skip?:boolean;children:(onReady:()=>void)=>React.ReactNode}){
 const elapsed=useSplashMinimumElapsed();
 const reduced=useReducedMotion();
 const [ready,setReady]=useState(skip);
 const onReady=useCallback(()=>setReady(true),[]);
 const covered=!skip&&(!ready||(waitForMinimum&&!elapsed));
 const fade=useRef(new Animated.Value(covered?1:0)).current;
 const [mounted,setMounted]=useState(covered);
 useEffect(()=>{
  if(covered){fade.setValue(1);setMounted(true);return;}
  onShown?.();
  if(!mounted||reduced){setMounted(false);return;}
  const exit=Animated.timing(fade,{toValue:0,duration:180,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false});
  exit.start(({finished})=>{if(finished)setMounted(false);});
  return ()=>exit.stop();
 },[covered,reduced,fade]);
 return <View style={{flex:1}}>
  <View style={{flex:1}} {...(web?{inert:covered}:{})}
   pointerEvents={covered?'none':'auto'} accessibilityElementsHidden={covered}
   importantForAccessibility={covered?'no-hide-descendants':'auto'}>{children(onReady)}</View>
  {mounted&&<View pointerEvents={covered?'auto':'none'} style={StyleSheet.absoluteFill}><TravelSplash label={label} fade={covered?undefined:fade}/></View>}
 </View>;
}

export function PhotoSplashGate({
 ready,skip=false,label,maxWaitMs=6000,onShown,children,
}:{
 ready:boolean;skip?:boolean;label:string;maxWaitMs?:number;onShown?:()=>void;children:React.ReactNode;
}){
 const reduced=useReducedMotion();
 const [timedOut,setTimedOut]=useState(false);
 useEffect(()=>{
  if(skip||ready||timedOut)return;
  const timer=setTimeout(()=>setTimedOut(true),maxWaitMs);
  return ()=>clearTimeout(timer);
 },[skip,ready,timedOut,maxWaitMs]);
 const covered=!skip&&!ready&&!timedOut;
 const fade=useRef(new Animated.Value(covered?1:0)).current;
 const [mounted,setMounted]=useState(covered);
 useEffect(()=>{
  if(covered){fade.setValue(1);setMounted(true);return;}
  onShown?.();
  if(!mounted||reduced){setMounted(false);return;}
  const exit=Animated.timing(fade,{toValue:0,duration:180,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false});
  exit.start(({finished})=>{if(finished)setMounted(false);});
  return ()=>exit.stop();
 },[covered,reduced,fade]);
 return <View style={{flex:1}}>
  <View style={{flex:1}} {...(web?{inert:covered}:{})}
   pointerEvents={covered?'none':'auto'} accessibilityElementsHidden={covered}
   importantForAccessibility={covered?'no-hide-descendants':'auto'}>{children}</View>
  {mounted&&<View pointerEvents={covered?'auto':'none'} style={StyleSheet.absoluteFill}><TravelSplash label={label} fade={covered?undefined:fade} skipEntrance/></View>}
 </View>;
}

const styles=StyleSheet.create({
 cover:{...StyleSheet.absoluteFillObject,zIndex:3,alignItems:'center',justifyContent:'center'},
 stage:{width:190,height:178,alignItems:'center',justifyContent:'center',position:'relative'},
 sparkle:{position:'absolute'},
 logo:{width:146,height:146},
 shadow:{width:92,height:12,borderRadius:46,backgroundColor:'rgba(109,40,217,0.16)',marginTop:-8},
 brandBlock:{alignItems:'center',marginTop:6,gap:10},
 brand:{fontSize:26,fontWeight:'700',letterSpacing:-0.4},
 dots:{flexDirection:'row',alignItems:'center',gap:7,height:12},
 dot:{width:7,height:7,borderRadius:3.5},
});
