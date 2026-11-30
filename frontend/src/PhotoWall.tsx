import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Animated,Easing,Image,Modal,PanResponder,Platform,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {temporaryReadFailure,type TravelApi} from './api';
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
export type PrintSource=Rect&{id:string;uri:string;ratio:number};
export type Print={id:string;record:any;index:number;count:number};
type PhotoRow={id:string;travel_record_id:string};
export function usePrints(api:TravelApi,records:any[],owner?:string){
 const [index,setIndex]=useState<{scope:string;groups:Map<string,string[]>}|null>(null);
 const [error,setError]=useState(''),[attempt,retry]=useState(0);
 // 다음 페이지를 덧붙일 때 이미 검증한 기록은 유지하고, 서버에서 다시 읽은 행은 사진 목록도 갱신한다.
 const cache=useRef(new Map<string,{record:any;ids:string[]}>());
 const scope=JSON.stringify([api.url,api.viewerId,owner]);
 const input=records.length?records:null;
 useEffect(()=>{cache.current.clear();},[api,owner,attempt]);
 useEffect(()=>{
  let live=true;
  setError('');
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
   if(live){cache.current=next;setIndex({scope,groups:new Map([...next].map(([id,v])=>[id,v.ids]))});}
  }
  void fetchPhotos().catch(e=>{if(live){if(!temporaryReadFailure(e)){cache.current.clear();setIndex({scope,groups:new Map((input??[]).map(r=>[r.id,[]]))});}setError(failure(e));}});
  return()=>{live=false;};
 },[api,input,owner,scope,attempt]);
 const prints=useMemo(()=>records.flatMap(record=>{
  const ids=(index?.scope===scope?index.groups.get(record.id):undefined)??(record.cover_photo_id?[record.cover_photo_id]:[]);
  return ids.map((id:string,index:number)=>({record,id,index,count:ids.length}));
 }),[records,scope,index]);
 const loading=!error&&records.some(record=>index?.scope!==scope||!index.groups.has(record.id));
 return {prints,error,retry:()=>retry(x=>x+1),loading};
}

export function usePrintLayout(prints:Print[],layout:'album'|'tiles'|'feed'='album'){
 const {width,fontScale}=useWindowDimensions(),wide=width>=900;
 const [measured,measure]=useState(0);
 const [ratios,setRatios]=useState<ReadonlyMap<string,number>>(()=>new Map());
 const feed=layout==='feed',tiles=layout==='tiles';
 const gap=tiles?6:wide?22:12,padding=tiles?2:wide?8:5;
 const maxWidth=feed?1056:978,goal=feed?(wide?220:170):(wide?190:146);
 const available=Math.max(64,Math.min(maxWidth,measured||width-(width<=340?32:36)));
 const noteRatio=useCallback((id:string,ratio:number)=>{
  if(Number.isFinite(ratio)&&ratio>0)setRatios(previous=>previous.get(id)===ratio?previous:new Map(previous).set(id,ratio));
 },[]);
 const rows=useMemo(()=>{
  if(tiles){
   const columns=Math.max(1,Math.min(6,Math.floor((available+gap)/(100*Math.max(1,fontScale)+gap))));
   const tileWidth=(available-gap*(columns-1))/columns;
   const grid=[];
   for(let i=0;i<prints.length;i+=columns){
    grid.push(prints.slice(i,i+columns).map(photo=>({photo,width:tileWidth,ratio:1})));
   }
   return grid;
  }
  const ratio=(p:Print)=>ratios.get(p.id)??1.45;
  const single=width<=340||fontScale>=1.5,frame=2*(padding+1);
  if(feed||wide||single||!prints.length)return photoRows(prints,ratio,available,goal,gap,frame,single);
  const lead=prints[0],leadWidth=Math.min(available*.91,Math.max(available*.5,ratio(lead)*280+frame));
  return [[{photo:lead,width:leadWidth,ratio:ratio(lead)}],...photoRows(prints.slice(1),ratio,available,goal,gap,frame,false)];
 },[prints,ratios,available,goal,gap,padding,width,fontScale,wide,feed,tiles]);
 return {rows,gap,padding,noteRatio,measure,maxWidth};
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
 return <View testID={feed?'feed-record-'+photo.record.id:undefined} style={{paddingBottom:3}}>
  <View style={{borderWidth:1,borderColor:selected?c.ink:c.line,backgroundColor:c.sheet,padding,shadowColor:'#172621',shadowOffset:{width:0,height:2},shadowOpacity:.12,shadowRadius:3,elevation:2}}>
   <Pressable nativeID={'print-'+photo.id} accessibilityRole={selecting?'checkbox':'button'} accessibilityState={selecting?{checked:selected}:undefined} aria-checked={selected}
    accessibilityLabel={selecting?title:msg`${title} 사진 ${photo.index+1} 확대`} disabled={disabled}
    onPointerDown={e=>{touchStart.current={x:e.nativeEvent.pageX,y:e.nativeEvent.pageY};dragged.current=false;}}
    onPointerMove={e=>{const start=touchStart.current;if(start&&Math.hypot(e.nativeEvent.pageX-start.x,e.nativeEvent.pageY-start.y)>10)dragged.current=true;}}
    onPointerCancel={()=>{dragged.current=true;touchStart.current=null;}} onPointerUp={()=>{touchStart.current=null;}}
    onPressIn={()=>{held.current=false;}} onLongPress={onHold&&!selecting?()=>{if(!dragged.current){held.current=true;onHold();}}:undefined} onPress={open}
    style={StyleSheet.absoluteFill}/>
   <View pointerEvents="box-none"><View ref={tile} testID={'print-image-'+photo.record.id} collapsable={false} pointerEvents="box-none" style={{aspectRatio:ratio,backgroundColor:c.warm}}>
    {near&&<SocialPhoto api={api} id={photo.id} label={msg`${title} 사진 ${photo.index+1}`} fit="contain" blurRadius={blurred&&!nativeBackdrop?5:0}
     style={[StyleSheet.absoluteFill,{backgroundColor:c.warm,opacity:lifted?0:1}]} onReady={(uri,width,height)=>{image.current={uri,ratio:width/height};noteRatio(photo.id,width/height);}}/>}
   </View>
   </View>
   {<View pointerEvents="none" style={{flexDirection:'row',alignItems:'center',gap:5,minHeight:26,marginTop:2}}>
    {feed?<PhotoByline author={photo.record.author} api={api}/>:caption}
    {feed&&!multiple&&!!photo.record.start_date&&<Text style={{marginLeft:'auto',color:c.muted,fontSize:12}}>{photo.record.start_date.slice(5).replace('-','.')}</Text>}
    {multiple&&<View accessible accessibilityLabel={msg`사진 ${photo.count}장`} style={{flexDirection:'row',alignItems:'center',marginLeft:'auto',gap:4}}>
     <JournalIcon name="stack" size={16} color={c.muted}/><Text style={{color:c.muted,fontSize:12}}>{photo.count}</Text></View>}
   </View>}
   <PhotoCorners/>
   {selecting&&<View pointerEvents="none" style={{position:'absolute',left:6,top:6,width:24,height:24,borderWidth:1,borderColor:'#36554A',backgroundColor:selected?'#294B41':c.sheet,borderRadius:12,alignItems:'center',justifyContent:'center'}}>
    {selected&&<JournalIcon name="check" size={17} color="#FFF"/>}</View>}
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

export function ReviewText({value}:{value:string}){
 const [expanded,setExpanded]=useState(false),c=useThemeColors();
 const characters=Array.from(value),excerpt=characters.slice(0,120).join('').split('\n').slice(0,3).join('\n').trimEnd();
 const long=excerpt.length<value.trimEnd().length;
 return <View><Text style={{fontSize:16,lineHeight:25,color:c.ink}}>{long&&!expanded?excerpt+'…':value}</Text>
  {long&&<Pressable accessibilityRole="button" aria-expanded={expanded} accessibilityState={{expanded}} onPress={()=>setExpanded(!expanded)} style={{alignSelf:'flex-start',justifyContent:'center'}}><Text style={{fontWeight:'600'}}>{t(expanded?'접기':'더 보기')}</Text></Pressable>}</View>;
}

export function PrintReader({canViewMap=false,byline,bylineColor,source,prints,position,onChange,onDetail,api,isPublic=false,region,onUnavailable,actions,quickActions,disabled=false}:{quickActions?:(r:any)=>React.ReactNode;canViewMap?:boolean;byline?:string;bylineColor?:string;source?:PrintSource;prints:Print[];position:PrintPosition;onChange:(p:PrintPosition|null)=>void;onDetail:(r:any)=>void;api:TravelApi;isPublic?:boolean;region?:string;onUnavailable?:()=>void;actions?:(r:any)=>React.ReactNode;disabled?:boolean}){
 const family=prints.filter(p=>p.record.id===position.record),index=family.findIndex(p=>p.id===position.photo);
 const current=family[index],c=useThemeColors(),reduced=useReducedMotion(),{width,height}=useWindowDimensions();
 const stage=useRef<View>(null);
 const [frontSize,setFrontSize]=useState<{id:string;ratio:number}>();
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
 const [target,setTarget]=useState<Rect|null>(null),[animating,setAnimating]=useState(!!source&&!reduced);
 const direction=useRef(0),turn=useRef(new Animated.Value(1)).current;
 const motion=useRef<Animated.CompositeAnimation|null>(null);
 function measureStage(){
  stage.current?.measureInWindow((x,y,w,h)=>{
   if(!source||!w||!h){setAnimating(false);return;}
   setTarget(containedRect({x,y,width:w,height:h},source.ratio));
  });
 }
 useEffect(()=>{
  if(!target||started.current||!source||reduced)return;
  started.current=true;
  Animated.timing(entry,{toValue:1,duration:260,easing:Easing.out(Easing.cubic),useNativeDriver:false})
   .start(({finished})=>{if(finished&&!closing.current)setAnimating(false);});
 },[target,source,reduced,entry]);
 useEffect(()=>()=>{entry.stopAnimation();motion.current?.stop();},[entry]);
 function reveal(next:PrintPosition,duration:number){
  motion.current?.stop();onChange(next);
  if(!reduced){turn.setValue(0);motion.current=Animated.timing(turn,{toValue:1,duration,useNativeDriver:true});motion.current.start();}
 }
 function move(delta:number){
  const next=family[index+delta];direction.current=delta;if(next)reveal({...position,photo:next.id,back:false},210);
 }
 function flip(){direction.current=0;reveal({...position,back:!position.back},140);}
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
  Animated.timing(entry,{toValue:0,duration:210,easing:Easing.inOut(Easing.cubic),useNativeDriver:false})
   .start(({finished})=>{if(finished)done();});
 }
 usePrintBackdrop(!!current);
 if(!current)return null;
 const record=current.record,title=record.title||t('제목 없는 여행'),back=position.back;
 const albumPlace=isPublic?undefined:region||printPlace(record.locations);
 const panelWidth=Math.min(548,width-(width<=340?20:48));
 const photoHeight=Math.max(82,Math.min(height*.54,height*.92-172,(panelWidth-28)/1.26));
 const ratio=frontSize?.id===current.id?frontSize.ratio:source?.id===current.id?source.ratio:undefined;
 const frontRect=ratio?containedRect({x:0,y:0,width:panelWidth-26,height:photoHeight},ratio):null;
 const ink=c.ink;
 const blend=(field:keyof Rect)=>entry.interpolate({inputRange:[0,1],outputRange:[source![field],target![field]]});
 const flying=!!source&&!reduced&&animating;

 return <Modal visible transparent animationType="none" onShow={()=>{if(Platform.OS==='web')document.getElementById('print-info-action')?.focus({preventScroll:true});}} onRequestClose={mapOpen?()=>closeMap():close}>
  <SafeAreaView testID="photo-reader" style={{flex:1,alignItems:'center',justifyContent:'center'}} {...(Platform.OS==='web'?{onKeyDown:(e:any)=>{
   if(mapOpen||e.defaultPrevented)return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}
  }}:{})}>
   <View testID="photo-scrim" style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(30,30,27,0.39)'},Platform.OS==='web'&&({backdropFilter:'blur(5px)',WebkitBackdropFilter:'blur(5px)'} as any)]}>
    <Pressable accessible={false} focusable={false} aria-hidden accessibilityElementsHidden onPress={mapOpen?()=>closeMap():close} style={StyleSheet.absoluteFill}/>
   </View>
   {mapOpen&&<PhotoLocationMap key={JSON.stringify([api.url,api.viewerId,current.id])} api={api} recordId={record.id} ownerId={record.owner_id} photoId={current.id} accessLost={accessLost} onClose={()=>closeMap()} onPhoto={()=>closeMap(true)}/>}
   <View testID="enlarged-print" style={{width:panelWidth,maxHeight:'94%',opacity:flying?0:1,backgroundColor:c.sheet,borderWidth:1,borderColor:c.line,borderRadius:3,boxShadow:'0px 12px 38px rgba(31,24,17,0.20)'}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:6,paddingRight:14}}>
     <IconAction icon="close" label={t('닫기')} onPress={close}/>
     {!!albumPlace&&<Text numberOfLines={2} style={{flexShrink:1,fontWeight:'600'}}>{albumPlace}</Text>}
     {bylineColor&&<View style={{width:10,height:10,borderRadius:5,backgroundColor:bylineColor}}/>}
     {byline&&<Text style={{flexShrink:1,fontWeight:'600'}}>{byline}</Text>}{back&&quickActions?.(record)}
     <Text accessibilityLiveRegion="polite" style={{marginLeft:'auto',color:c.muted,fontSize:14}}>{index+1} / {family.length}</Text>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" style={{flexGrow:0}} contentContainerStyle={{paddingHorizontal:12,paddingBottom:6}}>
     <View ref={stage} collapsable={false} onLayout={measureStage} testID="print-surface" {...swipe.panHandlers} {...(Platform.OS==='web'?{onWheel:(e:any)=>{if(Math.abs(e.deltaX)>35&&Math.abs(e.deltaX)>Math.abs(e.deltaY)&&Date.now()-wheelAt.current>250){wheelAt.current=Date.now();move(e.deltaX>0?1:-1);}}}:{})}
      style={{height:photoHeight,justifyContent:'center',...(Platform.OS==='web'?{touchAction:'pan-y' as const}:{})}}>
      {back?<Animated.View role="group" accessibilityLabel={t('사진 정보')} style={{height:photoHeight,opacity:turn,transform:[{perspective:900},{rotateY:turn.interpolate({inputRange:[0,1],outputRange:['65deg','0deg']})}]}}>
       <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{flexGrow:1,padding:width<360?10:18,gap:12}}>
       <Pressable accessible={false} focusable={false} aria-hidden accessibilityElementsHidden onPress={flip} style={StyleSheet.absoluteFill}/>
       <Text pointerEvents="none" accessibilityRole="header" style={{fontFamily:bookType,fontSize:26,lineHeight:35,fontWeight:'700',color:ink}}>{title}</Text>
       {!!record.content&&<ReviewText key={record.id} value={record.content}/>}
       <View pointerEvents="none" style={{marginTop:8,borderTopWidth:1,borderColor:c.line,paddingTop:12,gap:4}}><Text style={{color:c.muted,fontSize:13}}>{t('여행 기간')}</Text><Text style={{fontSize:16}}>{record.start_date}{record.end_date&&record.end_date!==record.start_date?' — '+record.end_date:''}</Text></View>
       {!!record.created_at&&<Text style={{color:c.muted,fontSize:13}}>{t('기록한 날')}  {record.created_at.slice(0,10)}</Text>}
       <LocationImprint postcard={!isPublic} recordId={record.id} place={record.locations} api={isPublic?api:undefined} onUnavailable={onUnavailable}/>
       {actions?.(record)}
       </ScrollView>
      </Animated.View>:<Animated.View style={{transform:[{perspective:900},{translateX:turn.interpolate({inputRange:[0,1],outputRange:[direction.current*50,0]})},{rotateY:turn.interpolate({inputRange:[0,1],outputRange:[direction.current?'0deg':'-65deg','0deg']})}],height:photoHeight,opacity:turn}}>
       <SocialPhoto key={current.id} api={api} id={current.id} onReady={isPublic?(_,w,h)=>setFrontSize(v=>v?.id===current.id&&v.ratio===w/h?v:{id:current.id,ratio:w/h}):undefined} variant={api.viewerId&&api.viewerId===record.owner_id?'original':'thumbnail'} fit="contain" initialUri={source?.id===current.id?source.uri:undefined} label={msg`${title} 사진 ${index+1}`} style={StyleSheet.absoluteFill}
        frame={image=><Pressable accessible={false} focusable={false} onPress={flip} style={{flex:1}}>{image}</Pressable>}/>
       {isPublic&&frontRect&&<View pointerEvents="none" style={{position:'absolute',left:frontRect.x,top:frontRect.y,width:frontRect.width,height:frontRect.height}}><PhotoByline onImage author={record.author} api={api}/></View>}
      </Animated.View>}
     </View>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
      <IconAction icon="back" label={t('이전 사진')} disabled={index===0} onPress={()=>move(-1)}/>
      <Pressable nativeID="print-info-action" accessibilityRole="button" aria-expanded={back} accessibilityState={{expanded:back}} onPress={flip} style={{flexShrink:1,justifyContent:'center',paddingHorizontal:8}}>
       <Text style={{fontSize:14,fontWeight:'600',textAlign:'center'}}>{back?t('사진 앞면 보기'):t('사진 정보 보기')}</Text>
      </Pressable>
      <IconAction icon="next" label={t('다음 사진')} disabled={index===family.length-1} onPress={()=>move(1)}/>
     </View>
     <View style={{minHeight:51,justifyContent:'center',borderTopWidth:1,borderColor:back?c.line:'transparent'}}>
      {back&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>{canViewMap&&<Pressable ref={mapTrigger} accessibilityRole="button" onPress={()=>{accessLost.current=false;setMapOpen(true);}} style={{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:8}}><JournalIcon name="map" size={17}/><Text>{t('지도에서 보기')}</Text></Pressable>}<Pressable accessibilityRole="button" accessibilityLabel={t('상세 보기')} disabled={disabled} onPress={()=>onDetail(record)} style={{alignSelf:'flex-end',justifyContent:'center',paddingHorizontal:8}}><Text style={{fontWeight:'600'}}>{t('상세 보기')}   ›</Text></Pressable></View>}
     </View>
    </ScrollView>
   </View>
   {!mapOpen&&!reduced&&target&&source&&<Animated.View testID={flying?"print-transition":undefined} pointerEvents="none" aria-hidden style={{position:'absolute',opacity:flying?1:0,left:blend('x'),top:blend('y'),width:blend('width'),height:blend('height'),overflow:'hidden'}}>
    <Image accessible={false} source={{uri:source.uri}} resizeMode="contain" style={StyleSheet.absoluteFill}/>
   </Animated.View>}
  </SafeAreaView>
 </Modal>;
}
