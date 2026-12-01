import React,{useState} from 'react';
import {Image,Platform,StyleSheet,View} from 'react-native';

// 같은 사진의 서명이나 해상도가 바뀔 때, 새 이미지의 첫 로드까지 기존 픽셀을 남긴다.
// 사진 ID·조회자 교체 및 권한 거부 시 호출자가 이 컴포넌트의 수명을 끝낸다.
export default function TravelPhotoImage({uri,preview,label,retry=0,fit='contain',blur=0,onLoad,onError}:{
 uri:string;preview?:string;label:string;retry?:number;fit?:'cover'|'contain';blur?:number;
 onLoad?:(uri:string,width:number,height:number)=>void;onError:()=>void;
}){
 const [displayed,setDisplayed]=useState(preview?{src:preview,retry:0}:null);
 const replacing=!!displayed&&(displayed.src!==uri||displayed.retry!==retry);
 const next={src:uri,retry};
 const sources=replacing?[displayed,next]:[next];
 return <View style={StyleSheet.absoluteFill}>{sources.map(source=>{
  const {src}=source,current=src===uri&&source.retry===retry;
  const pending=current&&replacing;
  const key=JSON.stringify([src,source.retry]);
  const ready=(width:number,height:number)=>{
   if(current&&(!displayed||replacing))setDisplayed(source);
   if(current||source===displayed)onLoad?.(src,width,height);
  };
  const failed=()=>{if(current)onError();};
  return Platform.OS==='web'?
   <img key={key} src={src} alt={pending?'':label} aria-hidden={pending||undefined} draggable={false}
    onLoad={e=>ready(e.currentTarget.naturalWidth,e.currentTarget.naturalHeight)} onError={failed}
    style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:fit,opacity:pending?0:1}}/>:
   <Image key={key} source={{uri:src}} resizeMode={fit} blurRadius={blur} fadeDuration={0}
    accessible={!pending&&!!label} accessibilityLabel={label} onError={failed}
    onLoad={e=>ready(e.nativeEvent.source?.width??0,e.nativeEvent.source?.height??0)}
    style={[StyleSheet.absoluteFill,{width:'100%',height:'100%',opacity:pending?0:1}]}/>;
 })}</View>;
}
