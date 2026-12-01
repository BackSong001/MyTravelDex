import React,{memo,useEffect,useRef,useState} from 'react';
import {FlatList,View,useWindowDimensions} from 'react-native';
import {t,msg} from '../translate';
import Pressable from '../Feedback';
import Text from '../FontText';
import TravelSheet from '../TravelSheet';
import {useThemeColors} from '../ThemeContext';
import {BenefitCard,useBenefitVisibility} from './BenefitCard';
import {useBenefits} from './useBenefits';
import {statusOf,type Benefit} from './catalog';

function MapBenefits({province,name}:{province:string;name:string}){
 const c=useThemeColors(),viewport=useWindowDimensions();
 const catalog=useBenefits(true),live=(catalog.items??[]).filter(b=>b.provinceCode===province&&statusOf(b,catalog.now)==='open');
 const [opened,setOpened]=useState<Benefit[]|null>(null);
 useEffect(()=>{
  if(!catalog.items)return;
  setOpened(previous=>{
   if(!previous)return previous;
   const additions=catalog.items!.filter(b=>b.provinceCode===province&&statusOf(b,catalog.now)==='open'&&!previous.some(old=>old.id===b.id));
   return additions.length?[...previous,...additions]:previous;
  });
 },[catalog.items,catalog.now,province]);
 const seen=useRef(new Set<string>()).current;
 const native=useBenefitVisibility();
 const label=catalog.items?msg`지역 혜택 ${live.length}개`:t('지역 혜택');
 // 이미 읽는 행은 마감 문구와 원문 링크를 남긴다.
 const items=[...new Map([...(opened??[]).map(old=>catalog.items?.find(b=>b.id===old.id)??{...old,closedAt:old.closedAt??new Date(catalog.now).toISOString()}),...live].map(b=>[b.id,b])).values()]
  .sort((a,b)=>a.district.localeCompare(b.district,'ko')||a.title.localeCompare(b.title,'ko'));
 const compact=items.length===0;
 const message=catalog.failed?<View style={{paddingHorizontal:20,paddingVertical:12}}>
  <Text accessibilityLiveRegion="polite">{t('지역 혜택을 불러오지 못했어요.')}</Text>
  <Pressable accessibilityRole="button" disabled={catalog.loading} onPress={catalog.retry} style={{alignSelf:'flex-start',justifyContent:'center'}}><Text style={{color:c.focus,fontWeight:'700'}}>{t('다시 시도')}</Text></Pressable>
 </View>:compact?<Text accessibilityLiveRegion="polite" style={{padding:20,color:c.muted}}>{catalog.items?t('현재 안내 중인 혜택이 없어요'):t('지역 혜택을 확인하고 있어요.')}</Text>:null;
 return <>
  <Pressable nativeID="map-benefits-trigger" testID="map-benefits-trigger" accessibilityRole="button" accessibilityLabel={label} accessibilityState={{expanded:opened!==null}} onPress={()=>{seen.clear();setOpened(live);}} style={{alignSelf:'center',marginLeft:10,borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,minHeight:48,justifyContent:'center',paddingHorizontal:14}}>
   <Text style={{color:c.ink,fontSize:14,fontWeight:'600'}}>{label}</Text>
  </Pressable>
  {opened!==null&&<TravelSheet rail testID="map-benefit-sheet" title={msg`${name} 지역 혜택`} onClose={()=>setOpened(null)} maxWidth={520}
   fitContent={compact} height={compact?(catalog.failed?232:174):Math.min(viewport.height*.87,viewport.width<=340?655:viewport.width>=900?650:584)}>
   {compact?message:<FlatList data={items} {...native.props} keyExtractor={b=>'benefit:'+b.id} keyboardShouldPersistTaps="handled" ListHeaderComponent={message}
    renderItem={({item,index})=><BenefitCard item={item} group={items[index-1]?.districtCode!==item.districtCode} placement="map" seen={seen} now={catalog.now} nativeVisible={native.visible.includes('benefit:'+item.id)}/>}/>}
  </TravelSheet>}
 </>;
}
export default memo(MapBenefits);
