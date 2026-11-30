import {t,msg} from './translate';
import React,{useRef,useEffect} from 'react';
import {View,ScrollView,Image,useWindowDimensions} from 'react-native';
import Text from './FontText';
import Pressable from './Feedback';
import {useThemeColors} from './ThemeContext';
import {latestRecords} from './photoMap';
import TravelSheet from './TravelSheet';
export default function PhotoSummarySheet({expanded,offset:scrollOffset,onExpanded,onScroll,ids,records,covers,authors,onClose,onSelect,onFit}:{expanded:boolean;offset:number;onExpanded:(value:boolean)=>void;onScroll:(value:number)=>void;ids:string[];records:any[];covers:Record<string,string>;authors:Record<string,any>;onClose:()=>void;onSelect:(r:any)=>void;onFit:()=>void}){
 const {height}=useWindowDimensions();
 const setExpanded=onExpanded;
 const rows=latestRecords(records.filter(r=>ids.includes(r.id)));
 useEffect(()=>{if(ids.length&&!rows.length)onClose();},[ids,rows.length,onClose]);
 if(!rows.length)return null;
 return <TravelSheet rail shade={expanded?.19:.095} title={msg`여행 ${rows.length}개`} onClose={onClose} maxWidth={520} height={expanded?height*.82:Math.min(height*.74,130+64*Math.min(rows.length,3))}>
  <View style={{flexDirection:'row',paddingHorizontal:14,gap:12}}>
   <Pressable accessibilityRole="button" accessibilityLabel={expanded?t('요약 작게 보기'):t('요약 크게 보기')} onPress={()=>setExpanded(!expanded)}><Text>{expanded?t('작게 보기'):t('크게 보기')}</Text></Pressable>
   <Pressable accessibilityRole="button" onPress={onFit}><Text>{t('이 기록들 전체 보기')}</Text></Pressable>
  </View>
   <PhotoSummaryList {...{rows,covers,authors,onSelect,onScroll,scrollOffset}}/>
 </TravelSheet>;
}

export function PhotoSummaryList({rows,covers,authors,onSelect,onScroll,scrollOffset=0}:{rows:any[];covers:Record<string,string>;authors:Record<string,any>;onSelect:(r:any)=>void;onScroll?:(y:number)=>void;scrollOffset?:number}){
 const c=useThemeColors(),list=useRef<ScrollView>(null),restored=useRef(false);
 return <ScrollView ref={list} testID="photo-summary-list" scrollEventThrottle={16} onScroll={e=>onScroll?.(e.nativeEvent.contentOffset.y)} onContentSizeChange={()=>{if(!restored.current){restored.current=true;list.current?.scrollTo({y:scrollOffset,animated:false});}}} keyboardShouldPersistTaps="handled">{rows.map(r=><Pressable accessibilityRole="button" key={r.id} accessibilityLabel={msg`${r.title||t('제목 없는 여행')} 자세히 보기`} onPress={()=>onSelect(r)} style={{flexDirection:'row',gap:12,paddingHorizontal:16,paddingVertical:6,alignItems:'center',borderBottomWidth:1,borderColor:c.line}}>
     {covers[r.id]?<Image source={{uri:covers[r.id]}} accessibilityLabel={t("대표사진")} style={{width:64,height:52,borderRadius:3}}/>:<View style={{width:76,height:76,backgroundColor:c.map.landDefault,borderRadius:12}}/>}
     <View style={{flex:1}}><Text style={{fontWeight:'600',color:c.ink}}>{r.title||t('제목 없는 여행')}</Text><Text style={{color:c.muted}}>{[r.locations?.place_name,authors[r.owner_id]?.display_name].filter(Boolean).join(' · ')||r.start_date}</Text></View>
    </Pressable>)}</ScrollView>;
}
