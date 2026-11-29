import React from 'react';
import {Image,Platform,View} from 'react-native';
import Text from './FontText';
import {t} from './translate';

export const bookType=Platform.select({ios:'Georgia',android:'serif',web:'Georgia, "NanumMyeongjo", "AppleMyungjo", serif'});
export function EncyclopediaCover({title,caption,photo,empty=false}:{title:string;caption?:string;photo?:string;empty?:boolean}){
 const leather=empty?'#B9B2A7':'#593829',ink=empty?'#332F29':'#FFF9EE';
 return <View style={{marginRight:4,marginBottom:5,paddingBottom:4,paddingRight:2,borderRadius:3,backgroundColor:empty?'#A59E92':'#492D20'}}>
  <View style={{borderBottomWidth:3,borderRightWidth:2,borderColor:'#EDE2CE',borderRadius:3}}>
   <View style={{backgroundColor:leather,borderLeftWidth:9,borderLeftColor:empty?'#A0998D':'#40271D',paddingHorizontal:12,paddingTop:18,paddingBottom:12,gap:6}}>
    <View style={{width:'100%',aspectRatio:1.08,borderWidth:1,borderColor:empty?'#C9C2B8':'#B89A66',backgroundColor:empty?'#E2DDD5':'#795943'}}>
     {photo&&<Image accessible={false} resizeMode="cover" source={{uri:photo}} style={{width:'100%',height:'100%'}}/>}
    </View>
    <Text style={{fontSize:19,fontWeight:'700',color:ink}}>{title}</Text>
    {!!caption&&<Text style={{fontSize:12,color:empty?'#4A463F':'#F0E0C4'}}>{empty?t('아직 기록 없음'):caption}</Text>}
   </View>
  </View>
 </View>;
}
