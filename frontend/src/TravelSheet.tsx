import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {Animated,Easing,Modal,PanResponder,Platform,Pressable as Backdrop,StyleSheet,useWindowDimensions,View} from 'react-native';
import {SafeAreaInsetsContext} from 'react-native-safe-area-context';
import Pressable,{useReducedMotion} from './Feedback';
import Text from './FontText';
import {JournalIcon} from './Journal';
import {useThemeColors} from './ThemeContext';
import {t} from './translate';

type Props={
 title:string;children:React.ReactNode;onClose:()=>void;closeLabel?:string;
 testID?:string;fitContent?:boolean;shade?:number;rail?:boolean;height?:number;maxWidth?:number;leading?:React.ReactNode;backdropID?:string;
};
/** 손잡이만 드래그를 소유한다. 사진 넘김과 내용 스크롤은 각 화면에서 처리한다. */
export default function TravelSheet({title,children,onClose,closeLabel=t('닫기'),rail=false,height,testID,fitContent=false,shade=.16,maxWidth=640,leading,backdropID}:Props){
 const c=useThemeColors(),viewport=useWindowDimensions(),insets=React.useContext(SafeAreaInsetsContext)??{top:0,bottom:0},reduced=useReducedMotion();
 const sheetHeight=Math.min(height??Math.round(viewport.height*.82),viewport.height-insets.top-16);
 const offset=useRef(new Animated.Value(reduced?0:viewport.height)).current;
 const initialWebOffset=useRef(reduced?0:'100%' as const).current;
 const latest=useRef(onClose);latest.current=onClose;
 const heightRef=useRef(sheetHeight),entered=useRef(false);
 const closing=useRef(false),host=useRef<View>(null),panel=useRef<View>(null);
 const [trigger]=React.useState(()=>Platform.OS==='web'&&typeof document!=='undefined'&&document.activeElement instanceof HTMLElement?document.activeElement:null);
 const webAnimation=useRef<Animation|null>(null);
 const currentY=useRef(reduced?0:viewport.height);
 const moveTo=useCallback((y:number)=>{
  currentY.current=y;
  if(Platform.OS!=='web'){offset.setValue(y);return;}
  webAnimation.current?.cancel();webAnimation.current=null;
  const node=panel.current as unknown as HTMLElement|null;
  if(node)node.style.transform='translateY('+y+'px)';
 },[offset]);
 const slide=useCallback((exit:boolean,done?:()=>void)=>{
  const y=exit?heightRef.current:0,duration=exit?170:240;
  if(reduced){moveTo(y);done?.();return;}
  if(Platform.OS==='web'){
   const node=panel.current as unknown as HTMLElement|null;
   if(!node){done?.();return;}
   const fromY=currentY.current;
   moveTo(y);
   if(!node.animate||fromY===y){done?.();return;}
   // 웹 브라우저가 시트 변환을 소유해 내용이 갱신되어도 마지막 위치에 도착한다.
   const animation=node.animate([{transform:'translateY('+fromY+'px)'},{transform:'translateY('+y+'px)'}],{duration,easing:exit?'cubic-bezier(.55,.085,.68,.53)':'cubic-bezier(.33,1,.68,1)'});
   webAnimation.current=animation;
   animation.onfinish=()=>{webAnimation.current=null;done?.();};
  }else{
   Animated.timing(offset,{toValue:y,duration,easing:exit?Easing.in(Easing.quad):Easing.out(Easing.cubic),useNativeDriver:true}).start(({finished})=>{if(finished)done?.();});
  }
 },[moveTo,offset,reduced]);
 const enter=useCallback(()=>{if(!closing.current)slide(false);},[slide]);
 useEffect(()=>()=>{offset.stopAnimation();webAnimation.current?.cancel();},[offset]);
 useEffect(()=>{if(reduced&&entered.current){moveTo(0);if(closing.current)latest.current();}},[reduced,moveTo]);
 const dismiss=useCallback(()=>{
  if(closing.current)return;
  closing.current=true;
  if(reduced||!entered.current){latest.current();return;}
  slide(true,()=>latest.current());
 },[slide,reduced]);
 useEffect(()=>{
  if(Platform.OS!=='web')return;
  const own=(host.current as unknown as HTMLElement|null)?.closest('[aria-modal="true"]');
  if(!own)return;
  // RN Web은 초점을 가두지만 배경 화면과 아래 창의 버튼은 읽기 트리에 남는다.
  const covered:HTMLElement[]=[];
  for(const layer of Array.from(document.querySelectorAll<HTMLElement>('#root,[aria-modal="true"]'))){
   if(layer===own)break;
   if(layer.inert||layer.getAttribute('aria-hidden')==='true'||layer.contains(own))continue;
   covered.push(layer);layer.inert=true;layer.setAttribute('aria-hidden','true');
  }
  return ()=>{
   for(const layer of covered){layer.inert=false;layer.removeAttribute('aria-hidden');}
   if(trigger&&trigger!==document.body)requestAnimationFrame(()=>{
    if(document.activeElement!==document.body)return;
    const target=trigger.isConnected?trigger:trigger.id?document.getElementById(trigger.id):null;
    if(target&&!target.closest('[inert]'))target.focus({preventScroll:true});
   });
  };
 },[trigger]);
 // RN Web의 Modal이 활성 창을 등록하는 첫 프레임에도 가장 위의 시트가 Esc를 받는다.
 useLayoutEffect(()=>{
  if(Platform.OS!=='web')return;
  const escape=(event:KeyboardEvent)=>{
   if(event.key!=='Escape'||event.isComposing)return;
   const layers=document.querySelectorAll<HTMLElement>('[aria-modal="true"]'),top=layers[layers.length-1];
   const node=host.current as unknown as HTMLElement|null;
   if(!top||!node||!(node.contains(top)||top.contains(node)))return;
   event.preventDefault();event.stopImmediatePropagation();dismiss();
  };
  window.addEventListener('keyup',escape,true);
  return ()=>window.removeEventListener('keyup',escape,true);
 },[dismiss]);
 const pan=useMemo(()=>PanResponder.create({
  onStartShouldSetPanResponder:()=>true,
  onPanResponderMove:(_,g)=>{if(!reduced&&!closing.current)moveTo(Math.max(0,g.dy));},
  onPanResponderRelease:(_,g)=>{if(g.dy>48||g.dy>15&&g.vy>.7)dismiss();else enter();},
  onPanResponderTerminate:enter,
 }),[reduced,moveTo,dismiss,enter]);
 return <Modal transparent visible animationType="none" onRequestClose={dismiss}>
  <View ref={host} testID={testID} style={{flex:1,justifyContent:'flex-end'}}>
   <Backdrop testID={backdropID} accessible={false} importantForAccessibility="no" focusable={false} onPress={dismiss} style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(20,25,30,'+shade+')'}]}/>
   <Animated.View ref={panel} testID="travel-sheet" onLayout={event=>{
    const actual=event.nativeEvent.layout.height;if(!actual)return;
    heightRef.current=actual;
    if(!entered.current&&!closing.current){entered.current=true;moveTo(reduced?0:actual);enter();}
   }} accessibilityViewIsModal accessibilityLabel={title} style={{alignSelf:'center',width:'100%',maxWidth,height:fitContent?undefined:sheetHeight,minHeight:fitContent?sheetHeight:0,maxHeight:viewport.height-insets.top-16,overflow:'hidden',backgroundColor:c.sheet,borderTopLeftRadius:20,borderTopRightRadius:20,paddingBottom:insets.bottom,transform:Platform.OS==='web'?[{translateY:initialWebOffset}]:[{translateY:offset}]}}>
    <View {...pan.panHandlers} testID="sheet-grip" style={{height:22,alignItems:'center',justifyContent:'center',...(Platform.OS==='web'?{touchAction:'none',cursor:'grab'} as any:{})}}>
     <View pointerEvents="none" style={{width:36,height:4,borderRadius:2,backgroundColor:c.line}}/>
    </View>
    <View style={{flexDirection:'row',alignItems:'center',gap:4,paddingLeft:leading?4:18,paddingRight:6,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:c.line}}>
     {leading}<Text accessibilityRole="header" style={{flex:1,minWidth:0,color:c.ink,fontWeight:'700',fontSize:18,lineHeight:25}}>{title}</Text>
     <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={dismiss} style={{alignItems:'center',justifyContent:'center'}}><JournalIcon name="close" size={21}/></Pressable>
    </View>
    {children}
   </Animated.View>
  </View>
 </Modal>;
}
