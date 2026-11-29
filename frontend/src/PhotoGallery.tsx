import {t,msg} from './translate';
import {useThemeColors} from './ThemeContext';
import Pressable,{useReducedMotion} from './Feedback';
import React,{useEffect,useRef,useState} from 'react';
import Text from './FontText';
import {ActivityIndicator,Platform,ScrollView,View,useWindowDimensions} from 'react-native';
import TravelPhotoImage from './TravelPhotoImage';
import {SocialPhoto} from './SocialUI';
import type {TravelApi} from './api';
import {GalleryPhoto,orderedPhotos} from './gallery';
export default function PhotoGallery({photos,urls,ownerApi,onError,compact=false}:{photos:GalleryPhoto[];urls:Record<string,string>;ownerApi?:TravelApi;onError:()=>void;compact?:boolean}){
 const c=useThemeColors();
 const {height}=useWindowDimensions(),[width,setWidth]=useState(0),[index,setIndex]=useState(0);
 const reduced=useReducedMotion();
 const scroll=useRef<ScrollView>(null),items=orderedPhotos(photos);
 const ids=items.map(p=>p.id).join(',');
 useEffect(()=>{setIndex(0);scroll.current?.scrollTo({x:0,animated:false});},[ids]);
 useEffect(()=>{scroll.current?.scrollTo({x:index*width,animated:false});},[width,reduced]);
 function go(next:number){const value=Math.max(0,Math.min(items.length-1,next));setIndex(value);scroll.current?.scrollTo({x:value*width,animated:!reduced});}
 const control=(label:string,text:string,disabled:boolean,action:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={action} style={{minWidth:48,minHeight:48,justifyContent:'center',alignItems:'center',opacity:disabled ? .3 : 1}}><Text style={{fontSize:20,color:c.sea}}>{text}</Text></Pressable>;
 return <View testID="photo-gallery" onLayout={e=>setWidth(e.nativeEvent.layout.width)} {...(Platform.OS==='web'?{tabIndex:0,onKeyDown:(e:any)=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(index+(e.key==='ArrowRight'?1:-1));}}}:{})}>
 <ScrollView ref={scroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={Platform.OS==='web'?e=>{
  if(!width)return;
  const x=e.nativeEvent.contentOffset.x,page=Math.round(x/width);
  if(page>=0&&page<items.length&&Math.abs(x-page*width)<1)setIndex(page);
 }:undefined} scrollEventThrottle={32} onMomentumScrollEnd={e=>{const value=Math.max(0,Math.min(items.length-1,Math.round(e.nativeEvent.contentOffset.x/Math.max(1,width))));setIndex(value);}}>
 {items.map((photo,i)=><View key={photo.id} style={{width,height:Math.min(compact?200:420,height*(compact ? .25 : .52)),backgroundColor:c.warm,justifyContent:'center',alignItems:'center',overflow:'hidden',borderRadius:18}}>{urls[photo.id]&&ownerApi&&i===index?<SocialPhoto api={ownerApi} id={photo.id} variant="original" initialUri={urls[photo.id]} label={t('여행 사진')} fit="contain" style={{width:'100%',height:'100%'}}/>:urls[photo.id]?<TravelPhotoImage label={i===index?t('여행 사진'):msg`여행 사진 ${i+1}`} uri={urls[photo.id]} onError={onError}/>:<ActivityIndicator accessibilityLabel={t("사진 불러오는 중")} color={c.sea}/>}</View>)}
 </ScrollView>
 <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',flexWrap:'wrap'}}>{items.length>1&&control(t('이전 사진'),'‹',index===0,()=>go(index-1))}<Text accessibilityLiveRegion="polite" style={{fontSize:12,color:c.muted,padding:4}}>{items.length?`${index+1} / ${items.length}`:t('사진 없음')}</Text>{items.length>1&&control(t('다음 사진'),'›',index>=items.length-1,()=>go(index+1))}</View>
 </View>;
}
