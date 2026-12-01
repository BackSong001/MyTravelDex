import {t,msg} from './translate';
import {MAP_ATTRIBUTION,MAP_SOURCE_URL} from './mapDataVersion';
import {useThemeColors,useThemeStyles,type ThemeColors} from './ThemeContext';
import React,{useMemo,useState} from 'react';
import Text from './FontText';
import {ActivityIndicator,Image,Linking,Modal,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import Pressable from './Feedback';
import {legacyStampNames} from './provinces';
import {regions,legacyCodes,recordRegion,renderFeature,fitProjection} from './regions';
import {geoPath} from 'd3-geo';
import {catalogProvinces,catalogSections} from './stampOrder';
import {stampSortLabels,type StampSort} from './stampZones';
import {setPreference,usePreferences} from './preferences';
const outlines=regions.map(feature=>{
 const id=legacyCodes[feature.properties.code];
 let path:string|undefined;
 return {id,get path(){return path??=geoPath(fitProjection([feature],163,94)).digits(2)(renderFeature(feature))??'';}};
});
export default function StampCatalog({groups,confirmed,failed,onBack,records=[],guest=false}:{guest?:boolean;records?:any[];groups:Record<string,any[]>;confirmed:boolean;failed:boolean;onBack:()=>void}){
 const themeColors=useThemeColors();
 const c=themeColors.profile;
 const s=useThemeStyles(makeCatalogStyles);
 const [collectedTab,setCollected]=useState(false);
 const collected=!guest&&collectedTab;
 const [query,setQuery]=useState('');
 const [sheet,setSheet]=useState(false);
 const preferences=usePreferences();
 const preferenceKey=collected?'earnedStampSort':'stampSort';
 const sort=preferences[preferenceKey];
 const provinces=useMemo(()=>catalogProvinces(confirmed?groups:{}),[groups,confirmed]);
 const sections=useMemo(()=>catalogSections(provinces,sort,collected),[provinces,sort,collected]);
 const available=provinces.reduce((sum,p)=>sum+p.total,0);
 const count=provinces.reduce((sum,p)=>sum+p.earned,0);
 const countLabel=confirmed?`${Object.keys(groups).length} / ${regions.length}`:failed?t('확인 필요'):t('확인 중');
 function progress(earned:number,total:number){return confirmed?`${earned} / ${total}`:t('확인 전');}
 const term=collected?'':query.trim();
 const matchingSections=term?sections.map(section=>({...section,rows:section.rows.filter(row=>row.name.includes(term))})).filter(section=>section.rows.length):sections;
 function renderProvince(region:(typeof provinces)[number]){
   const outline=outlines.find(shape=>shape.id===region.id);
   const visited=confirmed&&!!groups[region.id]?.length;
   const status=!confirmed?t('확인 전'):visited?t('방문 완료'):t('미획득');
   return <View key={sort==='recent'?region.stamps[0].id:region.id} testID="region-stamp" accessibilityLabel={guest?region.name:region.name+', '+status} style={s.row}>
    <View style={s.region}>
     {outline&&<Svg testID="stamp-geography" width="100%" height={94} viewBox="0 0 163 94" accessible={false}><Path d={outline.path} fill={c.tint} stroke={c.accent} strokeWidth={1} fillRule="evenodd"/></Svg>}
     <Text accessibilityRole="header" style={s.regionName}>{region.name}</Text>
     {!guest&&<Text style={s.small}>{progress(region.earned,region.total)}</Text>}
    </View>
    <View style={s.region}>
     {!guest&&!confirmed?<View style={s.placeholder}><Text style={s.small}>{t('확인 전')}</Text></View>:region.stamps.map(stamp=>{
       const label=msg`${stamp.name} 여행 스탬프`;
       return <View key={stamp.id} style={s.cityStamp}>
        <Image source={stamp.earned?stamp.source:stamp.preview} accessible accessibilityLabel={guest?msg`${stamp.name} 스탬프 미리보기`:stamp.earned?label:label+', '+t('미획득')} resizeMode="contain" style={s.art}/>
        <Text style={s.small}>{guest?t('미리보기'):<>{stamp.id!==region.id&&stamp.name+' · '}{stamp.earned?t('획득'):t('미획득')}</>}</Text>
       </View>;
     })}
     {!guest&&confirmed&&!region.total&&<Text style={s.small}>{t('등록된 스탬프 없음')}</Text>}
    </View>
   </View>;
 }
 return <View style={s.page}>
  <View style={s.heading}><Pressable accessibilityRole="button" accessibilityLabel={t("여행 기록으로 돌아가기")} onPress={onBack} style={s.back}><Text style={s.link}>{t("‹ 여행 기록")}</Text></Pressable><Text accessibilityRole="header" style={s.title}>{t("여행 스탬프")}</Text>
   <Pressable accessibilityRole="button" accessibilityLabel={t('스탬프 정렬')} onPress={()=>setSheet(true)} style={[s.back,{marginLeft:'auto'}]}>
    <Svg width={22} height={22} viewBox="0 0 24 24" accessible={false}><Path d="M3 6h18M3 12h12M3 18h6" stroke={c.ink} strokeWidth={2} strokeLinecap="round"/></Svg>
   </Pressable>
  </View>
  <View style={s.scope}><View><Text style={s.title}>{t("대한민국")}</Text><Text style={s.small}>{guest?t("로그인하면 내 방문 기록을 확인할 수 있어요."):t("스탬프")+" "+progress(count,available)}</Text></View>{!guest&&<View style={{alignItems:'flex-end',flexShrink:1}}><Text style={s.small}>{t("방문 지역")}</Text><Text testID="stamp-total" accessibilityLabel={msg`스탬프 방문 지역 수 · ${countLabel}`} style={s.link}>{countLabel}</Text></View>}</View>
  {!guest&&<View accessibilityRole="tablist" accessibilityLabel={t("스탬프 범위")} style={s.tabs}>
   {[false,true].map(value=><Pressable key={String(value)} accessibilityRole="tab" accessibilityState={{selected:collected===value}} aria-selected={collected===value} onPress={()=>setCollected(value)} style={[s.tab,collected===value&&s.selected]}><Text style={[s.tabText,collected===value&&{color:c.sheet}]}>{value?msg`모은 스탬프${confirmed?` ${count}`:''}`:t('모든 지역')}</Text></Pressable>)}
  </View>}
  {!collected&&<TextInput accessibilityLabel={t("지역 이름 검색")} placeholder={t("지역 이름 검색")} placeholderTextColor={c.muted} value={query} onChangeText={setQuery} returnKeyType="search" style={s.search}/>}
  {!!term&&!matchingSections.length&&<Text style={s.empty}>{t("검색 결과가 없어요")}</Text>}
  {!guest&&!confirmed&&<View style={s.scope}>{!failed&&<ActivityIndicator accessibilityLabel={t("스탬프 확인 중")}/>}<Text style={s.small}>{t("방문 정보를 확인하고 있어요. 목록 오류가 있으면 다시 불러와 주세요.")}</Text></View>}
  {confirmed&&collected&&!count&&<Text style={s.empty}>{t("아직 모은 스탬프가 없어요.")}</Text>}
  {matchingSections.map(section=><View key={section.title}>
   {!!section.title&&<View style={s.sectionHeading}><Text accessibilityRole="header" style={s.title}>{t(section.title)}</Text>{!guest&&<Text style={s.small}>{progress(section.earned,section.total)}</Text>}</View>}
   {section.rows.map(renderProvince)}
  </View>)}
  {sheet&&<Modal transparent animationType="fade" visible onRequestClose={()=>setSheet(false)}>
   <View style={{flex:1,justifyContent:'flex-end'}}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('닫기')} onPress={()=>setSheet(false)} style={[StyleSheet.absoluteFill,{backgroundColor:'#0006'}]}/>
    <View accessibilityViewIsModal style={s.sortSheet}>
     <Text accessibilityRole="header" style={s.title}>{t('스탬프 정렬')}</Text>
     <ScrollView>{(Object.keys(stampSortLabels) as StampSort[]).filter(key=>collected||key!=='recent').map(key=>
      <Pressable key={key} accessibilityRole="radio" accessibilityState={{checked:key===sort}} aria-checked={key===sort} accessibilityLabel={t(stampSortLabels[key])} onPress={()=>{setPreference(preferenceKey,key);setSheet(false);}} style={s.option}>
       <Text style={s.regionName}>{t(stampSortLabels[key])}</Text>{key===sort&&<Text style={s.link}>✓</Text>}
      </Pressable>)}</ScrollView>
    </View>
   </View>
  </Modal>}
  {!guest&&confirmed&&<View style={s.scope}><Text style={s.small}>{t("이전 기준 스탬프 (2026-04-01) ·")} {legacyStampNames(records).join(' · ')||t('없음')}</Text></View>}
  <Pressable accessibilityRole="link" accessibilityLabel={t("스탬프 지리 데이터 출처")} onPress={()=>void Linking.openURL(MAP_SOURCE_URL)} style={s.back}><Text style={s.small}>{MAP_ATTRIBUTION}</Text></Pressable>
 </View>;
}
const makeStyles=(c: ThemeColors['profile'])=>StyleSheet.create({sectionHeading:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8,paddingHorizontal:20,paddingTop:24,paddingBottom:8},sortSheet:{backgroundColor:c.sheet,padding:20,paddingBottom:32,borderTopLeftRadius:20,borderTopRightRadius:20,maxHeight:'85%'},option:{minHeight:48,alignItems:'center',justifyContent:'space-between',flexDirection:'row'},page:{backgroundColor:c.paper},heading:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:c.sheet},back:{padding:12},title:{fontSize:18,lineHeight:27,fontWeight:'700',color:c.ink,flexShrink:1},link:{fontSize:14,lineHeight:21,color:c.accent},scope:{padding:20,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,backgroundColor:c.sheet},small:{fontSize:11,lineHeight:17,color:c.muted,flexShrink:1},tabs:{flexDirection:'row',backgroundColor:c.tint},tab:{flex:1,padding:12,alignItems:'center',justifyContent:'center'},selected:{backgroundColor:c.accent},tabText:{fontSize:12,lineHeight:18,color:c.accent,fontWeight:'700'},row:{padding:20,paddingVertical:14,flexDirection:'row',gap:24,alignItems:'center',backgroundColor:c.sheet,borderBottomWidth:1,borderColor:c.line},region:{flex:1,minWidth:0,alignItems:'center',gap:5},regionName:{fontSize:16,lineHeight:24,color:c.ink,fontWeight:'700'},cityStamp:{width:'100%',alignItems:'center',gap:4},art:{width:108,height:108,maxWidth:'100%'},placeholder:{width:96,minHeight:96,maxWidth:'100%',padding:12,borderWidth:1,borderStyle:'dashed',borderColor:c.line,backgroundColor:c.paper,alignItems:'center',justifyContent:'center'},search:{margin:12,minHeight:48,paddingHorizontal:12,borderWidth:1,borderColor:c.line,borderRadius:8,color:c.ink,backgroundColor:c.sheet,fontSize:16},empty:{padding:20,color:c.muted,fontSize:14,lineHeight:22}});

const makeCatalogStyles=(colors:ThemeColors)=>makeStyles(colors.profile);
