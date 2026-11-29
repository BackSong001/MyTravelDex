import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Animated,Easing,Image,Modal,PanResponder,Platform,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {TravelApi} from './api';
import Text from './FontText';
import Pressable,{useReducedMotion} from './Feedback';
import {bookType,LocationImprint} from './AlbumPage';
import Postmark,{archiveInk} from './Postmark';
import {IconAction,SocialAvatar,SocialPhoto,failure} from './SocialUI';
import {msg,t} from './translate';
import {useThemeColors} from './ThemeContext';

export type PrintPosition={record:string;photo:string;origin:string;back:boolean};
type Rect={x:number;y:number;width:number;height:number};
export type PrintSource=Rect&{id:string;uri:string;ratio:number};
export type Print={id:string;record:any;index:number};
type PhotoRow={id:string;travel_record_id:string};
export function usePrints(api:TravelApi,records:any[],owner?:string){
 const [index,setIndex]=useState<{api:TravelApi;groups:Map<string,string[]>}|null>(null);
 const [error,setError]=useState(''),[attempt,retry]=useState(0);
 // 다음 페이지를 덧붙일 때 이미 검증한 기록은 유지하고, 서버에서 다시 읽은 행은 사진 목록도 갱신한다.
 const cache=useRef(new Map<string,{record:any;ids:string[]}>());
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
    const q=new URLSearchParams({travel_record_id:'in.('+batch.join(',')+')',select:'id,travel_record_id,is_cover,display_order',order:'travel_record_id.asc,is_cover.desc,display_order.asc,id.asc',limit:String(batch.length*5)});
    const photos:PhotoRow[]=await api.request('/rest/v1/'+table+'?'+q);
    for(const photo of photos)next.get(photo.travel_record_id)?.ids.push(photo.id);
   }
   if(live){cache.current=next;setIndex({api,groups:new Map([...next].map(([id,v])=>[id,v.ids]))});}
  }
  void fetchPhotos().catch(e=>{if(live){setIndex(null);setError(failure(e));}});
  return()=>{live=false;};
 },[api,input,owner,attempt]);
 const prints=useMemo(()=>records.flatMap(record=>{
  const ids=(index?.api===api?index.groups.get(record.id):undefined)??(record.cover_photo_id?[record.cover_photo_id]:[]);
  return ids.map((id:string,index:number)=>({record,id,index}));
 }),[records,api,index]);
 return {prints,error,retry:()=>retry(x=>x+1),loading:!!records.length&&!prints.length&&!error&&index?.api!==api};
}

export function usePrintLayout(prints:Print[]){
 const {width,fontScale}=useWindowDimensions();
 const cols=width<=340||fontScale>=1.5?1:width>=1000?4:width>=680?3:2;
 return useMemo(()=>{
  const rows:Print[][]=[];
  const rowSize=cols===1?1:cols*2;
  for(let i=0;i<prints.length;i+=rowSize)rows.push(prints.slice(i,i+rowSize));
  return {cols,rows};
 },[cols,prints]);
}
type OpenPrint=(position:PrintPosition,source?:PrintSource)=>void;
export function PrintTile({photo,ratio,api,onOpen,feed=false}:{photo:Print;ratio:number;api:TravelApi;onOpen:OpenPrint;feed?:boolean}){
 const colors=useThemeColors();
 const tile=useRef<View>(null),image=useRef<{uri:string;ratio:number}|null>(null);
 const [near,setNear]=useState(Platform.OS!=='web'||typeof IntersectionObserver==='undefined');
 useEffect(()=>{
  if(near||!tile.current)return;
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setNear(true);observer.disconnect();}},{rootMargin:'360px'});
  observer.observe(tile.current as unknown as Element);return()=>observer.disconnect();
 },[near]);
 const title=photo.record.title||t('제목 없는 여행');
 function open(){
  const position={record:photo.record.id,photo:photo.id,origin:photo.id,back:false};
  if(Platform.OS==='web'&&tile.current){
   const host=tile.current as unknown as HTMLElement,img=host.querySelector('img');
   if(img?.complete&&img.naturalWidth&&img.naturalHeight){
    const {x,y,width,height}=host.getBoundingClientRect();
    onOpen(position,{id:photo.id,uri:img.currentSrc||img.src,ratio:img.naturalWidth/img.naturalHeight,x,y,width,height});return;
   }
  }
  const asset=image.current;
  if(!tile.current||!asset){onOpen(position);return;}
  tile.current.measureInWindow((x,y,width,height)=>onOpen(position,{...asset,id:photo.id,x,y,width,height}));
 }
 const picture=<View ref={tile} collapsable={false} style={{aspectRatio:ratio}}>
  <Pressable accessibilityRole="button" nativeID={'print-'+photo.id} accessibilityLabel={msg`${title} 사진 ${photo.index+1} 확대`} onPress={open} style={StyleSheet.absoluteFill}/>
  {near&&<SocialPhoto api={api} id={photo.id} label={msg`${title} 사진 ${photo.index+1}`} style={StyleSheet.absoluteFill}
   onReady={(uri,width,height)=>{image.current={uri,ratio:width/height};}}/>}
 </View>;
 if(!feed)return picture;
 return <View testID={'feed-record-'+photo.record.id}>
  {picture}
  <View style={{flexDirection:'row',alignItems:'center',gap:6,minHeight:32,paddingHorizontal:2,paddingVertical:5}}>
   <View style={{width:22,height:22,opacity:.8}}>{near&&<SocialAvatar author={photo.record.author} api={api} size={22}/>}</View>
   <Text style={{flexShrink:1,fontSize:13,lineHeight:20,color:colors.muted}}>{photo.record.author?.display_name||t('여행자')}</Text>
  </View>
 </View>;
}
export function PrintRow({items,cols,api,onOpen,feed=false}:{items:Print[];cols:number;api:TravelApi;onOpen:OpenPrint;feed?:boolean}){
 const columns=feed?cols:Math.min(cols,items.length);
 return <View style={{flexDirection:'row',gap:7,marginBottom:7}}>
  {Array.from({length:columns},(_,col)=><View key={col} style={{flex:1,minWidth:0,gap:7}}>
   {[items[col],items[col+columns]].map((photo,row)=>photo&&<PrintTile key={photo.id} photo={photo} ratio={cols===1?1.5:((col+row)%2===0?.93:1.25)} api={api} onOpen={onOpen} feed={feed}/>)}
  </View>)}
 </View>;
}

export function PrintReader({region,source,prints,position,onChange,onDetail,api,isPublic=false,onUnavailable,actions,disabled=false}:{region?:string;source?:PrintSource;prints:Print[];position:PrintPosition;onChange:(p:PrintPosition|null)=>void;onDetail:(r:any)=>void;api:TravelApi;isPublic?:boolean;onUnavailable?:()=>void;actions?:(r:any)=>React.ReactNode;disabled?:boolean}){
 const family=prints.filter(p=>p.record.id===position.record),index=family.findIndex(p=>p.id===position.photo);
 const current=family[index],c=useThemeColors(),reduced=useReducedMotion(),{width,height,fontScale}=useWindowDimensions();
 const wide=!region&&width>=900&&fontScale<1.5&&!position.back,stage=useRef<View>(null);
 const entry=useRef(new Animated.Value(0)).current,started=useRef(false),closing=useRef(false);
 const [target,setTarget]=useState<Rect|null>(null),[animating,setAnimating]=useState(!!source&&!reduced);
 const direction=useRef(0),turn=useRef(new Animated.Value(1)).current;
 const motion=useRef<Animated.CompositeAnimation|null>(null);
 function measureStage(){
  stage.current?.measureInWindow((x,y,w,h)=>{
   if(!source||!w||!h){setAnimating(false);return;}
   const scaledWidth=Math.min(w,h*source.ratio),scaledHeight=scaledWidth/source.ratio;
   setTarget({x:x+(w-scaledWidth)/2,y:y+(h-scaledHeight)/2,width:scaledWidth,height:scaledHeight});
  });
 }
 useEffect(()=>{
  if(!target||started.current||!source||reduced)return;
  started.current=true;
  Animated.timing(entry,{toValue:1,duration:region?220:260,easing:Easing.out(Easing.cubic),useNativeDriver:false})
   .start(({finished})=>{if(finished&&!closing.current)setAnimating(false);});
 },[target,source,reduced,entry,region]);
 useEffect(()=>()=>{entry.stopAnimation();motion.current?.stop();},[entry]);
 function reveal(next:PrintPosition,duration:number){
  motion.current?.stop();onChange(next);
  if(!reduced){turn.setValue(0);motion.current=Animated.timing(turn,{toValue:1,duration,useNativeDriver:true});motion.current.start();}
 }
 function move(delta:number){
  const next=family[index+delta];direction.current=delta;if(next)reveal({...position,photo:next.id,back:false},210);
 }
 function flip(){direction.current=0;reveal({...position,back:!position.back},region?160:140);}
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
   if(Platform.OS==='web')requestAnimationFrame(()=>document.getElementById('print-'+position.origin)?.focus({preventScroll:true}));
  };
  if(reduced||!source||!target){done();return;}
  entry.stopAnimation();setAnimating(true);
  Animated.timing(entry,{toValue:0,duration:210,easing:Easing.inOut(Easing.cubic),useNativeDriver:false})
   .start(({finished})=>{if(finished)done();});
 }
 if(!current)return null;
 const record=current.record,title=record.title||t('제목 없는 여행'),back=position.back;
 const ink=c.ink,accent=archiveInk(c.paper!=='#FFFFFF');
 const mat=c.paper==='#FFFFFF'?'#F6F5EF':c.warm;
 const photoHeight=region?Math.min(height*.63,width*1.5,610):Math.min(height*.55,width*1.12,520);
 const split=!!region&&width>=900&&fontScale<1.5;
 const flipButton=<Pressable nativeID="print-info-action" accessibilityRole="button" accessibilityLabel={back?t('사진 앞면 보기'):t('사진 정보 보기')} aria-expanded={back} accessibilityState={{expanded:back}} onPress={flip} style={{alignSelf:region?'center':'flex-start',justifyContent:'center',paddingHorizontal:8}}>
  <Text style={{fontSize:15,fontWeight:'500',color:region?accent:ink}}>{region?(back?t('사진 앞면'):t('엽서 뒷면')):(back?t('사진 앞면 보기'):t('사진 정보 보기'))}</Text>
 </Pressable>;
 const location=<LocationImprint recordId={record.id} place={record.locations} api={isPublic?api:undefined} onUnavailable={onUnavailable} postcard={!!region}/>;
 const dates=(!region||record.start_date)&&<View pointerEvents="none" style={{gap:4}}><Text style={{color:c.muted,fontSize:13}}>{t('여행 기간')}</Text><Text style={{fontSize:16}}>{record.start_date}{record.end_date&&record.end_date!==record.start_date?' — '+record.end_date:''}</Text></View>;
 const story=<>
  <Text pointerEvents="none" accessibilityRole="header" style={{fontSize:split?36:27,lineHeight:split?48:36,fontWeight:'700',fontFamily:region?bookType:undefined,color:ink}}>{title}</Text>
  {!!record.content&&<Text pointerEvents="none" style={{fontSize:16,lineHeight:25,color:ink}}>{record.content}</Text>}
 </>;
 const postmark=region&&<View style={{alignSelf:split?'center':'flex-end'}}><Postmark place={record.locations?.place_name} date={record.start_date}/></View>;
 const blend=(field:keyof Rect)=>entry.interpolate({inputRange:[0,1],outputRange:[source![field],target![field]]});
 const flying=!!source&&!reduced&&animating;

 return <Modal visible transparent animationType="none" onShow={()=>{if(Platform.OS==='web')document.getElementById('print-info-action')?.focus({preventScroll:true});}} onRequestClose={close}>
  <SafeAreaView testID="photo-reader" style={{flex:1,backgroundColor:flying?'transparent':c.paper}} {...(Platform.OS==='web'?{onKeyDown:(e:any)=>{
   if(e.defaultPrevented)return;
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1);}
  }}:{})}>
   <View style={{opacity:flying?0:1,width:'100%',maxWidth:1120,alignSelf:'center',flexDirection:'row',alignItems:'center',paddingHorizontal:12}}>
    <IconAction icon="close" label={t('닫기')} onPress={close}/>
    {!!region&&<Text style={{flex:1,fontFamily:bookType,fontSize:20,fontWeight:'700'}}>{region}</Text>}
    <Text accessibilityLiveRegion="polite" style={{flex:region?undefined:1,textAlign:'center',color:c.muted}}>{index+1} / {family.length}</Text>
    <View style={{width:region?12:50}}/>
   </View>
   <ScrollView keyboardShouldPersistTaps="handled" style={{opacity:flying?0:1}} contentContainerStyle={{flexDirection:wide?'row':'column',width:'100%',maxWidth:wide?1140:split?868:860,alignSelf:'center',paddingHorizontal:region?20:16,paddingTop:region?32:wide?48:12,paddingBottom:32,gap:wide?40:4}}>
    <View style={wide?{flex:2,minWidth:0}:undefined}>
     <View ref={stage} collapsable={false} onLayout={measureStage} testID="print-surface" {...swipe.panHandlers} {...(Platform.OS==='web'?{onWheel:(e:any)=>{if(Math.abs(e.deltaX)>35&&Math.abs(e.deltaX)>Math.abs(e.deltaY)&&Date.now()-wheelAt.current>250){wheelAt.current=Date.now();move(e.deltaX>0?1:-1);}}}:{})}
      style={{minHeight:photoHeight,justifyContent:'center',...(Platform.OS==='web'?{touchAction:'pan-y' as const}:{})}}>
      {back?<Animated.View role="group" accessibilityLabel={t('사진 정보')} style={{minHeight:split?389:photoHeight,backgroundColor:region?(c.paper==='#FFFFFF'?'#FFFDF7':c.warm):c.warm,borderColor:c.line,borderWidth:region?1:0,padding:split?36:region?22:20,gap:13,opacity:turn,transform:[{perspective:900},{rotateY:turn.interpolate({inputRange:[0,1],outputRange:['65deg','0deg']})}]}}>
       <Pressable accessible={false} focusable={false} aria-hidden accessibilityElementsHidden onPress={flip} style={StyleSheet.absoluteFill}/>
       {region?<View pointerEvents="none" style={{flexGrow:1,flexDirection:split?'row':'column',gap:split?36:18}}>
        <View style={split?{flex:1.48,minWidth:0,gap:36}:{gap:20,paddingBottom:22,borderBottomWidth:1,borderColor:c.line}}>{story}</View>
        <View style={[{gap:16},split?{flex:1,minWidth:0,borderLeftWidth:1,borderColor:c.line,paddingLeft:34}:{flexGrow:1}]}>
         {split&&postmark}{location}{dates}
         {!split&&<View style={{marginTop:'auto'}}>{postmark}</View>}
        </View>
       </View>:<><View pointerEvents="none" style={{width:28,height:2,backgroundColor:'#805C48'}}/>{story}{dates}{location}</>}
      </Animated.View>:<Animated.View style={{transform:[{perspective:900},{translateX:turn.interpolate({inputRange:[0,1],outputRange:[direction.current*50,0]})},{rotateY:turn.interpolate({inputRange:[0,1],outputRange:[direction.current?'0deg':'-65deg','0deg']})}],height:photoHeight,opacity:turn}}>
       <SocialPhoto key={current.id} api={api} id={current.id} fit="contain" initialUri={source?.id===current.id?source.uri:undefined} label={msg`${title} 사진 ${index+1}`} style={[StyleSheet.absoluteFill,region&&{backgroundColor:mat}]}
        frame={image=><Pressable accessible={false} focusable={false} onPress={flip} style={{flex:1}}>{image}</Pressable>}/>
      </Animated.View>}
     </View>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:region?12:0}}>
      <IconAction icon="back" label={t('이전 사진')} disabled={index===0} onPress={()=>move(-1)}/>
      {region?flipButton:<View aria-hidden style={{flexDirection:'row',gap:5}}>{family.map((p,i)=><View key={p.id} style={{width:index===i?12:4,height:4,borderRadius:2,backgroundColor:index===i?ink:c.line}}/>)}</View>}
      <IconAction icon="next" label={t('다음 사진')} disabled={index===family.length-1} onPress={()=>move(1)}/>
     </View>
    </View>
    <View style={wide?{flex:1,minWidth:0,paddingTop:20,gap:12}:undefined}>
     {region&&!back&&<View testID="postcard-film" style={{flexDirection:'row',justifyContent:'center',gap:5,flexWrap:'wrap',marginVertical:12}}>
      {family.map((p,i)=><View key={p.id} style={{width:50,height:52,alignItems:'center'}}>
       <Pressable accessibilityRole="button" accessibilityLabel={msg`사진 ${i+1} 보기`} accessibilityState={{selected:index===i}} onPress={()=>{if(index!==i)move(i-index);}} style={StyleSheet.absoluteFill}/>
       <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{width:44,height:34,marginTop:3,overflow:'hidden'}}>
        <SocialPhoto id={p.id} api={api} label="" initialUri={source?.id===p.id?source.uri:undefined} style={StyleSheet.absoluteFill}/>
       </View>
       {index===i&&<View pointerEvents="none" style={{backgroundColor:accent,width:44,height:2,marginTop:5}}/>}
      </View>)}
     </View>}{!region&&flipButton}
    {actions?.(record)}
    <Pressable accessibilityRole="button" accessibilityLabel={t('상세 보기')} disabled={disabled} onPress={()=>onDetail(record)} style={{alignSelf:'flex-start',justifyContent:'center',paddingHorizontal:8}}><Text style={{fontWeight:'600'}}>{t('상세 보기')}   ›</Text></Pressable>
    </View>
   </ScrollView>
   {!reduced&&target&&source&&<Animated.View testID={flying?"print-transition":undefined} pointerEvents="none" aria-hidden style={{position:'absolute',opacity:flying?1:0,left:blend('x'),top:blend('y'),width:blend('width'),height:blend('height'),overflow:'hidden'}}>
    <Image accessible={false} source={{uri:source.uri}} resizeMode="cover" style={StyleSheet.absoluteFill}/>
   </Animated.View>}
  </SafeAreaView>
 </Modal>;
}
