import React,{useMemo,useState} from 'react';
import {Image,Linking,Modal,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {geoPath} from 'd3-geo';
import Text from './FontText';
import Pressable from './Feedback';
import {msg,t} from './translate';
import {useThemeStyles,type ThemeColors} from './ThemeContext';
import {MAP_ATTRIBUTION,MAP_SOURCE_URL} from './mapDataVersion';
import {legacyStampNames} from './provinces';
import {regions,legacyCodes,renderFeature,fitProjection} from './regions';
import {catalogProvinces,catalogSections,type Province,type CatalogStamp} from './stampOrder';
import {stampZones,stampSortLabels,type StampSort} from './stampZones';
import {setPreference,usePreferences} from './preferences';

const outlines=new Map(regions.map(feature=>{
 let path:string|undefined;
 return [legacyCodes[feature.properties.code],()=>path??=geoPath(fitProjection([feature],163,94)).digits(2)(renderFeature(feature))??''];
}));
const compare=new Intl.Collator('ko-KR').compare;
type Item={province:Province;stamp?:CatalogStamp};
const emptyRecords:any[]=[];
type Props={guest?:boolean;records?:any[];groups:Record<string,any[]>;confirmed:boolean;failed:boolean;onBack:()=>void;onOpenProvince?:(provinceId:string)=>void};

export default function StampCatalog({groups,confirmed,failed,onBack,onOpenProvince,records=emptyRecords,guest=false}:Props){
 const s=useThemeStyles(makeStyles);
 const prefs=usePreferences();
 const map=prefs.stampView==='map';
 const [collected,setCollected]=useState(false);
 const [query,setQuery]=useState('');
 const [zone,setZone]=useState('');
 const [folded,setFolded]=useState<Record<string,boolean>>({});
 const [sorting,setSorting]=useState(false);
 const [detail,setDetail]=useState<{province:string;stamp?:string}|null>(null);
 const [width,setWidth]=useState(360);
 const columns=width>=860?6:width>=600?5:3;
 const preferenceKey=collected?'earnedStampSort':'stampSort';
 const sort=prefs[preferenceKey];
 const provinces=useMemo(()=>catalogProvinces(confirmed&&!guest?groups:{},confirmed&&!guest?records:emptyRecords),[groups,records,confirmed,guest]);
 const sections=useMemo(()=>{
  const selected=stampZones.find(z=>z.name===zone);
  const scoped=selected?provinces.filter(p=>selected.ids.includes(p.id)):provinces;
  return catalogSections(scoped,sort,collected,prefs.stampView);
 },[provinces,zone,sort,collected,prefs.stampView]);
 const total=provinces.reduce((n,p)=>n+p.total,0);
 const earned=provinces.reduce((n,p)=>n+p.earned,0);
 const term=query.trim();
 const unknown=t(failed?'확인 필요':'확인 중');
 const activeProvince=provinces.find(p=>p.id===detail?.province);
 const activeStamp=activeProvince?.stamps.find(stamp=>stamp.id===detail?.stamp);
 const restricted=guest&&collected;
 function count(n:number,max:number){return guest?msg`스탬프 ${max}종`:confirmed?`${n} / ${max}`:unknown;}
 function state(stamp:CatalogStamp){return guest?t('미리보기'):!confirmed?unknown:stamp.earned?t('획득 완료'):t('미획득');}
 function progress(n:number,max:number){
  return !guest&&confirmed&&max>0&&<View style={s.track}><View style={[s.fill,{width:`${100*n/max}%`}]} /></View>;
 }
 function artwork(stamp:CatalogStamp,large=false){
  const label=msg`${stamp.name} 여행 스탬프`;
  return <View style={large?s.largeArt:s.art}><Image accessible accessibilityLabel={guest||!confirmed?msg`${stamp.name} 스탬프 미리보기`:stamp.earned?label:label+', '+t('미획득')} source={guest||stamp.earned?stamp.source:stamp.preview} resizeMode="contain" style={s.image}/></View>;
 }
 function chip(label:string,selected:boolean,action:()=>void,tab=false){
  return <Pressable key={label} accessibilityRole={tab?'tab':'button'} aria-selected={selected} accessibilityState={{selected}} onPress={action} style={[s.chip,tab&&s.tab,selected&&s.selected]}><Text style={[s.chipText,selected&&s.activeText]}>{label}</Text></Pressable>;
 }
 const displayed=sections.map(section=>{
  const items:Item[]=[];
  for(const province of section.rows){
   const match=[province.name,province.fullName,...province.aliases].some(n=>n.includes(term));
   if(map){
    if(match||province.districts.some(n=>n.includes(term))||province.stamps.some(st=>st.searchName.includes(term)))items.push({province});
   }else{
    for(const stamp of province.stamps){
     if(match||stamp.searchName.includes(term))items.push({province,stamp});
    }
   }
  }
  if(!map&&(sort==='name'||sort==='rate'||sort==='admin'))items.sort((a,b)=>(sort==='rate'?Number(b.stamp!.earned)-Number(a.stamp!.earned):0)||compare(a.stamp!.name,b.stamp!.name));
  return {...section,items};
 }).filter(section=>section.items.length);
 const close=()=>{setSorting(false);setDetail(null);};
 return <View style={s.page} onLayout={e=>setWidth(e.nativeEvent.layout.width)}>
  <View style={s.heading}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('여행 기록으로 돌아가기')} onPress={onBack} style={s.control}><Text style={s.title}>‹</Text></Pressable>
   <Text accessibilityRole="header" style={s.title}>{t('스탬프 도감')}</Text>
   <Pressable accessibilityRole="button" accessibilityLabel={t('스탬프 정렬')} onPress={()=>setSorting(true)} style={s.control}><Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M3 6h18M3 12h12M3 18h6" stroke={s.title.color} strokeWidth={2} strokeLinecap="round"/></Svg></Pressable>
  </View>
  <View style={s.summary}>
   <Text style={s.title}>{t(guest?'대한민국 여행도감':'나의 대한민국 여행도감')}</Text>
   <Text style={s.body}>{t(guest?'전국의 여행 스탬프를 만나보세요!':'여행의 순간을 하나씩 모아봐요!')}</Text>
   <View style={s.between}><Text testID={guest?undefined:"stamp-total"} accessibilityLabel={guest?undefined:msg`수집한 스탬프 · ${count(earned,total)}`} style={s.strong}>{count(earned,total)}</Text>{!guest&&confirmed&&<Text style={s.strong}>{Math.round(100*earned/(total||1))}%</Text>}</View>
   {progress(earned,total)}
   {guest&&<Text style={s.small}>{t('로그인하고 나만의 여행도감을 채워보세요.')}</Text>}
  </View>
  <View style={s.tabs} accessibilityRole="tablist">
   {chip(t('전체 스탬프'),!collected,()=>setCollected(false),true)}
   {chip(msg`모은 스탬프${confirmed&&!guest?' '+earned:''}`,collected,()=>setCollected(true),true)}
  </View>
  {restricted?<Text style={s.empty}>{t('로그인하고 나만의 여행도감을 채워보세요.')}</Text>:<>
   <TextInput accessibilityLabel={t('지역 이름 검색')} placeholder={t('지역 이름 검색')} placeholderTextColor={s.small.color} value={query} onChangeText={setQuery} returnKeyType="search" style={s.search}/>
   <View style={s.modes}>{chip(t('스탬프 보기'),!map,()=>setPreference('stampView','stamps'))}{chip(t('지역 지도 보기'),map,()=>setPreference('stampView','map'))}</View>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>{['',...stampZones.map(z=>z.name)].map(name=>chip(t(name||'전체'),zone===name,()=>setZone(name)))}</ScrollView>
   {!guest&&!confirmed&&<Text style={s.body}>{t(failed?'목록을 불러오지 못했어요.':'스탬프 확인 중')}</Text>}
   {!displayed.length&&(confirmed||guest||!collected)&&<Text style={s.empty}>{t(collected&&!earned?'아직 모은 스탬프가 없어요.':'검색 결과가 없어요')}</Text>}
   {displayed.map(section=>{
    const expanded=!!term||!folded[section.title];
    const members=stampZones.find(z=>z.name===section.title)?.ids;
    return <View key={section.title} style={s.section}>
     {!!section.title&&<Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setFolded(prev=>({...prev,[section.title]:!prev[section.title]}))} style={s.sectionHeader}>
      <View style={s.between}><Text accessibilityRole="header" style={s.title}>{t(section.title)}</Text><Text style={s.strong}>{count(section.earned,section.total)}  {expanded?'⌃':'⌄'}</Text></View>
      {members&&<Text style={s.small}>{members.map(id=>provinces.find(p=>p.id===id)?.name).join(' · ')}</Text>}
      {progress(section.earned,section.total)}
      {!guest&&confirmed&&section.total>0&&section.total===section.earned&&<Text style={s.strong}>{t('수집 완료')}</Text>}
     </Pressable>}
     {(expanded||!section.title)&&<View style={s.grid}>{section.items.map(({province,stamp})=><Pressable key={stamp?.id??province.id} testID="region-stamp" accessibilityRole="button" onPress={()=>setDetail({province:province.id,stamp:stamp?.id})} style={[s.cell,{width:`${100/columns}%`}]}>
      <View style={s.tile}>{stamp?artwork(stamp):<Svg testID="stamp-geography" width="100%" height={94} viewBox="0 0 163 94"><Path d={outlines.get(province.id)?.()} fill={s.summary.backgroundColor} stroke={s.strong.color} strokeWidth={1} fillRule="evenodd"/></Svg>}
       <Text accessibilityRole="header" style={s.name}>{stamp?.name??province.name}</Text>
       {map&&term&&province.districts.some(n=>n.includes(term))&&<Text style={s.small}>{province.districts.filter(n=>n.includes(term)).join(' · ')}</Text>}
       <Text style={s.small}>{stamp?state(stamp):count(province.earned,province.total)}</Text>
      </View></Pressable>)}</View>}
    </View>;
   })}
  </>}
  {!guest&&confirmed&&<Text style={s.foot}>{t('이전 기준 스탬프 (2026-04-01) ·')} {legacyStampNames(records).join(' · ')||t('없음')}</Text>}
  <Pressable accessibilityRole="link" accessibilityLabel={t('스탬프 지리 데이터 출처')} onPress={()=>void Linking.openURL(MAP_SOURCE_URL)}><Text style={s.foot}>{MAP_ATTRIBUTION}</Text></Pressable>
  {(sorting||activeProvince)&&<Modal transparent animationType="fade" onRequestClose={close}>
   <View style={s.overlay}><Pressable accessibilityRole="button" accessibilityLabel={t('닫기')} onPress={close} style={StyleSheet.absoluteFill}/>
    <View accessibilityViewIsModal style={s.sheet}><View style={s.between}><Text accessibilityRole="header" style={s.title}>{sorting?t('스탬프 정렬'):activeProvince?.fullName}</Text><Pressable accessibilityRole="button" onPress={close} style={s.control}><Text style={s.strong}>{t('닫기')}</Text></Pressable></View>
     <ScrollView>{sorting?(Object.keys(stampSortLabels) as StampSort[]).filter(key=>collected||key!=='recent').map(key=><Pressable key={key} accessibilityRole="radio" aria-checked={key===sort} accessibilityState={{checked:key===sort}} accessibilityLabel={t(stampSortLabels[key])} onPress={()=>{setPreference(preferenceKey,key);close();}} style={s.option}><Text style={s.name}>{t(stampSortLabels[key])}</Text>{key===sort&&<Text style={s.strong}>✓</Text>}</Pressable>):
     activeStamp?<View style={s.preview}>{artwork(activeStamp,true)}<Text style={s.title}>{activeStamp.name}</Text><Text style={s.strong}>{state(activeStamp)}</Text><Text style={s.body}>{msg`${activeStamp.name} 지역에서 여행 기록을 완료하면 획득해요.`}</Text>{!guest&&confirmed&&activeStamp.earned&&activeProvince&&onOpenProvince&&<Pressable accessibilityRole="button" onPress={()=>{const id=activeProvince.id;close();onOpenProvince(id);}} style={[s.chip,s.selected,{marginTop:6,paddingHorizontal:18}]}><Text style={[s.chipText,s.activeText]}>{t('이 지역 여행 기록 보기')}</Text></Pressable>}</View>:
     activeProvince?.total?<>{!guest&&confirmed&&activeProvince.earned>0&&onOpenProvince&&<Pressable accessibilityRole="button" onPress={()=>{const id=activeProvince.id;close();onOpenProvince(id);}} style={[s.chip,s.selected,{marginBottom:10}]}><Text style={[s.chipText,s.activeText]}>{t('이 지역 여행 기록 보기')}</Text></Pressable>}{activeProvince.stamps.filter(st=>!collected||st.earned).map(st=><Pressable key={st.id} accessibilityRole="button" onPress={()=>setDetail({province:activeProvince.id,stamp:st.id})} style={s.option}><Text style={s.name}>{st.name}</Text><Text style={s.small}>{state(st)} ›</Text></Pressable>)}</>:<Text style={s.empty}>{t('스탬프 준비 중')}</Text>}</ScrollView>
    </View>
   </View>
  </Modal>}
 </View>;
}
function makeStyles({profile:c,map}:ThemeColors){
 return StyleSheet.create({
 page:{width:'100%',maxWidth:1000,marginHorizontal:'auto',alignSelf:'center',backgroundColor:c.paper,paddingHorizontal:12,paddingBottom:16},
 heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},control:{padding:12,minWidth:44,alignItems:'center'},
 title:{fontSize:18,lineHeight:25,fontWeight:'700',color:c.ink},strong:{fontSize:13,fontWeight:'700',color:c.accent},body:{fontSize:14,color:c.ink},small:{fontSize:12,lineHeight:18,color:c.muted},
 summary:{backgroundColor:c.paper===c.sheet?map.oceanHighlight:c.tint,borderRadius:18,padding:16,gap:5},between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 track:{height:5,backgroundColor:c.line,borderRadius:4,overflow:'hidden'},fill:{height:'100%',backgroundColor:c.accent},
 tabs:{marginTop:12,flexDirection:'row',gap:4},tab:{flex:1},chip:{paddingHorizontal:13,minHeight:40,justifyContent:'center',alignItems:'center',borderRadius:18,backgroundColor:c.sheet},
 selected:{backgroundColor:c.accent},chipText:{fontSize:13,fontWeight:'600',color:c.ink},activeText:{color:c.sheet},
 search:{marginVertical:10,minHeight:44,paddingHorizontal:14,borderWidth:1,borderColor:c.line,borderRadius:12,color:c.ink,backgroundColor:c.sheet,fontSize:16},
 modes:{alignSelf:'flex-start',flexDirection:'row',gap:4},filters:{paddingVertical:10,gap:5},section:{marginTop:12},sectionHeader:{gap:4,marginBottom:8,paddingHorizontal:5},
 grid:{flexDirection:'row',flexWrap:'wrap'},cell:{padding:3},tile:{flex:1,alignItems:'center',justifyContent:'center',padding:6,paddingBottom:10,borderRadius:14,backgroundColor:c.sheet},
 image:{position:'absolute',width:'100%',height:'100%'},art:{width:'100%',maxWidth:136,aspectRatio:1},name:{fontSize:15,lineHeight:22,fontWeight:'700',color:c.ink},largeArt:{width:'100%',maxWidth:240,aspectRatio:1},
 empty:{textAlign:'center',paddingVertical:30,color:c.muted},foot:{marginTop:16,color:c.muted,fontSize:11},
 overlay:{flex:1,justifyContent:'flex-end',backgroundColor:'#0006'},sheet:{width:'100%',alignSelf:'center',maxWidth:580,maxHeight:'85%',backgroundColor:c.sheet,borderTopLeftRadius:20,borderTopRightRadius:20,padding:16,paddingBottom:30},option:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},preview:{alignItems:'center',gap:10},
 });
}
