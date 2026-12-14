import * as gl from 'maplibre-gl';
import {alwaysVisibleSymbols} from './osmMapStyle';
import type {TileCamera,TileSurfaceProps} from './TileSurface.types';
import version from './data/maps/osm-version.json';
import {boundaryTileRoot} from './boundaryTileRoot';

const country:TileCamera={center:[127.7,36],zoom:7};
gl.setWorkerUrl('/vendor/maplibre/maplibre-gl-worker.mjs');

// 대한민국 전역 z=8 경계 및 주요 광역시 z=9 벡터 타일. 지도 준비 후 유휴 시점에 HTTP 캐시 예열로 모바일 줌인 타일 팝인을 제거한다.
const NATIONAL_PREFETCH_TILES:readonly [number,number,number][]=[
 [8,217,99],[8,217,100],[8,217,101],
 [8,218,98],[8,218,99],[8,218,100],[8,218,101],
 [8,219,98],[8,219,99],[8,219,100],[8,219,101],
 [8,220,99],[8,220,100],[8,221,99],
 // 주요 광역시 z=9 (서울·인천·대전·광주·대구·부산)
 [9,436,197],[9,436,198],[9,437,197],[9,437,198],
 [9,437,200],[9,436,202],[9,438,201],[9,439,202],
];
let nationalPrefetchPromise:Promise<void>|null=null;
export function prefetchNationalTiles():Promise<void>{
 if(nationalPrefetchPromise)return nationalPrefetchPromise;
 if(typeof window==='undefined'||typeof fetch!=='function'||!/^https?:$/.test(window.location.protocol))return Promise.resolve();
 const root=boundaryTileRoot()+version+'/';
 nationalPrefetchPromise=Promise.allSettled(
  NATIONAL_PREFETCH_TILES.map(([z,x,y])=>fetch(`${root}${z}/${x}/${y}.pbf`,{priority:'low'} as RequestInit).then(r=>r.arrayBuffer()).catch(()=>undefined))
 ).then(()=>{});
 return nationalPrefetchPromise;
}

type Atlas={map:gl.Map;worldReceived:boolean};
let parked:Atlas|null=null,primaryMaps=0;

export function atlasStyle(style:gl.StyleSpecification,labels:boolean|undefined){
 return {...style,layers:style.layers.map(layer=>layer.type==='symbol'&&!alwaysVisibleSymbols.has(layer.id)?{...layer,layout:{...layer.layout,visibility:labels===false?'none' as const:'visible' as const}}:layer)};
}

function create(host:HTMLElement|null,style:gl.StyleSpecification,camera:TileCamera):Atlas{
 const container=document.createElement('div');
 container.style.cssText='position:absolute;inset:0;pointer-events:none';
 host?.append(container);
 try{
  const map=new gl.Map({container,style,...camera,maxZoom:18,renderWorldCopies:false,interactive:false,fadeDuration:0,maxTileCacheSize:120,
   trackResize:false,attributionControl:false,cancelPendingTileRequestsWhileZooming:false,pixelRatio:Math.min(window.devicePixelRatio||1,2)});
  const atlas={map,worldReceived:false};
  map.on('sourcedata',event=>{if(event.sourceId==='world'&&event.sourceDataType==='content')atlas.worldReceived=true;});
  return atlas;
 }catch(error){container.remove();throw error;}
}

function takeParked(){
 const atlas=parked;
 if(atlas){
  parked=null;
  document.removeEventListener('visibilitychange',onVisibility);
  window.removeEventListener('pagehide',discardParked);
  atlas.map.off('webglcontextlost',discardParked);
  atlas.map.off('error',discardParked);
 }
 return atlas;
}
function discardParked(){takeParked()?.map.remove();}
function onVisibility(){if(document.hidden)discardParked();}

function park(atlas:Atlas){
 parked=atlas;
 document.addEventListener('visibilitychange',onVisibility);
 window.addEventListener('pagehide',discardParked);
 atlas.map.on('webglcontextlost',discardParked);
 atlas.map.on('error',discardParked);
}

export function preparePublicAtlas(style:()=>gl.StyleSpecification){
 if(parked||primaryMaps||document.hidden)return;
 try{park(create(null,atlasStyle(style(),false),country));}
 catch{/* 실제 지도 진입에서 화면의 재시도 정책으로 다시 생성한다. */}
}

export function attachAtlas(host:HTMLElement,props:TileSurfaceProps){
 const previous=props.primary?takeParked():null;
 const atlas=previous??create(host,atlasStyle(props.style,props.labelsVisible),props.camera);
 if(previous){
  const container=atlas.map.getContainer();
  try{
   container.style.visibility='hidden';
   host.append(container);
   atlas.map.resize();
   atlas.map.jumpTo(props.camera);
  }catch(error){container.remove();atlas.map.remove();throw error;}
 }
 if(props.primary)primaryMaps++;
 return atlas;
}

export function detachAtlas(atlas:Atlas,props:TileSurfaceProps,healthy:boolean){
 const map=atlas.map,container=map.getContainer();
 container.remove();
 if(props.primary)primaryMaps--;
 if(!props.primary||!healthy||parked||primaryMaps||document.hidden){map.remove();return;}
 // 보관하는 캔버스에는 공개 지형만 남긴다. 핀과 시트는 각 화면의 React 수명을 따른다.
 container.style.visibility='hidden';
 map.getCanvas().style.transform='';
 if(map.getSource('world'))map.removeFeatureState({source:'world'});
 if(map.getSource('regions'))map.removeFeatureState({source:'regions',sourceLayer:'province'});
 for(const layer of props.style.layers){
  if(!map.getLayer(layer.id))continue;
  if(layer.type==='symbol'&&!alwaysVisibleSymbols.has(layer.id))map.setLayoutProperty(layer.id,'visibility','none');
  else if(!layer.id.startsWith('selected-')&&props.filters?.[layer.id]&&'filter' in layer)map.setFilter(layer.id,layer.filter);
 }
 map.jumpTo(country);
 park(atlas);
}
