import {useThemeColors} from './ThemeContext';
import React,{useState} from 'react';
import {Image,View} from 'react-native';
import TravelPhotoImage from './TravelPhotoImage';
import {uiAssets} from './uiAssets';
export default function Avatar({url,size=28,portrait=false,identity}:{url?:string|null;size?:number;portrait?:boolean;identity?:string}){
 const c=useThemeColors();
 const [failed,setFailed]=useState<string>();
 const width=portrait?116:size,height=portrait?144:size;
 return <View style={{width,height,borderRadius:portrait?3:size/2,overflow:'hidden',backgroundColor:c.avatarSurface}}>
 {url&&failed!==url?<TravelPhotoImage key={identity??url} uri={url} fit="cover" label="" onError={()=>setFailed(url)}/>:<Image source={uiAssets.defaultAvatar} accessible={false} resizeMode="contain" style={{width,height}}/>}
 </View>;
}
