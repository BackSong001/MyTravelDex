import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Animated,Easing,Image,KeyboardAvoidingView,Modal,PanResponder,Platform,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {SafeAreaView} from 'react-native-safe-area-context';
import {temporaryReadFailure,type TravelApi} from './api';
import {prefetchRecordPhotos} from './photoPrefetch';
import Text from './FontText';
import PhotoLocationMap from './PhotoLocationMap';
import Pressable,{useReducedMotion} from './Feedback';
import {JournalIcon} from './Journal';
import {bookType,LocationImprint,printPlace} from './AlbumPage';
import {IconAction,SocialAvatar,SocialPhoto,failure} from './SocialUI';
import {msg,t} from './translate';
import {useThemeColors} from './ThemeContext';
import {photoRows} from './printLayout';

export type PrintPosition={record:string;photo:string;origin:string;back:boolean};
type Rect={x:number;y:number;width:number;height:number};
function containedRect(bounds:Rect,ratio:number):Rect{
 const width=Math.min(bounds.width,bounds.height*ratio),height=width/ratio;
 return {x:bounds.x+(bounds.width-width)/2,y:bounds.y+(bounds.height-height)/2,width,height};
}
export const nativeBackdrop=Platform.OS==='android'&&Number(Platform.Version)>=31;
const isIosWebKit=Platform.OS==='web'&&typeof navigator!=='undefined'&&(/iP(?:hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));
export type PrintSource=Rect&{id:string;uri:string;ratio:number};
export type Print={id:string;record:any;index:number;count:number};
type PhotoRow={id:string;travel_record_id:string};
const SNAPSHOT_PREFIX='mtd:photo-ids:v1:';
const SNAPSHOT_LIMIT=120;
const snapshotMemory=new Map<string,Record<string,string[]>>();

function snapshotStorageKey(viewerId?:string,owner?:string){
 return `${SNAPSHOT_PREFIX}${viewerId??'guest'}:${owner??'public'}`;
}

async function readPhotoIdSnapshot(key:string):Promise<Record<string,string[]>|null>{
 const mem=snapshotMemory.get(key);
 if(mem)return mem;
 if(Platform.OS==='web')return null;
 try{
  const raw=await AsyncStorage.getItem(key);
  if(!raw)return null;
  const parsed=JSON.parse(raw);
  if(parsed&&typeof parsed==='object'){snapshotMemory.set(key,parsed);return parsed;}
 }catch{}
 return null;
}

function writePhotoIdSnapshot(key:string,groups:Map<string,string[]>){
 if(Platform.OS==='web')return;
 const prev=snapshotMemory.get(key)??{};
 const merged:Record<string,string[]>={...prev};
 for(const [id,ids] of groups)if(ids.length)merged[id]=ids;
 const keys=Object.keys(merged);
 if(keys.length>SNAPSHOT_LIMIT){
  for(const old of keys.slice(0,keys.length-SNAPSHOT_LIMIT))delete merged[old];
 }
 snapshotMemory.set(key,merged);
 void AsyncStorage.setItem(key,JSON.stringify(merged)).catch(()=>{});
}

export function usePrints(api:TravelApi,records:any[],owner?:string){
 const scope=JSON.stringify([api.url,api.viewerId,owner]);
 const snapKey=snapshotStorageKey(api.viewerId,owner);
 const [index,setIndex]=useState<{scope:string;groups:Map<string,string[]>}|null>(()=>{
  const mem=snapshotMemory.get(snapKey);
  return mem?{scope,groups:new Map(Object.entries(mem))}:null;
 });
 const [error,setError]=useState(''),[attempt,retry]=useState(0);
 // 다음 페이지를 덧붙일 때 이미 검증한 기록은 유지하고, 서버에서 다시 읽은 행은 사진 목록도 갱신한다.
 const cache=useRef(new Map<string,{record:any;ids:string[]}>());
 const input=records.length?records:null;
 useEffect(()=>{cache.current.clear();},[api,owner,attempt]);
 useEffect(()=>{
  let live=true;
  setError('');
  if(Platform.OS!=='web'&&input?.length){
   void readPhotoIdSnapshot(snapKey).then(snap=>{
    if(!live||!snap)return;
    setIndex(prev=>{
     if(prev&&prev.scope===scope&&input.every(r=>prev.groups.has(r.id)))return prev;
     const merged=new Map<string,string[]>(prev?.scope===scope?prev.groups:[]);
     for(const r of input)if(!merged.has(r.id)&&Array.isArray(snap[r.id]))merged.set(r.id,snap[r.id]);
     return {scope,groups:merged};
    });
   });
  }
  async function fetchPhotos(){
   const next=new Map<string,{record:any;ids:string[]}>();
   const pending={photos:[] as string[],public_photos:[] as string[]};
   for(const record of input??[]){
    const prior=cache.current.get(record.id);
    if(prior&&prior.record===record){next.set(record.id,prior);continue;}
    next.set(record.id,{record,ids:[]});
    pending[owner&&record.owner_id===owner?'photos':'public_photos'].push(record.id);
   }
   for(const [table,keys] of Object.entries(pending))for(let i=0;i<keys.length&&live;i+=40){
    const batch=keys.slice(i,i+40);
    // 복구된 이전 여행은 서버 계약상 최대 20장을 가진다.
    const q=new URLSearchParams({travel_record_id:'in.('+batch.join(',')+')',select:'id,travel_record_id,is_cover,display_order',order:'travel_record_id.asc,is_cover.desc,display_order.asc,id.asc',limit:String(batch.length*20)});
    const photos:PhotoRow[]=await api.request('/rest/v1/'+table+'?'+q);
    for(const photo of photos)next.get(photo.travel_record_id)?.ids.push(photo.id);
   }
   if(live){
    cache.current=next;
    const groups=new Map([...next].map(([id,v])=>[id,v.ids]));
    setIndex({scope,groups});
    writePhotoIdSnapshot(snapKey,groups);
   }
  }
  void fetchPhotos().catch(e=>{if(live){if(!temporaryReadFailure(e)){cache.current.clear();setIndex({scope,groups:new Map((input??[]).map(r=>[r.id,[]]))});}setError(failure(e));}});
  return()=>{live=false;};
 },[api,input,owner,scope,snapKey,attempt]);
 const prints=useMemo(()=>records.flatMap(record=>{
  const ids=(index?.scope===scope?index.groups.get(record.id):undefined)??(record.cover_photo_id?[record.cover_photo_id]:[]);
  return ids.map((id:string,index:number)=>({record,id,index,count:ids.length}));
 }),[records,scope,index]);
 const loading=!error&&records.some(record=>index?.scope!==scope||!index.groups.has(record.id));
 return {prints,error,retry:()=>retry(x=>x+1),loading};
}

const ratioCache=new Map<string,number>();
const RATIO_CACHE_LIMIT=500;
function rememberRatio(id:string,ratio:number){
 if(ratioCache.get(id)===ratio)return;
 ratioCache.delete(id);
 ratioCache.set(id,ratio);
 while(ratioCache.size>RATIO_CACHE_LIMIT){
  const oldest=ratioCache.keys().next().value;
  if(oldest!==undefined)ratioCache.delete(oldest);
  else break;
 }
}

export function usePrintLayout(prints:Print[],layout:'album'|'tiles'|'feed'='album'){
 const {width,fontScale}=useWindowDimensions(),wide=width>=900;
 const [measured,measure]=useState(0);
 const [ratios,setRatios]=useState<ReadonlyMap<string,number>>(()=>new Map(ratioCache));
 const feed=layout==='feed',tiles=layout==='tiles';
 const gap=tiles?6:wide?22:12,padding=tiles?2:wide?8:5;
 const maxWidth=feed?1056:978;
 const available=Math.max(64,Math.min(maxWidth,measured>64?measured:width-(width<=340?32:36)));
 const goal=feed?(wide?220:Math.min(170,Math.round(available*0.42))):(wide?190:146);
 const columns=Math.max(1,Math.min(6,Math.floor((available+gap)/(100*Math.max(1,fontScale)+gap))));
 const tileWidth=Math.floor((available-gap*(columns-1))/columns);
 const noteRatio=useCallback((id:string,ratio:number)=>{
  if(!tiles&&Number.isFinite(ratio)&&ratio>0){
   rememberRatio(id,ratio);
   setRatios(previous=>previous.get(id)===ratio?previous:new Map(previous).set(id,ratio));
  }
 },[tiles]);
 const rows=useMemo(()=>{
  if(tiles)return [];
  const ratio=(p:Print)=>ratios.get(p.id)??ratioCache.get(p.id)??1.0;
  const single=width<=340||fontScale>=1.5,frame=2*(padding+1);
  if(feed||wide||single||!prints.length)return photoRows(prints,ratio,available,goal,gap,frame,single);
  const lead=prints[0],leadWidth=Math.min(available*.91,Math.max(available*.5,ratio(lead)*280+frame));
  return [[{photo:lead,width:leadWidth,ratio:ratio(lead)}],...photoRows(prints.slice(1),ratio,available,goal,gap,frame,false)];
 },[prints,ratios,available,goal,gap,padding,width,fontScale,wide,feed,tiles]);
 return {rows,gap,padding,noteRatio,measure,maxWidth,tileWidth};
}
function PhotoByline({author,api,onImage=false}:{author:any;api:TravelApi;onImage?:boolean}){
 const name=author?.display_name||t('여행자');
 const c=useThemeColors();
 return <View pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel={name} style={[{minWidth:0,flexShrink:1,flexDirection:'row',alignItems:'center',gap:5},onImage&&{position:'absolute',top:6,left:6,backgroundColor:'rgba(16,20,24,.7)',borderRadius:12,padding:3,paddingRight:8}]}>
  <SocialAvatar author={author} api={api} size={onImage?22:19}/><Text numberOfLines={1} style={{flexShrink:1,fontSize:13,fontWeight:'600',color:onImage?'#fff':c.ink}}>{name}</Text>
 </View>;
}
function PhotoCorners(){
 const c=useThemeColors();
 return <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
  {[true,false].map(top=><View key={String(top)} style={[{position:'absolute',width:14,height:14,overflow:'hidden'},top?{left:-2,top:-2}:{right:-2,bottom:-2,transform:[{rotate:'180deg'}]}]}>
   <View style={{position:'absolute',width:22,height:22,top:-13,left:-13,transform:[{rotate:'45deg'}],backgroundColor:c.paper,borderWidth:1,borderColor:c.line}}/>
  </View>)}
 </View>;
}
type OpenPrint=(position:PrintPosition,source?:PrintSource)=>void;

export function PrintTile({photo,api,onOpen,feed=false,selected,onSelect,onHold,disabled=false,blurred=false,lifted=false,ratio,padding,noteRatio,caption}:{
 ratio:number;padding:number;noteRatio:(id:string,ratio:number)=>void;caption?:React.ReactNode;
 photo:Print;api:TravelApi;onOpen:OpenPrint;feed?:boolean;selected?:boolean;
 onSelect?:()=>void;onHold?:()=>void;disabled?:boolean;blurred?:boolean;lifted?:boolean;
}){
 const c=useThemeColors(),tile=useRef<View>(null),image=useRef<{uri:string;ratio:number}|null>(null);
 const held=useRef(false),selecting=selected!==undefined;
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const dragged=useRef(false);
 const [near,setNear]=useState(Platform.OS!=='web'||typeof IntersectionObserver==='undefined');
 useEffect(()=>{
  if(near||!tile.current)return;
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setNear(true);observer.disconnect();}},{rootMargin:'360px'});
  observer.observe(tile.current as unknown as Element);return()=>observer.disconnect();
 },[near]);
 const title=photo.record.title||t('제목 없는 여행'),multiple=photo.count>1;
 function open(){
  if(held.current){held.current=false;return;}
  if(selecting){onSelect?.();return;}
  const position={record:photo.record.id,photo:photo.id,origin:photo.id,back:false};
  if(api.viewerId&&api.viewerId===photo.record.owner_id)void api.photoUrl(photo.id,'original').catch(()=>{});
  if(Platform.OS==='web'&&tile.current){
   const host=tile.current as unknown as HTMLElement,img=host.querySelector('img');
   if(img?.complete&&img.naturalWidth&&img.naturalHeight){
    const bounds=host.getBoundingClientRect(),ratio=img.naturalWidth/img.naturalHeight;
    onOpen(position,{id:photo.id,uri:img.currentSrc||img.src,ratio,...containedRect(bounds,ratio)});return;
   }
  }
  const asset=image.current;
  if(!tile.current||!asset){onOpen(position);return;}
  tile.current.measureInWindow((x,y,width,height)=>onOpen(position,{...asset,id:photo.id,...containedRect({x,y,width,height},asset.ratio)}));
 }
 return <View testID={feed?'feed-record-'+photo.record.id:undefined} style={{paddingBottom:multiple?6:3,paddingRight:multiple?4:0}}>
  {multiple&&<>
   <View pointerEvents="none" aria-hidden testID="print-tile-stack" style={{position:'absolute',top:3,left:4,right:0,bottom:2,backgroundColor:c.warm,borderWidth:1,borderColor:c.line,transform:[{rotate:'1.9deg'}]}}/>
   {photo.count>2&&<View pointerEvents="none" aria-hidden style={{position:'absolute',top:5,left:1,right:3,bottom:0,backgroundColor:c.sheet,borderWidth:1,borderColor:c.line,opacity:.85,transform:[{rotate:'-1.4deg'}]}}/>}
  </>}
  <View style={{borderWidth:1,borderColor:selected?c.focus:c.line,backgroundColor:c.sheet,padding,shadowColor:'#172621',shadowOffset:{width:0,height:2},shadowOpacity:.12,shadowRadius:3,elevation:2}}>
   <Pressable nativeID={'print-'+photo.id} accessibilityRole={selecting?'checkbox':'button'} accessibilityState={selecting?{checked:selected}:undefined} aria-checked={selected}
    accessibilityLabel={selecting?title:msg`${title} 사진 ${photo.index+1} 확대`} disabled={disabled}
    onPointerDown={e=>{touchStart.current={x:e.nativeEvent.pageX,y:e.nativeEvent.pageY};dragged.current=false;}}
    onPointerMove={e=>{const start=touchStart.current;if(start&&Math.hypot(e.nativeEvent.pageX-start.x,e.nativeEvent.pageY-start.y)>10)dragged.current=true;}}
    onPointerCancel={()=>{dragged.current=true;touchStart.current=null;}} onPointerUp={()=>{touchStart.current=null;}}
    onPressIn={()=>{held.current=false;}} onLongPress={onHold&&!selecting?()=>{if(!dragged.current){held.current=true;onHold();}}:undefined} onPress={open}
    style={StyleSheet.absoluteFill}/>
   <View pointerEvents="box-none"><View ref={tile} testID={'print-image-'+photo.record.id} collapsable={false} pointerEvents="box-none" style={{aspectRatio:ratio,backgroundColor:c.warm}}>
    {near&&<SocialPhoto api={api} id={photo.id} label={msg`${title} 사진 ${photo.index+1}`} fit="contain" blurRadius={blurred&&!nativeBackdrop?5:0}
     style={[StyleSheet.absoluteFill,{backgroundColor:c.warm,opacity:lifted&&Platform.OS==='web'?0:1}]} onReady={(uri,width,height)=>{image.current={uri,ratio:width/height};noteRatio(photo.id,width/height);}}/>}
   </View>
   </View>
   {<View pointerEvents="none" style={{flexDirection:'row',alignItems:'center',gap:5,minHeight:26,marginTop:2}}>
    {feed?<PhotoByline author={photo.record.author} api={api}/>:caption}
    {feed&&!multiple&&!!photo.record.start_date&&<Text style={{marginLeft:'auto',color:c.muted,fontSize:12}}>{photo.record.start_date.slice(5).replace('-','.')}</Text>}
    {multiple&&<View accessible accessibilityLabel={msg`사진 ${photo.count}장`} style={{flexDirection:'row',alignItems:'center',marginLeft:'auto',gap:4}}>
     <JournalIcon name="stack" size={16} color={c.muted}/><Text style={{color:c.muted,fontSize:12}}>{photo.count}</Text></View>}
   </View>}
   <PhotoCorners/>
   {selecting&&<View pointerEvents="none" style={{position:'absolute',left:6,top:6,width:24,height:24,borderWidth:1,borderColor:selected?c.focus:c.muted,backgroundColor:selected?c.focus:c.sheet,borderRadius:12,alignItems:'center',justifyContent:'center'}}>
    {selected&&<JournalIcon name="check" size={17} color={c.paper}/>}</View>}
  </View>
 </View>;
}

// RN Web의 Modal은 body에 portal을 둔다. 열린 사진 뒤의 앱도 키보드·보조기기 탐색에서 제외한다.
export function usePrintBackdrop(open:boolean){
 useLayoutEffect(()=>{
  if(!open||Platform.OS!=='web')return;
  const root=document.getElementById('root');
  if(!root||root.inert)return;
  root.inert=true;return()=>{root.inert=false;};
 },[open]);
}

export function ReviewText({value,onInteract}:{value:string;onInteract?:()=>void}){
 const [expanded,setExpanded]=useState(false),c=useThemeColors();
 const characters=Array.from(value),excerpt=characters.slice(0,120).join('').split('\n').slice(0,3).join('\n').trimEnd();
 const long=excerpt.length<value.trimEnd().length;
 return <View pointerEvents="box-none"><Text pointerEvents="none" style={{fontSize:16,lineHeight:25,color:c.ink}}>{long&&!expanded?excerpt+'…':value}</Text>
  {long&&<Pressable accessibilityRole="button" aria-expanded={expanded} accessibilityState={{expanded}} onPress={e=>{(e as any)?.stopPropagation?.();onInteract?.();setExpanded(!expanded);}} style={{alignSelf:'flex-start',justifyContent:'center'}}><Text style={{fontWeight:'600'}}>{t(expanded?'접기':'더 보기')}</Text></Pressable>}</View>;
}

export function PrintReader({canViewMap=false,author,onAuthorPress,headerAction,footer,onDoubleTap,byline,bylineColor,source,prints,position,onChange,onDetail,api,isPublic=false,region,onUnavailable,actions,quickActions,disabled=false}:{author?:any;onAuthorPress?:(r:any)=>void;headerAction?:(r:any)=>React.ReactNode;footer?:(r:any)=>React.ReactNode;onDoubleTap?:(r:any)=>void;quickActions?:(r:any)=>React.ReactNode;canViewMap?:boolean;byline?:string;bylineColor?:string;source?:PrintSource;prints:Print[];position:PrintPosition;onChange:(p:PrintPosition|null)=>void;onDetail:(r:any)=>void;api:TravelApi;isPublic?:boolean;region?:string;onUnavailable?:()=>void;actions?:(r:any)=>React.ReactNode;disabled?:boolean}){
 const family=prints.filter(p=>p.record.id===position.record),index=family.findIndex(p=>p.id===position.photo);
 const current=family[index],c=useThemeColors(),reduced=useReducedMotion(),{width,height}=useWindowDimensions();
 const stage=useRef<View>(null);
 const [mapOpen,setMapOpen]=useState(false);
 const accessLost=useRef(false),mapTrigger=useRef<React.ElementRef<typeof Pressable>>(null);
 function closeMap(showFront=false){
  setMapOpen(false);
  if(accessLost.current){onChange(null);onUnavailable?.();return;}
  if(showFront)onChange({...position,back:false});
  if(Platform.OS==='web')requestAnimationFrame(()=>{
   if(showFront)document.getElementById('print-info-action')?.focus({preventScroll:true});
   else mapTrigger.current?.focus();
  });
 }
 const entry=useRef(new Animated.Value(0)).current,started=useRef(false),closing=useRef(false);
 const scrimAnim=useRef(new Animated.Value(reduced?1:0)).current;
 const [target,setTarget]=useState<Rect|null>(null),[animating,setAnimating]=useState(!!source&&!reduced);
 const [frontReady,setFrontReady]=useState(!source||reduced);
 const direction=useRef(0),turn=useRef(new Animated.Value(1)).current;
 const motion=useRef<Animated.CompositeAnimation|null>(null);
 const flipDuration=useRef(0);
 const [outgoing,setOutgoing]=useState<{id:string;delta:number}|null>(null);
 const heartScale=useRef(new Animated.Value(0)).current,heartOpacity=useRef(new Animated.Value(0)).current;
 const [heartVisible,setHeartVisible]=useState(false);
 const heartMotion=useRef<Animated.CompositeAnimation|null>(null);
 const lastTap=useRef(0),tapTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const backDown=useRef<{x:number;y:number}|null>(null),innerActionAt=useRef(0);
 const markInnerAction=useCallback(()=>{innerActionAt.current=Date.now();},[]);
 function measureStage(){
  stage.current?.measureInWindow((x,y,w,h)=>{
   if(!source||!w||!h){setAnimating(false);return;}
   setTarget(containedRect({x,y,width:w,height:h},source.ratio));
  });
 }
 useEffect(()=>{
  if(reduced)return;
  Animated.timing(scrimAnim,{toValue:1,duration:180,easing:Easing.out(Easing.cubic),useNativeDriver:Platform.OS!=='web'}).start();
  return()=>scrimAnim.stopAnimation();
 },[reduced,scrimAnim]);
 useEffect(()=>{
  if(animating||frontReady)return;
  const fallbackTimer=setTimeout(()=>setFrontReady(true),140);
  return()=>clearTimeout(fallbackTimer);
 },[animating,frontReady]);
 useEffect(()=>{
  if(!target||started.current||!source||reduced)return;
  started.current=true;
  Animated.timing(entry,{toValue:1,duration:260,easing:Easing.out(Easing.cubic),useNativeDriver:false})
   .start(({finished})=>{if(finished&&!closing.current)setAnimating(false);});
 },[target,source,reduced,entry]);
 useEffect(()=>()=>{
  entry.stopAnimation();motion.current?.stop();heartMotion.current?.stop();
  if(tapTimer.current)clearTimeout(tapTimer.current);
 },[entry]);
 useEffect(()=>{
  const duration=flipDuration.current;
  if(!duration||reduced){turn.setValue(1);return;}
  flipDuration.current=0;
  motion.current?.stop();
  turn.setValue(0);
  motion.current=Animated.timing(turn,{toValue:1,duration,easing:Easing.out(Easing.cubic),useNativeDriver:Platform.OS!=='web'});
  motion.current.start(({finished})=>{if(finished)setOutgoing(null);});
 },[position.photo,position.back,reduced,turn]);
 function reveal(next:PrintPosition,duration:number,peel?:{id:string;delta:number}){
  motion.current?.stop();
  if(peel&&!reduced)setOutgoing(peel);else setOutgoing(null);
  flipDuration.current=reduced?0:duration;
  onChange(next);
 }
 function move(delta:number){
  const next=family[index+delta];
  if(!next||!current)return;
  direction.current=delta;
  reveal({...position,photo:next.id,back:false},240,{id:current.id,delta});
 }
 function flip(){
  if(tapTimer.current){clearTimeout(tapTimer.current);tapTimer.current=null;}
  direction.current=0;
  reveal({...position,back:!position.back},160);
 }
 function triggerHeartBurst(){
  heartMotion.current?.stop();
  setHeartVisible(true);
  if(reduced){
   heartScale.setValue(1);heartOpacity.setValue(1);
   setTimeout(()=>setHeartVisible(false),450);
   return;
  }
  const useNative=Platform.OS!=='web';
  heartScale.setValue(0.45);heartOpacity.setValue(0.95);
  heartMotion.current=Animated.sequence([
   Animated.spring(heartScale,{toValue:1.18,speed:26,bounciness:10,useNativeDriver:useNative}),
   Animated.parallel([
    Animated.timing(heartScale,{toValue:1,duration:180,useNativeDriver:useNative}),
    Animated.timing(heartOpacity,{toValue:0,duration:280,useNativeDriver:useNative}),
   ]),
  ]);
  heartMotion.current.start(({finished})=>{if(finished)setHeartVisible(false);});
 }
 function handleDoubleTap(rec:any){
  if(tapTimer.current){clearTimeout(tapTimer.current);tapTimer.current=null;}
  lastTap.current=0;
  if(!onDoubleTap)return;
  triggerHeartBurst();
  onDoubleTap(rec);
 }
 function handleFrontPress(rec:any){
  if(!onDoubleTap){flip();return;}
  const now=Date.now();
  if(now-lastTap.current<260){
   handleDoubleTap(rec);
   return;
  }
  lastTap.current=now;
  if(tapTimer.current)clearTimeout(tapTimer.current);
  tapTimer.current=setTimeout(()=>{tapTimer.current=null;flip();},220);
 }
 const step=useRef(move);step.current=move;
 const swipe=useMemo(()=>PanResponder.create({
  onMoveShouldSetPanResponderCapture:(_,g)=>Math.abs(g.dx)>14&&Math.abs(g.dx)>Math.abs(g.dy)*1.6,
  onPanResponderRelease:(_,g)=>{if(Math.abs(g.dx)>=40&&Math.abs(g.dx)>Math.abs(g.dy)*1.4)step.current(g.dx<0?1:-1);},
 }),[]);
 const wheelAt=useRef(0);
 function close(){
  if(closing.current)return;
  closing.current=true;
  const done=()=>{
   onChange(null);
   if(Platform.OS==='web')requestAnimationFrame(()=>{
    if(document.activeElement===document.body)document.getElementById('print-'+position.origin)?.focus({preventScroll:true});
   });
  };
  if(reduced||!source||!target){done();return;}
  entry.stopAnimation();setAnimating(true);
  Animated.timing(scrimAnim,{toValue:0,duration:180,easing:Easing.inOut(Easing.cubic),useNativeDriver:Platform.OS!=='web'}).start();
  Animated.timing(entry,{toValue:0,duration:210,easing:Easing.inOut(Easing.cubic),useNativeDriver:false})
   .start(({finished})=>{if(finished)done();});
 }
 usePrintBackdrop(!!current);
 const photoVariant:'original'|'thumbnail'=current&&api.viewerId&&api.viewerId===current.record.owner_id?'original':'thumbnail';
 useEffect(()=>{
  if(!current||family.length<=1)return;
  prefetchRecordPhotos(api,family,index,photoVariant);
 },[api,current?.id,index,family.length,photoVariant]);
 if(!current)return null;
 const record=current.record,title=record.title||t('제목 없는 여행'),back=position.back;
 const albumPlace=region||printPlace(record.locations);
 const resolvedAuthor=author??record.author;
 const uploaderName=byline||resolvedAuthor?.display_name?.trim()||(api.viewerId&&record.owner_id===api.viewerId?t('내 여행'):t('여행자'));
 const panelWidth=Math.min(560,width-(width<=360?16:28));
 const photoHeight=Math.max(180,Math.min(height*.48,height-300,460));
 const ink=c.ink;
 const blend=(field:keyof Rect)=>entry.interpolate({inputRange:[0,1],outputRange:[source![field],target![field]]});
 const flying=!!source&&!reduced&&(animating||(!closing.current&&!frontReady));
 const multi=family.length>1;
 const metaLine=[albumPlace,record.start_date].filter(Boolean).join(' · ');
 const authorIdentity=<>
  <SocialAvatar api={api} author={resolvedAuthor} size={32}/>
  <View style={{flex:1,minWidth:0}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
    {bylineColor&&<View style={{width:9,height:9,borderRadius:5,backgroundColor:bylineColor}}/>}
    <Text numberOfLines={1} style={{fontWeight:'700',fontSize:14,color:c.ink,flexShrink:1}}>{uploaderName}</Text>
   </View>
   {!!metaLine&&<Text numberOfLines={1} style={{fontSize:12,color:c.muted}}>{metaLine}</Text>}
  </View>
 </>;

 return <Modal visible transparent animationType="none" onShow={()=>{if(Platform.OS==='web')document.getElementById('print-info-action')?.focus({preventScroll:true});}} onRequestClose={mapOpen?()=>closeMap():close}>
  <SafeAreaView testID="photo-reader" style={{flex:1,alignItems:'center',justifyContent:'center'}} {...(Platform.OS==='web'?{onKeyDown:(e:any)=>{
   if(mapOpen||e.defaultPrevented)return;
   const targetEl=e.target as HTMLElement|null;
   if(targetEl&&(targetEl.tagName==='INPUT'||targetEl.tagName==='TEXTAREA'||targetEl.isContentEditable))return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}
  }}:{})}>
   <Animated.View testID="photo-scrim" style={[StyleSheet.absoluteFill,{opacity:scrimAnim,backgroundColor:Platform.OS!=='web'?'rgba(20,20,18,0.58)':isIosWebKit?'rgba(30,30,27,0.56)':'rgba(30,30,27,0.44)'},Platform.OS==='web'&&!isIosWebKit&&({backdropFilter:'blur(6px)',WebkitBackdropFilter:'blur(6px)'} as any)]}>
    <Pressable accessible={false} focusable={false} aria-hidden accessibilityElementsHidden onPress={mapOpen?()=>closeMap():close} style={StyleSheet.absoluteFill}/>
   </Animated.View>
   {mapOpen&&<PhotoLocationMap key={JSON.stringify([api.url,api.viewerId,current.id])} api={api} recordId={record.id} ownerId={record.owner_id} photoId={current.id} accessLost={accessLost} onClose={()=>closeMap()} onPhoto={()=>closeMap(true)}/>}
   <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{width:panelWidth,maxHeight:'96%',justifyContent:'center'}}>
    <View testID="enlarged-print" style={{width:'100%',maxHeight:'100%',opacity:flying?0:1,backgroundColor:c.sheet,borderWidth:1,borderColor:c.line,borderRadius:8,boxShadow:'0px 14px 40px rgba(31,24,17,0.24)',overflow:'hidden'}}>
     <View testID="print-author-bar" style={{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,paddingVertical:8,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:c.line}}>
      {onAuthorPress?<Pressable accessibilityRole="button" accessibilityLabel={msg`${uploaderName} 프로필`} onPress={()=>onAuthorPress(record)} style={{flexDirection:'row',alignItems:'center',gap:8,flex:1,minWidth:0}}>{authorIdentity}</Pressable>:<View style={{flexDirection:'row',alignItems:'center',gap:8,flex:1,minWidth:0}}>{authorIdentity}</View>}
      {headerAction?.(record)}
      {!headerAction&&back&&quickActions?.(record)}
      <Text accessibilityLiveRegion="polite" style={{color:c.muted,fontSize:13,fontWeight:'600'}}>{index+1} / {family.length}</Text>
      <IconAction icon="close" label={t('닫기')} onPress={close}/>
     </View>
     <ScrollView keyboardShouldPersistTaps="handled" style={{flexGrow:0}} contentContainerStyle={{paddingHorizontal:12,paddingTop:10,paddingBottom:8}}>
      <View style={{position:'relative',marginBottom:multi?6:0}}>
       {multi&&<>
        <View pointerEvents="none" aria-hidden testID="polaroid-stack-layer" style={{position:'absolute',top:5,left:8,right:-4,bottom:-4,backgroundColor:c.warm,borderWidth:1,borderColor:c.line,borderRadius:4,transform:[{rotate:'2.1deg'}]}}/>
        {family.length>2&&<View pointerEvents="none" aria-hidden style={{position:'absolute',top:8,left:-4,right:8,bottom:-6,backgroundColor:c.sheet,borderWidth:1,borderColor:c.line,borderRadius:4,opacity:.9,transform:[{rotate:'-1.7deg'}]}}/>}
       </>}
       <View ref={stage} collapsable={false} onLayout={measureStage} testID="print-surface" {...swipe.panHandlers} {...(Platform.OS==='web'?{onWheel:(e:any)=>{if(Math.abs(e.deltaX)>35&&Math.abs(e.deltaX)>Math.abs(e.deltaY)&&Date.now()-wheelAt.current>250){wheelAt.current=Date.now();move(e.deltaX>0?1:-1);}}}:{})}
        style={{height:photoHeight,justifyContent:'center',backgroundColor:c.paper,borderWidth:1,borderColor:c.line,borderRadius:3,overflow:'hidden',...(Platform.OS==='web'?{touchAction:'pan-y' as const}:{})}}>
        <View style={{height:photoHeight,position:'relative'}}>
         <Animated.View pointerEvents={back?'none':'auto'} style={[{
          height:photoHeight,
          backfaceVisibility:'hidden',
          opacity:back?0.02:direction.current?turn.interpolate({inputRange:[0,1],outputRange:[0.84,1]}):turn.interpolate({inputRange:[0,1],outputRange:[0.45,1]}),
          transform:[
           {perspective:900},
           {translateX:turn.interpolate({inputRange:[0,1],outputRange:[direction.current*32,0]})},
           {scale:direction.current?turn.interpolate({inputRange:[0,1],outputRange:[0.94,1]}):turn.interpolate({inputRange:[0,1],outputRange:[0.96,1]})},
           {rotateZ:turn.interpolate({inputRange:[0,1],outputRange:[`${direction.current*2.4}deg`,'0deg']})},
           {rotateY:turn.interpolate({inputRange:[0,1],outputRange:[direction.current?'0deg':'-28deg','0deg']})},
          ],
         },Platform.OS==='web'&&({WebkitBackfaceVisibility:'hidden'} as any)]}>
          <SocialPhoto key={current.id} api={api} id={current.id} variant={photoVariant} fit="contain" initialUri={source?.id===current.id?source.uri:undefined} onReady={()=>setFrontReady(true)} label={msg`${title} 사진 ${index+1}`} style={StyleSheet.absoluteFill}
           frame={image=><Pressable accessible={false} focusable={false} onPress={()=>handleFrontPress(record)} {...(Platform.OS==='web'&&onDoubleTap?{onDoubleClick:(e:any)=>{e.preventDefault();handleDoubleTap(record);}} as any:{})} style={{flex:1}}>{image}</Pressable>}/>
         </Animated.View>
         {!back&&outgoing&&!reduced&&<Animated.View pointerEvents="none" style={{
          ...StyleSheet.absoluteFillObject,
          backgroundColor:c.paper,
          opacity:turn.interpolate({inputRange:[0,0.75,1],outputRange:[1,0.55,0]}),
          transform:[
           {translateX:turn.interpolate({inputRange:[0,1],outputRange:[0,-outgoing.delta*92]})},
           {rotateZ:turn.interpolate({inputRange:[0,1],outputRange:['0deg',`${-outgoing.delta*6}deg`]})},
          ],
         }}>
          <SocialPhoto key={'out:'+outgoing.id} api={api} id={outgoing.id} variant={photoVariant} fit="contain" label="" style={StyleSheet.absoluteFill}/>
         </Animated.View>}
         {!back&&heartVisible&&<Animated.View pointerEvents="none" testID="polaroid-like-burst" style={{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',opacity:heartOpacity,transform:[{scale:heartScale}]}}>
          <View style={{width:86,height:86,borderRadius:43,backgroundColor:'rgba(255,255,255,0.86)',alignItems:'center',justifyContent:'center'}}>
           <JournalIcon name="heart" color="#E11D48" solid size={46}/>
          </View>
         </Animated.View>}
         {back&&<Animated.View role="group" accessibilityLabel={t('사진 정보')}
          {...(Platform.OS==='web'?{
           onPointerDown:(e:any)=>{backDown.current={x:e.clientX,y:e.clientY};},
           onClick:(e:any)=>{
            const start=backDown.current;backDown.current=null;
            if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>10)return;
            if(Date.now()-innerActionAt.current<120)return;
            const targetEl=e.target as HTMLElement|null;
            if(targetEl&&targetEl.closest?.('button,[role="button"],a,input,textarea'))return;
            flip();
           },
          } as any:{
           onTouchStart:(e:any)=>{const t0=e.nativeEvent.touches?.[0];if(t0)backDown.current={x:t0.pageX,y:t0.pageY};},
           onTouchEnd:(e:any)=>{
            const start=backDown.current;backDown.current=null;
            const t0=e.nativeEvent.changedTouches?.[0];
            if(start&&t0&&Math.hypot(t0.pageX-start.x,t0.pageY-start.y)>10)return;
            if(Date.now()-innerActionAt.current<120)return;
            flip();
           },
          })}
          style={[{...StyleSheet.absoluteFillObject,backgroundColor:c.paper,opacity:turn.interpolate({inputRange:[0,1],outputRange:[0.35,1]}),backfaceVisibility:'hidden',transform:[{perspective:900},{scale:turn.interpolate({inputRange:[0,1],outputRange:[0.97,1]})},{rotateY:turn.interpolate({inputRange:[0,1],outputRange:['28deg','0deg']})}]},Platform.OS==='web'&&({WebkitBackfaceVisibility:'hidden'} as any)]}>
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{flexGrow:1,padding:width<360?12:18,gap:10}}>
           <Text pointerEvents="none" accessibilityRole="header" style={{fontFamily:bookType,fontSize:24,lineHeight:32,fontWeight:'700',color:ink}}>{title}</Text>
           {!!record.content&&<ReviewText key={record.id} value={record.content} onInteract={markInnerAction}/>}
           <View pointerEvents="none" style={{marginTop:4,borderTopWidth:1,borderColor:c.line,paddingTop:10,gap:3}}><Text style={{color:c.muted,fontSize:13}}>{t('여행 기간')}</Text><Text style={{fontSize:15,color:ink}}>{record.start_date}{record.end_date&&record.end_date!==record.start_date?' — '+record.end_date:''}</Text></View>
           {!!record.created_at&&<Text pointerEvents="none" style={{color:c.muted,fontSize:13}}>{t('기록한 날')}  {record.created_at.slice(0,10)}</Text>}
           <View pointerEvents="box-none"><LocationImprint postcard={!isPublic} recordId={record.id} place={record.locations} api={isPublic?api:undefined} onUnavailable={onUnavailable}/></View>
           {actions&&<View onTouchStart={markInnerAction} {...(Platform.OS==='web'?{onClickCapture:markInnerAction} as any:{})}>{actions(record)}</View>}
          </ScrollView>
         </Animated.View>}
        </View>
       </View>
      </View>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:4}}>
       <IconAction icon="back" label={t('이전 사진')} disabled={index===0} onPress={()=>move(-1)}/>
       <Pressable nativeID="print-info-action" accessibilityRole="button" aria-expanded={back} accessibilityState={{expanded:back}} onPress={flip} style={{flexShrink:1,justifyContent:'center',paddingHorizontal:8,minHeight:40}}>
        <Text style={{fontSize:14,fontWeight:'600',textAlign:'center',color:c.ink}}>{back?t('사진 앞면 보기'):t('사진 정보 보기')}</Text>
       </Pressable>
       <IconAction icon="next" label={t('다음 사진')} disabled={index===family.length-1} onPress={()=>move(1)}/>
      </View>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderTopWidth:StyleSheet.hairlineWidth,borderColor:c.line,paddingTop:4}}>
       {canViewMap?<Pressable ref={mapTrigger} accessibilityRole="button" onPress={()=>{accessLost.current=false;setMapOpen(true);}} style={{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:6,minHeight:38}}><JournalIcon name="map" size={16}/><Text style={{fontSize:13,color:c.ink}}>{t('지도에서 보기')}</Text></Pressable>:<View/>}
       <Pressable accessibilityRole="button" accessibilityLabel={t('상세 보기')} disabled={disabled} onPress={()=>onDetail(record)} style={{justifyContent:'center',paddingHorizontal:6,minHeight:38}}><Text style={{fontSize:13,fontWeight:'600',color:c.ink}}>{t('상세 보기')}   ›</Text></Pressable>
      </View>
      {footer&&<View style={{borderTopWidth:StyleSheet.hairlineWidth,borderColor:c.line,paddingTop:6,marginTop:4}}>{footer(record)}</View>}
     </ScrollView>
    </View>
   </KeyboardAvoidingView>
   {!mapOpen&&!reduced&&source&&flying&&<Animated.View testID="print-transition" pointerEvents="none" aria-hidden style={{position:'absolute',left:target?blend('x'):source.x,top:target?blend('y'):source.y,width:target?blend('width'):source.width,height:target?blend('height'):source.height,overflow:'hidden'}}>
    <Image accessible={false} fadeDuration={0} source={{uri:source.uri}} resizeMode="contain" style={StyleSheet.absoluteFill}/>
   </Animated.View>}
  </SafeAreaView>
 </Modal>;
}
