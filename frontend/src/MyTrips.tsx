import {msg,t} from './translate';
import {useThemeColors} from './ThemeContext';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import Text from './FontText';
import {ActivityIndicator,Image,View,useWindowDimensions} from 'react-native';
import Pressable from './Feedback';
import {JournalIcon} from './Journal';
import {api} from './runtime';
import {recordCovers} from './recordCovers';

export default function MyTrips({owner,records,covers,loaded,loading,failed,disabled,onOpen}:{owner:string;records:any[];covers:Record<string,string>;loaded:boolean;loading:boolean;failed:boolean;disabled:boolean;onOpen:(record:any)=>void}){
 const c=useThemeColors(),{width,height,fontScale}=useWindowDimensions();
 const own=useMemo(()=>records.filter(record=>record.owner_id===owner&&record.status==='complete').sort((a,b)=>b.start_date.localeCompare(a.start_date)||a.id.localeCompare(b.id)),[records,owner]);
 const visible=useMemo(()=>own.slice(0,3),[own]);
 const [images,setImages]=useState<Record<string,{url:string;parent?:string}>>({}),[broken,setBroken]=useState<Record<string,string>>({}),[photoLoading,setPhotoLoading]=useState(false),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 const resolved={...covers};
 for(const [id,image] of Object.entries(images))if(!covers[id]||covers[id]===image.parent)resolved[id]=image.url;
 const confirmed=loaded&&!loading&&!failed;
 useEffect(()=>{
  let active=true;if(!confirmed){setPhotoLoading(false);return;}
  setPhotoLoading(true);setError('');
  // 실패한 이미지는 수동 retry나 새 목록 갱신 때만 재발급해 자동 반복 요청을 막는다.
  const missing=visible.filter(record=>!covers[record.id]||broken[record.id]===resolved[record.id]);
  void recordCovers(api,missing,owner,()=>active).then(next=>{
   if(!active||!next)return;
   setImages(previous=>Object.fromEntries(visible.flatMap(record=>{const id=record.id,image=next[id]?{url:next[id],parent:covers[id]}:previous[id];return image?[[id,image]]:[];})));
   setBroken(previous=>Object.fromEntries(Object.entries(previous).filter(([id])=>!next[id]&&visible.some(record=>record.id===id))));
   if(missing.some(record=>!next[record.id]))setError(t('대표사진을 불러오지 못했어요. 다시 시도해 주세요.'));
  }).catch(error=>{if(active)setError(error instanceof Error?error.message:t('대표사진을 불러오지 못했어요.'));}).finally(()=>{if(active)setPhotoLoading(false);});
  return()=>{active=false;};
 },[visible,covers,owner,confirmed,attempt]);
 const available={...resolved};
 for(const [id,url] of Object.entries(broken))if(available[id]===url)delete available[id];
 const currentImages=useRef(available);currentImages.current=available;
 const reading=loading||(!loaded&&!failed);
 const count=reading?t('불러오는 중'):failed?t('확인 필요'):msg`전체 ${own.length}개 중 최근 ${visible.length}개`;
 const caption={color:c.muted,fontSize:13,lineHeight:19};
 function coverFailed(id:string,url:string){
  if(currentImages.current[id]!==url)return;
  setBroken(previous=>({...previous,[id]:url}));setError(t('대표사진을 불러오지 못했어요. 다시 시도해 주세요.'));
 }
 return <View accessibilityLabel={t('나의 최근 여행')} accessible={false}>
  <View style={{flexDirection:'row',alignItems:'center',gap:12,marginBottom:height<500?12:16}}>
   <Text accessibilityRole="header" style={{fontSize:15,lineHeight:22,fontWeight:'700',color:c.profile.ink}}>{t('나의 여행')}</Text>
   <Text testID="profile-trip-count" accessibilityLabel={msg`나의 여행 기록 · ${count}`} style={{flex:1,textAlign:'right',fontSize:12,lineHeight:18,color:c.profile.muted}}>{count}</Text>
  </View>
   {failed&&!!own.length&&<Text style={{color:c.profile.muted,fontSize:12,lineHeight:18}}>{t("이전 기록을 표시하고 있어요.")}</Text>}
   <View style={{minHeight:24}}>{photoLoading&&<ActivityIndicator accessibilityLabel={t("대표사진 불러오는 중")}/>}</View>
   {!!error&&<View><Text accessibilityRole="alert" style={{color:c.error,fontSize:12,lineHeight:18}}>{error}</Text><Pressable accessibilityRole="button" accessibilityLabel={t("대표사진 다시 불러오기")} onPress={()=>setAttempt(value=>value+1)} disabled={photoLoading} style={{padding:12,backgroundColor:c.warm}}><Text style={{color:c.ink}}>{t("대표사진 다시 불러오기")}</Text></Pressable></View>}
  {confirmed&&!visible.length&&<View style={{alignItems:'center',paddingVertical:26,gap:8}}>
   <JournalIcon name="album" size={60}/><Text style={{fontSize:18,fontWeight:'700'}}>{t('첫 번째 여행을 펼쳐보세요')}</Text>
   <Text style={caption}>{t('갤러리의 사진 한 장이면 시작할 수 있어요.')}</Text>
  </View>}
  <View style={{flexDirection:'row',flexWrap:'wrap',marginTop:16,backgroundColor:c.sheet}}>
   {visible.map(record=>{
    const title=record.title||t('제목 없는 여행'),place=record.locations?.place_name||record.locations?.region_name||t('지도에 남긴 여행');
    const dates=record.start_date===record.end_date?record.start_date:record.start_date+' ~ '+record.end_date;
    const visibility=t(record.visibility==='private'?'나만 보기':'공개 여행'),url=available[record.id];
    return <Pressable key={record.id} accessibilityRole="button" disabled={disabled||loading}
     accessibilityLabel={`${title}, ${t('내 여행')}, ${record.start_date} ~ ${record.end_date}, ${place}, ${visibility}`}
     onPress={()=>onOpen(record)} style={({pressed})=>({width:fontScale>=1.5?'100%':width<=340?'50%':'33.33333%',padding:1,gap:4,backgroundColor:pressed?c.warm:c.sheet})}>
     <View style={{width:'100%',aspectRatio:1,backgroundColor:c.warm,alignItems:'center',justifyContent:'center'}}>
      {url?<Image accessible accessibilityLabel={msg`${title} 대표사진`} source={{uri:url}} onError={()=>coverFailed(record.id,url)} style={{width:'100%',height:'100%'}}/>:<JournalIcon name="album" size={30}/>}
     </View>
     <Text numberOfLines={2} style={{fontSize:15,lineHeight:22,fontWeight:'700'}}>{title}</Text>
     <Text style={caption}>{dates}</Text><Text numberOfLines={2} style={caption}>{place}</Text><Text style={caption}>{visibility}</Text>
     {!!record.content&&<Text numberOfLines={1} style={caption}>{record.content}</Text>}
    </Pressable>;
   })}
  </View>
  {confirmed&&!!visible.length&&<Text style={{padding:18,textAlign:'center',fontSize:11,color:c.muted}}>{msg`최근 ${visible.length}개를 표시해요. 전체 ${own.length}개는 내 여행 보기에서 확인해요.`}</Text>}
 </View>;
}
