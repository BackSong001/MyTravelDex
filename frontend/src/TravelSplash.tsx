import {t} from './translate';
import {useThemeColors} from './ThemeContext';
import React,{createContext,useContext,useCallback,useEffect,useRef,useState} from 'react';
import {Animated,Easing,Image,Platform,StyleSheet,View} from 'react-native';
import Text from './FontText';
import {useReducedMotion} from './Feedback';

export function TravelSplash({label,fade}:{label:string;fade?:Animated.Value}){
 const reduced=useReducedMotion();
 const colors=useThemeColors();
 const progress=useRef(new Animated.Value(reduced?1:0)).current;
 useEffect(()=>{
  if(reduced){progress.setValue(1);return;}
  let motion:Animated.CompositeAnimation|undefined;
  const frame=requestAnimationFrame(()=>{
   motion=Animated.timing(progress,{toValue:1,duration:220,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false});
   motion.start();
  });
  return ()=>{cancelAnimationFrame(frame);motion?.stop();};
 },[reduced,progress]);
 return <Animated.View accessible={!fade} accessibilityRole="progressbar" accessibilityLabel={label} style={[styles.cover,{backgroundColor:colors.paper},fade?{opacity:fade}:undefined]}>
  <Animated.View style={{
   opacity:progress.interpolate({inputRange:[0,1],outputRange:[0.72,1]}),
   transform:[{scale:progress.interpolate({inputRange:[0,1],outputRange:[0.95,1]})}],
  }}>
   <Image accessible={false} source={Platform.OS==='web'?{uri:'/travel-splash.png'}:require('../public/travel-splash.png')} resizeMode="contain" style={styles.logo}/>
  </Animated.View>
  <Text style={[styles.brand,{color:colors.ink}]}>{t("여행가봥")}</Text>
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
  const exit=Animated.timing(fade,{toValue:0,duration:160,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false});
  exit.start(({finished})=>{if(finished)setMounted(false);});
  return ()=>exit.stop();
 },[covered,reduced,fade]);
 return <View style={{flex:1}}>
  <View style={{flex:1}} {...(Platform.OS==='web'?{inert:covered}:{})}
   pointerEvents={covered?'none':'auto'} accessibilityElementsHidden={covered}
   importantForAccessibility={covered?'no-hide-descendants':'auto'}>{children(onReady)}</View>
  {mounted&&<View pointerEvents={covered?'auto':'none'} style={StyleSheet.absoluteFill}><TravelSplash label={label} fade={covered?undefined:fade}/></View>}
 </View>;
}

const styles=StyleSheet.create({
 cover:{...StyleSheet.absoluteFillObject,zIndex:3,alignItems:'center',justifyContent:'center'},
 logo:{width:150,height:150},
 brand:{fontSize:26,fontWeight:'700',marginTop:6},
});
