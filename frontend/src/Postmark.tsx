import React,{useState} from 'react';
import {Image,View} from 'react-native';
import Text from './FontText';
import {useThemeColors} from './ThemeContext';

export function archiveInk(dark:boolean){return dark?'#ABC9FB':'#244B83';}

export default function Postmark({place,date}:{place?:string|null;date?:string|null}){
 const c=useThemeColors();
 const [fit,setFit]=useState<string|null>(null);
 if(!place?.trim()||!date)return null;
 const color=archiveInk(c.paper!=='#FFFFFF');
 return <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{width:120,height:70,justifyContent:'center'}}>
  <Image accessible={false} source={require('../assets/ui/postmark-ink.png')} resizeMode="stretch" style={{position:'absolute',width:120,height:69,tintColor:color}}/>
  <View style={{width:66,alignItems:'center',gap:2}}>
   <View style={{width:56,height:fit===place?16:0,overflow:'hidden',alignItems:'center'}}>
    <View style={{width:500,alignItems:'center'}}>
     <Text key={place} allowFontScaling={false} onLayout={event=>setFit(event.nativeEvent.layout.width<=56?place:null)} style={{color,fontSize:12,lineHeight:16,fontWeight:'700'}}>{place}</Text>
    </View>
   </View>
   <Text allowFontScaling={false} style={{fontSize:10,color,borderTopColor:color,borderTopWidth:1,paddingTop:2}}>{date.slice(5,10).replace('-','.')}</Text>
  </View>
 </View>;
}
