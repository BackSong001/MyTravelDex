import React,{useLayoutEffect,useRef,useState} from 'react';
import {Animated,Easing,Platform,Pressable,View,useWindowDimensions} from 'react-native';
import {useReducedMotion} from '../Feedback';
import Text from '../FontText';
import {useThemeColors} from '../ThemeContext';
import {t} from '../translate';
import {BenefitDetails,VenuePhoto,TicketIcon,eventInk,eventLabel,useBenefitImpression} from './BenefitCard';
import type {VenueEvent} from './catalog';

export type EventPage={id:string;back:boolean};
export function FeaturedEvent({events,memory,now,seen,active,visible,failed,onMap}:{
 events:VenueEvent[];memory:React.MutableRefObject<EventPage|null>;now:number;seen:Set<string>;active:boolean;visible:boolean;failed:boolean;onMap:(e:VenueEvent)=>void;
}){
 const c=useThemeColors(),{width,fontScale}=useWindowDimensions(),reduced=useReducedMotion();
 const wide=width>=1000&&fontScale<1.5;
 const [cardWidth,setCardWidth]=useState(Math.min(900,width-36));
 const [page,setPage]=useState(memory.current);
 const index=Math.max(0,events.findIndex(e=>e.id===page?.id)),event=events[index],back=page?.id===event.id&&page.back;
 const ref=useBenefitImpression(event,'feed',seen,active,visible);
 const start=useRef<{x:number;y:number}|null>(null),swiped=useRef(false);
 const flipButton=useRef<React.ElementRef<typeof Pressable>>(null);
 const direction=useRef<number|null>(null);
 const [slide]=useState(()=>new Animated.Value(0)),[opacity]=useState(()=>new Animated.Value(1)),[drag]=useState(()=>new Animated.Value(0));
 useLayoutEffect(()=>{
  const delta=direction.current;direction.current=null;
  drag.setValue(0);
  if(reduced||delta===null)return;
  const value=delta?slide:opacity,end=delta?0:1;
  value.setValue(delta?delta*36:.45);
  const animation=Animated.timing(value,{toValue:end,duration:delta?210:140,easing:Easing.out(Easing.cubic),useNativeDriver:Platform.OS!=='web'});
  animation.start();
  return ()=>{animation.stop();value.setValue(end);};
 },[event.id,back,reduced,drag,slide,opacity]);
 function show(e:VenueEvent,reverse:boolean,delta:number){
  direction.current=delta;
  const next={id:e.id,back:reverse};memory.current=next;setPage(next);
 }
 function step(delta:number){const next=events[index+delta];if(next)show(next,false,delta);}
 function down(x:number,y:number){start.current={x,y};swiped.current=false;}
 function move(x:number,y:number){
  if(reduced||!start.current)return;
  const dx=x-start.current.x,dy=y-start.current.y;
  if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.5){
   swiped.current=true;
   drag.setValue(Math.sign(dx)*Math.min(Math.abs(dx),cardWidth/3));
  }
 }
 function cancel(){if(start.current){start.current=null;swiped.current=true;drag.setValue(0);}}
 function up(x:number,y:number){
  const from=start.current;start.current=null;drag.setValue(0);if(!from)return;
  const dx=x-from.x,dy=y-from.y;
  if(Math.max(Math.abs(dx),Math.abs(dy))>12)swiped.current=true;
  if(Math.abs(dx)>=44&&Math.abs(dx)>1.5*Math.abs(dy))step(dx<0?1:-1);
 }
 const gestures=Platform.OS==='web'?{
  onPointerDown:(e:any)=>down(e.nativeEvent.pageX,e.nativeEvent.pageY),onPointerMove:(e:any)=>move(e.nativeEvent.pageX,e.nativeEvent.pageY),
  onPointerUp:(e:any)=>up(e.nativeEvent.pageX,e.nativeEvent.pageY),onPointerCancel:cancel,onPointerLeave:cancel,
 }:{onTouchStart:(e:any)=>down(e.nativeEvent.pageX,e.nativeEvent.pageY),onTouchMove:(e:any)=>move(e.nativeEvent.pageX,e.nativeEvent.pageY),
    onTouchEnd:(e:any)=>up(e.nativeEvent.pageX,e.nativeEvent.pageY),onTouchCancel:cancel};
 const accent=c.paper==='#FFFFFF'?eventInk:'#FFB5A1';
 const tag=<View style={{flexDirection:'row',alignItems:'center',gap:6}}><TicketIcon size={17} color={accent}/><Text style={{color:accent,fontWeight:'700',fontSize:13,paddingVertical:4}}>{eventLabel(event)}</Text></View>;
 function flip(){
  show(event,!back,0);
  if(Platform.OS==='web')requestAnimationFrame(()=>{(flipButton.current as unknown as HTMLElement|null)?.focus({preventScroll:true});});
 }
 function tapPhoto(){if(!swiped.current)flip();swiped.current=false;}
 const turn=(previous:boolean)=>{
  const disabled=previous?index===0:index===events.length-1;
  return <Pressable accessibilityRole="button" accessibilityLabel={previous?t('이전 명소'):t('다음 명소')} disabled={disabled} accessibilityState={{disabled}} onPress={()=>step(previous?-1:1)} style={{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center',opacity:disabled?.35:1}}>
   <Text style={{color:c.ink,fontSize:25}}>{previous?'‹':'›'}</Text>
  </Pressable>;
 };
 const stacked=width<=340;
 const controls=<View style={{flexDirection:stacked?'column':'row',alignItems:stacked?'flex-start':'center',justifyContent:'space-between',flexWrap:'wrap',rowGap:stacked?8:0,borderTopWidth:1,borderColor:c.line}}>
  <View style={{flexDirection:'row',alignItems:'center'}}>{turn(true)}<Text accessibilityLiveRegion="polite" style={{color:c.muted,fontSize:13}}>{index+1} / {events.length}</Text>{turn(false)}</View>
  <Pressable ref={flipButton} accessibilityRole="button" accessibilityLabel={back?t('사진 앞면 보기'):t('혜택 보기')} onPress={()=>flip()} style={{minHeight:48,paddingHorizontal:6,justifyContent:'center'}}>
   <Text style={{color:c.ink,fontSize:14,fontWeight:'600'}}>{back?'↶  '+t('사진 앞면 보기'):'ⓘ  '+t('혜택 보기')}</Text>
  </Pressable>
 </View>;
 const photoWidth=Math.max(1,(cardWidth-(wide?36:24))*(wide?5/9:1));
 const picture=<View {...gestures} style={[{width:wide?photoWidth:'100%',overflow:'hidden'},Platform.OS==='web'&&{touchAction:'pan-y'} as any]}>
  <Animated.View style={{transform:[{translateX:drag}]}}><Pressable accessibilityRole="button" accessibilityLabel={event.venue.name+' · '+t('혜택 보기')} onPress={tapPhoto}>
   <VenuePhoto key={event.id} event={event} height={photoWidth*(wide?.75:.72)}/>
  </Pressable></Animated.View>
 </View>;
 const caption=<View style={{gap:6,paddingHorizontal:4,paddingTop:wide?14:8,paddingBottom:14}}>
  {tag}<Text accessibilityRole="header" style={{color:c.ink,fontWeight:'700',fontSize:wide?29:24}}>{event.venue.name}</Text>
  <Text style={{color:c.ink,fontSize:16}}>{event.benefit.title}</Text>
  <Text style={{color:c.muted,fontSize:14}}>{event.benefit.kind==='refund'?t('여행 뒤 경비 환급'):event.benefit.summary}</Text>
 </View>;
 return <View ref={ref} collapsable={false} testID="featured-event" onLayout={e=>setCardWidth(e.nativeEvent.layout.width)} {...(Platform.OS==='web'?{onKeyDown:(e:any)=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1);}}} as any:{})}
  style={{alignSelf:'center',width:'100%',maxWidth:900,marginBottom:22,borderWidth:2,borderColor:accent,borderRadius:13,backgroundColor:c.surface,padding:wide?16:10,overflow:'hidden'}}>
  <Animated.View testID="featured-event-surface" style={{gap:wide?18:0,flexDirection:wide?'row':'column',opacity,transform:[{translateX:slide}]}}>
  {back?<>
   {wide?<View style={{width:'25%',justifyContent:'space-between'}}><View style={{gap:10}}><VenuePhoto key={event.id} event={event} height={128}/><Text style={{color:c.ink,fontWeight:'700',fontSize:20}}>{event.venue.name}</Text></View>{controls}</View>:controls}
   <View style={{flex:wide?1:undefined}}><BenefitDetails key={event.id} event={event} placement="feed" now={now} failed={failed} onMap={()=>onMap(event)}/></View>
  </>:<>{picture}<View style={{flex:wide?1:undefined,justifyContent:'space-between'}}>{caption}{controls}</View></>}
  </Animated.View>
 </View>;
}
