import {t} from './translate';
import React,{useEffect,useRef,useState} from 'react';
import {Image,Platform,ScrollView,StyleSheet,useWindowDimensions,View} from 'react-native';
import Svg,{Path,Rect} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Action} from './SocialUI';
import {CompanionPortrait,type Companion} from './MascotArt';
import Text from './FontText';
import {useThemeColors} from './ThemeContext';
import type {JournalTab} from './Journal';

export const guideSteps=[
 ['home','내 여행 한눈에','홈에서 여행 기록 수와 방문 지역을 확인하고 내 도감으로 이동할 수 있어요.'],
 ['map','사진으로 보는 지도','여행 사진을 누르면 해당 지역으로 이동해 그곳의 기록을 볼 수 있어요.'],
 ['map','여행 사진 추가','지도 옆 글쓰기 버튼에서 사진을 고르고 날짜와 여행지를 확인하세요.'],
 ['feed','발견 피드','다른 여행자들이 공개한 여행기록을 볼 수 있어요.'],
 ['album','여행 도감과 스탬프','도감에서 여행을 찾거나 수정하고, 스탬프에서 내가 방문한 지역을 확인하세요.'],
 ['account','나의 프로필','My에서 프로필 사진과 소개를 편집하고 팔로우를 관리하세요.'],
] as const;

const stepScreens=[
 require('../assets/ui/guide/step-0.jpg'),
 require('../assets/ui/guide/step-1.jpg'),
 require('../assets/ui/guide/step-2.jpg'),
 require('../assets/ui/guide/step-3.jpg'),
 require('../assets/ui/guide/step-4.jpg'),
 require('../assets/ui/guide/step-5.jpg'),
] as const;

// step-2.jpg (390x780) 안의 실제 글쓰기(+) 버튼 비율 좌표
const WRITE_BTN={left:330/390,top:552/780,width:50/390,height:50/780};

type Anchor={measureInWindow:(callback:(x:number,y:number,w:number,h:number)=>void)=>void};
export type GuideAnchors=Partial<Record<JournalTab|'write'|'nav',Anchor|null>>;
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
 step,topInset,height,viewportWidth,writeRef,
}:{
 step:number;topInset:number;height:number;viewportWidth:number;writeRef:React.RefObject<View|null>;
}){
 const c=useThemeColors();
 const availableH=Math.max(120,height-topInset);
 const frameW=Math.min(viewportWidth,Math.max(320,Math.round(availableH*(390/780))));
 const frameH=availableH;
 return <View pointerEvents="none" testID="guide-preview" style={{position:'absolute',top:0,left:0,right:0,height,backgroundColor:step===1||step===2?'#AED9EC':c.paper,alignItems:'center',paddingTop:topInset,overflow:'hidden'}}>
  <View style={{width:frameW,height:frameH,position:'relative',overflow:'hidden'}}>
   <Image testID="guide-preview-image" source={stepScreens[step]} resizeMode="stretch" style={{width:'100%',height:'100%'}}/>
   {step===2&&<View ref={writeRef} testID="guide-preview-write" collapsable={false} style={{
    position:'absolute',
    left:frameW*WRITE_BTN.left,
    top:frameH*WRITE_BTN.top,
    width:frameW*WRITE_BTN.width,
    height:frameH*WRITE_BTN.height,
    borderRadius:28,
   }}/>}
  </View>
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
    const navAnchor=anchors.nav??anchors.home??anchors[tab];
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
 const pad=step===2?6:4;
 const sx=spot?Math.max(2,spot.x-pad):0;
 const sy=spot?Math.max(2,spot.y-pad):0;
 const sr=spot?Math.min(w-2,spot.x+spot.w+pad):0;
 const sb=spot?Math.min(h-2,spot.y+spot.h+pad):0;
 const sw=Math.max(0,sr-sx);
 const sh=Math.max(0,sb-sy);
 const rx=step===2?Math.min(sw,sh)/2:14;
 const hole=spot&&sw>0&&sh>0?roundedHolePath(sx,sy,sw,sh,rx):'';

 // 별도 Android Modal Window 대신 메인 루트 동일 윈도우 오버레이로 렌더링해 웹·모바일 모두 measureInWindow 좌표 어긋남을 원천 제거한다.
 return <View testID="travel-guide-overlay" ref={overlayRef} collapsable={false} accessibilityViewIsModal
  onLayout={e=>{const {width,height}=e.nativeEvent.layout;if(width>0&&height>0)setOverlay(old=>old.w===width&&old.h===height?old:{...old,w:width,h:height});}}
  style={[StyleSheet.absoluteFillObject,{zIndex:100,elevation:100,justifyContent:spot&&spot.y+spot.h/2<h/2?'flex-end':'flex-start',padding:16,paddingTop:Math.max(18,insets.top+14),paddingBottom:insets.bottom+18}]}>
  <GuidePreview step={step} topInset={0} height={previewHeight} viewportWidth={w} writeRef={writePreviewRef}/>
  <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
   <Path fillRule="evenodd" fill="#121817" fillOpacity={.68} d={`M0 0H${w}V${h}H0Z ${hole}`}/>
   {spot&&sw>0&&sh>0&&<Rect testID="guide-spotlight-ring" x={sx} y={sy} width={sw} height={sh} rx={rx} fill="none" stroke="#FFFFFF" strokeWidth={2.5} strokeOpacity={.92}/>}
  </Svg>
  <ScrollView style={{maxHeight:'72%',flexGrow:0,backgroundColor:c.sheet,borderRadius:18,width:'100%',maxWidth:460,alignSelf:'center',zIndex:2}} contentContainerStyle={{padding:18,gap:12}}>
   <View style={{flexDirection:'row',gap:12,alignItems:'center'}}><CompanionPortrait kind={companion}/><Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{color:c.ink,fontWeight:'700',fontSize:20,flex:1}}>{t(title)}</Text><Text style={{color:c.muted,fontWeight:'600'}}>{step+1}/{guideSteps.length}</Text></View>
   <Text style={{color:c.ink,fontSize:16,lineHeight:24}}>{t(body)}</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}><Action label={t("건너뛰기")} onPress={close}/>{step>0&&<Action label={t("이전")} onPress={back}/>}<Action primary label={step===guideSteps.length-1?t('완료'):t('다음')} onPress={next}/></View>
  </ScrollView>
 </View>;
}
