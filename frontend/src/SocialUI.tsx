import TravelSheet from './TravelSheet';
import {PaperSkeleton} from './AlbumPage';
import {useThemeStyles,useThemeColors,type ThemeColors} from './ThemeContext';
import {t} from './translate';
import {recordShareUrl} from './recordShareUrl';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,KeyboardAvoidingView,Platform,Share,StyleSheet,TextInput,View} from 'react-native';
import Text from './FontText';
import Pressable from './Feedback';
import Avatar from './Avatar';
import {JournalIcon} from './Journal';
import {temporaryReadFailure,type TravelApi} from './api';
import {isPhotoLoaded,markPhotoLoaded} from './photoPrefetch';
import {cachePhotoFromUrl,peekCachedPhoto,removeCachedPhoto} from './photoDiskCache';
import TravelPhotoImage from './TravelPhotoImage';
const makeSocialStyles=(c:ThemeColors)=>StyleSheet.create({
 title:{fontSize:22,lineHeight:28,letterSpacing:-.6,fontWeight:'700',color:c.ink},heading:{fontSize:18,lineHeight:24,letterSpacing:-.4,fontWeight:'700',color:c.ink},text:{fontSize:15,lineHeight:24,color:c.ink},muted:{fontSize:13,lineHeight:21,color:c.muted},
 input:{minHeight:48,borderWidth:1,borderColor:c.line,borderRadius:10,padding:12,fontSize:16,color:c.ink,backgroundColor:c.sheet},row:{flexDirection:'row',alignItems:'center',gap:10},section:{paddingVertical:14,gap:8,borderBottomWidth:1,borderColor:c.line},
 button:{minHeight:48,minWidth:48,paddingHorizontal:14,paddingVertical:12,borderRadius:8,borderWidth:1,borderColor:c.line,justifyContent:'center',alignItems:'center',backgroundColor:c.sheet},error:{padding:16,backgroundColor:c.errorSurface,borderRadius:10,gap:8},grid:{flexDirection:'row',flexWrap:'wrap',gap:2},
});
export const useSocialStyles=()=>useThemeStyles(makeSocialStyles);
export function Action({label,accessibilityLabel=label,onPress,disabled=false,primary=false,selected=false,destructive=false}:{label:string;accessibilityLabel?:string;onPress:()=>void;disabled?:boolean;primary?:boolean;selected?:boolean;destructive?:boolean}){
 const socialStyles=useSocialStyles();const c=useThemeColors();
return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{disabled,selected}} disabled={disabled} onPress={onPress} style={[socialStyles.button,selected&&{backgroundColor:c.warm},primary&&{backgroundColor:destructive?'#A64436':'#202720',borderColor:destructive?'#A64436':'#202720'},disabled&&{opacity:.5}]}><Text style={{fontSize:14,fontWeight:'600',color:primary?'#FFFFFF':c.ink}}>{label}</Text></Pressable>;}
export function IconAction({label,icon,onPress,selected,disabled,color}:{label:string;icon:string;onPress:()=>void;selected?:boolean;disabled?:boolean;color?:string}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress} style={{alignItems:'center',justifyContent:'center',opacity:disabled?.4:1}}>
  <JournalIcon name={icon} color={color} solid={selected} size={24}/>
 </Pressable>;
}
export function failure(error:any){return error?.serverCode==='PGRST202'||error?.status===404?t('새 소셜 기능을 사용할 수 없어요. 서버 업데이트 또는 기록 공개 상태를 확인해 주세요.'):error?.serverCode==='P0001'?t('요청이 많아요. 잠시 후 다시 시도해 주세요.'):error?.message?t(error.message):t('불러오지 못했어요. 다시 시도해 주세요.');}
export function Notice({message,retry,retryLabel=t('다시 불러오기')}:{message:string;retry?:()=>void;retryLabel?:string}){
 const socialStyles=useSocialStyles();
return <View style={socialStyles.error}><Text accessibilityRole="alert" style={socialStyles.text}>{message}</Text>{retry&&<Action label={retryLabel} onPress={retry}/>}</View>;}
export function SocialModal({title,children,onClose}:{title:string;children:React.ReactNode;onClose:()=>void}){
 return <TravelSheet title={title} onClose={onClose}><KeyboardAvoidingView style={{flex:1,minHeight:0}} enabled={Platform.OS!=='web'} behavior={Platform.OS==='ios'?'padding':'height'}>{children}</KeyboardAvoidingView></TravelSheet>;
}
export function ReadingAction({label,caption=label,selected,disabled,onPress}:{label:string;caption?:string;selected?:boolean;disabled?:boolean;onPress:()=>void}){
 const c=useThemeColors();
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected,disabled}} aria-pressed={selected} disabled={disabled} onPress={onPress}
  style={{paddingHorizontal:6,justifyContent:'center',alignItems:'center',opacity:disabled ? 0.55 : 1}}>
  <Text style={{color:c.ink,fontSize:14,fontWeight:selected?'700':'500',textDecorationLine:selected?'underline':'none'}}>{caption}</Text>
 </Pressable>;
}

export function RecordShare({id,title,compact=false}:{id:string;title?:string|null;compact?:boolean}){
 const colors=useThemeColors(),styles=useSocialStyles();
 const [feedback,setFeedback]=useState<'options'|'copied'|'manual'|null>(null);

 async function share(){
  const url=recordShareUrl(id);
  try{
   if(Platform.OS!=='web'){
    await Share.share(Platform.OS==='ios'?{url}:{message:url});return;
   }
   if(navigator.share){await navigator.share({url,title:title||t('여행 기록')});return;}
   await navigator.clipboard.writeText(url);
   setFeedback('copied');
  }catch(error){
   if((error as Error)?.name!=='AbortError')setFeedback('manual');
  }
 }
 return <>
  {compact?<IconAction icon="share" label={t('공유')} onPress={()=>setFeedback('options')}/>:<Action label={t('공개 기록 공유')} onPress={()=>setFeedback('options')}/>}
  {feedback&&<SocialModal title={t('공개 기록 공유')} onClose={()=>setFeedback(null)}>
   <View style={{padding:20,gap:12}}>
    <Text style={styles.text}>{t('로그인 없이 이 공개 여행 기록을 볼 수 있어요.')}</Text>
    <TextInput accessibilityLabel={t('공유 링크')} readOnly selectTextOnFocus value={recordShareUrl(id)} style={{color:colors.ink,padding:12,minHeight:48,borderColor:colors.line,borderWidth:1,borderRadius:8}}/>
    <Action label={t(Platform.OS==='web'&&typeof navigator.share!=='function'?'링크 복사':'공유하기')} onPress={()=>void share()}/>
    {feedback==='copied'&&<Text accessibilityLiveRegion="polite">{t('공유 링크를 복사했어요.')}</Text>}
    {feedback==='manual'&&<Text accessibilityLiveRegion="polite">{t('링크를 선택해 복사하세요.')}</Text>}
   </View>
  </SocialModal>}
 </>;
}
type SocialAvatarProps={author:any;api:TravelApi;size?:number};
export function SocialAvatar(props:SocialAvatarProps){
 return <SignedAvatar key={JSON.stringify([props.api.url,props.api.viewerId,props.author?.id,props.author?.avatar_id])} {...props}/>;
}
function SignedAvatar({author,api,size=40}:SocialAvatarProps){
 const initial=author?.avatar_id&&author?.id?api.peekAvatarUrl(author.id,author.avatar_id)??null:null;
 const [url,setUrl]=useState<string|null>(initial);
 useEffect(()=>{
  let live=true;
  if(author?.avatar_id&&author?.id){
   const cached=api.peekAvatarUrl(author.id,author.avatar_id);
   if(cached){setUrl(cached);return;}
   void api.avatarUrl(author.id,author.avatar_id).then(value=>{if(live)setUrl(value);}).catch(e=>{if(live&&!temporaryReadFailure(e))setUrl(null);});
  }
  return()=>{live=false;};
 },[api,author?.id,author?.avatar_id]);
 return <Avatar identity={author?.avatar_id} url={author?.avatar_id?url:author?.avatar_url} size={size}/>;
}
type SocialPhotoProps={id?:string;api:TravelApi;style:any;label:string;blurRadius?:number;onReady?:(uri:string,width:number,height:number)=>void;initialUri?:string;variant?:'thumbnail'|'original';fit?:'contain'|'cover';frame?:(image:React.ReactNode)=>React.ReactNode};
export function SocialPhoto(props:SocialPhotoProps){
 return <SignedPhoto key={JSON.stringify([props.api.url,props.api.viewerId,props.id,props.variant])} {...props}/>;
}
function SignedPhoto({id,api,style,label,frame,fit='cover',onReady,initialUri,variant='thumbnail',blurRadius=0}:SocialPhotoProps){
 const socialStyles=useSocialStyles(),c=useThemeColors();
 const diskUrl=id?peekCachedPhoto(api.viewerId,id,variant):undefined;
 const cachedUrl=diskUrl||(id?api.peekPhotoUrl(id,variant):undefined);
 const fallbackPreview=initialUri||(id&&variant==='original'?(peekCachedPhoto(api.viewerId,id,'thumbnail')||api.peekPhotoUrl(id,'thumbnail')):undefined);
 const startUrl=cachedUrl||(variant==='thumbnail'?initialUri:undefined)||'';
 const [source,setSource]=useState(()=>({url:startUrl,retry:0}));
 const [loaded,setLoaded]=useState(()=>!!diskUrl||isPhotoLoaded(startUrl)||isPhotoLoaded(fallbackPreview));
 const [error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const first=useRef(true);
 useEffect(()=>{
  let live=true;
  setError(false);
  if(attempt>0&&id){removeCachedPhoto(api.viewerId,id,variant);api.invalidatePhotoUrl(id,variant);}
  const hit=attempt===0&&id?(peekCachedPhoto(api.viewerId,id,variant)||api.peekPhotoUrl(id,variant)):undefined;
  const useInitial=first.current&&initialUri&&variant==='thumbnail';
  first.current=false;
  if(hit){
   setSource(prev=>prev.url===hit&&prev.retry===attempt?prev:{url:hit,retry:attempt});
   if(hit.startsWith('file://')||isPhotoLoaded(hit))setLoaded(true);
   return()=>{live=false;};
  }
  if(id&&!useInitial)void api.photoUrl(id,variant).then(value=>{
   if(!live)return;
   setSource({url:value,retry:attempt});
   if(isPhotoLoaded(value))setLoaded(true);
  }).catch(e=>{
   if(!live)return;
   if(!temporaryReadFailure(e)){setSource({url:'',retry:0});setLoaded(false);}
   setError(true);
  });
  return ()=>{live=false;};
 },[id,api,attempt,initialUri,variant]);
 const activeUrl=source.url||fallbackPreview||'';
 const image=activeUrl?<TravelPhotoImage uri={activeUrl} retry={source.retry} preview={fallbackPreview} label={label} fit={fit} blur={blurRadius}
  onLoad={(src,w,h)=>{
   markPhotoLoaded(src);
   setLoaded(true);
   if(id&&src&&!src.startsWith('file://'))void cachePhotoFromUrl(api.viewerId,id,variant,src);
   if(w&&h)onReady?.(src,w,h);
  }}
  onError={()=>{
   if(source.url){
    if(source.url.startsWith('file://')&&id){
     removeCachedPhoto(api.viewerId,id,variant);
     setAttempt(x=>x+1);
     return;
    }
    if(id)api.invalidatePhotoUrl(id,variant);
    setError(true);
   }
  }}/>:null;
 return <View pointerEvents="box-none" style={[{backgroundColor:fit==='contain'?c.paper:c.warm,justifyContent:'center',alignItems:'center'},style]}>
  {image&&<View pointerEvents={frame?'auto':'none'} style={StyleSheet.absoluteFill}>{frame?frame(image):image}</View>}
  {error?<><View pointerEvents="none"><Text style={socialStyles.muted}>{onReady?t('사진 정보 보기'):t('사진을 불러오지 못했어요.')}</Text></View>
   <View style={{position:'absolute',bottom:4,right:4}}><Action label={t("사진 다시 불러오기")} onPress={()=>setAttempt(x=>x+1)}/></View></>
   :!id?<Text style={socialStyles.muted}>{t("사진")}</Text>
   :!loaded&&<View pointerEvents="none"><PaperSkeleton label={t('사진 불러오는 중')}/></View>}
 </View>;
}
export type PageSnapshot={count:number;offset:number;key:string;print?:import('./PhotoWall').PrintPosition|null;items?:any[];cursor?:any;revision?:number};
export function useSocialPage(api:TravelApi,name:string|null,args:Record<string,unknown>,revision:number,snapshot?:React.MutableRefObject<PageSnapshot|null>){
 const identity=JSON.stringify(args),key=name+identity;
 const displayKey=JSON.stringify([api.url,api.viewerId,name,name==='social_ranked_feed'?args.mode:args]);
 const cachedSnap=snapshot?.current?.key===key&&Array.isArray(snapshot.current.items)&&snapshot.current.items.length?snapshot.current:null;
 const [items,setItems]=useState<any[]>(()=>cachedSnap?.items??[]),[cursor,setCursor]=useState<any>(()=>cachedSnap?.cursor??null),[loading,setLoading]=useState(()=>!cachedSnap),[error,setError]=useState(''),[unread,setUnread]=useState(0);
 const generation=useRef(0),busy=useRef(false),loadedKey=useRef<string|null>(cachedSnap?displayKey:null);
 const [appending,setAppending]=useState(false),[background,setBackground]=useState(false);
 async function load(more=false){if(!name){setItems([]);setCursor(null);setLoading(false);setError('');return;}if(busy.current||(more&&!cursor))return;busy.current=true;setAppending(more);const version=++generation.current;setLoading(true);setError('');
  const restore=snapshot?.current?.key===key?{...snapshot.current}:null;
  const keepItems=!more&&loadedKey.current===displayKey&&items.length>0&&(!snapshot||!!snapshot.current);
  setBackground(keepItems);
  if(!more&&!keepItems){setItems([]);setCursor(null);}
  try{let after=more?cursor:null,next:any[]=more?items:[],page:any;
   do{page=name==='social_ranked_feed'?await api.rankedFeed(args,after):await api.rpc(name,{...args,...(after?(typeof after==='string'?{cursor_id:after}:{cursor_time:after.created_at,cursor_id:after.id}):{})});if(version!==generation.current)return;
    const people=name==='social_search'||(name==='social_people'&&args.kind!=='blocked');
    if(api.token&&page.items.length&&(people||name==='social_saved'||name==='social_ranked_feed')){
     const authors=[...new Set(page.items.map((item:any)=>people?item.id:item.owner_id))];
     try{
      const relations=await api.request('/rest/v1/follows?'+new URLSearchParams({select:'followee_id',followee_id:'in.('+authors.join(',')+')'}));
      const followed=new Set(relations.map((r:any)=>r.followee_id));
      page.items=page.items.map((item:any)=>({...item,following:followed.has(people?item.id:item.owner_id)}));
     }catch(e){if(version===generation.current)setError(failure(e));}
     if(version!==generation.current)return;
    }
    next=[...next,...page.items.filter((r:any)=>!next.some(x=>x.id===r.id))];after=page.next_cursor;
   }while(!more&&restore&&after&&next.length<restore.count);
   loadedKey.current=displayKey;setItems(next);setCursor(after);setUnread(page.unread_count??0);if(snapshot)snapshot.current={print:restore?snapshot.current?.print:null,count:next.length,offset:((more||keepItems)?snapshot.current?.offset:restore?.offset)??0,key,items:next,cursor:after,revision};
  }catch(e){if(version===generation.current){if(!temporaryReadFailure(e)){loadedKey.current=null;setItems([]);setCursor(null);setUnread(0);}setError(failure(e));}}
  finally{if(version===generation.current){busy.current=false;setLoading(false);}}
 }
 useEffect(()=>{
  const hit=snapshot?.current?.key===key&&Array.isArray(snapshot.current.items)&&snapshot.current.items.length&&snapshot.current.revision===revision;
  if(hit){
   loadedKey.current=displayKey;
   setItems(snapshot.current!.items!);
   setCursor(snapshot.current!.cursor??null);
   setLoading(false);
   return;
  }
  busy.current=false;void load();return()=>{generation.current++;busy.current=false;};
 },[api,name,identity,revision]);
 return {items:loadedKey.current===displayKey?items:[],cursor:loadedKey.current===displayKey?cursor:null,loading,background,refreshing:loading&&!appending&&!background,appending,error,load,unread};
}
export function PageTail({page,automatic=false,emptyLabel}:{page:ReturnType<typeof useSocialPage>;automatic?:boolean;emptyLabel?:string}){
 const socialStyles=useSocialStyles();
return <View style={{padding:16,gap:12}}>{page.loading&&!page.background&&(page.items.length?<ActivityIndicator accessibilityLabel={t('목록 불러오는 중')}/>:<PaperSkeleton label={t('목록 불러오는 중')} photo={automatic}/>)}{!!page.error&&<Notice message={page.error} retry={()=>void page.load(automatic&&page.appending&&!!page.cursor)}/>}{!page.loading&&!page.error&&!page.items.length&&<Text style={socialStyles.muted}>{emptyLabel??t("아직 표시할 내용이 없어요.")}</Text>}{!automatic&&page.cursor&&!page.loading&&<Action label={t("더 보기")} onPress={()=>void page.load(true)}/>}</View>;}
