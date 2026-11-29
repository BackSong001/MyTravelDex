import {iconAssets} from './iconAssets';
import {usePreferences} from './preferences';
import {tabIcons} from './iconThemes';
import {t,msg} from './translate';
import {useThemeColors} from './ThemeContext';
import Pressable from './Feedback';
import React from 'react';
import Text from './FontText';
import {Image, Platform, View, useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg, {Path} from 'react-native-svg';
import Avatar from './Avatar';


export function DestinationIcon(){
 const {iconTheme}=usePreferences();
 return <Image accessible={false} source={iconAssets[iconTheme].destination} resizeMode="contain" style={{width:34,height:34}}/>;
}

export function MapDrawButton({onPress}:{onPress:()=>void}){
 const c=useThemeColors();
 return <Pressable accessibilityRole="button" accessibilityLabel={t("여행지 랜덤 뽑기")} onPress={onPress} style={{alignSelf:'flex-end',width:48,height:48,borderRadius:16,alignItems:'center',justifyContent:'center',backgroundColor:c.warm,borderWidth:1,borderColor:c.line}}><DestinationIcon/></Pressable>;
}

export function AddPhotoIcon({size=34}:{size?:number}){
 return <Image accessible={false} source={require('../assets/ui/navigation/add-photo.png')} resizeMode="contain" style={{width:size,height:size}}/>;
}

export function JournalIcon({name, color, solid=false, size = 26}: {name: string; color?: string; solid?:boolean; size?: number}) {
 const c=useThemeColors();
 const paths:Record<string,string>={
  locate:'M12 2v3m0 14v3M2 12h3m14 0h3M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14Zm0 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z',
  stack:'M3 3h13v12H3ZM8 19h12V8',check:'m4 12 5 5L20 6',select:'M3 3h18v18H3Zm4 9 3 3 7-7',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  stamp:'M3 20h18v-4H3ZM6 16v-3h3l1-3a4 4 0 1 1 4 0l1 3h3v3',
  heart:'M12 21S2 15 2 8.7a5.4 5.4 0 0 1 10-2.5 5.4 5.4 0 0 1 10 2.5C22 15 12 21 12 21Z',
  comment:'M21 11.5a9 9 0 0 1-13.2 8L3 21l1.2-4.7A9 9 0 1 1 21 11.5Z',
  share:'M2 9 22 3l-6 18-4.5-8.5L2 9Zm9.5 3.5L22 3',
  bookmark:'M5 3h14v18l-7-5-7 5Z',search:'M16.5 16.5 22 22M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z',
  bell:'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5ZM10 20a2 2 0 0 0 4 0',
  down:'m4 9 8 8 8-8',more:'M4 12h.5m7 0h.5m7 0h.5',back:'m14 5-7 7 7 7',next:'m10 5 7 7-7 7',close:'m6 6 12 12M18 6 6 18',
  filter:'M3 6h18M6 12h12M9 18h6',grid:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3',feed:'M3 3h18v18H3ZM3 15h18M7 18h3',map:'M2 5l6-2 8 3 6-2v15l-6 2-8-3-6 2ZM8 3v15M16 6v15',write:'M3 5h9v16H3ZM5 2h9v7M10 15l9-9 3 3-9 9-4 1Z',home:'M3 11 12 3 21 11M5 10v11h5v-7h4v7h5V10',album:'M4 4h16v16H4ZM4 15l5-5 4 4 3-3 4 4M15 7h1',plus:'M12 5v14M5 12h14',friends:'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM1 21v-3a7 7 0 0 1 14 0v3M17 4a4 4 0 0 1 0 8M18 15a5 5 0 0 1 5 5',account:'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM3 23v-2a9 9 0 0 1 18 0v2'};
 return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}><Path d={paths[name]??paths.album} fill={solid?(color??c.ink):'none'} fillRule="evenodd" stroke={color??c.ink} strokeWidth={name==='more'?3.5:1.85} strokeLinecap="round" strokeLinejoin="round"/></Svg>;
}

export function Welcome({children}:{children?:React.ReactNode}) {
 const c=useThemeColors();
 const {height,width}=useWindowDimensions();
 const compact=height<650;
 const iconSize=compact?120:160;
 return <View testID="login-layout" style={{width:'100%',maxWidth:400,alignSelf:'center',alignItems:'center',gap:compact?16:24,paddingVertical:compact?4:24}}>
  <View style={{width:'100%',alignItems:'center',gap:8}}>
   <Image source={Platform.OS==='web'?{uri:'/backpack-icon.png'}:require('../public/backpack-icon.png')} accessible accessibilityLabel={t("보라색 여행 배낭")} resizeMode="contain" style={{width:iconSize,height:iconSize}}/>
   <Text accessibilityRole="header" style={{color:c.ink,fontSize:36,lineHeight:46,fontWeight:'700',textAlign:'center'}}>{t("여행가봥")}</Text>
   <Text style={{color:c.muted,fontSize:16,lineHeight:25,textAlign:'center'}}>{t("여행 사진을 지도에 담고,")}{width<440?'\n':' '}{t("지역 스탬프를 모아보세요.")}</Text>
  </View>
  {children&&<View style={{width:'100%',gap:8}}>{children}</View>}
 </View>;
}

export type JournalTab = 'home' | 'feed' | 'map' | 'album' | 'friends' | 'account';

// 공개 프로필 projection만 전달하며 Auth 메타데이터를 기본값으로 사용하지 않는다.
export type PublicAuthor = {display_name?: string | null; avatar_url?: string | null};
export function Author({author,size=28}: {author?: PublicAuthor | null;size?:number}) {
  const name = author?.display_name?.trim() || t('여행자');
  return <View accessible accessibilityLabel={msg`작성자 ${name}`} style={{flexDirection:'row',alignItems:'center',gap:6,paddingVertical:8,paddingHorizontal:2}}><Avatar url={author?.avatar_url} size={size}/></View>;
}

const tabLabels={home:'홈',feed:'피드',map:'지도',album:'도감',account:'My'} as const;
export function JournalNav({tab,onTab,onMapFocus,anchors,rail=false}: {tab:JournalTab;onTab:(tab:JournalTab)=>void;onMapFocus?:()=>void;anchors?:import('./TravelGuide').GuideAnchors;rail?:boolean}){
 const {iconTheme}=usePreferences();
 const c=useThemeColors(),insets=useSafeAreaInsets();
 const [focused,setFocused]=React.useState<typeof tabIcons[number]|null>(null);
 const entry=focused??(tab==='friends'?'home':tab);
 function moveFocus(event:React.KeyboardEvent<HTMLElement>){
  const tabs=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'));
  const index=tabs.indexOf(event.target as HTMLElement);
  if(index<0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  let next:number;
  switch(event.key){
   case 'Home':next=0;break;
   case 'End':next=tabs.length-1;break;
   case rail?'ArrowDown':'ArrowRight':next=(index+1)%tabs.length;break;
   case rail?'ArrowUp':'ArrowLeft':next=(index+tabs.length-1)%tabs.length;break;
   default:return;
  }
  event.preventDefault();tabs[next].focus();
 }
 return <View accessibilityRole="tablist" accessibilityLabel={t("주요 탐색")}
  {...(Platform.OS==='web'&&{'aria-orientation':rail?'vertical' as const:'horizontal' as const,onKeyDown:moveFocus})} style={rail
   ?{position:'absolute',top:0,bottom:0,left:0,width:184,paddingHorizontal:16,paddingTop:30,backgroundColor:c.paper,borderRightWidth:1,borderColor:c.line,gap:6}
   :{flexDirection:'row',justifyContent:'space-evenly',paddingBottom:Math.max(4,insets.bottom),borderTopWidth:1,borderColor:c.line,backgroundColor:c.paper}}>
   {rail&&<Text style={{fontSize:23,fontWeight:'800',letterSpacing:-1.2,marginBottom:28,marginLeft:12,color:c.ink}}>{t("여행가봥")}</Text>}
   {tabIcons.map(id=><Pressable key={id} ref={node=>{if(anchors)anchors[id]=node;}} accessibilityRole="tab" accessibilityLabel={t(tabLabels[id])} accessibilityState={{selected:tab===id}} aria-selected={tab===id}
    {...(Platform.OS==='web'&&{tabIndex:id===entry?0:-1,onBlur:()=>setFocused(null)})} onFocus={()=>{if(Platform.OS==='web')setFocused(id);if(id==='map')onMapFocus?.();}} onPress={()=>onTab(id)}
    style={{flex:rail?undefined:1,minHeight:52,flexDirection:rail?'row':'column',alignItems:'center',justifyContent:rail?'flex-start':'center',paddingHorizontal:rail?12:0,paddingVertical:rail?0:5,gap:rail?14:2,borderRadius:10,backgroundColor:rail&&tab===id?c.warm:c.paper}}>
     <Image source={iconAssets[iconTheme][id]} accessible={false} resizeMode="contain" style={{width:32,height:32}}/>
     <Text style={{fontSize:rail?16:14,color:c.ink,textAlign:'center',maxWidth:'100%',fontWeight:tab===id?'700':'400'}}>{t(tabLabels[id])}</Text>
     {tab===id&&<View testID="nav-selection" style={{position:'absolute',top:0,width:18,height:2,borderRadius:1,backgroundColor:rail?'transparent':c.ink}}/>}
   </Pressable>)}
 </View>;
}
