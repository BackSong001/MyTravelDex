import React,{useEffect,useMemo,useState} from 'react';
import {Image,Platform,ScrollView,StyleSheet,View} from 'react-native';
import type {Destination} from './destinationUnits';
import data from './data/draw-attractions.json';
import {rankAttractions,type Attraction} from './rankAttractions';
import Pressable,{useReducedMotion} from './Feedback';
import Text from './FontText';
import {useThemeColors} from './ThemeContext';
import {msg,t} from './translate';
import {SocialModal} from './SocialUI';

type Detail={overview:string;picture:{uri:string;license:string}|null};
const web=Platform.OS==='web';
const districts:Record<string,Attraction[]>=data;

export function getDestinationAttractions(destination?:Destination):Attraction[]{
  if(!destination)return [];
  return rankAttractions(destination.members.flatMap(d=>districts[d.id]??[]),destination.point);
}

export function useAttractionThumbnails(places:readonly Attraction[]):Record<string,string|null>{
  const [thumbs,setThumbs]=useState<Record<string,string|null>>({});
  const key=places.map(p=>p.id).join(',');
  useEffect(()=>{
    if(!places.length){setThumbs({});return;}
    let active=true;
    import('./data/attraction-details.json').then(module=>{
      if(!active)return;
      const details=module.default as Record<string,Detail>;
      const next:Record<string,string|null>={};
      for(const place of places)next[place.id]=details[place.id]?.picture?.uri??null;
      setThumbs(next);
    }).catch(()=>{/* 썸네일 미로드 시 숫자 배지 핀으로 대체한다. */});
    return ()=>{active=false;};
  },[key]);
  return thumbs;
}

function AttractionDetail({place,close}:{place:Attraction;close:()=>void}){
  const c=useThemeColors();
  const [detail,setDetail]=useState<Detail|null>(),[failed,setFailed]=useState(false),[attempt,retry]=useState(0);
  useEffect(()=>{
    let active=true;
    import('./data/attraction-details.json').then(module=>{
      if(active)setDetail((module.default as Record<string,Detail>)[place.id]??null);
    }).catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[place.id,attempt]);
  const [imageFailed,setImageFailed]=useState(false);
  return <SocialModal title={place.name} onClose={close}>
    <ScrollView contentContainerStyle={{padding:16,gap:14}}>
      {detail?.picture&&!imageFailed&&<Image testID="attraction-photo" accessibilityLabel={place.name} accessible source={{uri:detail.picture.uri}} resizeMode="contain" onError={()=>setImageFailed(true)} style={{width:'100%',aspectRatio:1.5,backgroundColor:c.warm}}/>}
      <Text style={{color:c.muted}}>{place.address}</Text>
      {failed?<Pressable accessibilityRole="button" onPress={()=>{setFailed(false);retry(a=>a+1);}}><Text>{t('다시 시도')}</Text></Pressable>:
        <Text testID="attraction-overview" selectable style={{fontSize:16,lineHeight:26,color:c.ink}}>{detail===undefined?t('불러오는 중…'):detail?.overview||t('등록된 소개글이 아직 없어요.')}</Text>}
      <Text style={{color:c.muted,fontSize:12}}>{t('관광정보 · 한국관광공사')}{detail?.picture&&!imageFailed?' · '+(detail.picture.license==='Type1'?t('공공누리 제1유형'):t('공공누리 제3유형')):''}</Text>
    </ScrollView>
  </SocialModal>;
}

type Props={
  destination:Destination;
  places?:readonly Attraction[];
  thumbnails?:Record<string,string|null>;
  selected?:Attraction|null;
  onSelect?:(place:Attraction|null)=>void;
};

export default function DestinationAttractions({destination,places:givenPlaces,thumbnails:givenThumbs,selected:givenSelected,onSelect}:Props){
  const c=useThemeColors(),reduced=useReducedMotion();
  const [localSelected,setLocalSelected]=useState<Attraction|null>(null);
  const selected=onSelect?givenSelected??null:localSelected;
  const select=onSelect??setLocalSelected;
  const places=useMemo(()=>givenPlaces??getDestinationAttractions(destination),[givenPlaces,destination]);
  const fetchedThumbs=useAttractionThumbnails(givenThumbs?[]:places);
  const thumbnails=givenThumbs??fetchedThumbs;

  return <View testID="destination-attractions" style={{gap:8,marginVertical:8}}>
    <Text accessibilityRole="header" style={{color:c.ink,fontSize:17,fontWeight:'700'}}>{t('추천 명소')}</Text>
    {places.map((place,index)=>{
      const uri=thumbnails[place.id];
      const staggerStyle=web&&!reduced?({
        animationName:'mtd-draw-pop',
        animationDuration:'360ms',
        animationTimingFunction:'cubic-bezier(0.22,1,0.36,1)',
        animationDelay:`${index*65}ms`,
        animationFillMode:'both',
      } as any):undefined;
      return <Pressable key={place.id} accessibilityRole="button" accessibilityLabel={msg`${place.name} 상세 보기`} onPress={()=>select(place)}
        style={[s.card,{backgroundColor:c.warm,borderColor:c.line},staggerStyle]}>
        <View style={s.indexBadge}><Text style={s.indexText}>{index+1}</Text></View>
        {uri?<Image source={{uri}} resizeMode="cover" style={s.thumb}/>:null}
        <View style={{flex:1,gap:2,minWidth:0}}>
          <Text numberOfLines={1} style={{color:c.ink,fontSize:15,fontWeight:'700'}}>{place.name}</Text>
          <Text numberOfLines={1} style={{color:c.muted,fontSize:13}}>{place.address}</Text>
        </View>
        <Text accessible={false} style={{color:c.muted,fontSize:18}}>›</Text>
      </Pressable>;
    })}
    {!places.length&&<Text style={{color:c.muted}}>{t('이 지역에 등록된 추천 명소가 아직 없어요.')}</Text>}
    <Text style={{color:c.muted,fontSize:12}}>{t('관광정보 · 한국관광공사')}</Text>
    {selected&&<AttractionDetail key={selected.id} place={selected} close={()=>select(null)}/>}
  </View>;
}

const s=StyleSheet.create({
  card:{paddingHorizontal:11,paddingVertical:10,borderRadius:12,borderWidth:1,flexDirection:'row',alignItems:'center',gap:10},
  indexBadge:{width:24,height:24,borderRadius:12,backgroundColor:'#7C3AED',alignItems:'center',justifyContent:'center'},
  indexText:{color:'#FFFFFF',fontSize:12,fontWeight:'800'},
  thumb:{width:42,height:42,borderRadius:8,backgroundColor:'#E2E8F0'},
});
