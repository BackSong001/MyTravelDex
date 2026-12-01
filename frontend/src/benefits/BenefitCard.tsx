import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Image,Linking,Platform,View,useWindowDimensions,type TextStyle,type ViewToken} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import Text from '../FontText';
import Pressable from '../Feedback';
import {useThemeColors} from '../ThemeContext';
import {t} from '../translate';
import {needsConfirmation,statusOf,type VenueEvent,type Placement} from './catalog';
import {benefitUrl,recordBenefit} from './useBenefits';

const viewabilityConfig={itemVisiblePercentThreshold:50};
const words=Platform.OS==='web'?{wordBreak:'keep-all',overflowWrap:'anywhere'} as TextStyle:undefined;
// 브라우저의 최소 글꼴 크기를 키워도 줄 간격이 함께 늘어난다.
const bodyRhythm=(Platform.OS==='web'?{...words,lineHeight:'1.5'}:{lineHeight:21}) as TextStyle;
export function useBenefitVisibility(){
 const [visible,setVisible]=useState<string[]>([]);
 const changed=useCallback(({viewableItems}:{viewableItems:ViewToken[]})=>{
  const next=viewableItems.map(v=>v.key).filter(k=>k.startsWith('benefit:'));
  setVisible(old=>old.length===next.length&&old.every((v,i)=>v===next[i])?old:next);
 },[]);
 return {visible,props:Platform.OS==='web'?{}:{viewabilityConfig,onViewableItemsChanged:changed}};
}

export function useBenefitImpression(item:VenueEvent,placement:Placement,seen:Set<string>,active:boolean,nativeVisible:boolean){
 const ref=useRef<View>(null);
 const id=item.benefit.id;
 useEffect(()=>{
  if(!active||seen.has(id))return;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const web=Platform.OS==='web';
  const node=web?ref.current as unknown as HTMLElement:null;
  let visible=!web&&nativeVisible;
  function update(){
   if(timer)clearTimeout(timer);
   const foreground=web?!document.hidden&&!node?.closest('[inert],[aria-hidden="true"]'):AppState.currentState==='active';
   if(!visible||!foreground||seen.has(id))return;
   timer=setTimeout(()=>{
    if(seen.has(id))return;
    seen.add(id);void recordBenefit(id,placement,'impression');
   },1000);
  }
  const observer=node&&typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{
   for(const e of entries){const next=e.isIntersecting&&e.intersectionRatio>=.5;if(next!==visible){visible=next;update();}}
  },{threshold:[0,.5]}):null;
  if(node&&observer)observer.observe(node);
  const mutations=node&&typeof MutationObserver!=='undefined'?new MutationObserver(update):null;
  if(mutations)for(let p=node;p;p=p.parentElement)mutations.observe(p,{attributes:true,attributeFilter:['aria-hidden','inert']});
  const sub=web?null:AppState.addEventListener('change',update);
  if(web)document.addEventListener('visibilitychange',update);
  update();
  return()=>{clearTimeout(timer);observer?.disconnect();mutations?.disconnect();sub?.remove();if(web)document.removeEventListener('visibilitychange',update);};
 },[active,id,placement,nativeVisible,seen]);

 return ref;
}

export const eventInk='#963D2D',eventLine='#963D2D';
export const ticketPath='M-12 -7 Q-12 -9 -10 -9 H10 Q12 -9 12 -7 V-3 A3 3 0 0 0 12 3 V7 Q12 9 10 9 H-10 Q-12 9 -12 7 V3 A3 3 0 0 0 -12 -3 Z';
export function TicketIcon({color,size=22}:{color:string;size?:number}){
 return <Svg width={size} height={size} viewBox="-15 -15 30 30" accessible={false}><Path d={ticketPath} fill="none" stroke={color} strokeWidth={2}/><Path d="M4 -8V8" stroke={color} strokeDasharray="2 2" strokeWidth={1.5}/></Svg>;
}
export const eventLabel=(event:VenueEvent)=>event.benefit.sponsor?t('광고')+' · '+event.benefit.sponsor:t('이벤트 · 지역 홍보');
export function VenuePhoto({event,height}:{event:VenueEvent;height:number}){
 const c=useThemeColors(),[failed,setFailed]=useState(false);
 const uri=benefitUrl(event.venue.photo);
 return <View style={{height,width:'100%',backgroundColor:c.warm,justifyContent:'center',alignItems:'center'}}>
  {failed?<Pressable accessibilityRole="button" onPress={e=>{e.stopPropagation();setFailed(false);}}><Text style={{color:c.focus}}>{t('사진 다시 불러오기')}</Text></Pressable>:
   Platform.OS==='web'?<img src={uri} alt={event.venue.name} draggable={false} onError={()=>setFailed(true)} style={{width:'100%',height:'100%',display:'block',objectFit:'contain'}}/>:
   <Image source={{uri}} accessibilityLabel={event.venue.name} resizeMode="contain" onError={()=>setFailed(true)} style={{width:'100%',height:'100%'}}/>}
 </View>;
}
export function BenefitDetails({event,placement,now,failed=false,onMap}:{event:VenueEvent;placement:Placement;now:number;failed?:boolean;onMap?:()=>void}){
 const {benefit:item,venue}=event,c=useThemeColors(),{width}=useWindowDimensions();
 const [linkFailed,setLinkFailed]=useState(false);
 const end=statusOf(item,now)==='ended';
 async function open(){
  let tab:Window|null=null;
  try{
   if(Platform.OS==='web'){
    tab=window.open('about:blank','_blank');
    if(!tab)throw Error('Window unavailable');
    tab.opener=null;
    const meta=tab.document.createElement('meta');meta.name='referrer';meta.content='no-referrer';tab.document.head.appendChild(meta);
    tab.location.replace(item.url);
   }else await Linking.openURL(item.url);
   setLinkFailed(false);void recordBenefit(item.id,placement,'click');
  }catch{tab?.close();setLinkFailed(true);}
 }
 const linkText=linkFailed?t('다시 시도'):t('공식 안내 보기');
 const linkLabel=linkText+' · '+item.title;
 const date=(s:string,year=true)=>{
  const [day,time]=s.split('T'),[y,m,d]=day.split('-');
  return (year?y+'. ':'')+Number(m)+'. '+Number(d)+'.'+(time?' '+time:'');
 };
 const muted={...bodyRhythm,fontSize:14,color:c.textSecondary};
 const fact=(label:string,value:string)=><View style={{flexDirection:width<=340?'column':'row',gap:width<=340?0:10,alignItems:'flex-start'}}>
  <Text style={[muted,{fontSize:13,minWidth:62}]}>{label}</Text><Text style={[bodyRhythm,{fontSize:14,color:c.ink,flexShrink:1}]}>{value}</Text>
 </View>;
 const accent=c.paper==='#FFFFFF'?eventInk:'#FFB5A1';
 return <View style={{gap:7,padding:placement==='map'?18:6}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:6}}><TicketIcon size={17} color={accent}/><Text style={[bodyRhythm,{fontSize:13,fontWeight:'700',color:accent}]}>{eventLabel(event)}</Text></View>
  <Text accessibilityRole="header" style={[bodyRhythm,{fontSize:22,fontWeight:'700',color:c.ink}]}>{item.title}</Text>
  <Text style={muted}>{t('주관')+' · '+item.issuer+'　·　'+venue.name}</Text>
  <Text style={muted}>{venue.address}</Text>
  <View style={{height:1,backgroundColor:c.border,marginVertical:3}}/>
  <Text style={[bodyRhythm,{fontSize:17,fontWeight:'700',color:c.ink}]}>{item.summary}</Text>
  {fact(t('참여 조건'),item.conditions)}{fact(t('신청 대상'),item.eligibility)}
  {end&&<Text accessibilityLiveRegion="polite" style={{color:c.ink}}>{t('신청 마감')}</Text>}
  {item.applyUntil&&fact(t('신청 기한'),date(item.applyUntil)+t('까지'))}
  {fact(t('여행 기간'),date(item.travelFrom)+' – '+date(item.travelUntil,item.travelFrom.slice(0,4)!==item.travelUntil.slice(0,4)))}
  {!end&&(failed||needsConfirmation(item,now))&&<Text style={muted}>{t('공식 안내에서 접수 여부 확인')}</Text>}
  {linkFailed&&<Text accessibilityLiveRegion="polite" style={{color:c.error}}>{t('공식 안내를 열지 못했어요.')}</Text>}
  <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:16}}>
   {Platform.OS==='web'?<a aria-label={linkLabel} href={item.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
    style={{display:'inline-flex',alignItems:'center',minHeight:48,backgroundColor:c.ink,color:c.paper,borderRadius:8,padding:'0 14px',fontSize:15,fontWeight:700,textDecoration:'none',fontFamily:'inherit'}}
    onAuxClick={e=>{if(e.button===1)void recordBenefit(item.id,placement,'click');}}
    onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey){void recordBenefit(item.id,placement,'click');return;}e.preventDefault();void open();}}>{linkText} ↗</a>:
    <Pressable accessibilityRole="link" accessibilityLabel={linkLabel} onPress={open} style={{paddingHorizontal:14,borderRadius:8,backgroundColor:c.ink,justifyContent:'center'}}><Text style={{color:c.paper,fontWeight:'700'}}>{linkText+' ↗'}</Text></Pressable>}
   {onMap&&<Pressable accessibilityRole="button" onPress={onMap} style={{borderWidth:1,borderRadius:8,borderColor:c.border,paddingHorizontal:12,justifyContent:'center'}}><Text style={{color:c.ink,fontWeight:'700'}}>{t('지도에서 보기')}</Text></Pressable>}
  </View>
  <Text style={[muted,{fontSize:12}]}>{date(item.checkedAt.slice(0,10))+' '+t('공고 확인')}</Text>
  {Platform.OS==='web'?<a href={venue.source} target="_blank" rel="noopener noreferrer" style={{color:c.muted,fontSize:12,lineHeight:1.5}}>{t('사진 · 한국관광공사')+' · '+t('공공누리')+' '+venue.license.slice(-1)+t('유형')}</a>:
   <Text accessibilityRole="link" onPress={()=>{void Linking.openURL(venue.source).catch(()=>{});}} style={muted}>{t('사진 · 한국관광공사')+' · '+t('공공누리')+' '+venue.license.slice(-1)+t('유형')}</Text>}
 </View>;
}
