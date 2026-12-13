import {t} from './translate';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import Svg, {Circle, G, Path} from 'react-native-svg';
import {useReducedMotion} from './Feedback';
import Text from './FontText';
import TravelSheet from './TravelSheet';
import {useThemeColors} from './ThemeContext';
import {JournalIcon} from './Journal';
import MascotArt, {companions, CompanionPortrait, OutfitBadge, classic, threads, type Outfit, type Companion} from './MascotArt';
import type {TravelApi} from './api';
import {cacheCompanion, peekCompanion, readCompanion} from './companionPreference';

type Trick = 'wave' | 'photo' | 'hop';
const ink = '#48382D';

const choices = Object.keys(companions) as Companion[];

export default function TravelMascot({compact=false,owner,api}:{compact?:boolean;owner?:string;api?:TravelApi}={}) {
  const [open,setOpen]=useState(false),c=useThemeColors();
  const reduced = useReducedMotion();
  const [motion] = useState(() => ({idle:new Animated.Value(0), wave:new Animated.Value(0), photo:new Animated.Value(0), hop:new Animated.Value(0)}));
  const {idle,wave,photo,hop} = motion;
  const playing = useRef<Animated.CompositeAnimation | null>(null);
  const [reaction,setReaction] = useState<Trick | null>(null);

  const initialCached=peekCompanion(owner);
  const [saved,setSaved]=useState<Outfit>(()=>initialCached??classic),[outfit,setOutfit]=useState<Outfit>(()=>initialCached??classic);
  const [saving,setSaving]=useState(false),[ready,setReady]=useState(()=>!owner||!!initialCached),[issue,setIssue]=useState(''),[attempt,retry]=useState(0);
  const companion=outfit.kind, picked=useRef(false),editing=useRef(false),savingRef=useRef(false),alive=useRef(true);
  const saveVersion=useRef(0);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useLayoutEffect(()=>{
    const hit=peekCompanion(owner);
    picked.current=false;editing.current=false;
    if(hit){
      setSaved(hit);setOutfit(hit);setReady(true);
    }else if(owner){
      setReady(false);
    }else{
      setSaved(classic);setOutfit(classic);setReady(true);
    }
  },[owner]);
  useEffect(() => {
    let active=true;
    const version=saveVersion.current;
    const load=async()=>{
      const next=await readCompanion(owner,api);
      if(!active||version!==saveVersion.current)return;
      setSaved(next);if(!editing.current&&!picked.current)setOutfit(next);
      setReady(true);setIssue('');
    };
    void load().catch(()=>{if(active&&version===saveVersion.current)setIssue(t('동행 설정을 불러오지 못했어요.'));});
    return()=>{active=false;};
  },[owner,api,attempt]);
  function change<K extends keyof Outfit>(key:K,value:Outfit[K]){
    editing.current=true;setOutfit(last=>({...last,[key]:value}));
  }
  function choose(next:Companion) {
    change('kind',next);
    if(!owner){
      saveVersion.current++;
      picked.current=true;
      const nextOutfit={...outfit,kind:next};
      setSaved(nextOutfit);
      cacheCompanion(undefined,nextOutfit);
    }
    if (next===companion) return;
    playing.current?.stop();
    wave.setValue(0);
    photo.setValue(0);
    hop.setValue(0);
    setReaction(null);
  }

  useEffect(() => {
    idle.setValue(0);
    wave.setValue(0);
    photo.setValue(0);
    hop.setValue(0);
    const breathing = Animated.loop(Animated.timing(idle,{
      toValue:1, duration:5400, easing:Easing.linear, isInteraction:false, useNativeDriver:Platform.OS!=='web',
    }));
    const shouldRun = () => !reduced && (!compact||open) && (Platform.OS!=='web'||typeof document==='undefined'||!document.hidden);
    if (shouldRun()) breathing.start();
    const onVisibility = () => {
      if (shouldRun()) breathing.start();
      else breathing.stop();
    };
    if (Platform.OS==='web'&&typeof document!=='undefined') document.addEventListener('visibilitychange',onVisibility);
    return () => {
      if (Platform.OS==='web'&&typeof document!=='undefined') document.removeEventListener('visibilitychange',onVisibility);
      breathing.stop(); playing.current?.stop();
    };
  },[reduced,idle,wave,photo,hop,compact,open]);

  function play(trick:Trick) {
    playing.current?.stop();
    wave.setValue(0);
    photo.setValue(0);
    hop.setValue(0);
    setReaction(trick);
    const value = motion[trick];
    if (reduced) {
      value.setValue({wave:.56,photo:.65,hop:.45}[trick]);
      return;
    }
    playing.current = Animated.timing(value,{
      toValue:1, duration:{wave:1050,photo:1250,hop:830}[trick],
      easing:Easing.inOut(Easing.sin), isInteraction:false, useNativeDriver:true,
    });
    playing.current.start();
  }

  const options = {
    hat:{classic:'기본 모자',trail:'여행 모자',cap:'볼캡',none:'모자 벗기'},
    bag:{classic:'기본 가방',pack:'배낭',satchel:'크로스백',none:'가방 벗기'},
    color:{classic:'노을',tide:'바다',fern:'숲',berry:'산딸기'}
  } as const;
  function close(){if(savingRef.current)return;editing.current=false;setOutfit(saved);setOpen(false);}
  async function save(){
    if(!api||!owner||savingRef.current)return;
    savingRef.current=true;setSaving(true);setIssue('');
    try{const confirmed=await api.rpc('save_companion',outfit);cacheCompanion(owner,confirmed);if(alive.current){saveVersion.current++;editing.current=false;setSaved(confirmed);setOutfit(confirmed);setOpen(false);}}
    catch{if(alive.current)setIssue(t('꾸미기를 저장하지 못했어요. 다시 시도해 주세요.'));}
    finally{savingRef.current=false;if(alive.current)setSaving(false);}
  }
  function renderStage(inSheet:boolean){
    const activeOutfit=inSheet||!owner?outfit:saved;
    const activeKind=activeOutfit.kind;
    const caption = reaction==='photo' ? t('찰칵! 렌즈를 봐요.') : reaction==='hop' ? t('폴짝! 출발할 준비 됐어요.') :
      reaction==='wave' ? t('반가워요, 여행자님!') : t(companions[activeKind].name);
    return <View>
      <View testID="mascot-stage" style={[styles.card,!inSheet&&styles.heroCard]}>
        {!!owner&&!inSheet&&<View style={styles.stageHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('나의 여행 동행')} onPress={()=>setOpen(true)}
            style={({pressed})=>[styles.wardrobeChip,{backgroundColor:pressed?'#F3F0EB':'#FAF8F5'}]}>
            <Text style={styles.wardrobeText}>{t('나의 여행 동행')}</Text>
            <JournalIcon name="next" size={13} color={ink}/>
          </Pressable>
        </View>}
        {!!owner&&!inSheet&&!ready?<View testID="mascot-loading" style={[styles.stage,{paddingTop:0,height:178,justifyContent:'center'}]}>
          <View style={styles.stagePlaceholder}/>
        </View>:<Pressable testID="travel-squirrel" accessibilityRole="button" accessibilityLabel={t(companions[activeKind].name)+t('에게 인사하기')}
          accessibilityHint={t("누르면 손을 흔들어요")}
          onPress={() => play('wave')} style={[styles.stage,!!owner&&!inSheet&&{paddingTop:0}]}>
          <MascotArt outfit={activeOutfit} kind={activeKind} idle={idle} wave={wave} photo={photo} hop={hop}/>
          <Text accessibilityLiveRegion="polite" style={styles.caption}>{caption}</Text>
        </Pressable>}
        <View style={styles.controls}>
          {(['photo','hop'] as const).map(trick=><Pressable key={trick} accessibilityRole="button"
            accessibilityLabel={trick==='photo'?t('사진 찍기 놀이'):t('폴짝 뛰기')} onPress={()=>play(trick)}
            style={({pressed})=>[styles.control,{backgroundColor:pressed?'#F3F0EB':'#FFFFFF'}]}>
            <Svg width={17} height={17} viewBox="0 0 24 24" accessible={false}>
              <G fill="none" stroke={ink} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                {trick==='photo'?<><Path d="M3 8h4l2-3h6l2 3h4v12H3Z"/><Circle cx={12} cy={13.5} r={3.5}/></>:
                  <Path d="M3 18Q7 19 9 11Q12 0 16 6Q18 9 15 15M12 13l3 3 4-3M4 21h5"/>}
              </G>
            </Svg>
            <Text style={styles.controlText}>{trick==='photo'?t('사진 찍기'):t('폴짝 뛰기')}</Text>
          </Pressable>)}
        </View>
        {(!owner||inSheet)&&<View style={styles.choices}>
          {choices.map(id=>{
            const selected = id===activeKind;
            return <Pressable key={id} accessibilityRole="button" accessibilityLabel={t(companions[id].name)+t(" 선택")}
              disabled={saving} accessibilityState={{selected}} onPress={()=>choose(id)} style={styles.choice}>
              <View style={[styles.portrait,selected&&styles.activePortrait]}><CompanionPortrait kind={id}/></View>
              <Text style={[styles.choiceName,selected&&styles.activeName]}>{t(companions[id].name)}</Text>
            </Pressable>;
          })}
        </View>}
        {!!owner&&inSheet&&<View style={{padding:16,gap:10}}>
          {(['hat','bag','color'] as const).map(key=><View key={key} style={{gap:6}}><Text style={styles.controlText}>{t({hat:'모자',bag:'가방',color:'포인트 색상'}[key])}</Text>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{Object.entries(options[key]).map(([v,label])=><Pressable
              key={v} accessibilityRole="button" aria-pressed={outfit[key]===v} accessibilityState={{selected:outfit[key]===v}} disabled={saving} onPress={()=>change(key,v as Outfit[typeof key])}
              style={[styles.control,{paddingHorizontal:10,borderColor:outfit[key]===v?ink:'#DFDDD8'}]}>
              {key==='color'&&<View style={{width:12,height:12,borderRadius:6,backgroundColor:threads[v as Outfit['color']]}}/>}
              <Text style={styles.controlText}>{t(label)}</Text></Pressable>)}</View></View>)}
          {!!issue&&<Text accessibilityRole="alert" style={styles.controlText}>{issue}</Text>}
          {!ready&&!!issue&&<Pressable accessibilityRole="button" onPress={()=>retry(x=>x+1)} style={styles.control}><Text>{t('다시 불러오기')}</Text></Pressable>}
          <Pressable accessibilityRole="button" disabled={saving||!ready} onPress={()=>void save()} style={[styles.control,{backgroundColor:ink}]}>
            <Text style={{color:'white',fontWeight:'700'}}>{t('동행 꾸미기 저장')}</Text></Pressable>
        </View>}
      </View>
    </View>;
  }
  const sheet=open&&<TravelSheet title={t('나의 여행 동행')} onClose={close}><ScrollView keyboardShouldPersistTaps="handled">{renderStage(true)}</ScrollView></TravelSheet>;
  if(!compact)return <>{renderStage(false)}{sheet}</>;
  return <><Pressable accessibilityRole="button" accessibilityLabel={t('나의 여행 동행')} onPress={()=>setOpen(true)} style={{minHeight:68,flexDirection:'row',alignItems:'center',gap:14}}>
    <View>{owner?(ready&&<OutfitBadge outfit={saved}/>):<CompanionPortrait kind={companion}/>}</View>
    <View style={{flex:1}}>{ready&&<Text style={{color:c.ink,fontSize:17,fontWeight:'700'}}>{t(companions[owner?saved.kind:companion].name)}</Text>}<Text style={{color:c.muted,fontSize:13}}>{t('나의 여행 동행')}</Text></View>
    <JournalIcon name="next" size={17}/>
  </Pressable>{sheet}</>;
}

const styles = StyleSheet.create({
  card:{borderRadius:20,overflow:'hidden',backgroundColor:'#FFFFFF',paddingBottom:14},
  heroCard:{borderWidth:1,borderColor:'#EAE7E3'},
  stageHeader:{flexDirection:'row',justifyContent:'flex-end',paddingHorizontal:10,paddingTop:8},
  wardrobeChip:{flexDirection:'row',alignItems:'center',minHeight:36,paddingHorizontal:12,gap:4,borderWidth:1,borderColor:'#E5E1DA',borderRadius:18},
  wardrobeText:{fontSize:13,lineHeight:18,fontWeight:'600',color:ink},
  stage:{alignItems:'center',paddingHorizontal:12,paddingTop:8,gap:2},
  stagePlaceholder:{width:128,height:128,borderRadius:64,backgroundColor:'#F4F1EC'},
  caption:{fontWeight:'700',color:ink,fontSize:16,lineHeight:22,textAlign:'center'},
  controls:{flexDirection:'row',justifyContent:'center',flexWrap:'wrap',gap:8,marginTop:10,paddingHorizontal:10},
  control:{flexDirection:'row',alignItems:'center',justifyContent:'center',minHeight:48,paddingHorizontal:14,gap:6,borderWidth:1,borderColor:'#DFDDD8',borderRadius:24},
  choices:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',marginTop:12,paddingHorizontal:6,gap:6},
  choice:{alignItems:'center',justifyContent:'center',minWidth:62,minHeight:58,gap:3,paddingHorizontal:2},
  portrait:{width:51,height:44,borderRadius:15,borderWidth:1.5,borderColor:'#EAE7E3',alignItems:'center',justifyContent:'center'},
  activePortrait:{borderColor:ink},
  choiceName:{fontSize:12,lineHeight:16,color:'#675F59'},
  activeName:{fontWeight:'700',color:ink},
  controlText:{fontSize:14,lineHeight:20,fontWeight:'600',color:ink},
});
