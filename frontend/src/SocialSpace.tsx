import {FeaturedEvent,type EventPage} from './benefits/FeaturedEvent';
import {useBenefitVisibility} from './benefits/BenefitCard';
import {useBenefits} from './benefits/useBenefits';
import {openVenues,type VenueEvent} from './benefits/catalog';
import {OutfitBadge} from './MascotArt';
import {PrintReader,PrintTile,usePrints,usePrintLayout,type PrintSource,type PrintPosition} from './PhotoWall';
import {bookType,PaperSkeleton} from './AlbumPage';
import {preferences} from './preferences';
import {useThemeColors} from './ThemeContext';
import {t,msg} from './translate';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {FlatList,Platform,ScrollView,TextInput,View,useWindowDimensions} from 'react-native';
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import {File} from 'expo-file-system';
import Text from './FontText';
import Avatar from './Avatar';
import {feedTimestamp} from './feedTimestamp';
import PhotoCrop,{imageSize} from './PhotoCrop';
import {BrandMark,JournalIcon} from './Journal';
import Pressable from './Feedback';
import {TravelApi} from './api';
import {matchesTravelQuery} from './travelSearch';
import {PhotoSplashGate} from './TravelSplash';
import {prefetchPhoto} from './photoPrefetch';
import {peekCachedPhoto} from './photoDiskCache';
import {Action,IconAction,Notice,PageTail,ReadingAction,RecordShare,SocialAvatar,SocialModal,SocialPhoto,failure,useSocialStyles,useSocialPage,type PageSnapshot} from './SocialUI';
const feedSplashSeen=new Set<string>();
type Props={googlePhoto?:string|null;api:TravelApi;owner?:string;disabled?:boolean;revision:number;onChanged:(discardFeed?:boolean)=>void;onLogin:()=>void;onOpen:(record:any)=>void};
export type Overlay={kind:'comments'|'profile'|'report'|'search'|'notifications'|'people';id?:string;record?:any;target?:'record'|'comment'|'profile';people?:string};
export default function SocialFeed(props:Props&{onEventMap:(e:VenueEvent)=>void;eventPage:React.MutableRefObject<EventPage|null>;onStamps?:()=>void;seed:React.MutableRefObject<string>;snapshot:React.MutableRefObject<PageSnapshot|null>}){
 const colors=useThemeColors();

 const [mode,setMode]=useState(props.snapshot.current?.key?.includes('social_saved')?'saved':props.snapshot.current?.key?.includes('following')?'following':'public'),[overlay,setOverlay]=useState<Overlay|null>(null);
 const [searchInput,setSearchInput]=useState(''),[searchQuery,setSearchQuery]=useState('');
 const [searchPool,setSearchPool]=useState<{key:string;items:any[]}|null>(null);
 const [searchLoading,setSearchLoading]=useState(false),[searchError,setSearchError]=useState('');
 const [seed,setSeed]=useState(()=>props.seed.current||(props.seed.current=Crypto.randomUUID()));
 const page=useSocialPage(props.api,mode==='saved'?'social_saved':'social_ranked_feed',mode==='saved'?{}:{mode,seed},props.revision,props.snapshot);
 useEffect(()=>{
  const timer=setTimeout(()=>setSearchQuery(searchInput.trim()),200);
  return()=>clearTimeout(timer);
 },[searchInput]);
 const pageItemsRef=useRef(page.items);
 pageItemsRef.current=page.items;
 const searchKey=`${props.api.url}|${props.owner??'guest'}|${mode}|${props.revision}`;
 useEffect(()=>{
  if(!searchQuery){setSearchLoading(false);return;}
  if(searchPool?.key===searchKey)return;
  let live=true;
  setSearchLoading(true);setSearchError('');
  async function loadSearchPool(){
   const baseSelect='id,owner_id,title,content,start_date,end_date,created_at,visibility,locations(latitude,longitude,country_code,country_name,region_name,city_name,place_name,address)';
   const loadedItems=pageItemsRef.current;
   const loadedById=new Map(loadedItems.map(item=>[item.id,item]));
   let rows:any[]=[];
   if(mode==='saved'){
    const ids=loadedItems.map(item=>item.id);
    if(ids.length){
     for(let i=0;i<ids.length&&live;i+=40){
      const batch=await props.api.request(`/rest/v1/travel_records?id=in.(${ids.slice(i,i+40).join(',')})&select=${baseSelect}`);
      if(Array.isArray(batch))rows.push(...batch);
     }
    }
   }else if(mode==='following'){
    if(props.owner){
     const follows=await props.api.request(`/rest/v1/follows?follower_id=eq.${props.owner}&select=followee_id`);
     const ids=Array.isArray(follows)?follows.map((f:any)=>f.followee_id).filter(Boolean):[];
     for(let i=0;i<ids.length&&live;i+=40){
      const batch=await props.api.request(`/rest/v1/travel_records?status=eq.complete&visibility=eq.public&owner_id=in.(${ids.slice(i,i+40).join(',')})&select=${baseSelect}&order=created_at.desc,id.desc&limit=200`);
      if(Array.isArray(batch))rows.push(...batch);
     }
    }
   }else{
    const batch=await props.api.request(`/rest/v1/travel_records?status=eq.complete&visibility=eq.public&select=${baseSelect}&order=created_at.desc,id.desc&limit=250`);
    if(Array.isArray(batch))rows=batch;
   }
   if(!live)return;
   const ownerIds=Array.from(new Set(rows.map(r=>r.owner_id).filter(id=>id&&!loadedById.get(rows.find(x=>x.owner_id===id)?.id)?.author)));
   const authorMap=new Map<string,any>();
   for(const item of loadedItems)if(item.owner_id&&item.author)authorMap.set(item.owner_id,item.author);
   const missingOwners=ownerIds.filter(id=>!authorMap.has(id));
   for(let i=0;i<missingOwners.length&&live;i+=40){
    const profiles=await props.api.request(`/rest/v1/public_profiles?id=in.(${missingOwners.slice(i,i+40).join(',')})&select=id,display_name,avatar_url`);
    if(Array.isArray(profiles))for(const p of profiles)authorMap.set(p.id,p);
   }
   if(!live)return;
   const merged=rows.map(r=>{
    const prev=loadedById.get(r.id);
    return {...(prev??{}),...r,author:prev?.author??authorMap.get(r.owner_id)??null};
   });
   setSearchPool({key:searchKey,items:merged});
  }
  void loadSearchPool().catch(e=>{if(live)setSearchError(failure(e));}).finally(()=>{if(live)setSearchLoading(false);});
  return()=>{live=false;};
 },[searchQuery,searchKey,searchPool?.key,mode,props.api,props.owner]);
 const searching=searchQuery.length>0;
 const activeItems=useMemo(()=>{
  if(!searching)return page.items;
  const source=searchPool?.key===searchKey?searchPool.items:page.items;
  return source.filter(item=>matchesTravelQuery(item,searchQuery));
 },[searching,searchPool,searchKey,page.items,searchQuery]);
 const scrollY=useRef(0),pull=useRef<{x:number;y:number}|null>(null);
 const restoreOffset=useRef(props.snapshot.current?.offset??0);
 function cancelRestore(){restoreOffset.current=0;}
 function refresh(){
  if(page.loading)return;
  cancelRestore();
  if(mode==='saved'){void page.load();return;}
  props.eventPage.current=null;
  props.seed.current=Crypto.randomUUID();
  setSeed(props.seed.current);
 }
 function startPull(x:number,y:number){cancelRestore();pull.current=scrollY.current<=1&&!page.loading?{x,y}:null;}
 function endPull(x:number,y:number){
  const start=pull.current;pull.current=null;
  if(start&&scrollY.current<=1&&y-start.y>=72&&y-start.y>Math.abs(x-start.x)*1.5)refresh();
 }
 const webPull=Platform.OS==='web'?{
  onTouchStart:(e:any)=>{const t=e.nativeEvent.touches;if(t.length===1)startPull(t[0].pageX,t[0].pageY);else pull.current=null;},
  onTouchEnd:(e:any)=>{const t=e.nativeEvent.changedTouches[0];if(t)endPull(t.pageX,t.pageY);},
  onTouchCancel:()=>{pull.current=null;},
  onMouseDown:(e:any)=>{if(e.nativeEvent.button===0)startPull(e.nativeEvent.pageX,e.nativeEvent.pageY);},
  onMouseUp:(e:any)=>endPull(e.nativeEvent.pageX,e.nativeEvent.pageY),
  onMouseLeave:()=>{pull.current=null;},
  onWheel:cancelRestore,
  onKeyDown:(e:any)=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.nativeEvent.key))cancelRestore();},
 }:{};
 const [now,setNow]=useState(()=>new Date());
 useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),60000);return()=>clearInterval(timer);},[]);
 const list=useRef<FlatList<(typeof rows)[number]|'featured'>>(null);
 function restoreAfterLayout(){
  if(restoreOffset.current>0&&!page.refreshing&&page.items.length)list.current?.scrollToOffset({offset:restoreOffset.current,animated:false});
 }
 const source=useRef<PrintSource|undefined>(undefined);
 const [position,setPosition]=useState<PrintPosition|null>(()=>props.snapshot.current?.print??null);
 const {prints,error:photoError,retry:retryPhotos}=usePrints(props.api,activeItems);
 const covers=useMemo(()=>prints.filter(photo=>photo.index===0),[prints]);
 const splashKey=`${props.api.url}|${props.owner??'guest'}`;
 const restoredFromCache=page.items.length>0&&!page.loading;
 const [feedPhotosReady,setFeedPhotosReady]=useState(()=>feedSplashSeen.has(splashKey)||restoredFromCache);
 const leadCoverIds=useMemo(()=>covers.slice(0,4).map(c=>c.id),[covers]);
 const leadKey=leadCoverIds.join(',');
 useEffect(()=>{
  if(feedPhotosReady||feedSplashSeen.has(splashKey))return;
  if(page.error||photoError||restoredFromCache){setFeedPhotosReady(true);return;}
  if(page.loading)return;
  if(!leadCoverIds.length){setFeedPhotosReady(true);return;}
  if(Platform.OS!=='web'&&leadCoverIds.every(id=>!!peekCachedPhoto(props.api.viewerId,id,'thumbnail'))){
   setFeedPhotosReady(true);
   return;
  }
  let live=true;
  void Promise.allSettled(leadCoverIds.map(id=>prefetchPhoto(props.api,id,'thumbnail'))).finally(()=>{
   if(live)setFeedPhotosReady(true);
  });
  return()=>{live=false;};
 },[feedPhotosReady,splashKey,restoredFromCache,page.loading,page.error,photoError,leadKey,props.api]);
 const {rows,gap,padding,noteRatio,measure,maxWidth}=usePrintLayout(covers,'feed');
 const benefits=useBenefits(mode==='public'),seenBenefits=useRef(new Set<string>()).current;
 const nativeBenefits=useBenefitVisibility();
 const events=useMemo(()=>!searching&&mode==='public'?openVenues(benefits.items??[],benefits.now):[],[searching,benefits.items,benefits.now,mode]);
 const feedRows=useMemo(()=>events.length?['featured' as const,...rows]:rows,[rows,events.length]);
 const {width:screenWidth}=useWindowDimensions(),margin=screenWidth<=340?16:18;
 const likeTrigger=useRef<(()=>void)|null>(null);
 function showPrint(next:PrintPosition|null,image?:PrintSource){if(image||!next||!position)source.current=image;setPosition(next);if(props.snapshot.current)props.snapshot.current.print=next;}
 const feedBackMeta=(record:any)=>record.created_at?<Text pointerEvents="none" style={{fontSize:13,color:colors.muted}}>{t('작성')}  {feedTimestamp(record.created_at,now,preferences().language)}</Text>:null;
 return <PhotoSplashGate ready={feedPhotosReady} skip={feedSplashSeen.has(splashKey)||restoredFromCache} label={t('사진 불러오는 중')} maxWaitMs={6000} onShown={()=>{feedSplashSeen.add(splashKey);}}><View style={{flex:1,width:'100%',maxWidth:maxWidth+2*margin,alignSelf:'center',backgroundColor:colors.paper}}>
  <View style={{paddingHorizontal:16,paddingTop:8,gap:6}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:4}}>
    <BrandMark/><Text accessibilityRole="header" style={{flex:1,fontWeight:'700',fontSize:21,color:colors.ink}}>{t('사진 피드')}</Text>
    <IconAction icon="bell" label={t('알림')} onPress={()=>props.owner?setOverlay({kind:'notifications'}):props.onLogin()}/>
   </View>
   <View style={{flexDirection:'row',flexWrap:'wrap',columnGap:12}}>
    {([['public',t('발견')],['following',t('팔로잉')],['saved',t('저장됨')]] as const).map(([value,label])=><Pressable key={value} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:mode===value}}
     onPress={()=>{if(value!=='public'&&!props.owner){props.onLogin();return;}cancelRestore();showPrint(null);props.snapshot.current=null;setMode(value);}}
     style={{justifyContent:'center',paddingHorizontal:6,borderBottomWidth:3,borderColor:mode===value?colors.focus:'transparent'}}>
     <Text style={{fontSize:15,color:colors.ink,fontWeight:mode===value?'700':'400'}}>{label}</Text>
    </Pressable>)}
   </View>
   <View testID="feed-search-bar" style={{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,minHeight:44,marginBottom:4,borderRadius:12,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface}}>
    <JournalIcon name="search" size={18} color={colors.muted}/>
    <TextInput accessibilityLabel={t('피드 검색')} value={searchInput} onChangeText={setSearchInput} placeholder={t('위치, 날짜, 여행제목, 여행평 검색')} placeholderTextColor={colors.muted} returnKeyType="search" onSubmitEditing={()=>setSearchQuery(searchInput.trim())} style={{flex:1,minWidth:0,minHeight:40,color:colors.ink,fontSize:15}}/>
    {!!searchInput&&<IconAction icon="close" label={t('검색어 지우기')} onPress={()=>{setSearchInput('');setSearchQuery('');}}/>}
   </View>
   {searching&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingBottom:4}}>
    <Text style={{fontSize:13,color:colors.muted}}>{searchLoading?t('검색 중…'):msg`검색 결과 ${activeItems.length}개`}</Text>
    {!!searchError&&<Text style={{fontSize:12,color:colors.error}}>{searchError}</Text>}
   </View>}
  </View>
  {props.onStamps&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:12,gap:8,backgroundColor:colors.warm}}>
   <Text style={{flexShrink:1,color:colors.ink,fontSize:16,fontWeight:'600'}}>{t("공개 여행 사진")}</Text>
   <Action label={t("지역 스탬프 보기")} onPress={props.onStamps}/>
  </View>}
  <FlatList<(typeof rows)[number]|'featured'> {...webPull} {...nativeBenefits.props} style={Platform.OS==='web'?{overscrollBehaviorY:'contain'} as any:undefined} ref={list} testID="social-feed" onLayout={e=>{const next=e.nativeEvent.layout.width-2*margin;if(next>64)measure(next);}} contentContainerStyle={{paddingHorizontal:margin,paddingTop:16}} data={feedRows} keyExtractor={r=>r==='featured'?'benefit:featured':r[0].photo.id} initialNumToRender={3} onContentSizeChange={restoreAfterLayout} onScrollBeginDrag={cancelRestore} onScroll={e=>{
   if(!list.current)return;
   const {contentOffset,contentSize,layoutMeasurement}=e.nativeEvent;
   scrollY.current=contentOffset.y;
   if(Math.abs(contentOffset.y-restoreOffset.current)<1)cancelRestore();
   if(!restoreOffset.current&&!page.refreshing&&props.snapshot.current)props.snapshot.current.offset=contentOffset.y;
   const remaining=contentSize.height-contentOffset.y-layoutMeasurement.height;
   if(remaining<=1&&page.cursor&&!page.loading&&!page.error)void page.load(true);
  }} scrollEventThrottle={100} keyboardShouldPersistTaps="handled" refreshing={page.refreshing} onRefresh={refresh} renderItem={({item})=>item==='featured'?<FeaturedEvent key={seed} events={events} memory={props.eventPage} now={benefits.now} seen={seenBenefits} active={!position&&!overlay} visible={nativeBenefits.visible.includes('benefit:featured')} failed={benefits.failed} onMap={props.onEventMap}/>:<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-evenly',gap,marginBottom:gap+18}}>
   {item.map(cell=><View key={cell.photo.id} style={{width:cell.width}}><PrintTile photo={cell.photo} api={props.api} feed
    ratio={cell.ratio} padding={padding} noteRatio={noteRatio} lifted={position?.origin===cell.photo.id} onOpen={showPrint}/></View>)}
  </View>} ListFooterComponent={<>{!searching&&mode==='public'&&benefits.failed&&<Notice message={t('지역 혜택을 불러오지 못했어요.')} retry={benefits.retry}/ >}{!!photoError&&<Notice message={photoError} retry={retryPhotos}/>}{searching?(!searchLoading&&!activeItems.length&&<Text style={{textAlign:'center',paddingVertical:32,color:colors.muted}}>{t('검색 결과가 없어요.')}</Text>):<PageTail page={page} automatic emptyLabel={mode==='public'?t('아직 공개된 여행 사진이 없어요.'):undefined}/>}</>}/>
  {position&&<PrintReader canViewMap source={source.current} api={props.api} isPublic onUnavailable={()=>{showPrint(null);props.onChanged(true);}} prints={prints} position={position} onChange={showPrint} onDetail={props.onOpen} disabled={props.disabled}
   onAuthorPress={r=>setOverlay({kind:'profile',id:r.owner_id})}
   headerAction={r=><FollowAction key={r.id} {...props} record={r}/>}
   actions={feedBackMeta}
   onDoubleTap={()=>likeTrigger.current?.()}
   footer={r=><InlinePrintSocial key={r.id} {...props} record={r} likeTrigger={likeTrigger} onOverlay={next=>setOverlay(next)}/>}/>}
  {overlay&&<SocialOverlay {...props} overlay={overlay} onClose={()=>setOverlay(null)} onOverlay={setOverlay}/>}
 </View></PhotoSplashGate>;
}
function FollowAction(props:Props&{record:any}){
 const {record,api}=props,[busy,setBusy]=useState(false);
 const [following,setFollowing]=useState<boolean|undefined>(record.following);
 const guard=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{setFollowing(record.following);},[record.id,record.following]);
 if(record.owner_id===props.owner)return null;
 async function toggle(){
  if(!props.owner){props.onLogin();return;}
  if(guard.current)return;
  guard.current=true;setBusy(true);
  const next=!following;setFollowing(next);
  try{await api.setFollow(record.owner_id,next);props.onChanged();}
  catch{if(alive.current)setFollowing(!next);}
  finally{if(alive.current)setBusy(false);guard.current=false;}
 }
 return <ReadingAction label={following?t('팔로우 취소'):t('팔로우')} selected={!!following} disabled={busy||(!!props.owner&&following===undefined)} onPress={()=>void toggle()}/>;
}
function InlinePrintSocial(props:Props&{record:any;likeTrigger:React.MutableRefObject<(()=>void)|null>;onOverlay:(v:Overlay)=>void}){
 const {record,api,likeTrigger}=props,c=useThemeColors(),s=useSocialStyles();
 const [liked,setLiked]=useState(!!record.liked);
 const [likeCount,setLikeCount]=useState(Number(record.like_count??0));
 const [saved,setSaved]=useState(!!record.saved);
 const [commentCount,setCommentCount]=useState(Number(record.comment_count??0));
 const [comments,setComments]=useState<any[]>([]);
 const [body,setBody]=useState(''),[sending,setSending]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const pendingId=useRef(Crypto.randomUUID()),guard=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  setLiked(!!record.liked);setLikeCount(Number(record.like_count??0));
  setSaved(!!record.saved);setCommentCount(Number(record.comment_count??0));
 },[record.id,record.liked,record.like_count,record.saved,record.comment_count]);
 useEffect(()=>{
  let active=true;
  void api.rpc('social_comments',{record_id:record.id}).then((res:any)=>{
   if(!active)return;
   const items=Array.isArray(res?.items)?res.items.filter((x:any)=>!x.deleted):[];
   setComments(items.slice(0,2));
  }).catch(()=>{});
  return()=>{active=false;};
 },[api,record.id,props.revision]);
 async function reaction(kind:'like'|'save',forceValue?:boolean){
  if(!props.owner){props.onLogin();return;}
  if(guard.current)return;
  const target=forceValue!==undefined?forceValue:!(kind==='like'?liked:saved);
  if(kind==='like'&&target===liked)return;
  guard.current=true;setBusy(true);setError('');
  if(kind==='like'){setLiked(target);setLikeCount(n=>Math.max(0,n+(target?1:-1)));}
  else setSaved(target);
  try{
   await api.rpc('social_set_reaction',{record_id:record.id,kind,enabled:target});
   props.onChanged();
  }catch(e){
   if(alive.current){
    if(kind==='like'){setLiked(!target);setLikeCount(n=>Math.max(0,n+(target?-1:1)));}
    else setSaved(!target);
    setError(failure(e));
   }
  }finally{if(alive.current)setBusy(false);guard.current=false;}
 }
 likeTrigger.current=()=>{void reaction('like',true);};
 useEffect(()=>()=>{likeTrigger.current=null;},[likeTrigger]);
 async function submitComment(){
  const text=body.trim();
  if(!props.owner){props.onLogin();return;}
  if(!text||sending)return;
  setSending(true);setError('');
  try{
   const id=pendingId.current;
   await api.rpc('social_create_comment',{comment_id:id,record_id:record.id,body:text,parent_id:null});
   if(!alive.current)return;
   pendingId.current=Crypto.randomUUID();
   setBody('');
   setCommentCount(n=>n+1);
   setComments(prev=>[{id,body:text,author:{display_name:t('나')}},...prev].slice(0,2));
   props.onChanged();
  }catch(e){if(alive.current)setError(failure(e));}
  finally{if(alive.current)setSending(false);}
 }
 return <View testID="inline-print-social" style={{gap:6}}>
  {!!error&&<Notice message={error}/>}
  <View style={{flexDirection:'row',alignItems:'center',gap:2,flexWrap:'wrap'}}>
   <IconAction icon="heart" color={liked?'#E11D48':undefined} label={liked?t('좋아요 취소'):t('좋아요')} selected={liked} disabled={busy} onPress={()=>void reaction('like')}/>
   {!!likeCount&&<Text testID="inline-like-count" style={{fontSize:13,fontWeight:'600',color:c.ink,marginRight:6}}>{likeCount}</Text>}
   <IconAction icon="comment" label={t('댓글')} onPress={()=>props.onOverlay({kind:'comments',record})}/>
   {!!commentCount&&<Text testID="inline-comment-count" style={{fontSize:13,fontWeight:'600',color:c.ink,marginRight:6}}>{commentCount}</Text>}
   <IconAction icon="bookmark" label={saved?t('저장 취소'):t('저장')} selected={saved} disabled={busy} onPress={()=>void reaction('save')}/>
   <RecordShare key={record.id} id={record.id} title={record.title} compact/>
   <View style={{marginLeft:'auto'}}>
    <IconAction icon="more" label={t('신고 및 차단')} onPress={()=>props.owner?props.onOverlay({kind:'report',id:record.id,target:'record',record}):props.onLogin()}/>
   </View>
  </View>
  {comments.length>0&&<View testID="inline-comment-preview" style={{gap:3,paddingHorizontal:4}}>
   {comments.map(item=><Text key={item.id} numberOfLines={1} style={{fontSize:13,color:c.ink}}>
    <Text style={{fontWeight:'700'}}>{item.author?.display_name||t('여행자')} </Text>{item.body}
   </Text>)}
   {commentCount>comments.length&&<Pressable accessibilityRole="button" onPress={()=>props.onOverlay({kind:'comments',record})} style={{alignSelf:'flex-start',paddingVertical:2}}>
    <Text style={{fontSize:12,color:c.muted,fontWeight:'600'}}>{msg`댓글 ${commentCount}개 모두 보기`}</Text>
   </Pressable>}
  </View>}
  {props.owner?<View style={{flexDirection:'row',alignItems:'center',gap:6}}>
   <TextInput accessibilityLabel={t('댓글 내용')} placeholder={t('여행 이야기를 남겨보세요')} placeholderTextColor={c.muted} value={body} editable={!sending} maxLength={1000} returnKeyType="send" onSubmitEditing={()=>void submitComment()} style={[s.input,{flex:1,minHeight:40,paddingVertical:8,paddingHorizontal:10,fontSize:Platform.OS==='web'?16:14}]} onChangeText={v=>{if(v!==body)pendingId.current=Crypto.randomUUID();setBody(v);}}/>
   <Action label={sending?t('보내는 중'):t('댓글 보내기')} primary disabled={sending||!body.trim()} onPress={()=>void submitComment()}/>
  </View>:<Action label={t('로그인하고 댓글 쓰기')} onPress={props.onLogin}/>}
 </View>;
}
export function SocialOverlay(props:Props&{overlay:Overlay;onClose:()=>void;onOverlay:(overlay:Overlay)=>void}){
 const {overlay}=props;
 return <SocialModal title={{comments:t('여행 이야기'),profile:t('여행자'),report:t('신고 및 차단'),search:t('여행자 찾기'),notifications:t('알림'),people:t('팔로우')}[overlay.kind]} onClose={props.onClose}>
 {overlay.kind==='comments'?<Comments {...props} record={overlay.record}/>:overlay.kind==='profile'?<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16}}><SocialProfile key={overlay.id} {...props} target={overlay.id!}/></ScrollView>:overlay.kind==='report'?<Report {...props}/>:overlay.kind==='search'?<People {...props} search/>:overlay.kind==='people'?<People {...props} kind={overlay.people}/>:<Notifications {...props}/>}
 </SocialModal>;
}
function Comments(props:Props&{record:any;onOverlay:(o:Overlay)=>void}){
 const s=useSocialStyles();

 const page=useSocialPage(props.api,'social_comments',{record_id:props.record.id},props.revision),[body,setBody]=useState(''),[parent,setParent]=useState<string|null>(null),[editing,setEditing]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const pending=useRef(Crypto.randomUUID()),guard=useRef(false),alive=useRef(true);useEffect(()=>()=>{alive.current=false;},[]);
 async function mutate(action:()=>Promise<any>,clear=false){if(guard.current)return;guard.current=true;setBusy(true);setError('');try{await action();if(alive.current){if(clear){setBody('');setParent(null);setEditing(null);pending.current=Crypto.randomUUID();}props.onChanged();}}catch(e){if(alive.current)setError(failure(e));}finally{guard.current=false;if(alive.current)setBusy(false);}}
 return <><FlatList data={page.items} keyExtractor={c=>c.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16}} renderItem={({item:c})=><View style={[s.section,c.parent_id&&{marginLeft:20,borderLeftWidth:2,paddingLeft:12,borderColor:'#DCE7E8'}]}><View style={s.row}><SocialAvatar api={props.api} author={c.author} size={32}/><Text style={{...s.text,fontWeight:'700'}}>{c.deleted?t('삭제된 댓글'):c.author?.display_name||t('여행자')}</Text></View>{c.parent_id&&<Text style={s.muted}>{t("답글")}</Text>}<Text style={s.text}>{c.deleted?t('작성자가 댓글을 삭제했어요.'):c.body}</Text><View style={[s.row,{flexWrap:'wrap'}]}>{!c.parent_id&&<Action label={t("답글 쓰기")} disabled={busy} onPress={()=>{if(!props.owner){props.onLogin();return;}setParent(c.id);setEditing(null);setBody('');pending.current=Crypto.randomUUID();}}/>}{props.owner===c.author?.id&&!c.deleted&&<Action label={t("댓글 수정")} disabled={busy} onPress={()=>{setEditing(c.id);setBody(c.body);setParent(null);}}/>}{(props.owner===c.author?.id||props.owner===props.record.owner_id)&&!c.deleted&&<Action label={t("댓글 삭제")} disabled={busy} onPress={()=>void mutate(()=>props.api.rpc('social_delete_comment',{comment_id:c.id}))}/>} {!c.deleted&&props.owner&&props.owner!==c.author?.id&&<Action label={t("댓글 신고")} onPress={()=>props.onOverlay({kind:'report',target:'comment',id:c.id})}/>}</View></View>} ListFooterComponent={<PageTail page={page}/>}/>
  <View style={{padding:12,borderTopWidth:1,borderColor:'#E5EBED',gap:8}}>{!!error&&<Notice message={error}/>} {(parent||editing)&&<View style={s.row}><Text style={s.muted}>{editing?t('댓글 수정 중'):t('답글 작성 중')}</Text><Action label={t("작성 취소")} disabled={busy} onPress={()=>{setBody('');setParent(null);setEditing(null);pending.current=Crypto.randomUUID();}}/></View>}{props.owner?<><TextInput accessibilityLabel={t("댓글 내용")} placeholder={t("여행 이야기를 남겨보세요")} value={body} editable={!busy} maxLength={1000} multiline style={[s.input,{maxHeight:120}]} onChangeText={value=>{if(value!==body)pending.current=Crypto.randomUUID();setBody(value);}}/><Action label={busy?t('보내는 중'):t('댓글 보내기')} primary disabled={busy||!body.trim()} onPress={()=>void mutate(()=>editing?props.api.rpc('social_edit_comment',{comment_id:editing,body}):props.api.rpc('social_create_comment',{comment_id:pending.current,record_id:props.record.id,body,parent_id:parent}),true)}/></>:<Action label={t("로그인하고 댓글 쓰기")} onPress={props.onLogin}/>}</View>
 </>;
}
function Report(props:Props&{overlay:Overlay;onClose:()=>void}){
 const s=useSocialStyles();

 const [reason,setReason]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),id=useRef(Crypto.randomUUID()),guard=useRef(false),live=useRef(true);useEffect(()=>()=>{live.current=false;},[]);
 async function send(block=false){if(!props.owner){props.onLogin();return;}if(guard.current)return;guard.current=true;setBusy(true);try{if(block)await props.api.rpc('social_set_block',{target_id:props.overlay.record?.owner_id??props.overlay.id,enabled:true});else await props.api.rpc('social_report',{report_id:id.current,target_kind:props.overlay.target,target_id:props.overlay.id,reason});if(live.current){props.onChanged(block);props.onClose();}}catch(e){if(live.current)setError(failure(e));}finally{guard.current=false;if(live.current)setBusy(false);}}
 const canBlock=props.overlay.target==='profile'||props.overlay.record?.owner_id&&props.overlay.record.owner_id!==props.owner;
 return <ScrollView contentContainerStyle={{padding:20,gap:16}} keyboardShouldPersistTaps="handled"><Text style={s.text}>{t("신고 내용은 다른 여행자에게 공개되지 않습니다. 운영자가 확인할 수 있도록 사유를 적어 주세요.")}</Text><TextInput accessibilityLabel={t("신고 사유")} multiline maxLength={500} value={reason} onChangeText={value=>{id.current=Crypto.randomUUID();setReason(value);}} editable={!busy} style={[s.input,{minHeight:120}]}/>{!!error&&<Notice message={error}/>}<Action label={t("신고 제출")} primary disabled={busy||!reason.trim()} onPress={()=>void send()}/>{canBlock&&<><Text style={s.muted}>{t("차단하면 서로의 공개 기록과 반응을 볼 수 없고 팔로우·친구 관계가 해제됩니다.")}</Text><Action label={t("이 여행자 차단")} disabled={busy} onPress={()=>void send(true)}/></>}</ScrollView>;
}
function People(props:Props&{search?:boolean;kind?:string;onOverlay:(o:Overlay)=>void}){
 const s=useSocialStyles();

 const [input,setInput]=useState(''),[query,setQuery]=useState(''),[kind,setKind]=useState(props.kind||(props.search?'directory':'following'));
 const [pending,setPending]=useState<string|null>(null),[error,setError]=useState('');
 const lock=useRef(false);
 const searching=kind==='directory'&&!!query;
 const page=useSocialPage(props.api,searching?'social_search':'social_people',searching?{query}:{kind},props.revision);
 async function toggle(item:any){
  if(lock.current||item.following===undefined)return;
  lock.current=true;setPending(item.id);setError('');
  try{
   await props.api.setFollow(item.id,!item.following);
   props.onChanged();
  }catch(e){setError(failure(e));}
  finally{lock.current=false;setPending(null);}
 }
 return <><View style={{padding:16,gap:12}}>
  <View style={[s.row,{flexWrap:'wrap'}]}>{[['directory',t('여행자 찾기')],['following',t('팔로잉')],['followers',t('팔로워')],['blocked',t('차단한 계정')]].map(([v,label])=><Action key={v} label={label} primary={kind===v} selected={kind===v} onPress={()=>setKind(v)}/>)}</View>
  {kind==='directory'&&<><TextInput accessibilityLabel={t("여행자 검색")} value={input} onChangeText={setInput} maxLength={100} placeholder={t("닉네임 또는 유저 ID")} style={s.input} onSubmitEditing={()=>setQuery(input.trim())}/><Action label={t("검색하기")} onPress={()=>setQuery(input.trim())}/></>}
  {!!error&&<Notice message={error}/>}
 </View>
 <FlatList data={page.items} keyExtractor={p=>p.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:16}} renderItem={({item})=>{
  const traveler=[item.display_name,item.user_code].filter(Boolean).join(' · ');
  const follow=item.following?t('팔로우 해제'):t('팔로우');
  return <View style={[s.row,s.section,{flexDirection:'row'}]}>
  <SocialAvatar api={props.api} author={item}/>
  <Pressable accessibilityRole="button" disabled={kind==='blocked'} accessibilityLabel={msg`${traveler} 프로필`} onPress={()=>props.onOverlay({kind:'profile',id:item.id})} style={{flex:1,minHeight:48}}><Text style={s.text}>{item.display_name}</Text><Text style={s.muted}>{item.user_code}</Text></Pressable>
  {kind==='blocked'?<Unblock {...props} id={item.id} traveler={traveler}/>:item.id!==props.owner&&<Action label={follow} accessibilityLabel={follow+' · '+traveler} disabled={pending!==null||item.following===undefined} onPress={()=>void toggle(item)}/>}
 </View>;}} ListEmptyComponent={!page.loading&&!page.error?<Text style={s.muted}>{t("표시할 여행자가 없어요.")}</Text>:null} ListFooterComponent={<PageTail page={page}/>}/></>;
}
function Unblock(props:Props&{id:string;traveler:string}){
 const s=useSocialStyles();
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 return <View>
  <Action label={t('차단 해제')} accessibilityLabel={t('차단 해제')+' · '+props.traveler} disabled={busy} onPress={()=>{
   setBusy(true);
   void props.api.rpc('social_set_block',{target_id:props.id,enabled:false}).then(()=>props.onChanged(true)).catch(e=>setError(failure(e))).finally(()=>setBusy(false));
  }}/>
  {!!error&&<Text style={s.muted}>{error}</Text>}
 </View>;
}
function Notifications(props:Props&{onOverlay:(o:Overlay)=>void;onClose:()=>void}){
 const s=useSocialStyles();

 const page=useSocialPage(props.api,'social_notifications',{},props.revision),[error,setError]=useState(''),busy=useRef(false),live=useRef(true);useEffect(()=>()=>{live.current=false;},[]);
 async function open(item:any){if(busy.current)return;busy.current=true;try{await props.api.rpc('social_read_notifications',{notification_ids:[item.id]});if(!live.current)return;if(item.record_id){const record=await props.api.rpc('social_record_item',{record_id:item.record_id});if(live.current){props.onClose();props.onOpen(record);}}else props.onOverlay({kind:'profile',id:item.actor.id});}catch(e){if(live.current)setError(failure(e));}finally{busy.current=false;}}
 return <><Text style={[s.muted,{padding:16}]}>{t("읽지 않은 알림")} {page.unread}{t("개")}</Text>{!!error&&<Notice message={error}/>}<FlatList data={page.items} keyExtractor={n=>n.id} contentContainerStyle={{padding:16}} renderItem={({item})=><Pressable accessibilityRole="button" onPress={()=>void open(item)} style={[s.section,s.row]}><SocialAvatar api={props.api} author={item.actor}/><View style={{flex:1}}><Text style={s.text}>{item.actor?.display_name||t('여행자')}{item.kind==='like'?t('님이 좋아요를 눌렀어요'):item.kind==='follow'?t('님이 팔로우했어요'):t('님이 댓글을 남겼어요')}</Text><Text numberOfLines={2} style={s.muted}>{item.body||item.title}</Text>{!item.read_at&&<Text style={{color:'#146F75',fontSize:12}}>{t("읽지 않음")}</Text>}</View></Pressable>} ListFooterComponent={<PageTail page={page}/>}/></>;
}
function releasePickedPhoto(uri:string){
 if(Platform.OS==='web'){if(uri.startsWith('blob:'))URL.revokeObjectURL(uri);}
 else try{new File(uri).delete();}catch{}
}

export function SocialProfile(props:Props&{target:string;publicPreview?:boolean;onPublicPreview?:()=>void;onOverlay:(o:Overlay)=>void;editingProfile?:boolean;onEditing?:(value:boolean)=>void;headerActions?:React.ReactNode;onCreate?:()=>void;children?:React.ReactNode;snapshot?:React.MutableRefObject<PageSnapshot|null>;onSummaryReady?:()=>void}){
 const s=useSocialStyles(),colors=useThemeColors();

 const [profile,setProfile]=useState<any>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[edit,setEdit]=useState(false),[name,setName]=useState(''),[bio,setBio]=useState(''),[avatar,setAvatar]=useState<string|null>(null),[avatarMode,setAvatarMode]=useState('keep'),[attempt,setAttempt]=useState(0),guard=useRef(false),live=useRef(true);
 const [crop,setCrop]=useState<string|null>(null);
 useEffect(()=>()=>{if(crop)releasePickedPhoto(crop);},[crop]);
 const preview=props.editingProfile??edit;
 const wide=useWindowDimensions().width>=900;

 const editing=useRef(false);function editProfile(value:boolean){editing.current=value;setEdit(value);props.onEditing?.(value);}
 const page=useSocialPage(props.api,'social_profile_records',{target_id:props.target},props.revision,props.snapshot);
 useEffect(()=>{if(!profile||page.loading||edit)return;const frame=requestAnimationFrame(()=>props.onSummaryReady?.());return()=>cancelAnimationFrame(frame);},[profile,page.loading,page.items,edit,props.onSummaryReady]);
 useEffect(()=>{let active=true;live.current=true;setError('');void props.api.rpc('social_profile',{target_id:props.target}).then(p=>{if(active){setProfile(p);if(!editing.current||!profile){setName(p.display_name);setBio(p.bio);}}}).catch(e=>{if(active){if([401,403,404].includes(e.status))setProfile(null);setError(failure(e));}});return()=>{active=false;live.current=false;};},[props.api,props.target,props.revision,attempt]);
 async function run(work:()=>Promise<any>){if(guard.current)return;guard.current=true;setBusy(true);setError('');try{await work();}catch(e){if(live.current)setError(failure(e));}finally{guard.current=false;if(live.current)setBusy(false);}}
 const upload=useRef<{id:string;bytes:ArrayBuffer;mime:string}|null>(null),[uploadPending,setUploadPending]=useState(false);
 const photoUri=useRef<string|null>(null);
 function discardPhoto(){
  if(photoUri.current)releasePickedPhoto(photoUri.current);
  photoUri.current=null;upload.current=null;
 }
 useEffect(()=>discardPhoto,[]);
 useEffect(()=>{
  if(preview&&profile&&!editing.current){setName(profile.display_name);setBio(profile.bio??'');editing.current=true;}
  if(!preview){editing.current=false;setEdit(false);setCrop(null);discardPhoto();setAvatar(null);setAvatarMode('keep');setUploadPending(false);}
 },[preview,!!profile]);
 async function sendUpload(){const pending=upload.current;if(!pending)return;const result=await props.api.request('/functions/v1/profile-avatar?upload_id='+pending.id,'POST',pending.bytes,pending.mime);if(live.current&&upload.current===pending){setAvatar(result.avatar_id);setAvatarMode('upload');upload.current=null;setUploadPending(false);}}
 async function pick(){
  const result=await DocumentPicker.getDocumentAsync({type:['image/jpeg','image/png'],multiple:false,copyToCacheDirectory:true,base64:false});
  if(result.canceled)return;
  const file=result.assets[0];
  let retained=false;
  try{
   if(!live.current||!editing.current)return;
   const source=Platform.OS==='web'?file.file:new File(file.uri);
   if(!source||source.size>5*1024*1024)throw new Error(t('프로필 사진은 5 MiB 이하로 선택해 주세요.'));
   const dims=await imageSize(file.uri);if(dims.width*dims.height>20_000_000)throw new Error(t('사진 해상도가 너무 높아요.'));
   if(live.current&&editing.current){setCrop(file.uri);retained=true;}
  }finally{if(!retained)releasePickedPhoto(file.uri);}
 }
 async function acceptCrop(uri:string){
   setCrop(null);
   const bytes=Platform.OS==='web'?await (await fetch(uri)).arrayBuffer():await new File(uri).arrayBuffer();
   if(!live.current||!editing.current){releasePickedPhoto(uri);return;}
   if(bytes.byteLength>5*1024*1024){releasePickedPhoto(uri);throw new Error(t('프로필 사진은 5 MiB 이하로 선택해 주세요.'));}
   discardPhoto();photoUri.current=uri;
   upload.current={id:Crypto.randomUUID(),bytes,mime:'image/jpeg'};
   setUploadPending(true);await sendUpload();
 }
 function save(){
  void run(async()=>{
   await props.api.rpc('social_update_profile',{display_name:name,bio,avatar_mode:avatarMode,avatar_id:avatarMode==='upload'?avatar:null});
   if(live.current){editProfile(false);discardPhoto();props.onChanged();}
  });
 }
 const own=props.owner===props.target;
 const displayBio=preview?bio:profile?.bio;
 const header=profile&&<>
  {props.headerActions&&<View style={[s.row,{justifyContent:'space-between',borderBottomWidth:1,borderColor:colors.line,paddingBottom:6}]}><View style={[s.row,{gap:8}]}><BrandMark/><Text style={s.heading}>{t('여행가봥')}</Text></View>{props.headerActions}</View>}
  <View style={[s.row,{gap:16}]}>{preview&&(uploadPending||avatarMode!=='keep')?<Avatar size={68} url={uploadPending||avatarMode==='upload'?photoUri.current:avatarMode==='google'?props.googlePhoto:null}/>:<SocialAvatar api={props.api} author={profile} size={68}/>}
   <View style={{flex:1,gap:3}}><Text accessibilityRole="header" style={[s.heading,{fontSize:27,lineHeight:35}]}>{preview?name.trim():profile.display_name}</Text><Text selectable style={s.muted}>@{profile.user_code}</Text></View>
  </View>
  {profile.companion&&<OutfitBadge outfit={profile.companion}/>}
  {!!displayBio&&<Text style={s.text}>{displayBio}</Text>}
  <View style={[s.row,{gap:8,borderTopWidth:1,borderBottomWidth:1,borderColor:colors.line,paddingVertical:12}]}>{[[t('여행'),profile.travel_count],[t('팔로잉'),profile.following_count],[t('팔로워'),profile.follower_count]].map(([label,count])=>{
   const stat=<><Text style={{color:colors.ink,fontFamily:bookType,fontSize:30,lineHeight:36}}>{count}</Text><Text style={s.muted}>{label}</Text></>;
   if(own&&!preview&&label!==t('여행'))return <Pressable style={{flex:1}} key={label} accessibilityRole="button" accessibilityLabel={msg`${label} ${count}명`} onPress={()=>props.onOverlay({kind:'people',people:label===t('팔로워')?'followers':'following'})}>{stat}</Pressable>;
   return <View key={label} style={{flex:1}}>{stat}</View>;
  })}</View></>;

 return <View style={{gap:16}}>{!profile&&props.headerActions&&<View style={{alignSelf:'flex-end'}}>{props.headerActions}</View>}{!!error&&<Notice message={error} retry={()=>setAttempt(x=>x+1)}/>}{!profile&&!error&&<PaperSkeleton label={t("프로필 불러오는 중")}/>}{profile&&<>
 {preview&&<Text accessibilityRole="header" style={s.title}>{t("프로필 편집")}</Text>}
 <View style={{flexDirection:preview&&wide?'row':'column',alignItems:'stretch',gap:16}}><View testID={preview?'profile-preview':undefined} style={preview?{flex:wide?1:undefined,alignSelf:wide?'flex-start':'stretch',gap:12,padding:18,borderRadius:16,borderWidth:1,borderColor:colors.line,backgroundColor:colors.warm}:{gap:16,paddingVertical:8}}>{preview&&<Text style={s.muted}>{t('프로필 미리보기')}</Text>}{header}</View>
 {!preview&&!props.publicPreview&&(own?<View style={[s.row,{flexWrap:'wrap'}]}><Action label={t("프로필 편집")} disabled={busy} onPress={()=>{editProfile(true);setName(profile.display_name);setBio(profile.bio??'');setAvatarMode('keep');setAvatar(null);discardPhoto();setUploadPending(false);}}/>{props.onPublicPreview&&<Action label={t('공개 프로필 미리보기')} onPress={props.onPublicPreview}/>}<Action label={t("팔로잉 관리")} onPress={()=>props.onOverlay({kind:'people',people:'following'})}/><IconAction icon="bell" label={t("알림")} onPress={()=>props.onOverlay({kind:'notifications'})}/></View>:<View style={[s.row,{flexWrap:'wrap'}]}><Action label={profile.following?t('팔로잉 취소'):t('팔로우')} primary={!profile.following} disabled={busy} onPress={()=>props.owner?void run(async()=>{await props.api.setFollow(props.target,!profile.following);if(live.current)props.onChanged();}):props.onLogin()}/><Action label={t("신고 및 차단")} onPress={()=>props.owner?props.onOverlay({kind:'report',target:'profile',id:props.target}):props.onLogin()}/></View>)}
 {preview&&<View style={[s.section,{gap:12,flex:wide?1:undefined}]}>
   <Text style={s.text}>{t("프로필 이름")}</Text>
   <TextInput accessibilityLabel={t("프로필 이름")} value={name} onChangeText={v=>{editing.current=true;setName(v);}} maxLength={30} editable={!busy} style={s.input}/>
   <Text style={s.text}>{t("프로필 소개")}</Text>
   <TextInput accessibilityLabel={t("프로필 소개")} value={bio} onChangeText={v=>{editing.current=true;setBio(v);}} maxLength={150} multiline editable={!busy} style={[s.input,{minHeight:90,textAlignVertical:'top'}]}/>
   <Text style={s.muted}>{bio.length} / 150</Text>
   <Action label={t("프로필 사진 선택")} disabled={busy} onPress={()=>void run(pick)}/>
   {uploadPending&&<Action label={t("사진 업로드 다시 시도")} disabled={busy} onPress={()=>void run(sendUpload)}/>}
   {avatarMode==='upload'&&<Text style={s.muted}>{t("새 사진을 준비했어요. 저장하면 적용됩니다.")}</Text>}
   <View style={[s.row,{flexWrap:'wrap'}]}>
    <Action label={t("기본 사진")} disabled={busy} onPress={()=>{setAvatarMode('none');discardPhoto();setUploadPending(false);}}/>
   <Action label={t("Google 사진")} disabled={busy||!props.googlePhoto} onPress={()=>{setAvatarMode('google');discardPhoto();setUploadPending(false);}}/>
   </View>
   {crop&&<PhotoCrop uri={crop} square onCancel={()=>setCrop(null)} onApply={result=>void run(()=>acceptCrop(result.uri))}/>}
   <Action label={t("프로필 저장")} primary disabled={busy||uploadPending||!name.trim()} onPress={save}/>
   <Action label={t("편집 취소")} disabled={busy} onPress={()=>{editProfile(false);setAvatar(null);setAvatarMode('keep');discardPhoto();setUploadPending(false);}}/>
 </View>}</View>
 {!preview&&<><View style={[s.row,{borderTopWidth:1,borderColor:colors.line,paddingTop:12}]}><JournalIcon name="grid" size={17}/><Text accessibilityRole="header" style={[s.text,{fontWeight:'600'}]}>{own?t('최근 여행'):t('공개 여행일기')}</Text></View><View testID="profile-photo-grid" style={[s.grid,{gap:0}]}>{page.items.map(r=><Pressable key={r.id} accessibilityRole="button" accessibilityLabel={`${r.title||t('여행 기록')} ${r.start_date}`} accessibilityHint={r.visibility==='private'?t('나만 보는 기록'):undefined} disabled={props.disabled||props.publicPreview} onPress={()=>props.onOpen(r)} style={{width:'33.3333%',padding:1}}><View style={{width:'100%',aspectRatio:1,overflow:'hidden',backgroundColor:colors.warm}}><SocialPhoto api={props.api} id={r.cover_photo_id} fit="cover" label={r.title||t('여행 사진')} style={{width:'100%',height:'100%'}}/>{r.visibility==='private'&&<View style={{position:'absolute',bottom:4,right:4,backgroundColor:colors.sheet,padding:3,borderRadius:4}}><JournalIcon name="lock" size={12}/></View>}</View></Pressable>)}</View>{own&&props.onCreate&&!page.items.length&&!page.loading&&!page.error?<View style={{alignItems:'center',paddingVertical:32,gap:14}}><JournalIcon name="album" size={32}/><Text style={s.heading}>{t("첫 여행 사진을 남겨보세요")}</Text><Action primary label={t("여행 기록 만들기")} onPress={props.onCreate}/></View>:<PageTail page={page}/>}</>}
 </>}{props.children}</View>;
}
export function SocialAccount(props:Props&{editingProfile?:boolean;onEditing?:(value:boolean)=>void;headerActions?:React.ReactNode;onCreate?:()=>void;children?:React.ReactNode;snapshot?:React.MutableRefObject<PageSnapshot|null>;onSummaryReady?:()=>void}){
 const [overlay,setOverlay]=useState<Overlay|null>(null),[publicPreview,showPublicPreview]=useState(false);
 const anonymous=useMemo(()=>new TravelApi(props.api.url,process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY??''),[props.api.url]);
 return <><SocialProfile onPublicPreview={()=>showPublicPreview(true)} {...props} target={props.owner!} onOverlay={setOverlay}/>{props.children}{publicPreview&&<SocialModal title={t('공개 프로필 미리보기')} onClose={()=>showPublicPreview(false)}><ScrollView contentContainerStyle={{padding:16}}><SocialProfile publicPreview api={anonymous} target={props.owner!} revision={props.revision} onChanged={()=>{}} onLogin={props.onLogin} onOpen={props.onOpen} onOverlay={setOverlay}/></ScrollView></SocialModal>}{overlay&&<SocialOverlay {...props} overlay={overlay} onOverlay={setOverlay} onClose={()=>setOverlay(null)}/>}</>;
}
