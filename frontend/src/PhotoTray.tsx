import {t,msg} from './translate';
import PhotoCrop from './PhotoCrop';
import type {ImageResult} from 'expo-image-manipulator';
import React,{useState,useRef,useEffect} from 'react';
import {Animated,View,Image,ScrollView,useWindowDimensions,Pressable} from 'react-native';
import Text from './FontText';
import {useThemeColors} from './ThemeContext';
import TravelSheet from './TravelSheet';
import {Action} from './SocialUI';
import {JournalIcon} from './Journal';
import {useReducedMotion} from './Feedback';
type Photo={id:string;locked?:boolean;asset:{uri:string}};
type Props={voiceLabel?:string;voice?:()=>void;onManageDraft?:()=>void;onEdited:(id:string,result:ImageResult)=>void;photos:Photo[];disabled:boolean;onRemove:(id:string)=>void;camera:()=>void;library:()=>void;next:()=>void;canContinue:boolean;limit:number;existing:number;notice:string;noticeVersion:number};
export function SlidePage({children}:{children:React.ReactNode}){
 const reduced=useReducedMotion(),x=useRef(new Animated.Value(0)).current;
 useEffect(()=>{if(reduced)return;x.setValue(55);const anim=Animated.timing(x,{toValue:0,duration:220,useNativeDriver:true});anim.start();return()=>anim.stop();},[reduced,x]);
 return <Animated.View style={{gap:12,transform:[{translateX:x}]}}>{children}</Animated.View>;
}
export default function PhotoTray(p:Props){
 const colors=useThemeColors();
 const [sources,showSources]=useState(false);
 const [crop,setCrop]=useState<Photo|null>(null);
 const [width,setWidth]=useState(0),[index,setIndex]=useState(0),pager=useRef<ScrollView>(null);
 const active=Math.min(index,Math.max(0,p.photos.length-1)),height=Math.min(useWindowDimensions().height*.44,420);
 useEffect(()=>{pager.current?.scrollTo({x:width*active,animated:false});},[width,p.photos.length]);
 const action=(label:string,fn:()=>void,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={p.disabled||disabled} onPress={fn} style={{minHeight:48,alignItems:'center',justifyContent:'center',paddingHorizontal:12,opacity:disabled?.4:1}}><Text style={{fontWeight:'700',color:colors.ink}}>{label}</Text></Pressable>;
 // FR-PHOTO-CHOOSER-01: 사진 찍기·사진 목록은 아이콘 버튼으로 표기하되 접근성 라벨을 유지한다.
 const iconAction=(icon:'camera'|'album',label:string,fn:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={p.disabled} onPress={fn} style={({pressed})=>({width:48,height:48,borderRadius:12,borderWidth:1,borderColor:colors.line,backgroundColor:pressed?colors.warm:colors.surface,alignItems:'center',justifyContent:'center',opacity:p.disabled?.4:1})}><JournalIcon name={icon} size={22} color={colors.ink}/></Pressable>;
 const opacity=useRef(new Animated.Value(1)).current,reduced=useReducedMotion();
 useEffect(()=>{opacity.setValue(1);if(!p.notice)return;const fade=Animated.sequence([Animated.delay(2800),Animated.timing(opacity,{toValue:0,duration:reduced?0:450,useNativeDriver:true})]);fade.start();return()=>fade.stop();},[p.notice,p.noticeVersion,opacity,reduced]);
 return <SlidePage><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text accessibilityRole="header" style={{fontSize:24,fontWeight:'700',color:colors.ink}}>{t("새 여행 기록")}</Text>{action(t('다음'),p.next,!p.canContinue)}</View>
 <Text style={{color:colors.muted,fontSize:16,lineHeight:24}}>{t("사진에 촬영 날짜와 위치가 있으면 여행 정보에 채워 드려요. 없는 정보는 다음 화면에서 입력할 수 있어요.")}</Text>
 <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{height:p.photos.length?height:Math.min(174,height),backgroundColor:colors.warm,borderWidth:1,borderColor:colors.line,borderRadius:5,overflow:'hidden',justifyContent:'center'}}>
 {p.photos.length&&width?<ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16} onScroll={e=>setIndex(Math.round(e.nativeEvent.contentOffset.x/width))}>{p.photos.map((photo,i)=><Image key={photo.id} accessibilityLabel={msg`선택 사진 ${i+1}`} source={{uri:photo.asset.uri}} resizeMode="contain" style={{width,height}}/>)}</ScrollView>:<Pressable accessibilityRole="button" accessibilityLabel={t('사진 선택하기')} onPress={()=>showSources(true)} style={{flex:1,minHeight:48,alignItems:'center',justifyContent:'center',gap:8}}><JournalIcon name="plus" size={28}/><Text>{t('사진 추가')}</Text></Pressable>}</View>
 {p.photos[active]&&action(t('사진 편집'),()=>setCrop(p.photos[active]),p.disabled||!!p.photos[active].locked)}
 {p.photos.some(photo=>photo.locked)&&<View style={{gap:4}}><Text style={{color:colors.muted}}>{t('업로드를 시작한 사진은 이 초안에 보관돼요. 제외하려면 초안을 삭제하고 새로 작성해 주세요.')}</Text>{p.onManageDraft&&action(t('초안 삭제 검토'),p.onManageDraft)}</View>}
 {crop&&<PhotoCrop uri={crop.asset.uri} onCancel={()=>setCrop(null)} onApply={result=>{p.onEdited(crop.id,result);setCrop(null);}}/>}
 {p.photos.length>0&&<Action label={t('사진 추가')} onPress={()=>showSources(true)} disabled={p.disabled}/>}
 {sources&&<TravelSheet title={t('사진 선택하기')} height={260} maxWidth={520} onClose={()=>showSources(false)}>
  <ScrollView contentContainerStyle={{padding:18,gap:4}}>
   {([['album','사진 목록','구글포토·갤러리·파일에서 사진 선택',p.library],['camera','사진 찍기','카메라로 새 사진 찍기',p.camera]] as const).map(([icon,label,hint,pick])=><Pressable key={label} accessibilityRole="button" accessibilityLabel={t(label)} onPress={()=>{showSources(false);pick();}} style={{flexDirection:'row',alignItems:'center',gap:14,minHeight:58,borderBottomWidth:1,borderColor:colors.line}}>
    <JournalIcon name={icon} size={22}/><View style={{flex:1}}><Text style={{fontSize:16,fontWeight:'600'}}>{t(label)}</Text><Text style={{color:colors.muted,fontSize:13}}>{t(hint)}</Text></View><JournalIcon name="next" size={16}/>
   </Pressable>)}
  </ScrollView></TravelSheet>}
 <View style={{flexDirection:'row',alignItems:'center',gap:8}}>{iconAction('camera',t('사진 찍기'),p.camera)}{iconAction('album',t('사진 목록'),p.library)}<Text style={{marginLeft:'auto',color:colors.ink}}>{p.photos.length+p.existing} / {p.limit}</Text></View>
 {p.voice&&<Action label={t(p.voiceLabel ?? '찍고 말로 기록')} onPress={p.voice} disabled={p.disabled}/>}
 <ScrollView horizontal showsHorizontalScrollIndicator={false}>{p.photos.map((photo,i)=><View key={photo.id} style={{marginRight:6,paddingRight:15,paddingTop:9}}><Pressable accessibilityRole="button" accessibilityLabel={msg`사진 ${i+1} 미리보기`} onPress={()=>{setIndex(i);pager.current?.scrollTo({x:width*i,animated:false});}}><Image source={{uri:photo.asset.uri}} style={{width:72,height:72,borderWidth:i===active?2:0,borderColor:'#33453D',borderRadius:8}}/></Pressable><Pressable disabled={p.disabled||photo.locked} accessibilityState={{disabled:p.disabled||photo.locked}} accessibilityRole="button" accessibilityLabel={msg`사진 ${i+1} 빼기`} hitSlop={8} onPress={()=>p.onRemove(photo.id)} style={{position:'absolute',right:0,top:0,width:28,height:28,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:photo.locked?'#777':'#303632'}}><Text style={{color:'white'}}>−</Text></Pressable></View>)}</ScrollView>
 {!!p.notice&&<Animated.View style={{opacity}}><Text accessibilityLiveRegion="polite">{p.notice}</Text></Animated.View>}</SlidePage>;
}
