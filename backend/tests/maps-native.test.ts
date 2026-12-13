import {location} from './helpers/map-fixtures';
import {expect,test,vi} from 'vitest';
import React from '../../frontend/node_modules/react';
import {renderToStaticMarkup} from '../../frontend/node_modules/react-dom/server';
vi.mock('../../frontend/node_modules/react-native-safe-area-context',async()=>({
 SafeAreaInsetsContext:(await import('../../frontend/node_modules/react')).createContext(null),
}));
vi.mock('../../frontend/node_modules/react-native',async()=>{
 const {createElement}=await import('../../frontend/node_modules/react');
 class MockValue{constructor(public value:number){} setValue(v:number){this.value=v;} stopAnimation(){} interpolate(){return this;}}
 return {
  Platform:{OS:'android',select:(o:any)=>o.android??o.default},
  Animated:{Value:MockValue,View:'div',timing:()=>({start:()=>{},stop:()=>{}})},
  Easing:{out:(f:any)=>f,cubic:(x:number)=>x},
  PanResponder:{create:()=>({panHandlers:{}})},
  useWindowDimensions:()=>({width:390,height:844,fontScale:2}),
  Modal:(p:any)=>p.visible?createElement('aside',null,p.children):null,
  View:'section',Text:'span',Image:(p:any)=>createElement('img',{src:p.source?.uri}),
  ActivityIndicator:'span',KeyboardAvoidingView:'div',Share:{share:async()=>{}},TextInput:'input',TurboModuleRegistry:{get:()=>null},
  Pressable:(p:any)=>createElement('button',{'aria-label':p.accessibilityLabel},p.children),
  ScrollView:'div',
  StyleSheet:{create:(s:any)=>s,absoluteFill:{position:'absolute',inset:0},absoluteFillObject:{position:'absolute',inset:0}},
 };
});
vi.mock('../../frontend/node_modules/react-native-svg',()=>({default:'svg',Circle:'circle',G:'g',Path:'path',Line:'line',Text:'text',TSpan:'tspan',Defs:'defs',Mask:'mask',Rect:'rect',Image:'image'}));
vi.mock('../../frontend/src/Feedback',async()=>({useReducedMotion:()=>true,default:(await import('../../frontend/node_modules/react-native')).Pressable}));
vi.mock('../../frontend/src/uiAssets',()=>({uiAssets:{oceanDepth:{uri:'fixture://ocean-depth'},defaultAvatar:{uri:'fixture://default-bear'}}}));
vi.mock('../../frontend/src/TileSurface',()=>({default:({filters,annotations}:any)=>React.createElement('div',{
 'data-native-tile':true,
 'data-selected':filters?.['selected-line']?.[2],
 'data-visited':filters?.['visited-province']?.slice(2).join(','),
 'data-gl-annotations':annotations?.length??0,
},annotations?.map((a:any)=>React.createElement('span',{key:a.id,'data-testid':a.testID,'data-kind':a.kind},a.kind==='label'?a.text:a.id)))}));
vi.mock('../../frontend/src/Journal',()=>({DestinationIcon:()=>React.createElement('svg'),JournalIcon:()=>React.createElement('svg'),MapDrawButton:()=>React.createElement('button',null,'어디로 가봥')}));
vi.mock('../../frontend/src/recordShareUrl',()=>({recordShareUrl:(id:string)=>'https://example.test/'+id}));
import TravelMap from '../../frontend/src/TravelMap';
const record=(id:string,latitude:number,longitude:number)=>({id,owner_id:id,status:'complete',locations:{source:'exif',...location(latitude,longitude)}});
test('Native composer background mounts tile surface and native photo pins without legacy SVG cover',()=>{
 const html=renderToStaticMarkup(React.createElement(TravelMap,{fullScreen:true,records:[record('me',37.5665,126.978)]}));
 expect(html).not.toContain('testID="map-overview-cover"');
 expect(html).toContain('지도 홈');expect(html).toContain('map-photo-me');
 expect(html.match(/data-native-tile=/g)).toHaveLength(1);
 expect(html).not.toMatch(/svg-ocean|ocean-texture|map-region-options|파스텔 방문|지도 확대|NaN|Infinity/);
});
test('TC-SVG-MAP-001 Native correction keeps finite real pins but excludes unconfirmed Google positions',()=>{
 const pin={...record('selection',35.815,127.153),status:undefined},old={...pin,id:'google',locations:{...pin.locations,source:'google'}};
 const html=renderToStaticMarkup(React.createElement(TravelMap,{records:[pin,old],onCoordinate:()=>{}}));
 expect(html.match(/<circle /g)).toHaveLength(1);expect(html).toContain('map-location-selection');expect(html).not.toMatch(/map-location-google|NaN|Infinity/);
});


test('TC-MAP-SIMPLE-001 Native initial frame skips legacy SVG outline while mounting one OSM tile surface',()=>{
 const mine=record('me',37.5665,126.978);
 const html=renderToStaticMarkup(React.createElement(TravelMap,{homeMap:true,fullScreen:true,records:[mine],ownRecords:[mine]}));
 expect(html).not.toContain('data-visited=');
 expect(html).not.toContain('testID="map-label-');expect(html).not.toContain('testID="svg-ocean"');expect(html).not.toContain('testID="map-overview-cover"');expect(html.match(/data-native-tile=/g)).toHaveLength(1);
 expect(html).toContain('지도 지역 및 사진 목록');expect(html).toContain('지도 홈');expect(html).not.toContain('map-region-options');expect(html).not.toContain('회색 미방문');
});


test('TC-MAP-HOME-003 Native home sends selected province filter and renders native region label',()=>{
 const navigation={current:{province:'11',selected:null,camera:null,detail:false,regionOffset:0,recordOffset:0}};
 const html=renderToStaticMarkup(React.createElement(TravelMap,{homeMap:true,fullScreen:true,records:[],navigation}));
 expect(html).toContain('data-selected="11"');
 expect(html.match(/data-testid="map-label-/g)).toHaveLength(1);expect(html).toContain('서울특별시');
 const nonhome=renderToStaticMarkup(React.createElement(TravelMap,{homeMap:false,fullScreen:true,records:[],navigation}));expect(nonhome).toContain('data-selected="11"');
});

test('TC-MAP-SIMPLE-001 Native map uses texture view, 60fps pacing, and fires onReady once after style load',async()=>{
 const {default:Module}=await import('node:module');
 const load=(Module as any)._load;let nativeProps:any;
 const spy=vi.spyOn(Module as any,'_load').mockImplementation(function(request:any,...args:any[]){
  if(request==='@maplibre/maplibre-react-native')return {TransformRequestManager:{addHeader:vi.fn()},Map:(props:any)=>{nativeProps=props;return null;},Camera:()=>null,Layer:()=>null,ViewAnnotation:()=>null};
  return load.call(Module,request,...args);
 });
 try{
  const {default:TileSurface}=await vi.importActual<typeof import('../../frontend/src/TileSurface')>('../../frontend/src/TileSurface');
  const failure=vi.fn(),ready=vi.fn();
  renderToStaticMarkup(React.createElement(TileSurface,{style:{version:8,sources:{},layers:[]},camera:{center:[126.978,37.5665],zoom:11},onFailure:failure,onReady:ready}));
  expect(nativeProps.androidView).toBe('texture');
  expect(nativeProps.preferredFramesPerSecond).toBe(60);
  expect(typeof nativeProps.mapStyle).toBe('string');expect(JSON.parse(nativeProps.mapStyle)).toEqual({version:8,sources:{},layers:[]});
  nativeProps.onDidFailLoadingMap();expect(failure).toHaveBeenCalledOnce();
  nativeProps.onDidFinishRenderingFrame();expect(ready).not.toHaveBeenCalled();
  nativeProps.onDidFinishLoadingStyle();expect(ready).not.toHaveBeenCalled();
  nativeProps.onDidFinishRenderingFrame();expect(ready).toHaveBeenCalledOnce();
  nativeProps.onDidFinishRenderingMapFully();expect(ready).toHaveBeenCalledOnce();
 }finally{spy.mockRestore();}
});

test('TC-MAP-SIMPLE-001 Native map keeps province-overview/domestic-land paint static and filters selected-fill without black flash',async()=>{
 const {osmMapStyle,osmFilters}=await import('../../frontend/src/osmMapStyle');
 const style=osmMapStyle(false);
 const selFill=style.layers.find(l=>l.id==='selected-fill');
 const selDetailFill=style.layers.find(l=>l.id==='selected-detail-fill');
 expect(selFill).toMatchObject({type:'fill',paint:{'fill-color':'#D1DBEA'}});
 expect(selDetailFill).toMatchObject({type:'fill',paint:{'fill-color':'#D1DBEA'}});
 const {default:Module}=await import('node:module');
 const load=(Module as any)._load;
 const layerCalls:any[]=[];
 const spy=vi.spyOn(Module as any,'_load').mockImplementation(function(request:any,...args:any[]){
  if(request==='@maplibre/maplibre-react-native')return {TransformRequestManager:{addHeader:vi.fn()},Map:(props:any)=>React.createElement('div',null,props.children),Camera:()=>null,Layer:(props:any)=>{layerCalls.push(props);return null;},ViewAnnotation:()=>null};
  return load.call(Module,request,...args);
 });
 try{
  const {default:TileSurface}=await vi.importActual<typeof import('../../frontend/src/TileSurface')>('../../frontend/src/TileSurface');
  renderToStaticMarkup(React.createElement(TileSurface,{style,filters:osmFilters('47'),camera:{center:[128.7,36.3],zoom:8},onFailure:()=>{}}));
  expect(layerCalls.some(l=>l.id==='province-overview'||l.id==='domestic-land')).toBe(false);
  expect(layerCalls.some(l=>l.id==='selected-fill'&&JSON.stringify(l.filter)===JSON.stringify(['==','code','47']))).toBe(true);
  expect(layerCalls.some(l=>l.id==='selected-detail-fill'&&JSON.stringify(l.filter)===JSON.stringify(['==','code','47']))).toBe(true);
 }finally{spy.mockRestore();}
});

test('SocialPhoto immediately renders initialUri thumbnail while fetching original variant',async()=>{
 (globalThis as any).__DEV__=false;
 const {SocialPhoto}=await import('../../frontend/src/SocialUI');
 const api:any={url:'http://fixture',viewerId:'u1',peekPhotoUrl:()=>undefined,photoUrl:()=>new Promise(()=>{}),invalidatePhotoUrl:()=>{}};
 const html=renderToStaticMarkup(React.createElement(SocialPhoto,{api,id:'p1',variant:'original',initialUri:'https://cdn.example/thumb.jpg',label:'테스트 사진',style:{}}));
 expect(html).toContain('https://cdn.example/thumb.jpg');
});
