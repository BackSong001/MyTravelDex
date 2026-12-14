import {t,msg} from './translate';
import {useThemeColors,useThemeStyles,type ThemeColors} from './ThemeContext';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import Text from './FontText';
import TravelSheet from './TravelSheet';
import {Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View} from 'react-native';
import TravelMap from './TravelMap';
import {api as runtimeApi} from './runtime';
import type {TravelApi} from './api';
import {JournalIcon} from './Journal';

type Props = ({
  searchScope?: never;
  initialPlace: any | null;
  onConfirm: (place: any) => void;
  onClose: () => void;
} | {searchScope:'places'|'regions'; onConfirm:(place:any)=>void; initialPlace?:never; onClose?:never}) & {api?: TravelApi};
type Point = {latitude:number; longitude:number};

async function searchRegions(query:string){
 const {districtSource,regions,legacyCodes}=await import('./regions');
 const {provinceLabels}=await import('./provinces');
 const parents=new Map(regions.map(r=>[r.properties.code,r.properties.name]));
 const choices=[...regions.map(({properties:p})=>({id:p.code,name:p.name,address:'',point:provinceLabels[legacyCodes[p.code]]?.point})),
  ...districtSource.map(({properties:p,point})=>({id:p.code,name:p.name,address:parents.get(p.parentCode??'')??'',point}))];
 const text=query.replace(/\s/g,'');
 return choices.filter(r=>r.point&&(r.address+r.name).includes(text)).slice(0,20)
  .map(r=>({id:r.id,name:r.name,address:r.address,longitude:r.point![0],latitude:r.point![1]}));
}
// 장소 제목 기본값의 마지막 단계: 앱에 포함된 시·군·구 경계 이름.
async function localRegionName(latitude:number,longitude:number){
 const {regionAt,regions}=await import('./regions');
 const district=regionAt(latitude,longitude);
 if(!district)return null;
 const province=regions.find(r=>r.properties.code===district.properties.parentCode)?.properties.name;
 return [province,district.properties.name].filter(Boolean).join(' ');
}

function validPlace(place: any) {
  return place != null && place.source !== 'google'
    && place.latitude != null && place.longitude != null
    && Number.isFinite(Number(place.latitude)) && Math.abs(Number(place.latitude)) <= 90
    && Number.isFinite(Number(place.longitude)) && Math.abs(Number(place.longitude)) <= 180;
}
const validHints=(places:unknown):places is any[]=>Array.isArray(places)&&places.every(place=>validPlace(place)&&typeof place.id==='string'&&!!place.id.trim()&&typeof place.name==='string');

function appendDetailAddress(base:string|null|undefined,detail:string){
  const b=(base??'').trim(), d=detail.trim();
  if(!d)return b||null;
  if(!b)return d;
  return b.endsWith(d)?b:`${b} ${d}`;
}

// FR-LOCATION-PIN-01: 검색 결과(카카오 등)는 지도 카메라 이동에만 사용하고 확정 객체에 넣지 않는다.
// 확정 좌표는 검색으로 이동한 고정 위치이며 주소·지역은 자체 OSM 역조회와 로컬 경계, 사용자 상세 위치로만 채운다.
export default function LocationPicker({api: client, searchScope, initialPlace, onConfirm, onClose}: Props) {
 const api = client ?? runtimeApi;
 const c=useThemeColors();
 const s=useThemeStyles(makeStyles);
  const initial = validPlace(initialPlace) ? initialPlace : null;
  const initialPoint = initial ? {latitude:Number(initial.latitude),longitude:Number(initial.longitude)} : null;
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [target, setTarget] = useState<(Point & {label:string}) | null>(() => initialPoint ? {...initialPoint,label:initial.place_name||initial.name||t('선택한 위치')} : null);
  const [center, setCenter] = useState<(Point & {source:'manual'|'initial'}) | null>(() => initialPoint ? {...initialPoint,source:'initial'} : null);
  const [detail, setDetail] = useState<any | null>(() => initial);
  const [fallbackTitle, setFallbackTitle] = useState('');
  const [detailLocation, setDetailLocation] = useState(() => initial?.detail_address ?? '');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [searched, setSearched] = useState(false);
  const version = useRef(0), alive = useRef(true), lookup = useRef(0);
  const scroll = useRef<ScrollView>(null), mapY = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const queryInput = useRef<TextInput>(null);
  const composing = useRef(false);
  useEffect(() => {
    alive.current = true;
    const input = Platform.OS === 'web' ? queryInput.current as unknown as HTMLInputElement : null;
    const start = () => {composing.current = true; invalidate();};
    const end = () => {composing.current = false; if (input) editQuery(input.value);};
    input?.addEventListener('compositionstart', start);
    input?.addEventListener('compositionend', end);
    return () => {
      alive.current = false; version.current++; lookup.current++; clearTimeout(timer.current);
      input?.removeEventListener('compositionstart', start);
      input?.removeEventListener('compositionend', end);
    };
  }, []);

  function invalidate() {clearTimeout(timer.current); version.current++; setBusy('');}
  function current(request: number) {return alive.current && version.current === request;}
  function close() {alive.current = false; invalidate(); Keyboard.dismiss(); onClose?.();}
  function editQuery(value: string) {
    invalidate(); setQuery(value); setResults([]); setSelectedId(null); setSearched(false); setMessage('');
    if (!composing.current && value.trim().length >= 2)
      timer.current = setTimeout(() => void search(value, false), 300);
  }
  async function search(value: string, explicit: boolean) {
    if (composing.current || !alive.current) return;
    invalidate();
    setSelectedId(null); setResults([]); setSearched(false); setMessage('');
    if (!value.trim()) {setMessage(t('장소명이나 주소를 입력해 주세요.')); return;}
    if (explicit) Keyboard.dismiss();
    const request = version.current;
    setBusy(t('장소를 찾고 있어요.'));
    try {
      const places = searchScope==='regions'?await searchRegions(value.trim()):await api.request('/functions/v1/kakao-place-search', 'POST', {query: value.trim()});
      if (!current(request)) return;
      if (!validHints(places)) throw new Error('EXTERNAL_SERVICE_ERROR');
      setResults(places); setSearched(true);
    } catch (error) {
      if (current(request)) setMessage(msg`장소 검색에 실패했어요. ${error instanceof Error ? error.message : 'EXTERNAL_SERVICE_ERROR'}`);
    } finally {if (current(request)) setBusy('');}
  }
  function selectHint(place: any) {
    invalidate(); Keyboard.dismiss(); setSelectedId(place.id);
    if(searchScope){setResults([]);setQuery('');setSearched(false);setMessage('');onConfirm({latitude:place.latitude,longitude:place.longitude,name:place.name});return;}
    // 검색 결과로 지도를 이동하고, 이동한 지도 중심에 대해 자체 OSM 역조회·로컬 경계로 기본 제목을 채운다.
    // 필요 시 사용자가 지도를 끌거나 눌러 중앙 핀을 미세 조정할 수 있다.
    const point={latitude:Number(place.latitude),longitude:Number(place.longitude)};
    setTarget({...point,label:place.name}); setCenter({...point,source:'manual'}); setMessage('');
    void describe(point);
    scroll.current?.scrollTo({y: mapY.current, animated: false});
  }
  async function describe(point: Point) {
    const request = ++lookup.current;
    setDetail(null); setFallbackTitle('');
    const [reverse, region] = await Promise.all([
      api.request('/functions/v1/photon-location', 'POST', point).catch(() => null),
      localRegionName(point.latitude, point.longitude).catch(() => null),
    ]);
    if (!alive.current || request !== lookup.current) return;
    const valid = reverse && typeof reverse === 'object' && !Array.isArray(reverse) ? reverse : null;
    setDetail(valid);
    setFallbackTitle(valid?.place_name || region || t('선택한 위치'));
    if (!valid) setMessage(t('주소를 확인하지 못했어요. 지도에서 맞춘 위치는 그대로 저장돼요.'));
  }
  function confirm() {
    if (!alive.current || !center || busy) return;
    const typed = detailLocation.trim();
    let place: any;
    if (center.source === 'initial' && !typed) place = initial;
    else {
      const osm = center.source === 'initial' ? null : detail;
      const baseAddress = osm?.address ?? (center.source === 'initial' ? (initial?.base_address ?? initial?.address ?? null) : null);
      const baseTitle = center.source === 'initial' ? (initial?.place_name || initial?.name) : fallbackTitle;
      place = {
        latitude: center.latitude, longitude: center.longitude,
        source: 'manual',
        place_name: baseTitle || typed || t('선택한 위치'),
        provider_place_id: null,
        base_address: baseAddress,
        detail_address: typed,
        address: appendDetailAddress(baseAddress, typed),
        attribution: osm?.attribution ?? '© OpenStreetMap',
        country_code: osm?.country_code ?? (center.source === 'initial' ? initial?.country_code ?? null : null),
        country_name: osm?.country_name ?? (center.source === 'initial' ? initial?.country_name ?? null : null),
        region_name: osm?.region_name ?? (center.source === 'initial' ? initial?.region_name ?? null : null),
        city_name: osm?.city_name ?? (center.source === 'initial' ? initial?.city_name ?? null : null),
      };
    }
    alive.current = false; invalidate(); Keyboard.dismiss(); onConfirm(place);
  }

  const focus=useMemo(()=>target?{latitude:target.latitude,longitude:target.longitude,label:target.label,kind:'place' as const}:undefined,[target]);
  const describing = !!center && center.source !== 'initial' && !detail && !fallbackTitle;
  const canConfirm = !!center && !busy && !describing;
  const baseAddress = center?.source === 'initial' ? (initial?.base_address ?? initial?.address) : detail?.address;
  const shownAddress = appendDetailAddress(baseAddress, detailLocation);
  const defaultTitle = center?.source === 'initial' ? initial?.place_name || initial?.name : fallbackTitle;
  const searchBar=(
    <View style={searchScope?s.mapSearch:s.search}>
      {searchScope&&<JournalIcon name="search" size={19} color={c.muted}/>}
      <TextInput ref={queryInput} accessibilityLabel={t(searchScope==='regions'?'지역 이름 검색':'장소 검색')} placeholder={t(searchScope==='regions'?'지역 이름 검색':'장소명, 업종 또는 주소')} placeholderTextColor={c.muted} value={query} onChangeText={editQuery} onSubmitEditing={() => void search(query, true)} returnKeyType="search" maxLength={200} style={searchScope?s.mapInput:s.input}/>
      {searchScope?(!!query&&<Pressable accessibilityRole="button" accessibilityLabel={t('검색어 지우기')} onPress={()=>editQuery('')} style={s.button}><JournalIcon name="close" size={18}/></Pressable>):<Pressable accessibilityRole="button" accessibilityLabel={t("장소 찾기")} onPress={() => void search(query, true)} style={s.searchAction}><Text style={s.confirmText}>{t("장소 찾기")}</Text></Pressable>}
    </View>
  );
  const suggestions=<>
    {!!busy && <Text accessibilityLiveRegion="polite" style={s.description}>{busy}</Text>}
    {!!message && <Text accessibilityRole="alert" style={s.message}>{message}</Text>}
    {searched && !results.length && <Text accessibilityRole="alert" style={s.description}>{t('검색 결과가 없어요. 다른 장소명이나 주소로 검색해 주세요.')}</Text>}
    {results.map(place => <Pressable key={place.id} accessibilityRole="button" accessibilityLabel={[...new Set([place.name,place.address].filter(Boolean))].join(' ')} accessibilityState={{selected: selectedId === place.id}} onPress={() => selectHint(place)} style={[s.result, selectedId === place.id && s.activeTab]}>
      <Text style={s.resultName}>{place.name}</Text>{!!place.address && place.address !== place.name && <Text style={s.description}>{place.address}</Text>}
    </Pressable>)}
    {searchScope!=='regions' && results.length > 0 && <Text style={s.description}>{t(results.some(r=>r.provider==='kakao')&&results.some(r=>r.provider==='photon')?'검색 제공: Kakao · © OpenStreetMap · 지도 이동에만 사용':results.some(r=>r.provider==='kakao')?'검색 제공: Kakao · 지도 이동에만 사용':'검색 제공: © OpenStreetMap')}</Text>}
  </>;
  if(searchScope)return <View style={s.floatingSearch}>
    {searchBar}
    {(!!busy||!!message||searched)&&<ScrollView keyboardShouldPersistTaps="handled" style={s.dropdown} contentContainerStyle={{padding:10,gap:4}}>{suggestions}</ScrollView>}
  </View>;
  return <TravelSheet title={t('위치 선택')} onClose={close} maxWidth={680}>
    <View testID="location-picker" style={{flex:1,minHeight:0}}>
      <KeyboardAvoidingView style={s.main} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView ref={scroll} style={s.main} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {searchBar}
          {suggestions}
          <Text style={s.description}>{t("장소나 주소를 검색해 위치를 선택하세요. 지도는 선택한 위치에 고정되며 확대·축소만 할 수 있어요.")}</Text>
          <View onLayout={event => {mapY.current = event.nativeEvent.layout.y;}} style={s.map}>
            <TravelMap focus={focus} records={[]} fullScreen lockedCenter/>
          </View>
          {center && <View accessibilityLabel={t("선택한 위치")} style={s.result}>
            <Text style={s.text}>{t("선택한 위치 ·")} {defaultTitle || t('주소를 확인하고 있어요.')}</Text>
            {!!shownAddress && <Text style={s.description}>{shownAddress}</Text>}
          </View>}
          <TextInput accessibilityLabel={t('상세 위치 (선택)')} placeholder={t('상세 위치 (선택, 예: 경복궁, 광화문)')} placeholderTextColor={c.muted} value={detailLocation} onChangeText={setDetailLocation} maxLength={100} style={s.input}/>
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel={t("이 위치로 선택")} accessibilityState={{disabled: !canConfirm}} disabled={!canConfirm} onPress={confirm} style={[s.confirm, !canConfirm && {opacity: 0.5}]}><Text style={s.confirmText}>{t("이 위치로 선택")}</Text></Pressable>
      </KeyboardAvoidingView>
    </View>
  </TravelSheet>;
}

const makeStyles=(c: ThemeColors)=>StyleSheet.create({
  floatingSearch:{position:'absolute',zIndex:3,top:10,left:10,right:68,maxWidth:460,backgroundColor:c.surface,borderColor:c.line,borderWidth:1,borderRadius:16,overflow:'hidden'},
  mapSearch:{flexDirection:'row',alignItems:'center',paddingLeft:12},
  mapInput:{flex:1,minWidth:0,minHeight:48,paddingHorizontal:8,color:c.ink,fontSize:16},
  dropdown:{maxHeight:220,borderTopWidth:1,borderColor:c.line},
  main: {flex: 1, minHeight: 0},
  text: {fontSize: 16, color: c.ink, flexShrink: 1},
  description: {fontSize: 14, color: c.muted},
  message: {fontSize: 14, color: c.error},
  tabs: {flexDirection: 'row', borderBottomWidth: 1, borderColor: c.line},
  tab: {flex: 1, minHeight: 48, padding: 12, alignItems: 'center', justifyContent: 'center'},
  activeTab: {backgroundColor: c.warm, borderColor: c.focus, borderBottomWidth: 2},
  content: {flexGrow: 1, padding: 12, gap: 12},
  search: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8},
  input: {flexGrow: 1, flexShrink: 1, minWidth: 160, minHeight: 48, padding: 12, borderWidth: 1, borderColor: c.line, borderRadius: 12, color: c.ink, fontSize: 16},
  button: {minHeight: 48, padding: 12, justifyContent: 'center', alignItems: 'center'},
  map: {height: 280, minHeight: 220, overflow: 'hidden', borderRadius: 16},
  resultName: {fontSize:16, fontWeight:"600", color:c.ink},
  searchAction: {minHeight:48, borderRadius:12, paddingHorizontal:16, backgroundColor:c.coral, justifyContent:"center"},
  result: {minHeight: 48, paddingVertical: 8, paddingHorizontal: 12, justifyContent:"center", gap: 4, borderBottomWidth: 1, borderColor: c.line},
  confirm: {minHeight: 48, marginHorizontal: 12, marginVertical: 8, padding: 12, backgroundColor: c.coral, borderRadius: 12, alignItems: 'center', justifyContent: 'center'},
  confirmText: {fontSize: 16, fontWeight: '700', color: c.onPrimary},
});
