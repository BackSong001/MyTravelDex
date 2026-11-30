import * as gl from 'maplibre-gl';
import type {TileCamera,TileSurfaceProps} from './TileSurface.types';

const country:TileCamera={center:[127.7,36],zoom:7};
gl.setWorkerUrl('/vendor/maplibre/maplibre-gl-worker.mjs');

type Atlas={map:gl.Map;worldReceived:boolean};
let parked:Atlas|null=null,primaryMaps=0;

export function atlasStyle(style:gl.StyleSpecification,labels:boolean|undefined){
 return {...style,layers:style.layers.map(layer=>layer.type==='symbol'?{...layer,layout:{...layer.layout,visibility:labels===false?'none' as const:'visible' as const}}:layer)};
}

function create(host:HTMLElement|null,style:gl.StyleSpecification,camera:TileCamera):Atlas{
 const container=document.createElement('div');
 container.style.cssText='position:absolute;inset:0;pointer-events:none';
 host?.append(container);
 try{
  const map=new gl.Map({container,style,...camera,maxZoom:18,renderWorldCopies:false,interactive:false,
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
 for(const layer of props.style.layers){
  if(!map.getLayer(layer.id))continue;
  if(layer.type==='symbol')map.setLayoutProperty(layer.id,'visibility','none');
  else if(props.filters?.[layer.id]&&'filter' in layer)map.setFilter(layer.id,layer.filter);
 }
 map.jumpTo(country);
 park(atlas);
}
