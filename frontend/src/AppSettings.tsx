import {bookType} from './AlbumPage';
import {iconAssets,type IconName} from './iconAssets';
import {t} from './translate';
import {chooseIconTheme,setPreference,usePreferences} from './preferences';
import LegalLink from './LegalLink';
import PrivacyNotice from './PrivacyNotice';
import NotificationSettings from './NotificationSettings';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Image,ScrollView,StyleSheet,useWindowDimensions,View} from 'react-native';
import TravelSheet from './TravelSheet';
import {expo} from '../app.json';
import Text from './FontText';
import Pressable from './Feedback';
import {JournalIcon,type JournalTab} from './Journal';
import {useThemeColors} from './ThemeContext';
import DestinationDraw from './DestinationScreen';
import {visitedDistricts,type Destination} from './destinationDraw';

import {iconThemes,themeNames,tabIcons} from './iconThemes';

const titles={icons:'아이콘 테마',menu:'전체 메뉴',discovery:'어디로 가봥?',account:'계정 관리',notifications:'알림 설정',about:'앱 정보',privacy:'개인정보 및 공개 범위'};
type Pane=keyof typeof titles;
type RowIcon=IconName|'profile'|'next'|'bell';

export function SettingsButton({open,onPress}:{open:boolean;onPress:()=>void}){
 const c=useThemeColors();
 return <Pressable nativeID="workspace-settings-trigger" accessibilityRole="button" accessibilityLabel={t('설정')} accessibilityState={{expanded:open}} onPress={onPress} style={s.control}>
  {[0,1,2].map(i=><View key={i} style={{height:2,width:22,borderRadius:2,backgroundColor:c.ink}}/>)}
 </Pressable>;
}

type Props={
 owner?:string; tab:JournalTab; onTab:(tab:JournalTab)=>void;
 onGuide?:()=>void;onAccount:()=>void; onLogout:()=>void; onStamps:()=>void; busy?:boolean;
 visited?:string[]|null; records?:Parameters<typeof visitedDistricts>[0]; failed?:boolean;
 routePane?:'menu'|'discovery'|null; onRoutePane?:(pane:'menu'|'discovery'|null)=>void; drawRequest?:number; onAlbum?:(id:string)=>void; onRegion:(district:Destination)=>void; hideTrigger?:boolean;
};

export default function AppSettings({onGuide,routePane,onRoutePane,owner,tab,onTab,onAccount,onLogout,onStamps,busy,visited=null,records,failed,drawRequest=0,onRegion,onAlbum,hideTrigger}:Props){
 const prefs=usePreferences();
 const c=useThemeColors(),{width}=useWindowDimensions();
 const [open,setOpen]=useState(false),[pane,setPane]=useState<Pane>('menu');
 const scroll=useRef<ScrollView>(null);
 const lastRequest=useRef(drawRequest),direct=useRef(false);
 useEffect(()=>{if(routePane===undefined)return;setOpen(!!routePane);if(routePane)setPane(routePane);},[routePane]);
 useEffect(()=>{
  if(drawRequest===lastRequest.current)return;
  lastRequest.current=drawRequest;direct.current=true;setPane('discovery');setOpen(true);onRoutePane?.('discovery');
 },[drawRequest]);
 const visits=useMemo(()=>pane==='discovery'&&owner&&visited!==null&&records?visitedDistricts(records,owner):null,[owner,visited,records,pane]);
 function dismiss(){
  direct.current=false;onRoutePane?.(null);setOpen(false);setPane('menu');
 }
 function leave(action:()=>void){dismiss();action();}
 function changePane(next:Pane){if(next==='discovery'||next==='menu')onRoutePane?.(next);setPane(next);scroll.current?.scrollTo({y:0,animated:false});}
 function row(label:string,icon:RowIcon,action:()=>void,disabled=false,value?:string){
  return <Pressable accessibilityRole="button" accessibilityLabel={value?label+', '+value:label} disabled={disabled} onPress={action}
   style={[s.row,{opacity:disabled?.55:1,borderColor:c.line}]}>
   <View style={s.icon}>
    {icon==='profile'||icon==='next'||icon==='bell'?<View style={[s.subIcon,{backgroundColor:c.warm}]}><JournalIcon name={icon==='profile'?'account':icon} size={20}/></View>:
     <Image accessible={false} source={iconAssets[prefs.iconTheme][icon]} resizeMode="contain" style={s.image}/>}
   </View>
   <Text style={[s.label,{color:c.ink}]}>{label}</Text>{value&&<Text style={{color:c.muted,flexShrink:1}}>{value}</Text>}<JournalIcon name="next" size={16} color={c.muted}/>
  </Pressable>;
 }
 function section(title:string,children:React.ReactNode){
  return <View style={{gap:8}}><Text accessibilityRole="header" style={{color:c.ink,fontFamily:bookType,fontSize:18,fontWeight:'700'}}>{title}</Text>
   <View style={[s.card,{backgroundColor:c.sheet,borderColor:c.line}]}>{children}</View></View>;
 }
 const full=pane==='discovery';
 return <>
  {!hideTrigger&&<SettingsButton open={open} onPress={()=>{setOpen(true);onRoutePane?.('menu');}}/>}
  {open&&<TravelSheet rail={tab==='map'} title={t(titles[pane])} closeLabel={t('설정 닫기')} maxWidth={full?1104:514} onClose={dismiss} backdropID="menu-backdrop"
   leading={pane!=='menu'&&<Pressable accessibilityRole="button" accessibilityLabel={t('여행 도구 뒤로')} onPress={()=>direct.current?dismiss():changePane('menu')} style={s.control}><JournalIcon name="back" size={20}/></Pressable>}>
      <ScrollView ref={scroll} accessibilityLabel={t('설정과 여행 도구')} contentContainerStyle={[s.content,full&&{maxWidth:1104}]} keyboardShouldPersistTaps="handled">
       {open&&pane==='menu'&&<>
        {section(t('화면 설정'),<>
         {owner&&onGuide&&row(t('튜토리얼 다시 보기'),'tutorial',()=>leave(onGuide))}
         {row(prefs.language==='ko'?t('언어 · English'):t('Language · 한국어'),'language',()=>setPreference('language',prefs.language==='ko'?'en':'ko'))}
         {row(t('화면 모드'),'theme',()=>setPreference('theme',prefs.theme==='light'?'dark':'light'),false,t(prefs.theme==='light'?'라이트':'다크'))}
         {row(t(titles.icons),'home',()=>changePane('icons'),false,t(themeNames[prefs.iconTheme]))}
         </>)}
        {section(t('여행 즐기기'),<>{row(t(titles.discovery),'destination',()=>changePane('discovery'))}{row(t('친구 관리'),'friends',()=>leave(()=>onTab('friends')))}{row(t('스탬프 도감'),'stamps',()=>leave(onStamps))}</>)}
        {section(t('설정'),<>{row(t(titles.account),'account',()=>changePane('account'))}{owner&&row(t(titles.notifications),'bell',()=>changePane('notifications'))}{row(t(titles.privacy),'privacy',()=>changePane('privacy'))}</>)}
        {section(t('고객 지원'),row(t(titles.about),'about',()=>changePane('about')))}
       </>}
       {open&&pane==='icons'&&<View accessibilityRole="radiogroup" accessibilityLabel={t(titles.icons)} style={[s.card,{backgroundColor:c.sheet,borderColor:c.line}]}>
        {iconThemes.filter(id=>id!=='christmas'||prefs.season!==null).map(id=>{
         const selected=id===prefs.iconTheme;
         const size=width<360?20:26;
         return <Pressable key={id} accessibilityRole="radio" accessibilityLabel={t(themeNames[id])} accessibilityState={{checked:selected}} aria-checked={selected}
          accessibilityHint={id==='christmas'?t('12월 31일까지')+'. '+t('1월 1일부터 이전 테마로 돌아가요'):undefined} onPress={()=>void chooseIconTheme(id)} style={[s.option,{flexWrap:'wrap',borderColor:c.line,backgroundColor:selected?c.warm:c.sheet}]}>
          <View style={{flex:1,gap:3}}><Text style={[s.optionName,{color:c.ink}]}>{t(themeNames[id])}</Text>
           {id==='christmas'&&<Text style={{fontSize:13,color:c.muted}}>{t('12월 31일까지')}</Text>}
          </View>
          <View style={s.preview}>{tabIcons.map(icon=><Image key={icon} accessible={false} resizeMode="contain" source={iconAssets[id][icon]} style={{width:size,height:size}}/>)}</View>
          <Text accessible={false} style={{width:18,color:c.ink,fontWeight:'700'}}>{selected?'✓':''}</Text>
          {id==='christmas'&&<Text style={{width:'100%',fontSize:13,color:c.muted}}>{t('1월 1일부터 이전 테마로 돌아가요')}</Text>}
         </Pressable>;
        })}
       </View>}
       {open&&pane==='account'&&<View style={[s.card,{backgroundColor:c.sheet,borderColor:c.line}]}>
        {owner?<>{row(t('내 프로필 관리'),'profile',()=>leave(onAccount),busy)}{row(t('로그아웃'),'next',()=>leave(onLogout),busy)}</>:row(t('로그인'),'profile',()=>leave(onAccount))}
        <LegalLink deletion/>
       </View>}
       {open&&pane==='notifications'&&owner&&<NotificationSettings owner={owner}/>}
       {open&&pane==='privacy'&&<PrivacyNotice/>}
       {open&&pane==='about'&&<View style={[s.card,{padding:20,gap:8,backgroundColor:c.sheet,borderColor:c.line}]}><Text style={[s.title,{color:c.ink}]}>{expo.name}</Text><Text style={{color:c.muted}}>MyTravelDex</Text><Text style={{color:c.ink}}>{t("버전")} {expo.version}</Text><LegalLink/></View>}
       {open&&full&&<DestinationDraw owner={owner} onDrawStart={()=>scroll.current?.scrollTo({y:0,animated:false})} visited={visits} stamps={owner?visited:null} failed={failed} onRegion={district=>leave(()=>onRegion(district))} onAlbum={onAlbum?id=>leave(()=>onAlbum(id)):undefined}/>}
      </ScrollView>
      {open&&pane==='menu'&&owner&&<View style={[s.footer,{borderColor:c.line,backgroundColor:c.sheet}]}>
       <Pressable accessibilityRole="button" disabled={busy} onPress={()=>leave(onLogout)} style={s.logout}>
        <Text style={{color:busy?c.muted:c.ink,fontSize:16,fontWeight:'600'}}>{t('로그아웃')}</Text>
       </Pressable>
      </View>}
  </TravelSheet>}
 </>;
}
const s=StyleSheet.create({
 control:{alignItems:'center',justifyContent:'center',gap:4},
 header:{flexDirection:'row',alignItems:'center',paddingLeft:18,paddingRight:6,paddingVertical:6,borderBottomWidth:1},
 title:{flexGrow:1,flexShrink:1,fontSize:21,lineHeight:30,fontWeight:'700'},
 content:{width:'100%',maxWidth:640,alignSelf:'center',padding:18,paddingBottom:32,gap:24},
 footer:{borderTopWidth:StyleSheet.hairlineWidth,paddingHorizontal:18,paddingVertical:4},
 logout:{minHeight:48,alignItems:'center',justifyContent:'center'},
 card:{borderTopWidth:1,borderRadius:0,overflow:'hidden'},
 row:{flexDirection:'row',alignItems:'center',paddingHorizontal:14,paddingVertical:9,gap:12,borderBottomWidth:StyleSheet.hairlineWidth},
 icon:{width:34,height:34,alignItems:'center',justifyContent:'center'},
 image:{width:34,height:34},
 option:{flexDirection:'row',alignItems:'center',paddingHorizontal:8,paddingVertical:12,gap:6,borderBottomWidth:StyleSheet.hairlineWidth},
 optionName:{fontSize:15,fontWeight:'600'},
 preview:{flexDirection:'row',alignItems:'center',gap:3},
 subIcon:{width:34,height:34,borderRadius:12,alignItems:'center',justifyContent:'center'},
 label:{flex:1,fontSize:16,lineHeight:24,fontWeight:'600'},
});
