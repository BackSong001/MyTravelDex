import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Linking,Platform,View,useWindowDimensions,type TextStyle,type ViewToken} from 'react-native';
import Text from '../FontText';
import Pressable from '../Feedback';
import {useThemeColors} from '../ThemeContext';
import {t} from '../translate';
import {needsConfirmation,statusOf,type Benefit,type Placement} from './catalog';
import {recordBenefit} from './useBenefits';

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

export function BenefitCard({item,placement,now,seen,active=true,nativeVisible=false,group=false}:{
 item:Benefit;placement:Placement;now:number;seen:Set<string>;active?:boolean;nativeVisible?:boolean;group?:boolean;
}){
 const c=useThemeColors(),{width,fontScale}=useWindowDimensions(),feed=placement==='feed',wide=feed&&width>=900&&fontScale<=1.4;
 const ref=useRef<View>(null);
 const [linkFailed,setLinkFailed]=useState(false);
 const end=statusOf(item,now)==='ended';
 useEffect(()=>{
  if(!active||end||seen.has(item.id))return;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const web=Platform.OS==='web';
  const node=web?ref.current as unknown as HTMLElement:null;
  let visible=!web&&nativeVisible;
  function update(){
   if(timer)clearTimeout(timer);
   const foreground=web?!document.hidden&&!node?.closest('[inert],[aria-hidden="true"]'):AppState.currentState==='active';
   if(!visible||!foreground||seen.has(item.id))return;
   timer=setTimeout(()=>{
    if(seen.has(item.id))return;
    seen.add(item.id);void recordBenefit(item.id,placement,'impression');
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
 },[active,end,item.id,placement,nativeVisible,seen]);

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
 const section=<View style={{flex:wide?1:undefined,gap:5,minWidth:0}}>
  <Text style={[words,{fontSize:13,fontWeight:'600',color:c.textSecondary}]}>{(item.sponsor?t('광고'):t('지역 혜택'))+' · '+(item.sponsor??item.issuer)}{feed&&!item.issuer.includes(item.district)?' · '+item.district:''}</Text>
  {item.sponsor&&<Text style={muted}>{t('주관')+' · '+item.issuer}</Text>}
  <Text accessibilityRole="header" style={[words,{fontSize:22,fontWeight:'700',color:c.textPrimary,marginBottom:5}]}>{item.title}</Text>
  <Text style={[bodyRhythm,{fontSize:15,color:c.textPrimary,fontWeight:'600'}]}>{item.summary}</Text>
  <Text style={muted}>{item.conditions}</Text>
  <Text style={[bodyRhythm,{fontSize:14,color:c.textPrimary}]}>{item.eligibility}</Text>
 </View>;
 return <View ref={ref} collapsable={false} testID={'benefit-'+placement+'-'+item.id} style={feed?{width:'100%',maxWidth:900,alignSelf:'center',marginBottom:24,borderWidth:1,borderColor:c.border,borderRadius:9,backgroundColor:c.surface,paddingHorizontal:wide?24:18,paddingVertical:16}:{paddingHorizontal:20,paddingTop:14,paddingBottom:6,backgroundColor:c.sheet}}>
  {group&&<View style={{flexDirection:'row',alignItems:'center',gap:12,marginBottom:14}}><Text style={{color:c.ink,fontWeight:'700'}}>{item.district}</Text><View style={{height:1,flex:1,backgroundColor:c.line}}/></View>}
  <View style={{flexDirection:wide?'row':'column',gap:wide?32:8,alignItems:wide?'center':'stretch'}}>
   {section}
   <View style={{minWidth:wide?240:0,gap:1}}>
    {end&&<Text accessibilityLiveRegion="polite" style={{color:c.textPrimary,fontWeight:'700'}}>{t('신청 마감')}</Text>}
    {item.applyUntil&&<Text style={[muted,{fontWeight:'600'}]}>{t('접수')+'  '+date(item.applyUntil)+t('까지')}</Text>}
    <Text style={muted}>{t('여행')+'  '+date(item.travelFrom)+' – '+date(item.travelUntil,item.travelFrom.slice(0,4)!==item.travelUntil.slice(0,4))}</Text>
    {!end&&needsConfirmation(item,now)&&<Text style={muted}>{t('공식 안내에서 접수 여부 확인')}</Text>}
    {linkFailed&&<Text accessibilityLiveRegion="polite" style={{color:c.error}}>{t('공식 안내를 열지 못했어요.')}</Text>}
    <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',columnGap:12}}>
    {Platform.OS==='web'?<a aria-label={linkLabel} href={item.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
     style={{display:'inline-flex',alignItems:'center',alignSelf:'flex-start',minHeight:48,color:c.focus,fontSize:15,fontWeight:700,textDecoration:'none',gap:6,fontFamily:'inherit'}}
     onAuxClick={e=>{if(e.button===1)void recordBenefit(item.id,placement,'click');}}
     onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey){void recordBenefit(item.id,placement,'click');return;}e.preventDefault();void open();}}>
     {linkText}<span aria-hidden="true">↗</span>
    </a>:<Pressable accessibilityRole="link" accessibilityLabel={linkLabel} onPress={open} style={{alignSelf:'flex-start',justifyContent:'center',minHeight:48}}>
     <Text style={{color:c.focus,fontSize:15,fontWeight:'700'}}>{linkText+'  ↗'}</Text>
    </Pressable>}
    <Text accessibilityLabel={t('공고 확인')+' '+item.checkedAt.slice(0,10)} style={{fontSize:12,color:c.muted}}>{date(item.checkedAt.slice(0,10),false)+' '+t('확인')}</Text>
    </View>
   </View>
  </View>
 </View>;
}
