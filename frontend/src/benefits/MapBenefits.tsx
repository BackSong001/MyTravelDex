import React,{memo,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {FlatList,Platform,ScrollView,View,useWindowDimensions} from 'react-native';
import {G,Image as SvgImage,Path,Rect,Text as SvgText} from 'react-native-svg';
import type {GeoProjection} from 'd3-geo';
import {districts,projectedBounds,regionPath} from '../regions';
import {clusterPhotos} from '../photoMap';
import {setPreference,usePreferences} from '../preferences';
import {useThemeColors} from '../ThemeContext';
import {t} from '../translate';
import TravelSheet from '../TravelSheet';
import Pressable from '../Feedback';
import Text from '../FontText';
import {BenefitDetails,VenuePhoto,TicketIcon,eventInk,eventLabel,eventLine,useBenefitImpression,useBenefitVisibility} from './BenefitCard';
import {openVenues,type VenueEvent} from './catalog';
import {benefitUrl,useBenefits} from './useBenefits';

const web=Platform.OS==='web';
const Pin=(web?'g':G) as typeof G;
const empty:VenueEvent[]=[];
type Selection={ids:string[];trigger:string};
export function useEventMap(enabled:boolean,requestedId:string|undefined,base:GeoProjection,settledScale:number){
 const {mapEvents}=usePreferences(),on=mapEvents==='on';
 const [selection,select]=useState<Selection|null>(null);
 const direct=selection?.ids.includes(requestedId??'')?requestedId:undefined;
 const catalog=useBenefits(enabled&&(on||!!direct));
 const seen=useRef(new Set<string>()).current;
 useEffect(()=>{
  if(enabled&&requestedId){seen.clear();select({ids:[requestedId],trigger:'event-pin-'+requestedId});}
 },[enabled,requestedId,seen]);
 const events=useMemo(()=>enabled?openVenues(catalog.items??[],catalog.now):empty,[enabled,catalog.items,catalog.now]);
 const shown=useMemo(()=>on?events:direct?events.filter(e=>e.id===direct):empty,[events,on,direct]);
 const points=useMemo(()=>shown.map(event=>{
  const [x,y]=base([event.venue.longitude,event.venue.latitude])!;
  return {id:event.id,event,x,y};
 }),[shown,base]);
 const groups=useMemo(()=>clusterPhotos(points,47/settledScale),[points,settledScale]);
 const outlines=useMemo(()=>{
  const codes=new Set((on?events:empty).map(e=>e.benefit.districtCode));
  return codes.size?districts.filter(f=>codes.has(f.properties.code)).map(f=>({code:f.properties.code,...regionPath(f,base),bounds:projectedBounds(f,base)})):[];
 },[base,on,events]);
 const close=useCallback(()=>{
  const trigger=selection?.trigger;select(null);
  if(web&&trigger)requestAnimationFrame(()=>{(document.getElementById(trigger)??document.getElementById('map-events-toggle'))?.focus({preventScroll:true});});
 },[selection]);
 const open=useCallback((ids:string[],trigger:string)=>{seen.clear();select({ids,trigger});},[seen]);
 return useMemo(()=>({on,catalog,events,selection,select,open,close,groups,outlines,seen}),[on,catalog,events,selection,open,close,groups,outlines,seen]);
}
type EventMap=ReturnType<typeof useEventMap>;
type Group=EventMap['groups'][number];
const EVENT_BORDER='#DC2626';
const PinArt=memo(function PinArt({count,source}:{count:number;source?:string}){
 const badgeWidth=Math.max(20,String(count).length*8+9);
 return <>
  <Path d="M-5,-13 L0,0 L5,-13Z" fill={EVENT_BORDER}/>
  <Rect x={-23} y={-49} width={46} height={38} rx={3} fill="#FFF" stroke={EVENT_BORDER} strokeWidth={2.5}/>
  {source?<SvgImage href={{uri:source}} x={-20} y={-46} width={40} height={30} preserveAspectRatio="xMidYMid slice"/>:<Rect x={-20} y={-46} width={40} height={30} fill="#FEE2E2"/>}
  {count>1&&<><Rect x={26-badgeWidth} y={-54} width={badgeWidth} height={19} rx={8} fill={EVENT_BORDER} stroke="#FFF" strokeWidth={1.4}/><SvgText x={26-badgeWidth/2} y={-40} textAnchor="middle" fill="#FFF" fontSize={12} fontWeight="700">{String(count)}</SvgText></>}
 </>;
});
export function eventPinName(group:Group){return group.records.length===1?t('이벤트')+' · '+group.records[0].event.venue.name:t('이벤트')+' · '+t('명소')+' '+group.records.length;}
export function pinEvents(group:Group,map:EventMap){
 const trigger='event-pin-'+group.records[0].id;
 if(web)document.getElementById(trigger)?.focus({preventScroll:true});
 map.open(group.records.map(p=>p.id),trigger);
}
export function EventPin({group,x,y,open,badgeCount}:{group:Group;x:number;y:number;open:()=>void;badgeCount?:number}){
 const id='event-pin-'+group.records[0].id,label=eventPinName(group);
 const photo=group.records[0]?.event.venue.photo;
 const source=photo?benefitUrl(photo):undefined;
 return <Pin transform={`translate(${x},${y})`} pointerEvents="none" {...(web?{id,'data-testid':id,role:'button',tabIndex:0,'aria-label':label,onClick:(e:React.MouseEvent)=>{if(e.detail===0){e.stopPropagation();open();}},onKeyDown:(e:React.KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(!e.repeat)open();}}} as any:{testID:id})}><PinArt count={badgeCount??group.records.length} source={source}/></Pin>;
}
function EventDetail({item,map,visible}:{item:VenueEvent;map:EventMap;visible:boolean}){
 const ref=useBenefitImpression(item,'map',map.seen,true,visible);
 return <View ref={ref} collapsable={false} testID={'map-event-'+item.venue.id}>
  <VenuePhoto event={item} height={162}/><BenefitDetails event={item} placement="map" now={map.catalog.now} failed={map.catalog.failed}/>
 </View>;
}
export const MapBenefits=memo(function MapBenefits({map}:{map:EventMap}){
 const native=useBenefitVisibility();
 const c=useThemeColors(),{width,height}=useWindowDimensions();
 const {catalog,selection}=map;
 const ink=c.paper==='#FFFFFF'?eventInk:'#FFB5A1';
 const chosen=selection?map.events.filter(e=>selection.ids.includes(e.id)):[];
 const toggle=()=>{map.select(null);setPreference('mapEvents',map.on?'off':'on');};
 const failure=catalog.failed?t('지역 혜택을 불러오지 못했어요.'):catalog.items?t('현재 안내 중인 혜택이 없어요'):t('지역 혜택을 확인하고 있어요.');
 const smallText={color:c.muted,fontSize:13};
 return <>
  <Pressable nativeID="map-events-toggle" testID="map-events-toggle" accessibilityRole="switch" aria-checked={map.on} accessibilityLabel={t('이벤트 표시')} accessibilityState={{checked:map.on}} onPress={toggle} style={{minHeight:48,paddingHorizontal:12,borderWidth:1,borderRadius:24,flexDirection:'row',alignItems:'center',gap:6,borderColor:map.on?ink:c.border,backgroundColor:c.surface}}>
   <TicketIcon color={map.on?ink:c.muted}/><Text style={{color:map.on?ink:c.muted,fontSize:15,fontWeight:'700'}}>{t('이벤트')}</Text>
   <View style={{width:24,height:14,borderRadius:9,justifyContent:'center',paddingHorizontal:2,alignItems:map.on?'flex-end':'flex-start',backgroundColor:map.on?eventInk:c.muted}}><View style={{width:10,height:10,borderRadius:5,backgroundColor:'white'}}/></View>
  </Pressable>
  {map.on&&catalog.failed&&<Pressable accessibilityRole="button" accessibilityLabel={failure+' · '+t('다시 시도')} disabled={catalog.loading} onPress={catalog.retry}><Text style={smallText}>{t('다시 시도')}</Text></Pressable>}
  {map.on&&catalog.items&&!map.events.length&&!catalog.failed&&<Text style={[smallText,{flexShrink:1}]}>{t('현재 안내 중인 혜택이 없어요')}</Text>}
  {selection&&<TravelSheet rail testID="map-event-sheet" title={chosen.length===1?chosen[0].venue.name:t('이벤트 명소')} onClose={map.close} maxWidth={520} height={Math.min(height*.82,chosen.length===1?600:190+chosen.length*78)}>
   {chosen.length===1?<FlatList key={chosen[0].id} data={chosen} {...native.props} keyExtractor={e=>'benefit:'+e.id} renderItem={({item})=><EventDetail item={item} map={map} visible={native.visible.includes('benefit:'+item.id)}/>} keyboardShouldPersistTaps="handled"/>:<ScrollView keyboardShouldPersistTaps="handled">
    {chosen.map(e=><Pressable key={e.id} accessibilityRole="button" accessibilityLabel={e.venue.name} onPress={()=>map.select({...selection,ids:[e.id]})} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:70,padding:14,borderBottomWidth:1,borderBottomColor:c.line}}>
     <TicketIcon color={eventLine}/><View style={{flex:1,gap:3}}><Text style={smallText}>{eventLabel(e)+' · '+e.benefit.district}</Text><Text style={{fontWeight:'700',fontSize:18,color:c.ink}}>{e.venue.name}</Text></View><Text style={{color:c.muted}}>›</Text>
    </Pressable>)}
    {!chosen.length&&<Text accessibilityLiveRegion="polite" style={{margin:18,color:c.muted,maxWidth:width-36}}>{catalog.items?t('현재 안내 중인 혜택이 없어요'):failure}</Text>}
    {catalog.failed&&<Pressable accessibilityRole="button" onPress={catalog.retry}><Text style={{color:c.focus,padding:12}}>{t('다시 시도')}</Text></Pressable>}
   </ScrollView>}
  </TravelSheet>}
 </>;
});
