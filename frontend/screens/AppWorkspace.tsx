import {liveVoiceEndpoint} from '../src/voice/live';
import VoiceInbox from '../src/voice/VoiceInbox';
import {registerTripPhoto,matchingTripPhoto} from '../src/tripPhotoUpload';
import RegionalArchive,{type ArchivePosition} from '../src/RegionalArchive';
import {updateBookEntries,type JournalOperation} from '../src/bulkJournal';
import {t,msg} from '../src/translate';
import {TravelGuide,guideSteps,type GuideAnchors} from '../src/TravelGuide';
import type {Companion} from '../src/MascotArt';
import {readCompanion} from '../src/companionPreference';
import LegalLink from '../src/LegalLink';
import {SocialFeed,SocialAccount,SocialOverlay,TravelDashboard,StampCatalog,LocationPicker,VoiceComposer} from '../src/DeferredScreens';
import {Action,Notice,RecordShare,type PageSnapshot} from '../src/SocialUI';
import {ApiError,temporaryReadFailure,TravelApi} from '../src/api';
import useAppViewport from '../src/useAppViewport';
import DateField from '../src/DateField';
import {ProfileMapCredits} from '../src/MapAttribution';
import AppSettings,{SettingsButton} from '../src/AppSettings';
import TravelSheet from '../src/TravelSheet';
import type {Overlay} from '../src/SocialSpace';
import {BrandMark,JournalIcon} from '../src/Journal';
import {useThemeColors,useThemeStyles,type ThemeColors} from '../src/ThemeContext';
import MyTrips from '../src/MyTrips';
import {hydrateCoverSnapshot,peekCachedRecordCovers,recordCovers} from '../src/recordCovers';
import {prefetchPhoto} from '../src/photoPrefetch';
import {clearViewerPhotoCache,prunePhotoDiskCache} from '../src/photoDiskCache';
import {DASHBOARD_PHOTO_LIMIT,recentUploadRecords} from '../src/dashboardPhotos';
import Pressable,{useReducedMotion} from '../src/Feedback';
import React,{useEffect,useState,useRef,useMemo} from 'react';
import Text from '../src/FontText';
import {Animated,Easing,View,TextInput,ScrollView,Image,StyleSheet,ActivityIndicator,Vibration,Platform,AppState,AccessibilityInfo,BackHandler,findNodeHandle} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router,useLocalSearchParams,type Href} from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {ImagePickerAsset} from 'expo-image-picker';
import {photoPermission,photoMetadata,pickPhotos,cleanupPickedPhotos} from '../src/photos';
import {registerPushToken,subscribePushTaps,unregisterPushToken} from '../src/pushNotifications';
import * as Crypto from 'expo-crypto';
import {api} from '../src/runtime';
import {suggestRecord,validateRecord,RecordValidationError} from '../src/domain';
import {AlbumOpening,ScreenEntrance,TravelSplash} from '../src/TravelSplash';
import PhotoMapView from '../src/PhotoMapView';
import {friendLimit,toggleMapFriend,recolorFriend,filterMapRecords,type FriendColors} from '../src/mapFriends';
import TravelMap,{preloadMap,prepareMapOnIdle} from '../src/TravelMap';
import PhotoTray,{SlidePage} from '../src/PhotoTray';
import {spansCalendarMonth} from '../src/studioDates';
import PhotoGallery from '../src/PhotoGallery';
import {ProfileEditor,ProfileSetupGate,Friends,isUserId} from '../src/Social';
import {photoCity} from '../src/photoCity';
import {exactLocation} from '../src/regionalAssets';
import {districts,recordRegion,legacyCodes} from '../src/regions';
import {groupProvinceRecords,provinceLabels,type MapNavigation} from '../src/provinces';
import {googleLogin,auth} from '../src/auth';
import {AddPhotoIcon, Author, JournalNav, ThemedMapIcon, Welcome, JournalTab} from '../src/Journal';
import {journalRecords, type JournalOrder} from '../src/journalRecords';
import {usePreferences} from '../src/preferences';

const tabPaths: Record<JournalTab,string> = {
 home:'/home', feed:'/feed', map:'/map', album:'/dex', account:'/my', friends:'/friends',
};
const recordIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const webJournal = Platform.OS === 'web' && !!liveVoiceEndpoint;
const returnPathKey = 'travel-return-path';
function isProtectedPath(path:string|null){return path==='/record/new'||path==='/record/voice'||path==='/my'||path==='/my/edit'||!!path?.match(/^\/record\/[\da-f-]+\/edit$/i);}
function takeReturnPath(){
 const path=sessionStorage.getItem(returnPathKey);
 sessionStorage.removeItem(returnPathKey);
 return isProtectedPath(path)?path:null;
}

class ListLoadError extends Error {}

type Selected={id:string;locked?:boolean;storedOriginal?:boolean;asset:ImagePickerAsset;captured_date:string|null;captured_at:string|null;latitude:number|null;longitude:number|null};
export default function AppWorkspace({pathname='',linkParams}:{pathname?:string;linkParams?:{friend?:string;record?:string}}={}){
 const c=useThemeColors();
 const s=useThemeStyles(makeStyles);
 const trialLogin=Platform.OS==='web'&&pathname==='/login/moai';
 const localParams=useLocalSearchParams<{friend?:string;record?:string}>();
 const {friend,record:sharedRecord}=linkParams??localParams;
 const [voiceMode,setVoiceMode]=useState<string|null>(null);
 const [authReady,setAuthReady]=useState(false);
 const [storedInvite,setStoredInvite]=useState<string>();
 const inviteCode=isUserId(friend)?friend:storedInvite;
 useEffect(()=>{let active=true;void AsyncStorage.getItem('mytraveldex-friend-invite').then(value=>{if(active&&isUserId(value))setStoredInvite(value);}).catch(()=>{});return()=>{active=false;};},[]);
 useEffect(()=>{if(isUserId(friend))void AsyncStorage.setItem('mytraveldex-friend-invite',friend).catch(()=>{});},[friend]);
 function dismissInvite(){setStoredInvite(undefined);router.setParams({friend:undefined});void AsyncStorage.removeItem('mytraveldex-friend-invite').catch(()=>{});}
 const scroll=useRef<ScrollView>(null),listRequest=useRef(0),navigationVersion=useRef(0),albumScroll=useRef(0),accountScroll=useRef(0),pendingAccountScroll=useRef<number|null>(null),detailOrigin=useRef<{screen:'album'|'account'|'home'|'map'|'feed';offset:number}>({screen:'album',offset:0});
 const latestLoad=useRef<()=>Promise<void>>(async()=>{}),busyRef=useRef(false),detailRead=useRef(false),authOwner=useRef<string|null>(null),sessionEpoch=useRef(0),operationVersion=useRef(0);
 const edited=useRef({start:false,end:false,location:false});
 const fieldRefs=useRef<Record<string,TextInput|HTMLInputElement|null>>({}),fieldPositions=useRef<Record<string,number>>({}),photoButton=useRef<View>(null);
 const [invalidField,setInvalidField]=useState('');
 const detailRequests=useRef(new Map<any,Promise<void>>());
 const [screen,setScreen]=useState('login'),[session,setSession]=useState<any>(null),[rows,setRows]=useState<any[]>([]),[selected,setSelected]=useState<any>(null);
 const [composer,setComposer]=useState(false),[saved,setSaved]=useState(''),[loading,setLoading]=useState(false),[listError,setListError]=useState('');
 const [utility,setUtility]=useState<Overlay|null>(null);
 const [rangeDraft,setRangeDraft]=useState<{start:string;end:string}|null>(null);
 const [completedId,setCompletedId]=useState<string|null>(null);
 const albumOpened=useRef(false),homeEntered=useRef(false),mapEntered=useRef(false);
 const [mapMounted,setMapMounted]=useState(false);
 const [initialBootReady,setInitialBootReady]=useState(false);
 const [mapCacheReady,setMapCacheReady]=useState(false);
 const [detailAddress,setDetailAddress]=useState('');
 const mapReadyResolve=useRef<(()=>void)|null>(null);
 const mapReadyPromise=useRef<Promise<void>>(new Promise<void>(resolve=>{mapReadyResolve.current=resolve;}));
 const onMapCanvasReady=React.useCallback(()=>{
  setMapCacheReady(true);
  mapEntered.current=true;
  mapReadyResolve.current?.();
  mapReadyResolve.current=null;
 },[]);
 const [book,setBook]=useState<ArchivePosition|null>(null);
 const {albumLayout}=usePreferences();
 const [chosenOrder,setJournalOrder]=useState<JournalOrder>(),[journalQuery,setJournalQuery]=useState('');
 const journalOrder=chosenOrder??(albumLayout==='tiles'?'start_desc':'region_asc');
 const [authors,setAuthors]=useState<Record<string,any>>({}),[ownRows,setOwnRows]=useState<any[]>([]),[placeInfo,setPlaceInfo]=useState<any>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[scope,setScope]=useState('mine'),[start,setStart]=useState(''),[end,setEnd]=useState(''),[friendOwner,setFriendOwner]=useState(''),[provinceFilter,setProvinceFilter]=useState(''),[districtFilter,setDistrictFilter]=useState('');
 const [mapFriends,setMapFriends]=useState<FriendColors>({});
 const [showMine,setShowMine]=useState(true);
 useEffect(()=>{setShowMine(true);},[session?.user?.id]);
 useEffect(()=>{if(Platform.OS!=='web')void prunePhotoDiskCache();},[]);
 const preferredColors=useRef<FriendColors>({});
 const mapNavigation=useRef<MapNavigation|null>(null);
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[title,setTitle]=useState(''),[content,setContent]=useState(''),[latitude,setLatitude]=useState(''),[longitude,setLongitude]=useState(''),[photos,setPhotos]=useState<Selected[]>([]),[visibility,setVisibility]=useState('private');
 const [editingProfile,setEditingProfile]=useState(false);
 const [urls,setUrls]=useState<Record<string,string>>({}),[pending,setPending]=useState<{id:string;location:string;existing:number;complete?:boolean}|null>(null);
 const [tab,setTab]=useState<JournalTab>('home'),[covers,setCovers]=useState<Record<string,string>>({});
 const albumRecords=useMemo(()=>{
  if(Platform.OS==='web'&&tab!=='album')return [];
  const source=!friendOwner&&!provinceFilter&&!districtFilter?ownRows:rows;
  return journalRecords(source.filter(r=>r.owner_id===(friendOwner||session?.user.id)&&r.status==='complete'),journalOrder,journalQuery);
 },[tab,rows,ownRows,journalOrder,journalQuery,friendOwner,provinceFilter,districtFilter,session?.user.id]);
 const visibilityBusyRef=useRef(new Set<string>()),scopeRef=useRef(scope);scopeRef.current=scope;
 const [visibilityBusy,setVisibilityBusy]=useState<ReadonlySet<string>>(new Set()),[visibilityErrors,setVisibilityErrors]=useState<Record<string,{target:'private'|'public';message:string}>>({});
 useEffect(()=>{if(inviteCode){setTab('friends');setScreen('list');}},[inviteCode,session?.user?.id]);
 const screenRef=useRef(screen);screenRef.current=screen;
 const selectedRef=useRef(selected);selectedRef.current=selected;
 const [editTitle,setEditTitle]=useState(''),[editContent,setEditContent]=useState('');
 const [drawRequest,setDrawRequest]=useState(0);
 const [destination,setDestination]=useState<{latitude:number;longitude:number;label:string;bounds?:number[];kind?:'place'|'event';eventId?:string}>();
 const [detailUnderlay,setDetailUnderlay]=useState<'list'|'account'|null>(null);
 const detailSheet=screen==='detail'&&!!detailUnderlay;
 const surface=detailSheet?detailUnderlay!:screen;
 const mapHome=surface==='list'&&tab==='map';
 useEffect(()=>{if(Platform.OS!=='web'&&(mapHome||authReady))setMapMounted(true);},[mapHome,authReady]);
 const warmFromStart=authReady&&((screen==='list'&&tab==='home')||screen==='login')&&(!pathname||['/','/home','/login'].includes(pathname));
 useEffect(()=>{if(warmFromStart)return prepareMapOnIdle();},[warmFromStart]);
 const mapOwnerIds=mapHome?Object.keys(mapFriends).sort().join(','):'';
 const mapSource=useMemo(()=>{
  if(!session?.user.id)return rows;
  const hasOwn=rows.some(r=>r.owner_id===session.user.id);
  return hasOwn?rows:ownRows.concat(rows.filter(r=>r.owner_id!==session.user.id));
 },[rows,ownRows,session?.user.id]);
 const mapRows=useMemo(()=>filterMapRecords(mapSource,session?.user.id,showMine,mapFriends),[mapSource,session?.user.id,showMine,mapFriends]);
 const warmMapRows=useRef<any[]>([]),warmMapCovers=useRef<Record<string,string>>({});
 // 네이티브 지도는 홈에서 미리 마운트되므로, 지도 데이터·커버를 캐시해 두고 다른 탭 이동 시 비우지 않아 복귀 시 즉시 표시한다.
 if(mapHome||!warmMapRows.current.length)warmMapRows.current=mapRows;
 if(Object.keys(covers).length)warmMapCovers.current=covers;
 const [socialRevision,setSocialRevision]=useState(0),[socialSupported,setSocialSupported]=useState<boolean|null>(null),[capabilityError,setCapabilityError]=useState(''),[capabilityAttempt,setCapabilityAttempt]=useState(0);
 const feedSeed=useRef('');
 const eventPage=useRef<import('../src/benefits/FeaturedEvent').EventPage|null>(null);
 const feedSnapshot=useRef<PageSnapshot|null>(null),accountSnapshot=useRef<PageSnapshot|null>(null),tabScroll=useRef<Record<string,number>>({});
 const socialApi=useMemo(()=>{const client=new TravelApi(process.env.EXPO_PUBLIC_SUPABASE_URL??'http://127.0.0.1:54321',process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY??'',session?.user.id);client.token=session?.access_token??null;return client;},[session?.access_token,session?.user.id]);
 useEffect(()=>{if(!authReady)return;let current=true;setCapabilityError('');void socialApi.rpc('social_capabilities',{}).then(()=>{if(current)setSocialSupported(true);}).catch(e=>{if(!current)return;if(e.status===404||e.serverCode==='PGRST202')setSocialSupported(false);else setCapabilityError(t('소셜 서버 상태를 확인하지 못했어요. 입력을 유지한 채 다시 확인할 수 있어요.'));});return()=>{current=false;};},[authReady,socialApi,capabilityAttempt]);
 const socialEpoch=sessionEpoch.current;
 function socialChanged(discardFeed=false){if(socialEpoch!==sessionEpoch.current)return;if(discardFeed)feedSnapshot.current=null;setSocialRevision(x=>x+1);void latestLoad.current().catch(()=>{});}
 const googleIdentity=session?.user?.identities?.find((identity:{provider:string})=>identity.provider==='google')?.identity_data;
 const googlePhoto=googleIdentity?.avatar_url??googleIdentity?.picture;
 const socialProps={googlePhoto:typeof googlePhoto==='string'&&/^https:\/\/(lh[0-9]+\.googleusercontent\.com|[a-z0-9-]+\.ggpht\.com)\/[^\s\\]+$/.test(googlePhoto)?googlePhoto:null,api:socialApi,disabled:busy,owner:session?.user?.id,revision:socialRevision,onChanged:socialChanged,onLogin:()=>setScreen('login'),onOpen:(r:any)=>readDetail(r,'feed')};
 function ownJournal(){setBook(null);if(friendOwner||provinceFilter||districtFilter){++listRequest.current;setRows([]);}setFriendOwner('');setScope('mine');setProvinceFilter('');setDistrictFilter('');navigate('album');}
 function allMyTrips(){setJournalQuery('');albumScroll.current=0;ownJournal();}
 const [photoNotice,setPhotoNotice]=useState(''),[noticeVersion,setNoticeVersion]=useState(0);
 const [locationOpen,setLocationOpen]=useState(false);
 const [step,setStep]=useState<'photos'|'info'>('photos');
 const [dateConfirmed,setDateConfirmed]=useState(''),[cityOptions,setCityOptions]=useState<any[]>([]),[checkingCities,setCheckingCities]=useState(false);
 const reverseCache=useRef(new Map<string,Promise<any>>());
 const limit=5,rangeKey=start+'/'+end;
 const confirmDates=spansCalendarMonth(start,end)&&!edited.current.start&&!edited.current.end&&!pending&&dateConfirmed!==rangeKey;
 useEffect(()=>{
  setCityOptions([]);setCheckingCities(false);
  if(screen!=='create'||step!=='info'||pending||!session||edited.current.location)return;
  let active=true;
  const points=photos.filter(p=>p.latitude!=null&&p.longitude!=null);
  if(!points.length)return;
  setCheckingCities(true);
  void Promise.all(points.map(async p=>{
   const latitude=p.latitude!,longitude=p.longitude!,key=latitude+','+longitude;
   let request=reverseCache.current.get(key);
   if(!request){request=api.request('/functions/v1/photon-location','POST',{latitude,longitude}).catch(()=>null);reverseCache.current.set(key,request!);}
   const detail=await request;
   const region=await exactLocation(latitude,longitude).catch(()=>null);
   const city=photoCity(latitude,longitude,detail,recordRegion(region)?.properties??null);
   return {...detail,id:p.id,uri:p.asset.uri,latitude,longitude,source:'exif',city,place_name:detail?.place_name||city?.split('/').at(-1)?.replace(/^\d+$/,'')||t('사진의 촬영 위치')};
  })).then(values=>{
   if(!active||edited.current.location)return;
   setPlaceInfo(values[0]);const cities=new Map(values.filter(v=>v.city).map(v=>[v.city,v]));
   if(cities.size>1)setCityOptions(values.filter((v,i)=>values.findIndex(x=>x.latitude===v.latitude&&x.longitude===v.longitude)===i));
  }).finally(()=>{if(active)setCheckingCities(false);});
  return()=>{active=false;};
 },[screen,step,pending,session?.user.id,photos]);


 const homeMapWidth=1100;
 const [scopeOpen,setScopeOpen]=useState(false),[manage,setManage]=useState(false);
 const {height,width}=useAppViewport();
 const compact=height<500;
 const [ownRead,setOwnRead]=useState<'pending'|'ready'|'failed'>('pending');
 const ownLoaded=ownRead==='ready';
 const [myStamps,setMyStamps]=useState(false);
 const ownGroups=useMemo(()=>groupProvinceRecords(ownRows),[ownRows]);
 const previousPhotos=useRef<Selected[]>([]);
 useEffect(()=>{const kept=new Set(photos.map(p=>p.asset.uri));cleanupPickedPhotos(previousPhotos.current.filter(p=>!kept.has(p.asset.uri)).map(p=>p.asset));previousPhotos.current=photos;},[photos]);
 useEffect(()=>()=>cleanupPickedPhotos(previousPhotos.current.map(p=>p.asset)),[]);
 useEffect(()=>{const y=screen==='account'?accountScroll.current:screen==='list'&&tab==='album'?albumScroll.current:tabScroll.current[tab]??0;const frame=requestAnimationFrame(()=>scroll.current?.scrollTo({y,animated:false}));return()=>cancelAnimationFrame(frame);},[screen,tab]);
 useEffect(()=>{albumScroll.current=0;if(screenRef.current==='list'&&tab==='album')scroll.current?.scrollTo({y:0,animated:false});},[journalQuery,journalOrder,scope,provinceFilter,districtFilter,friendOwner]);
 useEffect(()=>{if(!saved)return;const timer=setTimeout(()=>setSaved(''),4000);return()=>clearTimeout(timer);},[saved]);
 const field=(label:string,value:string,onChange:(s:string)=>void,extra:any={})=><View style={s.field} onLayout={event=>{fieldPositions.current[label]=event.nativeEvent.layout.y;}}><Text style={s.label}>{label}</Text><TextInput ref={node=>{fieldRefs.current[label]=node;}} accessibilityLabel={label} accessibilityHint={invalidField===label?error:undefined} accessibilityState={{disabled:busy}} aria-invalid={invalidField===label} editable={!busy} style={[s.input,invalidField===label&&s.invalidInput]} value={value} onChangeText={next=>{if(invalidField===label){setInvalidField('');setError('');}onChange(next);}} placeholderTextColor={c.muted} {...extra}/>{invalidField===label&&<Text style={s.fieldError}>{error}</Text>}</View>;

 const dateField=(label:string,value:string,onChange:(s:string)=>void)=><DateField label={label} value={value} onChange={next=>{if(invalidField===label){setInvalidField('');setError('');}onChange(next);}} disabled={busy} error={invalidField===label?error:undefined} inputRef={node=>{fieldRefs.current[label]=node;}} onLayout={event=>{fieldPositions.current[label]=event.nativeEvent.layout.y;}}/>;

 const button=(label:string,onPress:()=>void,secondary=false)=><Pressable key={label} ref={label==='사진 선택'?photoButton:undefined} onLayout={event=>{if(label==='사진 선택')fieldPositions.current[label]=event.nativeEvent.layout.y;}} accessibilityRole="button" accessibilityLabel={label} disabled={busy} onPress={onPress} style={({pressed})=>[s.button,secondary&&s.secondary,pressed&&{backgroundColor:secondary?c.secondaryPressed:c.primaryPressed},busy&&{opacity:.6}]}><Text style={[s.buttonText,secondary&&{color:c.ink}]}>{label}</Text></Pressable>;
 function focusInvalid(label:string,message:string){
  const version=navigationVersion.current;setInvalidField(label);
  requestAnimationFrame(()=>{
   if(version!==navigationVersion.current)return;
   scroll.current?.scrollTo({y:Math.max(0,(fieldPositions.current[label]??0)-16),animated:false});
   if(label==='장소 검색'){setLocationOpen(true);return;}
   const target=label==='사진 선택'?photoButton.current:fieldRefs.current[label];target?.focus();
   if(Platform.OS!=='web'){const node=findNodeHandle(target as TextInput|View);if(node)AccessibilityInfo.setAccessibilityFocus(node);AccessibilityInfo.announceForAccessibility(message);}
  });
 }
 async function perform(action:()=>Promise<void>,readingDetail=false){
  if(busyRef.current)return;const operation=++operationVersion.current;busyRef.current=true;detailRead.current=readingDetail;setError('');setInvalidField('');setSaved('');setBusy(true);
  try{await action();}catch(e){if(operation!==operationVersion.current||e instanceof ListLoadError)return;const message=e instanceof Error?t(e.message):t('요청을 처리하지 못했습니다.');setError(message);if(e instanceof RecordValidationError)focusInvalid(({photos:t('사진 선택'),start_date:t('여행 시작일'),end_date:t('여행 종료일'),location:t('장소 검색')} as const)[e.field],message);}
  finally{if(operation===operationVersion.current){busyRef.current=false;detailRead.current=false;setBusy(false);}}
 }

 function cancelDetailRead(){
  if(!detailRead.current)return;
  operationVersion.current++;detailRead.current=false;busyRef.current=false;setBusy(false);
 }
 function readDetail(record:any,origin:'album'|'account'|'home'|'map'|'feed'='album',intent?:'edit'|'delete',contextual=true){
  if(busyRef.current&&!detailRead.current)return;
  cancelDetailRead();const version=++navigationVersion.current;
  const beneath=contextual&&!intent&&(screen==='list'||screen==='account')?screen:null;
  void perform(()=>open(record,version,origin,intent,beneath),true);
 }

 const lastCoverUrls=useRef(new Map<string,string>());
 const [extraErrors,setExtraErrors]=useState({covers:false,authors:false});
 async function loadExtras(part:'covers'|'authors',records:any[],owner:string|undefined,request:number){
  const token=api.token,current=()=>request===listRequest.current&&api.token===token;
  try{
   if(part==='covers'){
    const cached=peekCachedRecordCovers(owner??api.viewerId,records);
    if(Object.keys(cached).length)setCovers(prev=>({...cached,...prev}));
    const result=await recordCovers(api,records,owner,current,lastCoverUrls.current);
    if(current()&&result)setCovers(prev=>({...prev,...result}));
   }else{
    const ownMap=mapHome&&owner&&records.some(r=>r.owner_id===owner);
    const ids=Array.from(new Set(records.map(r=>r.owner_id).filter(id=>!ownMap||id!==owner))),profiles:any[]=[];
    if(ownMap)profiles.push(...await api.request('/rest/v1/profiles?select=id,display_name,avatar_url,avatar_id:avatar_asset_id&id=eq.'+owner));
    for(let i=0;i<ids.length&&current();i+=40){
     profiles.push(...await api.listPages(`/rest/v1/${mapHome&&owner?'listed_travelers':'public_profiles'}?select=id,display_name,avatar_url&id=in.(${ids.slice(i,i+40).join(',')})&order=id.asc`));
    }
    if(current())setAuthors(Object.fromEntries(profiles.map(p=>[p.id,p])));
   }
   if(current())setExtraErrors(errors=>errors[part]?{...errors,[part]:false}:errors);
  }catch(error){
   if(!current())return;
   if(!temporaryReadFailure(error)){
    if(part==='covers'){lastCoverUrls.current.clear();setCovers({});}else setAuthors({});
   }
   setExtraErrors(errors=>({...errors,[part]:true}));
  }
 }
 const loadedList=useRef<string|null>(null);
 const mapCacheKey=useRef<string|null>(null),mapSnapshot=useRef<any[]>([]);
 const needsCovers=tab==='map'||screen==='account';
 const readAlbum=tab==='album'&&!myStamps;
 const needsAuthors=needsCovers||readAlbum;
 async function load(current=session,force=false){
  let ownReceived=false;
  const identity=JSON.stringify(mapHome?[current?.user.id,'map',mapOwnerIds]:readAlbum?[current?.user.id,scope,friendOwner,provinceFilter,districtFilter]:[current?.user.id,'own']);
  const nextMapKey=mapHome&&current?JSON.stringify([current.user.id,mapOwnerIds]):null;
  if(force&&!nextMapKey)mapCacheKey.current=null;
  const simpleOwnView=!mapOwnerIds&&!friendOwner&&!provinceFilter&&!districtFilter;
  if(!force&&simpleOwnView&&ownRead==='ready'&&current){
   loadedList.current=identity;
   if(mapHome){mapSnapshot.current=ownRows;mapCacheKey.current=nextMapKey;}
   if(tab!=='feed')setRows(ownRows);
   setLoading(false);
   if(needsCovers&&ownRows.length&&Object.keys(covers).length<ownRows.length){
    void loadExtras('covers',ownRows,current.user.id,listRequest.current).catch(()=>{});
   }
   return;
  }
  if(!force&&nextMapKey&&mapCacheKey.current===nextMapKey&&ownRead==='ready'){
   loadedList.current=identity;
   setRows(mapSnapshot.current);
   setLoading(false);
   return;
  }
  const background=loadedList.current===identity;
  const request=++listRequest.current;setLoading(!background);
  setOwnRead(previous=>previous==='failed'?'pending':previous);
  if(!background){
   loadedList.current=null;
   if(mapHome&&current){
    const friendIds=mapOwnerIds?new Set(mapOwnerIds.split(',')):null;
    setRows(prev=>{
     const keptFriends=friendIds?prev.filter(r=>r.owner_id!==current.user.id&&friendIds.has(r.owner_id)):[];
     const base=ownRows.length?ownRows:prev.filter(r=>r.owner_id===current.user.id);
     return base.concat(keptFriends);
    });
   }else if(simpleOwnView&&current&&ownRows.length){
    setRows(ownRows);
   }else{
    setRows([]);setAuthors({});
   }
  }
  setListError('');setExtraErrors({covers:false,authors:false});
  try{
  const own=current?await api.list(current.user.id):[];
  if(request!==listRequest.current)return;
  ownReceived=true;setOwnRows(own);setOwnRead(current?'ready':'pending');
  if(Platform.OS!=='web'&&current)void AsyncStorage.setItem('mtd:own-rows:v1:'+current.user.id,JSON.stringify(own.slice(0,120))).catch(()=>{});
  let result:any[];
  if(mapHome&&current){
   const friends=mapOwnerIds?await api.following(undefined,undefined,undefined,mapOwnerIds.split(',')):[];
   result=own.concat(friends);
  }else if(!current)result=[];
  else if(readAlbum&&friendOwner){
   const [follows,relations]=await Promise.all([
    api.listPages(`/rest/v1/follows?follower_id=eq.${current.user.id}&followee_id=eq.${friendOwner}&select=followee_id`,row=>row.followee_id),
    api.listPages(`/rest/v1/friend_requests?status=eq.accepted&select=requester_id,recipient_id`,row=>`${row.requester_id}/${row.recipient_id}`),
   ]);
   if(request!==listRequest.current)return;
   const related=follows.length||relations.some(r=>(r.requester_id===current.user.id&&r.recipient_id===friendOwner)||(r.recipient_id===current.user.id&&r.requester_id===friendOwner));
   if(!related){mapNavigation.current=null;setFriendOwner('');setScope('mine');setRows([]);setCovers({});return;}
   result=await api.following(undefined,undefined,undefined,friendOwner);
  }else result=own;
  if(request!==listRequest.current)return;
  if(readAlbum&&provinceFilter)result=groupProvinceRecords(result)[provinceFilter]??[];
  if(readAlbum&&districtFilter)result=result.filter(record=>{const region=recordRegion(record.locations);return districtFilter==='other'?!region:region?.properties.code===districtFilter;});
  loadedList.current=identity;setRows(result);
  if(nextMapKey){mapSnapshot.current=result;mapCacheKey.current=nextMapKey;}
  if(needsAuthors)await Promise.all([needsCovers&&loadExtras('covers',result,current?.user.id,request),loadExtras('authors',result,current?.user.id,request)]);
  }catch(error){const message=error instanceof Error?t(error.message):t('목록을 불러오지 못했습니다.');if(request===listRequest.current){
    if(!ownReceived)setOwnRead('failed');
    if(!background||!temporaryReadFailure(error)){
     loadedList.current=null;if(!ownReceived)setOwnRows([]);setRows([]);setCovers({});setAuthors({});
    }
    setListError(message);
   }throw new ListLoadError(message,{cause:error});}
  finally{if(request===listRequest.current)setLoading(false);}
 }

 latestLoad.current=()=>load(session,true);
 function receiveSession(next:any){
  const prevOwner=authOwner.current,owner=next?.user?.id??null,changed=owner!==prevOwner;
  setAuthReady(true);authOwner.current=owner;api.token=next?.access_token??null;api.viewerId=owner??undefined;setSession(next);
  if(!changed)return;
  if(prevOwner){clearViewerPhotoCache(prevOwner);if(Platform.OS!=='web')void AsyncStorage.removeItem('mtd:own-rows:v1:'+prevOwner).catch(()=>{});}
  lastCoverUrls.current.clear();loadedList.current=null;mapCacheKey.current=null;mapSnapshot.current=[];setExtraErrors({covers:false,authors:false});setBook(null);setJournalQuery('');setGuide(null);setPendingGuideOwner(null);setHomeShown(false);homeEntered.current=false;mapEntered.current=false;setMapMounted(false);setMapCacheReady(false);setInitialBootReady(!next);mapReadyPromise.current=new Promise<void>(resolve=>{mapReadyResolve.current=resolve;});warmMapRows.current=[];warmMapCovers.current={};
  setVoiceMode(null);albumScroll.current=0;sessionEpoch.current++;operationVersion.current++;busyRef.current=false;detailRead.current=false;setBusy(false);visibilityBusyRef.current.clear();setVisibilityBusy(new Set());setVisibilityErrors({});
  // 이전 사용자의 진행 중 응답은 개인 상태를 다시 채울 수 없다.
  navigationVersion.current++;listRequest.current++;setCompletedId(null);selectedRef.current=null;screenRef.current=next?'list':'login';
  setUtility(null);setRangeDraft(null);setDetailUnderlay(null);setEditingProfile(false);setDrawerRoute(null);setSocialSupported(null);setCapabilityError('');accountSnapshot.current=null;feedSnapshot.current=null;feedSeed.current='';eventPage.current=null;tabScroll.current={};setSocialRevision(x=>x+1);setDestination(undefined);setSelected(null);setUrls({});setRows([]);setOwnRows([]);setOwnRead('pending');setMyStamps(false);accountScroll.current=0;pendingAccountScroll.current=null;detailOrigin.current={screen:'album',offset:0};setCovers({});setAuthors({});
  setComposer(false);setPending(null);setPhotos([]);setPlaceInfo(null);setDetailAddress('');setLatitude('');setLongitude('');
  setTitle('');setContent('');setStart('');setEnd('');setEditTitle('');setEditContent('');setVisibility('private');
  setManage(false);setLocationOpen(false);setInvalidField('');setPhotoNotice('');
  mapNavigation.current=null;setMapFriends({});preferredColors.current={};setError('');setSaved('');setListError('');setLoading(false);setFriendOwner('');setProvinceFilter('');setDistrictFilter('');setScope('mine');setTab('home');setScreen(next?'list':'login');
 }
 useEffect(()=>{let active=true,changed=false;
  void AsyncStorage.removeItem('mytraveldex-session').catch(()=>{});
  const {data}=auth.auth.onAuthStateChange((event,next)=>{if(!active)return;if(event!=='INITIAL_SESSION')changed=true;receiveSession(next);});
  void auth.auth.getSession().then(({data})=>{if(active&&!changed)receiveSession(data.session);}).catch(error=>{if(active&&!changed)setError(error.message);});
  return()=>{active=false;data.subscription.unsubscribe();};
 },[]);
 useEffect(()=>{
  if(!session?.user?.id)return;
  void registerPushToken(api,session.user.id,true);
 },[session?.user?.id,session?.access_token]);
 useEffect(()=>subscribePushTaps(target=>{
  if(target.record_id){readDetail({id:target.record_id},'feed');return;}
  if(target.event_id||target.path==='/map'){navigate('map');return;}
  if(target.path==='/feed'){navigate('feed');}
 }),[]);
 useEffect(()=>{void load().catch(()=>{});},[session,scope,friendOwner,provinceFilter,districtFilter,readAlbum,needsAuthors,needsCovers,mapHome,mapOwnerIds]);
 useEffect(()=>{const refresh=()=>{setSocialRevision(x=>x+1);const epoch=sessionEpoch.current,version=navigationVersion.current,record=selectedRef.current;void latestLoad.current().catch(()=>{});void refreshDetailUrls().catch(e=>{if(epoch===sessionEpoch.current&&version===navigationVersion.current&&record===selectedRef.current&&screenRef.current==='detail')setError(e.message);});};const timer=setInterval(refresh,240000);const subscription=AppState.addEventListener('change',state=>{if(state==='active')refresh();});return()=>{clearInterval(timer);subscription.remove();};},[session,scope,friendOwner,provinceFilter,districtFilter]);
 async function changeJournalVisibility(record:any,target:'private'|'public'){
  const owner=session?.user?.id,epoch=sessionEpoch.current,id=record.id;
  if(!owner||record.owner_id!==owner||record.status!=='complete'||busyRef.current||visibilityBusyRef.current.has(id))return;
  visibilityBusyRef.current.add(id);setVisibilityBusy(new Set(visibilityBusyRef.current));setVisibilityErrors(previous=>{const next={...previous};delete next[id];return next;});setSaved('');
  try{
   const updated=await api.update(id,{visibility:target});if(epoch!==sessionEpoch.current)return;
   if(updated.id!==id||updated.owner_id!==owner||updated.status!=='complete'||updated.visibility!==target)throw new Error(t('공개 범위 저장 결과를 확인하지 못했어요.'));
   setRows(previous=>previous.flatMap(row=>row.id!==id?[row]:target==='private'&&scopeRef.current==='public'?[]:[{...row,...updated}]));
   setOwnRows(previous=>previous.map(row=>row.id===id?{...row,...updated}:row));
   setSocialRevision(x=>x+1);setSelected((previous:any)=>previous?.id===id?{...previous,...updated}:previous);setSaved(t('여행 공개 범위를 저장했어요.'));
   const refresh=latestLoad.current(),request=listRequest.current;
   try{await refresh;}catch{if(epoch===sessionEpoch.current&&request===listRequest.current)setSaved(t('공개 범위는 저장했어요. 목록만 다시 불러와 주세요.'));}
  }catch(reason){if(epoch===sessionEpoch.current)setVisibilityErrors(previous=>({...previous,[id]:{target,message:msg`${reason instanceof Error?reason.message:t('연결을 확인해 주세요.')} 공개 범위를 확인하지 못했어요. 같은 설정으로 다시 시도해 주세요.`}}));}
  finally{if(epoch===sessionEpoch.current){visibilityBusyRef.current.delete(id);setVisibilityBusy(new Set(visibilityBusyRef.current));}}
 }

 async function bulkBook(ids:string[],operation:JournalOperation){
  const owner=session?.user?.id,epoch=sessionEpoch.current,current=()=>epoch===sessionEpoch.current;
  if(!owner||busyRef.current||visibilityBusyRef.current.size)throw Error('Operation busy');
  const allowed=new Set(rows.filter(r=>r.owner_id===owner&&r.status==='complete').map(r=>r.id));
  if(ids.some(id=>!allowed.has(id)))throw Error('Selection changed');
  busyRef.current=true;setBusy(true);
  try{
   const result=await updateBookEntries(socialApi,owner,ids,operation,current);
   if(current()&&result.done.length){
    const done=new Set(result.done);
    const patch=(items:any[])=>items.flatMap(r=>!done.has(r.id)?[r]:operation==='delete'?[]:[{...r,visibility:operation}]);
    ++listRequest.current;mapCacheKey.current=null;setLoading(false);setRows(patch);setOwnRows(patch);setSocialRevision(x=>x+1);
   }
   return result;
  }finally{if(current()){busyRef.current=false;setBusy(false);}}
 }
 async function login(){
  const epoch=sessionEpoch.current;
  const result=await api.request('/auth/v1/token?grant_type=password','POST',{email,password});
  if(epoch!==sessionEpoch.current)return;
  if(trialLogin&&result.user?.app_metadata?.moai_trial!==true)throw new Error('MOAI 시험 계정을 입력해 주세요.');
  setPassword('');
  const {error}=await auth.auth.setSession({access_token:result.access_token,refresh_token:result.refresh_token});if(error)throw error;
 }
 async function photoUrls(record:any){const pairs=await Promise.all(record.photos.map(async(photo:any)=>[photo.id,await api.photoUrl(photo.id)]));return Object.fromEntries(pairs);}
 function refreshDetailUrls():Promise<void>{
  const record=selectedRef.current;if(screenRef.current!=='detail'||!record)return Promise.resolve();
  const existing=detailRequests.current.get(record);if(existing)return existing;
  const request=photoUrls(record).then(next=>{if(screenRef.current==='detail'&&selectedRef.current===record)setUrls(next);}).catch(e=>{if(e instanceof ApiError&&[401,403,404].includes(e.status)&&selectedRef.current===record)setUrls({});throw e;}).finally(()=>detailRequests.current.delete(record));
  detailRequests.current.set(record,request);return request;
 }

 const deleteFromBoard=useRef(false);
 async function open(record:any,version=navigationVersion.current,origin:'album'|'account'|'home'|'map'|'feed'='album',intent?:'edit'|'delete',beneath:'list'|'account'|null=screenRef.current==='detail'?detailUnderlay:null){if(version!==navigationVersion.current)return;const from={screen:origin,offset:origin==='account'?accountScroll.current:origin==='album'?albumScroll.current:tabScroll.current[origin]??0};const r=await api.request(`/rest/v1/travel_records?id=eq.${record.id}&select=*,locations(*)`);if(version!==navigationVersion.current)return;if(!r.length)throw new Error(t('기록을 찾을 수 없습니다.'));if(intent&&r[0].owner_id!==session?.user?.id)throw new Error(t('본인 기록만 변경할 수 있어요.'));const p=await api.request(`/rest/v1/${r[0].owner_id===session?.user?.id?'photos':'public_photos'}?travel_record_id=eq.${record.id}&order=display_order.asc`);if(version!==navigationVersion.current)return;const detail={...r[0],photos:p};detailOrigin.current=from;setSelected(detail);setEditTitle(r[0].title??'');setEditContent(r[0].content??'');if(selected?.id!==detail.id)setUrls({});setManage(false);deleteFromBoard.current=intent==='delete';if(intent){
 if(intent==='edit')openEditor(detail);else setScreen('confirm');return;
 }setDetailUnderlay(beneath);setScreen('detail');const next=await photoUrls(detail);if(version===navigationVersion.current)setUrls(next);}

 useEffect(()=>{
  if(pathname||!authReady||!sharedRecord)return;
  if(typeof sharedRecord!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sharedRecord)){setError(t('공유된 여행 주소를 확인해 주세요.'));return;}
  setTab('feed');setScreen('list');readDetail({id:sharedRecord},'feed',undefined,false);
 },[authReady,sharedRecord,session?.user?.id]);

 async function mutateSelected(mutation:()=>Promise<unknown>){
  const record=selectedRef.current,version=navigationVersion.current;if(!record)return;
  const epoch=sessionEpoch.current;await mutation();if(epoch!==sessionEpoch.current)return;setSocialRevision(x=>x+1);await latestLoad.current();if(version===navigationVersion.current&&screenRef.current==='detail'){await open(record,version,detailOrigin.current.screen);if(version===navigationVersion.current)setManage(true);}
 }
 async function removeSelected(){
  const record=selectedRef.current,version=navigationVersion.current,epoch=sessionEpoch.current;if(!record)return;
  await api.rpc('delete_travel_record',{record_id:record.id});if(epoch!==sessionEpoch.current)return;
  if(pending?.id===record.id){setComposer(false);setPending(null);setPhotos([]);}
  setSocialRevision(x=>x+1);setSelected(null);setUrls({});setRows(previous=>previous.filter(row=>row.id!==record.id));setOwnRows(previous=>previous.filter(row=>row.id!==record.id));
  if(version===navigationVersion.current)returnFromDetail();await latestLoad.current();
 }

 function overflowNotice(count:number){
  setNoticeVersion(v=>v+1);
  if(Platform.OS==='web'){if(typeof navigator.vibrate==='function')navigator.vibrate(25);}else Vibration.vibrate(25);
  setPhotoNotice('최대 '+limit+t('장까지 담을 수 있어요.')+(count?' '+count+t('장은 추가하지 않았어요.'):''));
 }
 function changePhotos(result:Selected[]){
  setPhotos(result);setCityOptions([]);if(pending)return;
  const suggestion=suggestRecord(result);if(!edited.current.start)setStart(suggestion.start_date);if(!edited.current.end)setEnd(suggestion.end_date);
  if(!edited.current.location){const lat=suggestion.latitude,lng=suggestion.longitude;setLatitude(lat==null?'':String(lat));setLongitude(lng==null?'':String(lng));setPlaceInfo(lat==null?null:{source:'exif',latitude:lat,longitude:lng,place_name:'사진의 촬영 위치'});}
 }
 async function choose(source:'system'|'camera'='system'){
  const room=limit-(pending?.existing??0)-photos.length;
  setPhotoNotice('');
  if(room<=0){overflowNotice(0);return;}
  const epoch=sessionEpoch.current;
  const fullAccess=source==='camera'||Platform.OS==='android'?false:await photoPermission(false);
  if(epoch!==sessionEpoch.current)return;
  const picked=await pickPhotos(fullAccess,source,room);if(picked.canceled)return;
  if(epoch!==sessionEpoch.current){cleanupPickedPhotos(picked.assets);return;}
  try{
  const result:Selected[]=[],rejected:ImagePickerAsset[]=[];
  for(const asset of picked.assets){
   try{
    if(asset.mimeType&&!['image/jpeg','image/png'].includes(asset.mimeType))throw new RecordValidationError('photos',t('JPEG 또는 PNG 사진을 선택해 주세요.'));
    if(!asset.width||!asset.height)throw new RecordValidationError('photos',t('사진을 읽을 수 없습니다. 손상되지 않은 사진을 선택해 주세요.'));
    if(asset.width*asset.height>40000000||(asset.fileSize??0)>20971520)throw new RecordValidationError('photos',t('사진은 20 MiB·40메가픽셀 이하여야 합니다.'));
    result.push({id:Crypto.randomUUID(),asset,...await photoMetadata(asset)});
   }catch(reason){if(reason instanceof RecordValidationError&&reason.field==='photos')rejected.push(asset);else throw reason;}
   if(epoch!==sessionEpoch.current){cleanupPickedPhotos(picked.assets);return;}
  }
  cleanupPickedPhotos(rejected);
  if(!result.length)throw new RecordValidationError('photos',t('선택한 사진을 읽을 수 없습니다. JPEG·PNG, 20 MiB·40메가픽셀 이하 사진을 선택해 주세요.'));
  if(epoch!==sessionEpoch.current){cleanupPickedPhotos(picked.assets);return;}
  if(pending){const existing=await api.request(`/rest/v1/photos?travel_record_id=eq.${pending.id}`);if(existing.length+result.length>limit)throw new Error(t('등록된 사진을 포함해 5장까지 선택할 수 있습니다.'));if(epoch!==sessionEpoch.current){cleanupPickedPhotos(picked.assets);return;}setPending({...pending,existing:existing.length});}
  const rejectedCount=rejected.length+('rejectedCount' in picked?Number(picked.rejectedCount):0);
  setPhotoNotice([rejectedCount?msg`${rejectedCount}장은 읽기·크기·형식을 확인해 주세요. 나머지 사진은 선택했어요.`:'',result.some(p=>!p.captured_date||p.latitude==null||p.longitude==null)?t('클라우드·선택 사진에는 촬영일이나 GPS가 없을 수 있어요. 기간과 장소를 확인해 주세요.'):''].filter(Boolean).join(' '));
  const extra=result.slice(room);const retained=new Set([...photos,...result.slice(0,room)].map(p=>p.asset.uri));cleanupPickedPhotos(extra.filter(p=>!retained.has(p.asset.uri)).map(p=>p.asset));
  changePhotos([...photos,...result.slice(0,room)]);
  const skipped=extra.length+Number(('overflow' in picked && picked.overflow)||0);if(skipped)overflowNotice(skipped);

  }catch(error){cleanupPickedPhotos(picked.assets);throw error;}
 }
 function startVoice() {
  startCreate();
  if (webJournal && !pending && !photos.length && (!composer || step==='photos')) setVoiceMode('new');
 }
 function cancelCreate(){
  const abandoning=pending&&!pending.complete?pending.id:null;
  const editing=!!pending?.complete;
  setComposer(false);setPending(null);setPhotos([]);setPlaceInfo(null);setDetailAddress('');
  setTitle('');setContent('');setStart('');setEnd('');setLatitude('');setLongitude('');
  setVisibility('private');setDateConfirmed('');setStep('photos');setPhotoNotice('');
  setError('');setInvalidField('');setVoiceMode(null);setLocationOpen(false);setRangeDraft(null);
  reverseCache.current.clear();
  if(abandoning)void api.rpc('delete_travel_record',{record_id:abandoning}).catch(()=>{});
  if(editing)returnFromDetail();else setScreen('list');
 }
 function startCreate(){cancelDetailRead();setScopeOpen(false);setLocationOpen(false);navigationVersion.current++;if(!session){if(Platform.OS==='web')sessionStorage.setItem(returnPathKey,'/record/new');setScreen('login');return;}setCompletedId(null);setError('');setInvalidField('');edited.current={start:false,end:false,location:false};setPhotos([]);setPending(null);setTitle('');setContent('');setStart('');setEnd('');setLatitude('');setLongitude('');setVisibility('private');setDateConfirmed('');setStep('photos');setPhotoNotice('');reverseCache.current.clear();setPlaceInfo(null);setDetailAddress('');setComposer(true);setScreen('create');}
 function exploreAsGuest(next:'map'|'feed'){
  if(Platform.OS==='web')sessionStorage.removeItem(returnPathKey);
  setScope('mine');navigate(next);
 }
 function restoreAccountScroll(){const y=pendingAccountScroll.current;if(y===null)return;pendingAccountScroll.current=null;accountScroll.current=y;scroll.current?.scrollTo({y,animated:false});}
 function cancelAccountRestore(){if(screenRef.current==='account')pendingAccountScroll.current=null;}
 function returnFromDetail(){setDetailUnderlay(null);navigationVersion.current++;if(detailOrigin.current.screen==='account'){accountScroll.current=detailOrigin.current.offset;pendingAccountScroll.current=detailOrigin.current.offset;setTab('account');setScreen('account');}else{tabScroll.current[detailOrigin.current.screen]=detailOrigin.current.offset;setTab(detailOrigin.current.screen);setScreen('list');}}
 function selectMapOwner(owner:string){
  setMapFriends(owner?toggleMapFriend({},owner,preferredColors.current[owner]):{});
  const nextScope=owner?'following':'mine';setScopeOpen(false);
  if(owner===friendOwner&&scope===nextScope){navigate('map');return;}
  ++listRequest.current;cancelDetailRead();mapNavigation.current=null;setRows([]);setAuthors({});setProvinceFilter('');setDistrictFilter('');setFriendOwner(owner);setScope(nextScope);navigate('map');
 }
 function openStamps(){navigate('album');setMyStamps(true);scroll.current?.scrollTo({y:0,animated:false});}
 function navigate(next:JournalTab){if(loading)listRequest.current++;setEditingProfile(false);setMyStamps(false);setDestination(undefined); cancelDetailRead();pendingAccountScroll.current=null;if(next==='account')accountScroll.current=0;setScopeOpen(false);setLocationOpen(false);navigationVersion.current++;setInvalidField('');setError('');setSaved('');setTab(next);if(next==='account'){setScreen(session?'account':'login');return;}setScreen('list');}
 function applyPlace(place:any){setCityOptions([]);setCheckingCities(false);edited.current.location=true;setLatitude(String(place.latitude));setLongitude(String(place.longitude));setPlaceInfo(place);setDetailAddress(place.detail_address??'');setLocationOpen(false);}
 function openEditor(record:any,voicePhoto?:Selected){
  edited.current={start:true,end:true,location:true};setStep('info');setPhotoNotice('');setInvalidField('');setError('');setPending({id:record.id,location:record.location_id,complete:record.status==='complete',existing:record.photos?.length??0});
  setVoiceMode(null);setPhotos(voicePhoto?[voicePhoto]:[]);setTitle(record.title??'');setContent(record.content??'');setStart(record.start_date);setEnd(record.end_date);setLatitude(String(record.locations.latitude));setLongitude(String(record.locations.longitude));setVisibility(record.visibility);setPlaceInfo(record.locations);setDetailAddress('');setComposer(true);setScreen('create');return true;
 }
 function combineDetailAddress(base:string|null|undefined,extra:string){
  const b=(base??'').trim(), d=extra.trim();
  if(!d)return b||null;
  if(!b)return d;
  return b.endsWith(d)?b:`${b} ${d}`;
 }
 function locationValues(){
  const address=combineDetailAddress(placeInfo?.base_address??placeInfo?.address,detailAddress);
  return {owner_id:session.user.id,latitude:Number(latitude),longitude:Number(longitude),source:placeInfo?.source||'manual',place_name:placeInfo?.place_name||null,google_place_id:placeInfo?.google_place_id||null,provider_place_id:placeInfo?.provider_place_id||null,address,attribution:placeInfo?.attribution||null,country_code:placeInfo?.country_code||null,country_name:placeInfo?.country_name||null,region_name:placeInfo?.region_name||null,city_name:placeInfo?.city_name||null};
 }
 async function showCompleted(id:string,version:number){
  try{
   void latestLoad.current().catch(()=>{});
   if(version===navigationVersion.current)await open({id},version);
  }catch{
   if(version!==navigationVersion.current)return;
   setScreen('completed');setError(t('저장은 완료됐지만 기록을 불러오지 못했어요.'));
  }
 }
 function showOnMyMap(record:any){
  if(!session||record.owner_id!==session.user.id||record.status!=='complete'||!record.locations)return;
  setProvinceFilter('');setDistrictFilter('');setJournalQuery('');
  selectMapOwner('');
  setDestination({latitude:Number(record.locations.latitude),longitude:Number(record.locations.longitude),label:record.locations.place_name||record.title||t('내 여행'),kind:'place'});
 }
 async function save(){
  let stage='validate';
  let photoIndex=0;
  try {
   if(confirmDates||checkingCities||cityOptions.length)throw new Error(t('여행 기간과 대표 위치를 확인해 주세요.'));
   const epoch=sessionEpoch.current,version=navigationVersion.current;
   const inSession=async <T,>(step:string,action:()=>Promise<T>):Promise<T>=>{
    stage=step;
    if(epoch!==sessionEpoch.current)throw new Error('Session changed');
    const result=await action();
    if(epoch!==sessionEpoch.current)throw new Error('Session changed');
    return result;
   };
   if(placeInfo?.source==='google'&&!(pending?.complete&&placeInfo.id===pending.location))throw new RecordValidationError('location',t('기존 Google 위치를 새 장소 검색 또는 지도 선택으로 다시 확인해 주세요.'));
   validateRecord({start_date:start,end_date:end,latitude:latitude.trim()?Number(latitude):NaN,longitude:longitude.trim()?Number(longitude):NaN},photos.length+(pending?.existing??0));
   let record=pending;
   const values={start_date:start,end_date:end,title:title||null,content:content||null,visibility};
   if(record?.complete){
    await inSession('record.edit',()=>api.rpc('edit_journal_record',{record_id:record!.id,fields:values,place:placeInfo?.id===record!.location?null:locationValues()}));
    setComposer(false);setPending(null);mapCacheKey.current=null;setSocialRevision(x=>x+1);if(navigationVersion.current===version)returnFromDetail();await latestLoad.current();return;
   }
   if(!record){const loc=await inSession('location.create',()=>api.request('/rest/v1/locations','POST',locationValues()));record={id:Crypto.randomUUID(),location:loc[0].id,existing:0};setPending(record);}
   const recordId=record.id,location=record.location;
   const found=await inSession('record.lookup',()=>api.request(`/rest/v1/travel_records?id=eq.${recordId}&select=id`));
   if(!found.length)await inSession('draft.create',()=>api.request('/rest/v1/travel_records','POST',{id:recordId,owner_id:session.user.id,location_id:location,...values}));
   else {
    const locationId=placeInfo?.id===location?location:(await inSession('location.create',()=>api.request('/rest/v1/locations','POST',locationValues())))[0].id;
    await inSession('draft.update',()=>api.update(recordId,{location_id:locationId,...values}));
   }
   const registered=new Map<string,any>((await inSession('photo.list',()=>api.listPages(`/rest/v1/photos?travel_record_id=eq.${recordId}&select=id,owner_id,travel_record_id,original_path,thumbnail_path,display_order&order=display_order.asc,id.asc`))).map((photo:any)=>[photo.id,photo]));
   stage='photo.validate';
   validateRecord({start_date:start,end_date:end,latitude:Number(latitude),longitude:Number(longitude)},registered.size+photos.filter(photo=>!registered.has(photo.id)).length);
   let nextOrder=Math.max(-1,...[...registered.values()].map(photo=>photo.display_order))+1;
   for(const p of photos){
    photoIndex++;
    stage='photo.verify';
    if(registered.has(p.id)){
     if(!matchingTripPhoto(registered.get(p.id),session.user.id,recordId,p.id))throw new ApiError('VALIDATION_ERROR',409,'Photo registration conflict');
     continue;
    }
    setPhotos(items=>items.map(photo=>photo.id===p.id?{...photo,locked:true}:photo));
    await registerTripPhoto(api,inSession,session.user.id,recordId,p,nextOrder++);
   }
   photoIndex=0;
   await inSession('record.finalize',()=>api.rpc('finalize_travel_record',{record_id:recordId}));
   setPending(null);setPhotos([]);setComposer(false);mapCacheKey.current=null;setSocialRevision(x=>x+1);
   if(version!==navigationVersion.current){void latestLoad.current().catch(()=>{});return;}
   setCompletedId(recordId);setScreen('completed');setSaved(t('여행을 저장했어요.'));
   await showCompleted(recordId,version);
  } catch(error) {
   const apiError=error instanceof ApiError ? error : undefined;
   console.warn('[travel.save]', {
    stage, photoIndex:photoIndex || undefined, status:apiError?.status,
    code:apiError?.code ?? (error instanceof Error ? error.name : 'UnknownError'),
    serverCode:apiError?.serverCode, requestId:apiError?.requestId,
   });
   throw error;
  }
 }
 function renderContent(screen:string){return <>
 {screen==='list'&&session&&(tab==='home'||(tab==='album'&&!friendOwner&&!myStamps))&&<VoiceInbox key={session.user.id} api={socialApi} refresh={socialRevision}
  onOpen={id=>{ownJournal();readDetail({id},'album');}} onComplete={()=>void latestLoad.current().catch(()=>{})}
  onRetry={id=>{startCreate();setVoiceMode(id);}} onManual={id=>readDetail({id},'album','edit')}/>}
 {screen==='create'&&voiceMode&&session&&<VoiceComposer journal={webJournal} key={session.user.id+voiceMode} api={socialApi} owner={session.user.id} existing={voiceMode==='new'?undefined:voiceMode}
  onExit={()=>setVoiceMode(null)} onQueued={id=>{
   setVoiceMode(null);setComposer(false);setPending(null);setPhotos([]);mapCacheKey.current=null;setSocialRevision(n=>n+1);
   if(!id){ownJournal();return;}
   setCompletedId(id);setScreen('completed');setSaved(t('여행을 저장했어요.'));
   void showCompleted(id,navigationVersion.current);
  }}
  onManual={async(photo,record,place,day)=>{
    if(record)return !!(record.owner_id===authOwner.current&&openEditor(record,photo));
    if(photo){changePhotos([photo]);if(day){setStart(day);setEnd(day);}if(place)applyPlace(place);setStep('info');}
    setVoiceMode(null);return true;
  }}/>}

 {screen==='list'&&tab==='home'&&<TravelDashboard onVoice={webJournal&&session&&!pending&&!photos.length&&(!composer||step==='photos')?startVoice:undefined} onOpen={r=>readDetail(r,'home')} onCreate={startCreate} onDraw={()=>setDrawRequest(n=>n+1)} key={session?.user.id??'guest'} owner={session?.user.id} api={socialApi} records={ownRows} ready={ownLoaded} error={listError} refresh={socialRevision} onRetryRecords={()=>void load().catch(()=>{})} onJournal={allMyTrips} visited={Object.keys(ownGroups)} onStamps={openStamps} onMap={()=>navigate('map')} onFeed={()=>navigate('feed')}/>}
 {screen==='list'&&tab==='album'&&!myStamps&&<>
  {!!listError&&<View accessibilityRole="alert"><Text>{t('목록을 불러오지 못했어요.')}</Text>{button(t('목록 다시 불러오기'),()=>perform(()=>load()),true)}</View>}
  {!listError&&extraErrors.authors&&button(t('작성자 정보 다시 불러오기'),()=>void perform(()=>loadExtras('authors',rows,session?.user.id,listRequest.current)),true)}
  <RegionalArchive key={(session?.user.id??'guest')+scope+friendOwner} api={socialApi}
   records={albumRecords} owner={session?.user.id} authors={authors} ownGroups={ownGroups} ownRecords={ownRows} ownConfirmed={ownLoaded} loading={loading} failed={!!listError}
   query={journalQuery} onQuery={setJournalQuery} order={journalOrder} onOrder={setJournalOrder} tiles={albumLayout==='tiles'}
   filtered={districts.find(d=>d.properties.code===districtFilter)?.properties.name??provinceLabels[provinceFilter]?.name??(districtFilter?t('기타'):'')}
   onClearFilter={()=>{setProvinceFilter('');setDistrictFilter('');}} onMine={friendOwner?allMyTrips:undefined}
   onStamps={openStamps} onCreate={startCreate} onSettings={()=>setDrawerRoute('menu')}
   position={book} onPosition={next=>{
    if((next?.region??'')!==(book?.region??''))scroll.current?.scrollTo({y:0,animated:false});
    setBook(next);
   }}
   onOpen={(r,intent)=>{if(!visibilityBusyRef.current.has(r.id))readDetail(r,'album',intent);}}
   onVisibility={changeJournalVisibility} visibilityBusy={visibilityBusy} visibilityErrors={visibilityErrors} onBulk={bulkBook}/>
 </>}
 {screen==='unavailable'&&<View><Text>{t("페이지를 찾을 수 없습니다.")}</Text>{button(t('홈으로'),()=>navigate('home'))}</View>}
 {screen==='login'&&<Welcome>
  {!trialLogin&&<>
  <Text style={[s.description,{marginBottom:4,textAlign:'center'}]}>{t("Google 계정으로 사진과 여행 기록을 보관해요")}</Text>
  {button(t('Google 로그인'),()=>perform(async()=>{const epoch=sessionEpoch.current;await googleLogin(()=>epoch===sessionEpoch.current);}))}
  {button(t('대한민국 지도 둘러보기'),()=>exploreAsGuest('map'),true)}
  {button(t('공개 여행 사진 보기'),()=>exploreAsGuest('feed'),true)}
  </>}
  {(trialLogin||process.env.EXPO_PUBLIC_APP_ENV==='local')&&<><Text style={[s.description,{textAlign:'center'}]}>{trialLogin?'MOAI 시험 계정 로그인':t("로컬 테스트 계정으로 로그인")}</Text>{field(t('이메일'),email,setEmail,{autoCapitalize:'none',keyboardType:'email-address'})}{field(t('비밀번호'),password,setPassword,{secureTextEntry:true})}{button(t('테스트 계정 로그인'),()=>perform(login))}</>}
  <LegalLink/>
 </Welcome>}
 {screen==='create'&&!voiceMode&&<><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Pressable accessibilityRole="button" accessibilityLabel={t("닫기")} disabled={busy} onPress={cancelCreate} style={{alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:26}}>×</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={t("작성 취소")} disabled={busy} onPress={cancelCreate} style={{justifyContent:'center'}}><Text style={{color:c.muted}}>{t("작성 취소")}</Text></Pressable></View>{step==='photos'?<PhotoTray voiceLabel={webJournal?'실시간 음성 기록':undefined} voice={!pending&&!photos.length&&session?()=>setVoiceMode('new'):undefined} onEdited={(id,result)=>setPhotos(items=>items.map(photo=>photo.id===id&&!photo.locked?{...photo,asset:{...photo.asset,...result,file:undefined,mimeType:'image/jpeg'}}:photo))} photos={photos} limit={limit} existing={pending?.existing??0} canContinue={!!(photos.length||pending?.existing)} disabled={busy} camera={()=>perform(()=>choose('camera'))} library={()=>perform(()=>choose())} onRemove={id=>changePhotos(photos.filter(p=>p.id!==id||p.locked))} next={()=>setStep('info')} notice={photoNotice} noticeVersion={noticeVersion}/>:<SlidePage>{!pending?.complete&&button(t('사진으로 돌아가기'),()=>setStep('photos'),true)}<Text accessibilityRole="header" style={[s.sectionTitle,{fontSize:26}]}>{t("여행 정보")}</Text>
 {photos[0]&&<Image source={{uri:photos[0].asset.uri}} resizeMode="contain" accessibilityLabel={t('대표사진')} style={{width:'100%',height:Math.min(height*.34,310),backgroundColor:c.warm}}/>}
{!pending&&(!start||!end||!latitude||!longitude)&&<View style={{borderLeftColor:c.sea,borderLeftWidth:3,padding:12,marginVertical:8,backgroundColor:c.warm,gap:4}}>
 {(!start||!end)&&<Text style={{color:c.ink,fontSize:15}}>{t("여행 기간을 직접 입력해 주세요.")}</Text>}
 {(!latitude||!longitude)&&<Text style={{color:c.ink,fontSize:15}}>{t("장소명이나 주소를 검색해 위치를 선택하세요.")}</Text>}
 </View>}{field(t('여행 이름'),title,setTitle,{maxLength:100})}{field(t('여행 평'),content,setContent,{multiline:true,maxLength:5000})}{button(t('여행 기간 선택'),()=>setRangeDraft({start,end}),true)}{dateField(t('여행 시작일'),start,value=>{edited.current.start=true;setStart(value);})}{dateField(t('여행 종료일'),end,value=>{edited.current.end=true;setEnd(value);})}{confirmDates&&<View accessibilityRole="alert"><Text>{t("이 여행일자가 맞나요?")} {start} — {end}</Text>{button(t('수동 입력'),()=>{edited.current.start=true;edited.current.end=true;setStart('');setEnd('');},true)}{button(t('적용'),()=>setDateConfirmed(rangeKey))}</View>}{checkingCities&&<Text>{t("사진 촬영 위치 확인 중…")}</Text>}{cityOptions.length>0&&<View><Text>{t("여러 도시에서 찍은 사진이에요. 대표 위치를 선택하세요.")}</Text>{cityOptions.map(place=><Pressable key={place.id} accessibilityRole="button" disabled={busy} onPress={()=>applyPlace(place)} style={{flexDirection:'row',padding:8,gap:12,alignItems:'center'}}><Image source={{uri:place.uri}} style={{width:48,height:48}}/><Text style={{flex:1}}>{[...new Set([place.address,place.place_name].filter(Boolean))].join(' · ')}</Text></Pressable>)}</View>}<View style={{marginVertical:12}}><Text style={s.sectionTitle}>{t("위치")}</Text><Pressable accessibilityRole="button" accessibilityLabel={t("여행 위치 검색")} accessibilityHint={t("별도 창에서 장소명이나 주소를 검색하고 지도에서 위치를 확인합니다")} disabled={busy} onPress={()=>setLocationOpen(true)} style={[s.input,{minHeight:56,padding:14,gap:6},invalidField==='장소 검색'&&s.invalidInput]}>
 <Text accessibilityLabel={placeInfo?t('선택한 장소'):undefined} style={{color:placeInfo?c.ink:c.muted,fontSize:16}}>{placeInfo?[...new Set([combineDetailAddress(placeInfo.base_address??placeInfo.address,detailAddress)||[placeInfo.region_name,placeInfo.city_name].filter(Boolean).join(' '),placeInfo.place_name||t('선택한 위치')].filter(Boolean))].join(' · '):t('장소명 또는 주소 검색')}</Text>
 {placeInfo?.source==='exif'&&latitude&&longitude&&<Text style={{color:c.muted,fontSize:12}}>{t("사진 GPS ·")} {Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}</Text>}
 </Pressable>{(placeInfo||(latitude&&longitude))&&<TextInput accessibilityLabel={t('상세 주소 (선택)')} placeholder={t('상세 주소 (선택, 예: 경복궁, 광화문)')} placeholderTextColor={c.muted} value={detailAddress} onChangeText={setDetailAddress} editable={!busy} maxLength={100} style={[s.input,{marginTop:8}]}/>}</View><View accessibilityRole="radiogroup" accessibilityLabel={t("여행 공개 범위")} style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{(['private','public'] as const).map(value=><Pressable key={value} accessibilityRole="radio" accessibilityLabel={value==='private'?t('비공개'):t('공개')} accessibilityState={{checked:visibility===value,disabled:busy}} aria-checked={visibility===value} disabled={busy} onPress={()=>setVisibility(value)} style={{flexDirection:'row',alignItems:'center',gap:10,padding:12,minHeight:48}}><View style={{width:22,height:22,borderRadius:11,borderWidth:2,borderColor:visibility===value?c.ink:c.muted,alignItems:'center',justifyContent:'center'}}>{visibility===value&&<View style={{width:10,height:10,borderRadius:5,backgroundColor:c.ink}}/>}</View><Text style={{color:c.ink,fontSize:16}}>{value==='private'?t('비공개'):t('공개')}</Text></Pressable>)}</View><Text style={s.description}>{visibility==='public'?t("대표 위치와 썸네일이 공개됩니다. 이미 받은 파일은 회수할 수 없습니다."):t("비공개 기록은 나만 볼 수 있어요.")}</Text>{button(t('여행 저장'),()=>perform(save))}{button(t('목록으로'),()=>{cancelCreate();setTab('album');},true)}</SlidePage>}</>}
 {screen==='completed'&&completedId&&<View style={{paddingVertical:24,gap:10}}>
  <Text accessibilityRole="header" style={s.heading}>{t('여행을 저장했어요.')}</Text>
  {!!error&&<><Text accessibilityRole="alert" style={s.description}>{error}</Text>{button(t('저장한 기록 다시 불러오기'),()=>perform(()=>showCompleted(completedId,navigationVersion.current),true))}</>}
 </View>}
 {screen==='detail'&&selected&&<><Text accessibilityRole="header" style={[s.sectionTitle,{fontSize:22,marginTop:12}]}>{selected.title||t('제목 없는 여행')}</Text><PhotoGallery key={selected.id} photos={selected.photos} urls={urls} ownerApi={session&&selected.owner_id===session.user.id?socialApi:undefined} onError={()=>{void refreshDetailUrls().catch(e=>setError(e.message));}}/><Text style={[s.description,{fontSize:16,marginVertical:6}]}>{selected.start_date} — {selected.end_date}</Text><View style={[s.actions,{alignItems:'center',marginBottom:12}]}>{selected.status==='complete'&&selected.visibility==='public'&&<>{button(t('댓글'),()=>setUtility({kind:'comments',record:selected}),true)}<RecordShare key={selected.id} id={selected.id} title={selected.title}/></>}{selected.status==='complete'&&session&&selected.owner_id===session.user.id&&button(t('내 지도에서 보기'),()=>showOnMyMap(selected))}</View><Text style={s.description}>{selected.content}</Text>{!!selected.created_at&&<Text style={s.description}>{t('기록한 날')}　{selected.created_at.slice(0,10)}</Text>}{selected.locations?.address && selected.locations.address !== selected.locations.place_name && <Text style={s.description}>{selected.locations.address}</Text>}{selected.locations?.place_name&&<Text style={s.description}>{selected.locations.place_name}</Text>}<Author key={JSON.stringify([socialApi.viewerId,selected.owner_id])} author={authors[selected.owner_id]} id={selected.owner_id} api={socialApi}/><TravelMap lockedCenter records={[selected]} covers={covers} authors={authors}/>{selected.locations?.attribution&&<Text style={s.description}>{selected.locations.attribution}</Text>}{selected.locations?.source==='google'&&<View accessibilityRole="alert"><Text style={s.description}>{t("기존 Google 위치는 새 지도에서 표시하려면 다시 확인해야 해요.")}</Text>{selected.owner_id===session?.user?.id&&button(t('위치 다시 확인'),()=>openEditor(selected),true)}</View>}{selected.owner_id===session?.user?.id&&<>{button(manage?t('관리 닫기'):t('여행 관리'),()=>setManage(!manage),true)}{manage&&<>{selected.photos.map((p:any,i:number)=><View key={p.id} style={s.record}><Text style={s.place}>{t("사진")} {i+1}{p.is_cover?t(" · 대표사진"):''}</Text><View style={s.actions}>{button(t('대표사진 지정'),()=>perform(()=>mutateSelected(()=>api.rpc('set_cover_photo',{record_id:selected.id,photo_id:p.id}))),true)}{button(t('사진 삭제'),()=>perform(()=>mutateSelected(()=>api.rpc('delete_photo',{record_id:selected.id,photo_id:p.id}))),true)}</View></View>)}{field(t('제목 수정'),editTitle,setEditTitle,{maxLength:100})}{field(t('내용 수정'),editContent,setEditContent,{multiline:true,maxLength:5000})}{button(t('수정 저장'),()=>perform(()=>mutateSelected(()=>api.update(selected.id,{title:editTitle,content:editContent}))))}{button(selected.visibility==='private'?t('공개로 변경'):t('비공개로 변경'),()=>perform(()=>mutateSelected(()=>api.update(selected.id,{visibility:selected.visibility==='private'?'public':'private'}))),true)}{button(t('기록 삭제'),()=>setScreen('confirm'),true)}</>}</>}{button(t('목록으로'),()=>perform(async()=>{returnFromDetail();await load();}),true)}</>}

 {screen==='confirm'&&<><Text accessibilityRole="header" style={s.heading}>{t("기록을 삭제할까요?")}</Text><Text style={s.description}>「{selected?.title||t('제목 없는 여행')}{t("」 기록과 사진")}{selected?.photos.length}{t("장을 삭제합니다. 이 작업은 되돌릴 수 없습니다.")}</Text>{button(t('삭제 확인'),()=>perform(removeSelected))}{button(t('취소'),()=>deleteFromBoard.current?returnFromDetail():setScreen('detail'),true)}</>}

 {screen==='create'&&!!pending?.existing&&<Text style={s.description}>{t("이미 등록된 사진")} {pending.existing}{t("장과 선택한 사진을 함께 저장합니다.")}</Text>}
 {screen==='list'&&tab==='friends'&&<Friends session={session} inviteCode={inviteCode} onInviteHandled={dismissInvite} onChanged={socialChanged} onMap={selectMapOwner}/>}
 {screen==='account'&&capabilityError&&<Notice message={capabilityError} retry={()=>setCapabilityAttempt(x=>x+1)}/>}
 {screen==='account'&&socialSupported===null&&!capabilityError&&<ActivityIndicator accessibilityLabel={t("소셜 기능 확인 중")}/>}
 {screen==='list'&&tab==='album'&&myStamps&&<>
  {!!session&&ownRead==='failed'&&button(t('목록 다시 불러오기'),()=>perform(()=>load()),true)}
  <StampCatalog guest={!session} records={ownRows} failed={ownRead==='failed'} groups={ownGroups} confirmed={ownLoaded} onOpenProvince={id=>{setMyStamps(false);setDistrictFilter('');setProvinceFilter(id);scroll.current?.scrollTo({y:0,animated:false});}} onBack={()=>{setMyStamps(false);scroll.current?.scrollTo({y:0,animated:false});}}/>
 </>}
 {screen==='account'&&!myStamps&&socialSupported===false&&<><ProfileEditor onSummaryReady={restoreAccountScroll} session={session} visitsFailed={!!listError} visits={ownLoaded&&!loading&&!listError?Object.keys(ownGroups).length:null} onStamps={openStamps} onFollowing={()=>navigate('friends')} onChanged={()=>{void perform(()=>load());}}><MyTrips key={session.user.id} owner={session.user.id} records={ownRows} covers={covers} loaded={ownLoaded} loading={loading} failed={!!listError} disabled={busy} onOpen={record=>{readDetail(record,'account');}}/></ProfileEditor>{button(t('내 여행 보기'),allMyTrips,true)}{button(t('로그아웃'),()=>perform(async()=>{await unregisterPushToken(api);const result=await auth.auth.signOut();if(result.error)throw result.error;}))}<ProfileMapCredits/></>}
 {screen==='account'&&!myStamps&&socialSupported===true&&<><SocialAccount editingProfile={editingProfile} onEditing={setEditingProfile} key={session.user.id} {...socialProps} headerActions={tools} onCreate={startCreate} snapshot={accountSnapshot} onSummaryReady={restoreAccountScroll} onOpen={r=>readDetail(r,'account')}/>{!editingProfile&&<View style={{gap:4,marginTop:18}}>{button(t('여행 스탬프'),openStamps,true)}{button(t('친구 관리'),()=>navigate('friends'),true)}{button(t('계정 관리'),()=>setDrawerRoute('menu'),true)}</View>}<ProfileMapCredits compact/></>}

 {screen!=='completed'&&!!listError&&!(screen==='list'&&(tab==='album'||tab==='home'))&&<View accessibilityRole="alert" style={s.error}><Text style={{color:c.error}}>{listError}</Text>{button(t('목록 다시 불러오기'),()=>perform(()=>load()),true)}</View>}
 {screen!=='completed'&&!!saved&&<Pressable accessibilityRole="button" accessibilityLabel={t("완료 안내 닫기")} onPress={()=>setSaved('')}><Text accessibilityRole="alert" style={s.description}>{saved}</Text></Pressable>}{(busy||loading)&&<ActivityIndicator accessibilityLabel={t("처리 중")} color={c.sea} style={{margin:20}}/>}{screen!=='completed'&&!!error&&<View accessibilityRole="alert" style={s.error}><Text style={{color:c.error}}>{error}</Text><Text style={s.description}>{t("입력은 유지됩니다. 확인 후 다시 시도해 주세요.")}</Text></View>}
 </>;}
 const narrowPage=screen==='create'||screen==='account'||screen==='list'&&(tab==='album'||tab==='friends');

 const showNav=['list','detail','account','confirm'].includes(screen);
 const archivePage=surface==='list'&&tab==='album';
 const feedScreen=surface==='list'&&tab==='feed';
 const socialMy=surface==='account'&&!myStamps&&socialSupported===true&&!!session;
 const sectionTitle=surface==='account'?'My':t('여행가봥');


 const [drawerRoute,setDrawerRoute]=useState<'menu'|'discovery'|null>(null);
 const guideRef=useRef<number|null>(null);
 useEffect(()=>{
  if(Platform.OS!=='android')return;
  // FR-ANDROID-RELEASE-01: Android 하드웨어 뒤로가기는 열린 튜토리얼·시트·작성·상세 화면부터 순서대로 닫는다.
  const sub=BackHandler.addEventListener('hardwareBackPress',()=>{
   if(guideRef.current!==null){setGuide(null);return true;}
   if(locationOpen){setLocationOpen(false);return true;}
   if(rangeDraft){setRangeDraft(null);return true;}
   if(utility){setUtility(null);return true;}
   if(drawerRoute){setDrawerRoute(null);return true;}
   if(screen==='create'&&!voiceMode){cancelCreate();return true;}
   if(screen==='detail'){returnFromDetail();return true;}
   if(screen==='list'&&tab!=='home'){navigate('home');return true;}
   return false;
  });
  return()=>sub.remove();
 },[locationOpen,rangeDraft,utility,drawerRoute,screen,voiceMode,tab]);
 const regionPath=tab==='album'&&(districtFilter||provinceFilter);
 const viewPath=drawerRoute==='menu'?'/settings':drawerRoute==='discovery'?'/explore/random':
  screen==='completed'&&completedId?'/record/'+completedId:screen==='unavailable'?pathname:screen==='login'?(trialLogin?'/login/moai':'/login'):screen==='account'?(editingProfile?'/my/edit':'/my'):screen==='create'?(webJournal&&voiceMode==='new'?'/record/voice':pending?.complete?'/record/'+pending.id+'/edit':'/record/new'):
  (screen==='detail'||screen==='confirm')&&selected?'/record/'+selected.id:regionPath?'/dex/'+regionPath:tabPaths[tab];
 const [routeResolved,setRouteResolved]=useState(!pathname);
 const lastAddress=useRef<string|null>(null),sentAddress=useRef<string|null>(null),lastView=useRef(''),returnOwner=useRef<string|null>(null);
 useEffect(()=>{
  if(!pathname||!authReady)return;
  const owner=session?.user.id??null;
  const ownerChanged=returnOwner.current!==owner;returnOwner.current=owner;
  if(lastAddress.current!==pathname){
   lastAddress.current=pathname;lastView.current=viewPath;
   if(sentAddress.current===pathname){sentAddress.current=null;setRouteResolved(true);return;}
   sentAddress.current=null;
   const replace=(next:string)=>router.replace(next as Href);
   if(pathname==='/'){
    if(sharedRecord){replace(typeof sharedRecord==='string'&&recordIdPattern.test(sharedRecord)?'/record/'+sharedRecord:'/not-found');return;}
    if(isUserId(friend)){replace('/friends?friend='+encodeURIComponent(friend!));return;}
    const requested=owner?takeReturnPath():null;
    replace(inviteCode?'/friends':requested??(owner?'/home':'/login'));return;
   }
   if(!owner&&isProtectedPath(pathname)){
    sessionStorage.setItem(returnPathKey,pathname);replace('/login');return;
   }
   if(pathname==='/settings'||pathname==='/explore/random'){
    if(screen!=='account'&&screen!=='list')navigate('home');
    setDrawerRoute(pathname==='/settings'?'menu':'discovery');setRouteResolved(true);return;
   }
   setDrawerRoute(null);
   if(pathname==='/login'||trialLogin){cancelDetailRead();if(owner){replace('/home');return;}setScreen('login');setRouteResolved(true);return;}
   if(pathname.endsWith('/edit')&&recordIdPattern.test(pathname.slice(8,-5))&&pathname.startsWith('/record/')){readDetail({id:pathname.slice(8,-5)},'album','edit');setRouteResolved(true);return;}
   if(pathname==='/my/edit'){navigate('account');setEditingProfile(true);setRouteResolved(true);return;}
   if(pathname==='/record/voice'&&webJournal){startVoice();setRouteResolved(true);return;}
   if(pathname==='/record/new'){setVoiceMode(null);startCreate();setRouteResolved(true);return;}
   if(pathname.startsWith('/record/')&&recordIdPattern.test(pathname.slice(8))){
    lastView.current='/feed';setTab('feed');setScreen('list');readDetail({id:pathname.slice(8)},'feed',undefined,false);setRouteResolved(true);return;
   }
   if(pathname.startsWith('/dex/')){
    const code=pathname.slice(5),district=districts.find(f=>f.properties.code===code);
    if(district||code==='other'||Object.prototype.hasOwnProperty.call(provinceLabels,code)){
     navigate('album');setProvinceFilter(district?legacyCodes[district.properties.parentCode!]??'':provinceLabels[code]?code:'');setDistrictFilter(district||code==='other'?code:'');setRouteResolved(true);return;
    }
   }
   const next=(Object.keys(tabPaths) as JournalTab[]).find(t=>tabPaths[t]===pathname);
   if(next){
    if(screen==='detail'&&next===detailOrigin.current.screen)returnFromDetail();else navigate(next);
    if(next==='album'){setProvinceFilter('');setDistrictFilter('');}
   }else{cancelDetailRead();setScreen('unavailable');}
   setRouteResolved(true);
   return;
  }
  if(viewPath===lastView.current)return;
  lastView.current=viewPath;
  if(viewPath!==pathname){
   sentAddress.current=viewPath;
   if(ownerChanged&&owner){
    const requested=takeReturnPath();
    if(requested){sentAddress.current=null;router.replace(requested as Href);return;}
   }
   if(ownerChanged||screen==='login')router.replace(viewPath as Href);else router.push(viewPath as Href);
  }
 },[pathname,viewPath,authReady,session?.user.id]);
 const guideAnchors=useRef<GuideAnchors>({}),guideOrigin=useRef<JournalTab>('home');
 const [guide,setGuide]=useState<number|null>(null),[homeShown,setHomeShown]=useState(false),[pendingGuideOwner,setPendingGuideOwner]=useState<string|null>(null),[companion,setCompanion]=useState<Companion>('squirrel');
 guideRef.current=guide;
 const guideOwner=session?.user?.id as string|undefined;
 useEffect(()=>{
  if(!pendingGuideOwner||pendingGuideOwner!==guideOwner||!homeShown||drawerRoute||screen!=='list'||tab!=='home')return;
  setPendingGuideOwner(null);guideOrigin.current='home';setGuide(0);
 },[pendingGuideOwner,guideOwner,homeShown,drawerRoute,screen,tab]);
 useEffect(()=>{if(guide!==0)return;let live=true;void readCompanion(guideOwner,socialApi).then(outfit=>{if(live)setCompanion(outfit.kind);}).catch(()=>{});return()=>{live=false;};},[guide,guideOwner,socialApi]);
 function finishGuide(){setGuide(null);}
 function visitGuide(index:number){if(index>=guideSteps.length){finishGuide();return;}setGuide(index);}
 const settings=<AppSettings onGuide={()=>{setPendingGuideOwner(null);guideOrigin.current=tab;visitGuide(0);}} routePane={drawerRoute} onRoutePane={setDrawerRoute} key={'settings:'+(session?.user.id??'guest')} hideTrigger drawRequest={drawRequest} records={ownRows} failed={!!listError}
  owner={session?.user.id} busy={busy} tab={tab} onTab={navigate} onStamps={openStamps}
  onAccount={()=>navigate('account')}
  onLogout={()=>perform(async()=>{clearViewerPhotoCache(session?.user?.id);await unregisterPushToken(api);const result=await auth.auth.signOut();if(result.error)throw result.error;})} visited={ownLoaded&&!loading&&!listError?Object.keys(ownGroups):null} onRegion={district=>{navigate('map');setDestination({latitude:district.point[1],longitude:district.point[0],label:district.label,bounds:district.bounds});}} onAlbum={id=>{setDistrictFilter('');setProvinceFilter(id);navigate('album');}}/>;
 const settingsControl=!mapHome&&!archivePage&&<SettingsButton open={!!drawerRoute} onPress={()=>setDrawerRoute('menu')}/>;
 const tools=<View style={{flexDirection:'row',alignItems:'center'}}>{surface==='list'&&tab==='home'&&<Pressable accessibilityRole="button" accessibilityLabel={t('알림')} onPress={()=>session?setUtility({kind:'notifications'}):setScreen('login')} style={{alignItems:'center',justifyContent:'center'}}><JournalIcon name="bell" size={20}/></Pressable>}{(surface==='list'&&tab!=='home'||surface==='account')&&<Pressable accessibilityRole="button" accessibilityLabel={t("새 여행 기록")} onPress={startCreate} style={{alignItems:'center',justifyContent:'center'}}><AddPhotoIcon size={30}/></Pressable>}{settingsControl}</View>;
 const renderScroll=(onReady?:()=>void)=><ScrollView onLayout={onReady} testID="content-scroll" ref={scroll} scrollEventThrottle={16} onTouchStart={cancelAccountRestore} onScrollBeginDrag={cancelAccountRestore} {...(Platform.OS==='web'?{onWheel:cancelAccountRestore,onKeyDown:cancelAccountRestore}:{})} onScroll={event=>{if(screen==='list')tabScroll.current[tab]=event.nativeEvent.contentOffset.y;if(screen==='list'&&tab==='album')albumScroll.current=event.nativeEvent.contentOffset.y;if(screen==='account'&&pendingAccountScroll.current===null)accountScroll.current=event.nativeEvent.contentOffset.y;}} contentContainerStyle={[s.page,surface==='list'&&tab==='home'&&{maxWidth:1090,paddingTop:6,paddingHorizontal:18},compact&&{padding:12,paddingBottom:24},narrowPage&&{maxWidth:640,padding:16,paddingTop:12,paddingBottom:32},screen==='list'&&tab==='album'&&myStamps&&{maxWidth:1024,paddingHorizontal:0},screen==='list'&&tab==='album'&&!myStamps&&{maxWidth:1014,width:'100%',paddingTop:6,paddingHorizontal:width<=340?16:18}]} keyboardShouldPersistTaps="handled">
{renderContent(surface)}
 </ScrollView>;
 // 최초 접속 스플래시 동안 초기 사진 프리로드와 지도 캐시 예열을 병렬 수행하고, 완료된 화면은 재방문 시 스플래시를 생략한다.
 useEffect(()=>{
  if(!authReady||!routeResolved||initialBootReady)return;
  if(screen==='login'){setInitialBootReady(true);return;}
  let active=true;
  const finish=()=>{if(active){homeEntered.current=true;setHomeShown(true);setInitialBootReady(true);}};
  const ceiling=setTimeout(finish,Platform.OS==='web'?6000:2400);
  const preloadPhotos=async()=>{
   try{
    let targetIds:string[]=[];
    let table:'photos'|'public_photos'='public_photos';
    if(session?.user?.id){
     const [,rawOwn]=await Promise.all([
      hydrateCoverSnapshot(session.user.id),
      Platform.OS!=='web'?AsyncStorage.getItem('mtd:own-rows:v1:'+session.user.id).catch(()=>null):Promise.resolve(null),
     ]);
     if(!active)return;
     let seededOwn:any[]=[];
     if(rawOwn){
      try{const parsed=JSON.parse(rawOwn);if(Array.isArray(parsed))seededOwn=parsed;}catch{}
     }
     if(seededOwn.length){
      setOwnRows(prev=>prev.length?prev:seededOwn);
      setRows(prev=>prev.length?prev:seededOwn);
      setOwnRead('ready');
      const cachedCovers=peekCachedRecordCovers(session.user.id,seededOwn);
      if(Object.keys(cachedCovers).length)setCovers(prev=>({...cachedCovers,...prev}));
     }
     const own=ownRows.length?ownRows:await api.list(session.user.id).catch(()=>seededOwn);
     if(!active)return;
     if(own.length){
      setOwnRows(own);
      setRows(prev=>prev.length?prev:own);
      setOwnRead('ready');
      if(Platform.OS!=='web')void AsyncStorage.setItem('mtd:own-rows:v1:'+session.user.id,JSON.stringify(own.slice(0,120))).catch(()=>{});
      const cachedCovers=peekCachedRecordCovers(session.user.id,own);
      if(Object.keys(cachedCovers).length)setCovers(prev=>({...cachedCovers,...prev}));
     }else if(!seededOwn.length){
      setOwnRead('ready');
     }
     const recent=recentUploadRecords(own,12);
     targetIds=recent.map(r=>r.id);
     table='photos';
     const coverJob=own.length?recordCovers(api,own.slice(0,20),session.user.id,()=>active,lastCoverUrls.current).then(next=>{
      if(active&&next)setCovers(prev=>({...prev,...next}));
     }).catch(()=>{}):Promise.resolve();
     if(!targetIds.length){await coverJob;return;}
     const q=new URLSearchParams({travel_record_id:'in.('+targetIds.join(',')+')',select:'id,travel_record_id,is_cover,display_order',order:'travel_record_id.asc,is_cover.desc,display_order.asc,id.asc',limit:String(targetIds.length*5)});
     const rows=await socialApi.request('/rest/v1/'+table+'?'+q).catch(()=>[]);
     if(!active||!Array.isArray(rows)){await coverJob;return;}
     const seen=new Set<string>(),photoIds:string[]=[];
     for(const p of rows){
      if(photoIds.length>=12)break;
      if(!seen.has(p.travel_record_id)){seen.add(p.travel_record_id);photoIds.push(p.id);}
     }
     await Promise.allSettled([coverJob,...photoIds.map(id=>prefetchPhoto(socialApi,id,'thumbnail'))]);
     return;
    }else if(tab==='feed'){
     const pub=await socialApi.request(`/rest/v1/travel_records?select=id&status=eq.complete&visibility=eq.public&order=created_at.desc,id.desc&limit=${DASHBOARD_PHOTO_LIMIT}`).catch(()=>[]);
     if(!active)return;
     targetIds=Array.isArray(pub)?pub.map((r:any)=>r.id):[];
    }else{
     return;
    }
    if(!targetIds.length)return;
    const q=new URLSearchParams({travel_record_id:'in.('+targetIds.join(',')+')',select:'id,travel_record_id,is_cover,display_order',order:'travel_record_id.asc,is_cover.desc,display_order.asc,id.asc',limit:String(targetIds.length*5)});
    const rows=await socialApi.request('/rest/v1/'+table+'?'+q).catch(()=>[]);
    if(!active||!Array.isArray(rows))return;
    const seen=new Set<string>(),photoIds:string[]=[];
    for(const p of rows){
     if(photoIds.length>=12)break;
     if(!seen.has(p.travel_record_id)){seen.add(p.travel_record_id);photoIds.push(p.id);}
    }
    await Promise.allSettled(photoIds.map(id=>prefetchPhoto(socialApi,id,'thumbnail')));
   }catch{}
  };
  const preloadFeed=async()=>{
   try{
    const seed=feedSeed.current||(feedSeed.current=Crypto.randomUUID());
    const args={mode:'public',seed};
    const key='social_ranked_feed'+JSON.stringify(args);
    if(feedSnapshot.current?.key===key&&feedSnapshot.current.items?.length)return;
    const page=await socialApi.rankedFeed(args,null);
    if(!active||!Array.isArray(page?.items))return;
    let items=page.items;
    if(socialApi.token&&items.length){
     const authors=[...new Set(items.map((item:any)=>item.owner_id).filter(Boolean))];
     if(authors.length){
      const relations=await socialApi.request('/rest/v1/follows?'+new URLSearchParams({select:'followee_id',followee_id:'in.('+authors.join(',')+')'})).catch(()=>[]);
      if(!active)return;
      const followed=new Set(Array.isArray(relations)?relations.map((r:any)=>r.followee_id):[]);
      items=items.map((item:any)=>({...item,following:followed.has(item.owner_id)}));
     }
    }
    feedSnapshot.current={key,items,cursor:page.next_cursor??null,count:items.length,offset:0,print:null,revision:socialRevision};
    const leadIds:string[]=items.map((item:any)=>item.cover_photo_id).filter((id:unknown):id is string=>typeof id==='string'&&id.length>0).slice(0,6);
    if(leadIds.length)await Promise.allSettled(leadIds.map(id=>prefetchPhoto(socialApi,id,'thumbnail')));
   }catch{}
  };
  const preloadMapCache=async()=>{
   try{
    if(Platform.OS==='web'){
     preloadMap();
     const {prefetchNationalTiles}=await import('../src/webAtlas');
     await prefetchNationalTiles();
     if(active)setMapCacheReady(true);
    }else{
     await mapReadyPromise.current;
    }
   }catch{}
  };
  void Promise.allSettled([preloadPhotos(),preloadFeed(),preloadMapCache()]).finally(()=>{clearTimeout(ceiling);finish();});
  return()=>{active=false;clearTimeout(ceiling);};
 },[authReady,routeResolved,initialBootReady,screen,session?.user?.id,socialApi]);

 const nav=showNav&&<JournalNav anchors={guideAnchors.current} onMapFocus={preloadMap} tab={screen==='account'?'account':tab} onTab={next=>{
  if(next==='album'){ownJournal();return;}
  navigate(next);
 }}/>;
 const bootResolving=!authReady||!routeResolved||!initialBootReady;
 const reducedMotion=useReducedMotion();
 const tabOpacity=useRef(new Animated.Value(1)).current;
 const tabSlideX=useRef(new Animated.Value(0)).current;
 const tabScale=useRef(new Animated.Value(1)).current;
 const mapSlideX=useRef(new Animated.Value(0)).current;
 const mapVeil=useRef(new Animated.Value(0)).current;
 const [mapVeilVisible,setMapVeilVisible]=useState(false);
 const activeTabSlot=surface==='account'?'account':surface==='list'?tab:'other';
 const tabOrder:Record<string,number>={home:0,feed:1,map:2,album:3,account:4};
 const activeRouteKey=`${surface}:${activeTabSlot}`;
 const prevRouteKey=useRef(activeRouteKey);
 const prevTabIndex=useRef(tabOrder[activeTabSlot]??0);
 const lastNavDir=useRef<1|-1>(1);
 const homeActive=surface==='list'&&tab==='home';
 const albumTilesActive=surface==='list'&&tab==='album'&&!myStamps;
 const nativeWarmTabs=Platform.OS!=='web'&&authReady&&routeResolved&&screen!=='login';
 const [warmStage,setWarmStage]=useState(0);
 useEffect(()=>{
  if(!nativeWarmTabs){setWarmStage(0);return;}
  const t1=setTimeout(()=>setWarmStage(s=>Math.max(s,1)),150);
  const t2=setTimeout(()=>setWarmStage(s=>Math.max(s,2)),320);
  const t3=setTimeout(()=>setWarmStage(s=>Math.max(s,3)),500);
  return()=>{clearTimeout(t1);clearTimeout(t2);clearTimeout(t3);};
 },[nativeWarmTabs]);
 const nativeKeepHome=nativeWarmTabs;
 const nativeKeepFeed=nativeWarmTabs&&(warmStage>=1||feedScreen);
 const nativeKeepMap=Platform.OS!=='web'&&(mapMounted||mapHome);
 const nativeKeepAlbum=nativeWarmTabs&&(warmStage>=3||albumTilesActive);
 const nativeKeepMy=nativeWarmTabs&&!!session&&socialSupported===true&&(warmStage>=2||socialMy);
 const usingNativePersistent=Platform.OS!=='web'&&((nativeKeepHome&&homeActive)||(nativeKeepFeed&&feedScreen)||(nativeKeepMap&&mapHome)||(nativeKeepAlbum&&albumTilesActive)||(nativeKeepMy&&socialMy));
 useEffect(()=>{
  if(prevRouteKey.current===activeRouteKey)return;
  const nextIndex=tabOrder[activeTabSlot];
  const dir:1|-1=nextIndex!=null&&nextIndex<prevTabIndex.current?-1:1;
  lastNavDir.current=dir;
  if(nextIndex!=null)prevTabIndex.current=nextIndex;
  prevRouteKey.current=activeRouteKey;
  if(reducedMotion||(Platform.OS!=='web'&&mapHome)){tabOpacity.setValue(1);tabSlideX.setValue(0);tabScale.setValue(1);return;}
  tabOpacity.setValue(0.28);
  tabSlideX.setValue(dir*22);
  tabScale.setValue(0.992);
  const ease=Easing.out(Easing.poly(4));
  const anim=Animated.parallel([
   Animated.timing(tabOpacity,{toValue:1,duration:180,easing:ease,useNativeDriver:true,isInteraction:false}),
   Animated.timing(tabSlideX,{toValue:0,duration:180,easing:ease,useNativeDriver:true,isInteraction:false}),
   Animated.timing(tabScale,{toValue:1,duration:180,easing:ease,useNativeDriver:true,isInteraction:false}),
  ]);
  anim.start();
  return ()=>anim.stop();
 },[activeRouteKey,activeTabSlot,reducedMotion,mapHome,tabOpacity,tabSlideX,tabScale]);
 const prevMapHome=useRef(mapHome);
 useEffect(()=>{
  if(Platform.OS==='web'||prevMapHome.current===mapHome)return;
  prevMapHome.current=mapHome;
  if(reducedMotion||!mapHome){mapSlideX.setValue(0);mapVeil.setValue(0);setMapVeilVisible(false);return;}
  const dir=lastNavDir.current;
  const ease=Easing.out(Easing.poly(4));
  setMapVeilVisible(true);
  mapSlideX.setValue(dir*20);
  mapVeil.setValue(0.82);
  const anim=Animated.parallel([
   Animated.timing(mapSlideX,{toValue:0,duration:180,easing:ease,useNativeDriver:true,isInteraction:false}),
   Animated.timing(mapVeil,{toValue:0,duration:170,easing:ease,useNativeDriver:true,isInteraction:false}),
  ]);
  anim.start(({finished})=>{if(finished)setMapVeilVisible(false);});
  return ()=>anim.stop();
 },[mapHome,reducedMotion,mapSlideX,mapVeil]);
 const mapStage=<ScreenEntrance skip={mapEntered.current||mapCacheReady} onShown={()=>{mapEntered.current=true;}} waitForMinimum={false} key="map" label={t("지도 준비 중")}>{onReady=><View style={[{flex:1},Platform.OS==='web'&&{width:'100%',maxWidth:homeMapWidth,alignSelf:'center'}]}><PhotoMapView key={session?.user.id??'guest'} api={socialApi} active={mapHome} onReset={()=>setDestination(undefined)} ownerColors={mapOwnerIds?mapFriends:undefined} focus={destination} onDraw={()=>setDrawRequest(n=>n+1)} onCanvasReady={()=>{onMapCanvasReady();onReady();}} fullScreen homeMap={Platform.OS==='web'?mapHome:true} navigation={mapNavigation} navigationOwner={session?.user.id??'guest'} records={Platform.OS==='web'?mapRows:warmMapRows.current} covers={Platform.OS==='web'?covers:warmMapCovers.current} authors={authors} onSelect={record=>{readDetail(record,'map');}} onRegion={(id,_name,district)=>{setDistrictFilter(district??'');setProvinceFilter(id);navigate('album');}}/>{mapHome&&<>
 {destination&&destination.kind!=='event'&&!session&&<View style={{position:'absolute',left:12,bottom:58,right:70,maxWidth:330,zIndex:1,backgroundColor:c.sheet,borderColor:c.line,borderWidth:1,borderRadius:16,padding:12}}>
  <Text accessibilityRole="header" style={{color:c.ink,fontSize:18,fontWeight:'700'}}>{destination.label}</Text>
  {button(t('공개 여행 사진 보기'),()=>navigate('feed'))}
 </View>}
 <Pressable ref={node=>{guideAnchors.current.write=node;}} accessibilityRole="button" accessibilityLabel={t("여행 기록 추가")} onPress={startCreate} style={{position:'absolute',bottom:178,right:10,zIndex:2,width:48,height:48,borderRadius:24,backgroundColor:c.surface,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:c.line}}><AddPhotoIcon/></Pressable>
 <Pressable accessibilityRole="button" accessibilityLabel={t("친구")} accessibilityState={{expanded:scopeOpen}} onPress={()=>session?setScopeOpen(true):setScreen('login')} style={{position:'absolute',zIndex:2,top:10,right:10,width:48,height:48,borderRadius:24,backgroundColor:c.surface,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:mapOwnerIds||!showMine?c.primary:c.line}}><ThemedMapIcon name="friends" size={30}/></Pressable>
 {scopeOpen&&<TravelSheet title={t('친구 지도')+' · '+Object.keys(mapFriends).length+'/'+friendLimit} onClose={()=>setScopeOpen(false)} maxWidth={520}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:8}}>
 <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,paddingBottom:8,borderBottomWidth:1,borderColor:c.line}}>
  <Pressable testID="map-show-mine-toggle" accessibilityRole="checkbox" accessibilityLabel={t('내 여행 보기')} accessibilityState={{checked:showMine}} aria-checked={showMine} onPress={()=>setShowMine(v=>!v)} style={{flex:1,minHeight:48,flexDirection:'row',alignItems:'center',gap:10}}>
   <View style={{width:22,height:22,borderRadius:6,borderWidth:2,borderColor:showMine?c.primary:c.muted,backgroundColor:showMine?c.primary:'transparent',alignItems:'center',justifyContent:'center'}}>
    {showMine&&<JournalIcon name="check" size={14} color="#FFFFFF"/>}
   </View>
   <Text style={{color:c.ink,fontSize:15,fontWeight:'600'}}>{t('내 여행 보기')}</Text>
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={t('나의 지도 선택')} onPress={()=>{setShowMine(true);setMapFriends({});setFriendOwner('');setScope('mine');setScopeOpen(false);}} style={{minHeight:40,paddingHorizontal:10,borderRadius:8,borderWidth:1,borderColor:c.line,alignItems:'center',justifyContent:'center'}}><Text style={{color:c.muted,fontSize:13,fontWeight:'600'}}>{t('내 여행만 보기')}</Text></Pressable>
 </View>
 {!showMine&&!Object.keys(mapFriends).length&&<View testID="map-empty-filter-notice" style={{padding:12,borderRadius:10,backgroundColor:c.warm}}><Text style={{color:c.muted,fontSize:13,lineHeight:20}}>{t('표시할 여행이 없어요. 친구를 선택하거나 내 여행 보기를 켜세요.')}</Text></View>}
 {scopeOpen&&session&&<Friends mapOnly mapColors={mapFriends} session={session} onMapAvailable={available=>setMapFriends(current=>
  Object.keys(current).some(id=>!available.includes(id))?Object.fromEntries(Object.entries(current).filter(([id])=>available.includes(id))):current)} onMap={id=>{setDestination(undefined);setFriendOwner('');setScope('mine');setMapFriends(colors=>toggleMapFriend(colors,id,preferredColors.current[id]));}} onColor={(id,color)=>{preferredColors.current[id]=color;setMapFriends(colors=>recolorFriend(colors,id,color));}}/>}</ScrollView></TravelSheet>}
 </>}</View>}</ScreenEntrance>;
 return <SafeAreaView testID="app-shell" edges={['top','left','right']} style={s.safe}>
 {settings}
 {surface!=='create'&&!mapHome&&!feedScreen&&!socialMy&&!archivePage&&<View style={[s.top,{maxWidth:720,paddingVertical:0,minHeight:52,paddingHorizontal:16},screen==='login'&&{justifyContent:'flex-end'}]}>{screen!=='login'&&<View style={{flexDirection:'row',alignItems:'center',gap:8}}><BrandMark/><Text accessibilityRole="header" style={s.brand}>{sectionTitle}</Text></View>}{tools}</View>}
 {screen==='list'&&tab==='feed'&&error&&<Notice message={error}/ >}<View style={{flex:1,minHeight:0,overflow:'hidden',backgroundColor:c.paper}}>
  {!usingNativePersistent&&<Animated.View style={{flex:1,minHeight:0,zIndex:3,backgroundColor:c.paper,opacity:tabOpacity,transform:[{translateX:tabSlideX},{scale:tabScale}]}}>{Platform.OS==='web'&&feedScreen?<SocialFeed key={`feed:${session?.user.id??'guest'}`} {...socialProps} snapshot={feedSnapshot} seed={feedSeed} eventPage={eventPage} onEventMap={({id,venue})=>{navigate('map');setDestination({kind:'event',eventId:id,latitude:venue.latitude,longitude:venue.longitude,label:venue.name});}} onStamps={!session?openStamps:undefined}/>:Platform.OS==='web'&&mapHome?mapStage:!mapHome&&!feedScreen?(surface==='list'&&tab==='home'?<ScreenEntrance skip={homeEntered.current} waitForMinimum={false} onShown={()=>{homeEntered.current=true;setHomeShown(true);}} key="home" label={t("홈 준비 중")}>{renderScroll}</ScreenEntrance>:renderScroll()):null}</Animated.View>}
  {nativeKeepHome&&<Animated.View pointerEvents={homeActive?'auto':'none'} accessibilityElementsHidden={!homeActive} importantForAccessibility={homeActive?'auto':'no-hide-descendants'} style={[StyleSheet.absoluteFill,{backgroundColor:c.paper,zIndex:homeActive?2:-3,opacity:homeActive?tabOpacity:0,transform:homeActive?[{translateX:tabSlideX},{scale:tabScale}]:undefined}]}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.page,{maxWidth:1090,paddingTop:6,paddingHorizontal:18},compact&&{padding:12,paddingBottom:24}]}><TravelDashboard onVoice={undefined} onOpen={r=>readDetail(r,'home')} onCreate={startCreate} onDraw={()=>setDrawRequest(n=>n+1)} key={'home:'+(session?.user.id??'guest')} owner={session?.user.id} api={socialApi} records={ownRows} ready={ownLoaded} error={listError} refresh={socialRevision} onRetryRecords={()=>void load(session,true).catch(()=>{})} onJournal={allMyTrips} visited={Object.keys(ownGroups)} onStamps={openStamps} onMap={()=>navigate('map')} onFeed={()=>navigate('feed')}/></ScrollView></Animated.View>}
  {nativeKeepFeed&&<Animated.View pointerEvents={feedScreen?'auto':'none'} accessibilityElementsHidden={!feedScreen} importantForAccessibility={feedScreen?'auto':'no-hide-descendants'} style={[StyleSheet.absoluteFill,{backgroundColor:c.paper,zIndex:feedScreen?2:-2,opacity:feedScreen?tabOpacity:0,transform:feedScreen?[{translateX:tabSlideX},{scale:tabScale}]:undefined}]}><SocialFeed key={`feed:${session?.user.id??'guest'}`} {...socialProps} snapshot={feedSnapshot} seed={feedSeed} eventPage={eventPage} onEventMap={({id,venue})=>{navigate('map');setDestination({kind:'event',eventId:id,latitude:venue.latitude,longitude:venue.longitude,label:venue.name});}} onStamps={!session?openStamps:undefined}/></Animated.View>}
  {nativeKeepMap&&<Animated.View pointerEvents={mapHome?'auto':'none'} accessibilityElementsHidden={!mapHome} importantForAccessibility={mapHome?'auto':'no-hide-descendants'} style={[StyleSheet.absoluteFill,{backgroundColor:c.paper,zIndex:mapHome?2:-1,opacity:mapHome?1:0,transform:[{translateX:mapSlideX}]}]}>{mapStage}{mapVeilVisible&&<Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{zIndex:10,backgroundColor:c.paper,opacity:mapVeil}]}/>}</Animated.View>}
  {nativeKeepAlbum&&<Animated.View pointerEvents={albumTilesActive?'auto':'none'} accessibilityElementsHidden={!albumTilesActive} importantForAccessibility={albumTilesActive?'auto':'no-hide-descendants'} style={[StyleSheet.absoluteFill,{backgroundColor:c.paper,zIndex:albumTilesActive?2:-4,opacity:albumTilesActive?tabOpacity:0,transform:albumTilesActive?[{translateX:tabSlideX},{scale:tabScale}]:undefined}]}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.page,{maxWidth:1014,width:'100%',paddingTop:6,paddingHorizontal:width<=340?16:18},compact&&{padding:12,paddingBottom:24}]}><RegionalArchive key={'album:'+(session?.user.id??'guest')+scope+friendOwner} api={socialApi} records={albumRecords} owner={session?.user.id} authors={authors} ownGroups={ownGroups} ownRecords={ownRows} ownConfirmed={ownLoaded} loading={loading&&!albumRecords.length} failed={!!listError} query={journalQuery} onQuery={setJournalQuery} order={journalOrder} onOrder={setJournalOrder} tiles={albumLayout==='tiles'} filtered={districts.find(d=>d.properties.code===districtFilter)?.properties.name??provinceLabels[provinceFilter]?.name??(districtFilter?t('기타'):'')} onClearFilter={()=>{setProvinceFilter('');setDistrictFilter('');}} onMine={friendOwner?allMyTrips:undefined} onStamps={openStamps} onCreate={startCreate} onSettings={()=>setDrawerRoute('menu')} position={book} onPosition={setBook} onOpen={(r,intent)=>{if(!visibilityBusyRef.current.has(r.id))readDetail(r,'album',intent);}} onVisibility={changeJournalVisibility} visibilityBusy={visibilityBusy} visibilityErrors={visibilityErrors} onBulk={bulkBook}/></ScrollView></Animated.View>}
  {nativeKeepMy&&session&&<Animated.View pointerEvents={socialMy?'auto':'none'} accessibilityElementsHidden={!socialMy} importantForAccessibility={socialMy?'auto':'no-hide-descendants'} style={[StyleSheet.absoluteFill,{backgroundColor:c.paper,zIndex:socialMy?2:-5,opacity:socialMy?tabOpacity:0,transform:socialMy?[{translateX:tabSlideX},{scale:tabScale}]:undefined}]}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.page,{maxWidth:640,padding:16,paddingTop:12,paddingBottom:32},compact&&{padding:12,paddingBottom:24}]}><SocialAccount editingProfile={editingProfile} onEditing={setEditingProfile} key={'my:'+session.user.id} {...socialProps} headerActions={tools} onCreate={startCreate} snapshot={accountSnapshot} onSummaryReady={restoreAccountScroll} onOpen={r=>readDetail(r,'account')}/>{!editingProfile&&<View style={{gap:4,marginTop:18}}>{button(t('여행 스탬프'),openStamps,true)}{button(t('친구 관리'),()=>navigate('friends'),true)}{button(t('계정 관리'),()=>setDrawerRoute('menu'),true)}</View>}<ProfileMapCredits compact/></ScrollView></Animated.View>}
 </View>{mapHome&&(busy||loading)&&<ActivityIndicator accessibilityLabel={t("처리 중")} style={{position:'absolute',top:90,alignSelf:'center'}}/>}{mapHome&&!!saved&&<View pointerEvents="none" style={[s.error,{position:'absolute',bottom:120,left:16,right:16}]}><Text accessibilityRole="alert" style={{color:c.ink}}>{saved}</Text></View>}{mapHome&&!!(error||listError)&&<View accessibilityRole="alert" style={[s.error,{position:'absolute',bottom:92,left:16,right:16}]}>
 {!!error&&<><Text style={{color:c.error}}>{error}</Text><Pressable accessibilityRole="button" onPress={()=>setError('')} style={{padding:12}}><Text style={{color:c.ink}}>{t("안내 닫기")}</Text></Pressable></>}
 {!!listError&&<><Text style={{color:c.error}}>{listError}</Text>{button(t('목록 다시 불러오기'),()=>perform(()=>load()),true)}</>}
 </View>}{nav}{detailSheet&&selected&&<TravelSheet title={t('여행 상세')} onClose={returnFromDetail} maxWidth={680}>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18,gap:4}}>{renderContent('detail')}</ScrollView>
 </TravelSheet>}{archivePage&&!myStamps&&<AlbumOpening seen={albumOpened} leftInset={0}/>}{locationOpen&&<LocationPicker api={socialApi} initialPlace={latitude&&longitude?{...placeInfo,detail_address:detailAddress,latitude:Number(latitude),longitude:Number(longitude)}:null} onClose={()=>setLocationOpen(false)} onConfirm={applyPlace}/>}{rangeDraft&&screen==='create'&&<TravelSheet title={t('여행 기간 선택')} onClose={()=>setRangeDraft(null)} height={380}>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:18,gap:8}}>
   <DateField label={t('시작일')} value={rangeDraft.start} onChange={value=>setRangeDraft({...rangeDraft,start:value})}/>
   <DateField label={t('종료일')} value={rangeDraft.end} onChange={value=>setRangeDraft({...rangeDraft,end:value})}/>
   <Action primary label={t('기간 적용')} disabled={!rangeDraft.start||!rangeDraft.end||rangeDraft.start>rangeDraft.end} onPress={()=>{edited.current.start=edited.current.end=true;setStart(rangeDraft.start);setEnd(rangeDraft.end);setRangeDraft(null);}}/>
  </ScrollView></TravelSheet>}{utility&&<SocialOverlay {...socialProps} overlay={utility} onOverlay={setUtility} onClose={()=>setUtility(null)} onLogin={()=>{setUtility(null);setScreen('login');}} onOpen={r=>{setUtility(null);readDetail(r,tab==='account'?'account':tab==='home'?'home':'feed');}}/>}{session&&<ProfileSetupGate onRegistered={id=>{if(authOwner.current===id)setPendingGuideOwner(id);}} key={session.user.id} session={session} onLogout={async()=>{clearViewerPhotoCache(session?.user?.id);await unregisterPushToken(api);const result=await auth.auth.signOut();if(result.error)throw result.error;}}/>}{guide!==null&&guideOwner&&<TravelGuide step={guide} anchors={guideAnchors.current} companion={companion} next={()=>visitGuide(guide+1)} back={()=>visitGuide(guide-1)} close={finishGuide}/>}{bootResolving&&<View style={[StyleSheet.absoluteFill,{zIndex:50}]}><TravelSplash label={t('여행가봥 시작 중')} skipEntrance/></View>}</SafeAreaView>;
}
const makeStyles=(c: ThemeColors)=>StyleSheet.create({
 invalidInput:{borderColor:c.error,borderWidth:2},
 fieldError:{color:c.error,fontSize:14,lineHeight:22,marginTop:6},
 safe:{flex:1,backgroundColor:c.paper},
 top:{minHeight:64,width:'100%',maxWidth:1120,alignSelf:'center',flexWrap:'wrap',gap:8,paddingHorizontal:20,paddingVertical:10,flexDirection:'row',justifyContent:'space-between',alignItems:'center',backgroundColor:c.paper},
 brand:{fontSize:21,fontWeight:'800',letterSpacing:-.8,color:c.ink},
 page:{padding:20,maxWidth:720,width:'100%',alignSelf:'center',paddingBottom:48},
 heading:{fontSize:24,lineHeight:34,letterSpacing:-1.2,fontWeight:'800',color:c.ink,marginBottom:14},
 description:{fontSize:14,lineHeight:23,color:c.muted,marginBottom:14},
 sectionTitle:{fontSize:21,fontWeight:'700',color:c.ink},
 button:{minHeight:48,minWidth:48,backgroundColor:'#202720',borderWidth:1,borderColor:'#202720',borderRadius:9,paddingHorizontal:16,paddingVertical:10,marginVertical:3,justifyContent:'center',alignItems:'center'},
 secondary:{backgroundColor:c.sheet,borderColor:c.line},
 buttonText:{color:'#FFFFFF',fontSize:15,fontWeight:'600'},
 field:{marginVertical:7},
 label:{fontSize:13,fontWeight:'600',color:c.ink,marginBottom:6},
 input:{backgroundColor:c.sheet,borderWidth:1,borderColor:c.line,borderRadius:9,paddingHorizontal:14,paddingVertical:12,fontSize:16,color:c.ink,minHeight:48},
 record:{backgroundColor:c.sheet,padding:20,borderRadius:14,marginTop:12,borderLeftWidth:4,borderColor:c.rose},
 place:{fontSize:13,color:c.sea,marginVertical:6},
 actions:{flexDirection:'row',flexWrap:'wrap',gap:8},
 error:{backgroundColor:c.errorSurface,padding:16,borderRadius:10,marginTop:12},
});
