import {t} from './translate';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Image,Linking,Modal,Platform,ScrollView,StyleSheet,useWindowDimensions,View} from 'react-native';
import Svg,{Path,Rect} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {geoPath} from 'd3-geo';
import {Action} from './SocialUI';
import {CompanionPortrait,type Companion} from './MascotArt';
import Text from './FontText';
import {useThemeColors} from './ThemeContext';
import {AddPhotoIcon,BrandMark,JournalIcon,type JournalTab} from './Journal';
import {regions,fitProjection,renderFeature} from './regions';
import {uiAssets} from './uiAssets';

export const guideSteps=[
 ['home','내 여행 한눈에','홈에서 여행 기록 수와 방문 지역을 확인하고 내 도감으로 이동할 수 있어요.'],
 ['map','사진으로 보는 지도','여행 사진을 누르면 해당 지역으로 이동해 그곳의 기록을 볼 수 있어요.'],
 ['map','여행 사진 추가','지도 옆 글쓰기 버튼에서 사진을 고르고 날짜와 여행지를 확인하세요.'],
 ['feed','발견 피드','다른 여행자들이 공개한 여행기록을 볼 수 있어요.'],
 ['album','여행 도감과 스탬프','도감에서 여행을 찾거나 수정하고, 스탬프에서 내가 방문한 지역을 확인하세요.'],
 ['account','나의 프로필','My에서 프로필 사진과 소개를 편집하고 팔로우를 관리하세요.'],
] as const;

type Anchor={measureInWindow:(callback:(x:number,y:number,w:number,h:number)=>void)=>void};
export type GuideAnchors=Partial<Record<JournalTab|'write',Anchor|null>>;
type Box={x:number;y:number;w:number;h:number};

function measureNode(node:Anchor|View|null|undefined,cb:(box:Box)=>void){
 if(!node)return;
 if(Platform.OS==='web'){
  const el=node as unknown as HTMLElement;
  if(typeof el.getBoundingClientRect==='function'){
   const r=el.getBoundingClientRect();
   if(r.width>0&&r.height>0)cb({x:r.left,y:r.top,w:r.width,h:r.height});
   return;
  }
 }
 if(typeof (node as Anchor).measureInWindow==='function'){
  (node as Anchor).measureInWindow((x,y,w,h)=>{if(w>0&&h>0)cb({x,y,w,h});});
 }
}

function roundedHolePath(x:number,y:number,w:number,h:number,r:number){
 const cr=Math.max(0,Math.min(r,w/2,h/2));
 return `M${x+cr} ${y}H${x+w-cr}A${cr} ${cr} 0 0 1 ${x+w} ${y+cr}V${y+h-cr}A${cr} ${cr} 0 0 1 ${x+w-cr} ${y+h}H${x+cr}A${cr} ${cr} 0 0 1 ${x} ${y+h-cr}V${y+cr}A${cr} ${cr} 0 0 1 ${x+cr} ${y}Z`;
}

const GuidePreview=React.memo(function GuidePreview({
 step,companion,topInset,height,writeRef,
}:{
 step:number;companion:Companion;topInset:number;height:number;writeRef:React.RefObject<View|null>;
}){
 const c=useThemeColors();
 const mapPaths=useMemo(()=>{
  const proj=fitProjection(regions,320,380);
  const gen=geoPath(proj).digits(1);
  return regions.map(f=>({code:f.properties.code,d:gen(renderFeature(f))??''}));
 },[]);
 const stampSamples=[
  {id:'seoul',name:t('서울'),source:uiAssets.stamps['KR-11']},
  {id:'busan',name:t('부산'),source:uiAssets.stamps['KR-26']},
  {id:'jeju',name:t('제주'),source:uiAssets.stamps['KR-49']},
 ].filter(s=>!!s.source);

 return <View pointerEvents="none" testID="guide-preview" style={{position:'absolute',top:0,left:0,right:0,height,backgroundColor:step===1||step===2?'#AED9EC':c.paper,overflow:'hidden',paddingTop:topInset+8}}>
  {step===0&&<View style={{paddingHorizontal:18,gap:14,maxWidth:520,width:'100%',alignSelf:'center'}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}><BrandMark size={24}/><Text style={{fontSize:19,fontWeight:'800',color:c.ink}}>{t('여행가봥')}</Text></View>
   <View style={{backgroundColor:c.sheet,borderWidth:1,borderColor:c.line,borderRadius:18,padding:20,alignItems:'center',gap:10}}>
    <CompanionPortrait kind={companion}/>
    <Text style={{fontSize:16,fontWeight:'700',color:c.ink}}>{t('나의 여행 동행')}</Text>
   </View>
   <View style={{flexDirection:'row',borderTopWidth:1,borderBottomWidth:1,borderColor:c.line,paddingVertical:12}}>
    <View style={{flex:1,alignItems:'center'}}><Text style={{fontSize:24,fontWeight:'700',color:c.ink}}>4</Text><Text style={{fontSize:12,color:c.muted}}>{t('여행 기록')}</Text></View>
    <View style={{flex:1,alignItems:'center',borderLeftWidth:1,borderColor:c.line}}><Text style={{fontSize:24,fontWeight:'700',color:c.ink}}>2</Text><Text style={{fontSize:12,color:c.muted}}>{t('방문 시·도')}</Text></View>
   </View>
   <View style={{flexDirection:'row',gap:8}}>
    {[0,1,2].map(i=><View key={i} style={{flex:1,aspectRatio:1,borderRadius:8,overflow:'hidden',borderWidth:1,borderColor:c.line,backgroundColor:c.warm}}>
     <Image source={require('../assets/ui/guide-jeonju.jpg')} resizeMode="cover" style={{width:'100%',height:'100%',opacity:i===0?1:0.75}}/>
    </View>)}
   </View>
  </View>}

  {(step===1||step===2)&&<View style={{flex:1,position:'relative',alignItems:'center',justifyContent:'center'}}>
   <Svg width="100%" height="100%" viewBox="0 0 320 380" preserveAspectRatio="xMidYMid meet">
    {mapPaths.map(item=><Path key={item.code} d={item.d} fill={item.code==='45'?'#D1DBEA':'#F2EFE7'} stroke={item.code==='45'?'#2563EB':'#B2C0C1'} strokeWidth={item.code==='45'?1.8:0.9} fillRule="evenodd"/>)}
   </Svg>
   <View style={{position:'absolute',left:'42%',top:'56%',backgroundColor:'#FFF',padding:3,borderRadius:4,borderWidth:1.5,borderColor:'#2563EB'}}>
    <Image source={require('../assets/ui/guide-jeonju.jpg')} style={{width:44,height:32,borderRadius:2}}/>
   </View>
   {step===2&&<View ref={writeRef} testID="guide-preview-write" collapsable={false} style={{position:'absolute',right:22,bottom:16,width:50,height:50,borderRadius:25,backgroundColor:c.surface,borderWidth:1,borderColor:c.line,alignItems:'center',justifyContent:'center'}}>
    <AddPhotoIcon size={32}/>
   </View>}
  </View>}

  {step===3&&<View style={{paddingHorizontal:18,gap:12,maxWidth:520,width:'100%',alignSelf:'center'}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}><BrandMark size={24}/><Text style={{fontSize:19,fontWeight:'700',color:c.ink}}>{t('사진 피드')}</Text></View>
   <View style={{backgroundColor:c.sheet,borderWidth:1,borderColor:c.line,borderRadius:12,padding:10,gap:8}}>
    <Image source={require('../assets/ui/guide-jeonju.jpg')} resizeMode="cover" style={{width:'100%',height:210,borderRadius:6}}/>
    <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
     <View style={{flexDirection:'row',alignItems:'center',gap:4}}><JournalIcon name="heart" color="#E11D48" solid size={18}/><Text style={{fontSize:13,fontWeight:'600',color:c.ink}}>12</Text></View>
     <View style={{flexDirection:'row',alignItems:'center',gap:4}}><JournalIcon name="comment" size={18}/><Text style={{fontSize:13,fontWeight:'600',color:c.ink}}>3</Text></View>
    </View>
   </View>
  </View>}

  {step===4&&<View style={{paddingHorizontal:18,gap:12,maxWidth:520,width:'100%',alignSelf:'center'}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}><BrandMark size={24}/><Text style={{fontSize:19,fontWeight:'700',color:c.ink}}>{t('여행도감')}</Text></View>
   <View style={{flexDirection:'row',gap:8}}>
    {stampSamples.map(st=><View key={st.id} style={{flexDirection:'row',alignItems:'center',gap:5,paddingVertical:5,paddingHorizontal:10,borderRadius:18,backgroundColor:c.sheet,borderWidth:1,borderColor:c.line}}>
     <Image source={st.source} resizeMode="contain" style={{width:24,height:24}}/>
     <Text style={{fontSize:13,fontWeight:'600',color:c.ink}}>{st.name}</Text>
    </View>)}
   </View>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    {[0,1,2].map(i=><View key={i} style={{width:'31%',aspectRatio:1,borderRadius:6,overflow:'hidden',borderWidth:1,borderColor:c.line,backgroundColor:c.sheet,padding:3}}>
     <Image source={require('../assets/ui/guide-jeonju.jpg')} resizeMode="cover" style={{width:'100%',height:'100%'}}/>
    </View>)}
   </View>
  </View>}

  {step===5&&<View style={{paddingHorizontal:18,gap:14,maxWidth:520,width:'100%',alignSelf:'center'}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}><BrandMark size={24}/><Text style={{fontSize:19,fontWeight:'700',color:c.ink}}>My</Text></View>
   <View style={{flexDirection:'row',alignItems:'center',gap:14,padding:14,borderRadius:14,backgroundColor:c.sheet,borderWidth:1,borderColor:c.line}}>
    <CompanionPortrait kind={companion}/>
    <View style={{gap:4}}><Text style={{fontSize:20,fontWeight:'700',color:c.ink}}>{t('여행자')}</Text><Text style={{fontSize:13,color:c.muted}}>4 {t('여행')} · 12 {t('팔로잉')}</Text></View>
   </View>
   <View style={{flexDirection:'row',gap:8}}>
    {[0,1].map(i=><View key={i} style={{flex:1,aspectRatio:1.25,borderRadius:8,overflow:'hidden',borderWidth:1,borderColor:c.line}}>
     <Image source={require('../assets/ui/guide-jeonju.jpg')} resizeMode="cover" style={{width:'100%',height:'100%'}}/>
    </View>)}
   </View>
  </View>}
 </View>;
});

export function TravelGuide({step,anchors,companion,next,back,close}:{step:number;anchors:GuideAnchors;companion:Companion;next:()=>void;back:()=>void;close:()=>void}){
 const [tab,title,body]=guideSteps[step],size=useWindowDimensions(),insets=useSafeAreaInsets(),c=useThemeColors();
 const overlayRef=useRef<View>(null);
 const writePreviewRef=useRef<View>(null);
 const [overlay,setOverlay]=useState<Box>({x:0,y:0,w:size.width,h:size.height});
 const [spot,setSpot]=useState<Box|null>(null);
 const [navTop,setNavTop]=useState<number|null>(null);

 useEffect(()=>{
  let active=true;
  setSpot(null);
  const measure=()=>{
   measureNode(overlayRef.current,ov=>{
    if(!active)return;
    setOverlay(old=>old.x===ov.x&&old.y===ov.y&&old.w===ov.w&&old.h===ov.h?old:ov);
    const navAnchor=anchors.home??anchors[tab];
    measureNode(navAnchor,nb=>{
     if(!active)return;
     const top=Math.max(0,nb.y-ov.y);
     setNavTop(old=>old===top?old:top);
    });
    const target=step===2?writePreviewRef.current:anchors[tab];
    measureNode(target,tb=>{
     if(!active)return;
     const rel={x:tb.x-ov.x,y:tb.y-ov.y,w:tb.w,h:tb.h};
     setSpot(old=>old&&old.x===rel.x&&old.y===rel.y&&old.w===rel.w&&old.h===rel.h?old:rel);
    });
   });
  };
  const frame=requestAnimationFrame(measure);
  const timer=setInterval(measure,200);
  return()=>{active=false;cancelAnimationFrame(frame);clearInterval(timer);};
 },[step,anchors,size.width,size.height,tab]);

 const w=overlay.w||size.width,h=overlay.h||size.height;
 const previewHeight=navTop??Math.max(0,h-(68+insets.bottom));
 const pad=step===2?6:2;
 const sx=spot?Math.max(2,spot.x-pad):0;
 const sy=spot?Math.max(2,spot.y-pad):0;
 const sr=spot?Math.min(w-2,spot.x+spot.w+pad):0;
 const sb=spot?Math.min(h-2,spot.y+spot.h+pad):0;
 const sw=Math.max(0,sr-sx);
 const sh=Math.max(0,sb-sy);
 const rx=step===2?Math.min(sw,sh)/2:14;
 const hole=spot&&sw>0&&sh>0?roundedHolePath(sx,sy,sw,sh,rx):'';

 return <Modal transparent visible statusBarTranslucent animationType="none" onRequestClose={close}>
  <View ref={overlayRef} collapsable={false} accessibilityViewIsModal
   onLayout={e=>{const {width,height}=e.nativeEvent.layout;if(width>0&&height>0)setOverlay(old=>old.w===width&&old.h===height?old:{...old,w:width,h:height});}}
   style={{flex:1,justifyContent:spot&&spot.y+spot.h/2<h/2?'flex-end':'flex-start',padding:16,paddingTop:insets.top+18,paddingBottom:insets.bottom+18}}>
   <GuidePreview step={step} companion={companion} topInset={insets.top} height={previewHeight} writeRef={writePreviewRef}/>
   <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
    <Path fillRule="evenodd" fill="#121817" fillOpacity={.68} d={`M0 0H${w}V${h}H0Z ${hole}`}/>
    {spot&&sw>0&&sh>0&&<Rect testID="guide-spotlight-ring" x={sx} y={sy} width={sw} height={sh} rx={rx} fill="none" stroke="#FFFFFF" strokeWidth={2.5} strokeOpacity={.92}/>}
   </Svg>
   <ScrollView style={{maxHeight:'72%',flexGrow:0,backgroundColor:c.sheet,borderRadius:18,width:'100%',maxWidth:460,alignSelf:'center',zIndex:2}} contentContainerStyle={{padding:18,gap:12}}>
    <View style={{flexDirection:'row',gap:12,alignItems:'center'}}><CompanionPortrait kind={companion}/><Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{color:c.ink,fontWeight:'700',fontSize:20,flex:1}}>{t(title)}</Text><Text style={{color:c.muted,fontWeight:'600'}}>{step+1}/{guideSteps.length}</Text></View>
    {step===1&&<><Image source={require('../assets/ui/guide-jeonju.jpg')} accessibilityLabel={t("전주 한옥마을 예시 사진")} style={{width:'100%',height:95,borderRadius:8}}/><Text accessibilityRole="link" onPress={()=>void Linking.openURL('https://commons.wikimedia.org/wiki/File:Jeonju_Hanok_Village_20230408_008.jpg')} style={{fontSize:11,color:c.muted}}>{t("전주 한옥마을 · Mobius6 · CC BY-SA 4.0")}</Text></>}
    <Text style={{color:c.ink,fontSize:16,lineHeight:24}}>{t(body)}</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}><Action label={t("건너뛰기")} onPress={close}/>{step>0&&<Action label={t("이전")} onPress={back}/>}<Action primary label={step===guideSteps.length-1?t('완료'):t('다음')} onPress={next}/></View>
   </ScrollView>
  </View>
 </Modal>;
}
