import React,{useEffect,useLayoutEffect,useRef} from 'react';
import {alwaysVisibleSymbols} from './osmMapStyle';
import type * as gl from 'maplibre-gl';
import {scheduleMapRetry} from './mapRetry';
import type {TileCamera,TileSurfaceProps} from './TileSurface.types';

const SELECTED_LAYERS=new Set(['selected-fill','selected-line','selected-detail-fill','selected-detail-line']);
function selectedProvince(filters?:TileSurfaceProps['filters']){
 const expr=filters?.['selected-fill'];
 return Array.isArray(expr)&&expr[0]==='=='&&expr[1]==='code'&&typeof expr[2]==='string'?expr[2]:'';
}

export default React.memo(function TileSurface(props:TileSurfaceProps){
 const host=useRef<HTMLDivElement>(null),map=useRef<gl.Map|null>(null),live=useRef(props);live.current=props;
 const activeStyle=useRef(props.style);
 const painted=useRef<TileCamera|null>(null),covered=useRef(false),worldReady=useRef(false);
 const selectedId=useRef('');
 const appliedFilters=useRef<Record<string,string>>({});
 const coverage=(next:boolean)=>{
  if(next===covered.current)return;
  covered.current=next;live.current.onWorldCoverage?.(next);
 };
 const syncSelection=(instance:gl.Map,next:string,force=false)=>{
  const prev=selectedId.current;
  if(!force&&prev===next)return;
  selectedId.current=next;
  const setState=(id:string,selected:boolean)=>{
   if(!id)return;
   if(instance.getSource('world'))instance.setFeatureState({source:'world',id},{selected});
   if(instance.getSource('regions'))instance.setFeatureState({source:'regions',sourceLayer:'province',id},{selected});
  };
  if(prev&&prev!==next)setState(prev,false);
  if(next)setState(next,true);
  if(instance.getLayer('world-land'))instance.redraw();
 };
 useEffect(()=>{
  let active=true,failed=false,announced=false;
  let dispose:(()=>void)|undefined;
  const fail=()=>{
   if(!active)return;
   active=false;failed=true;worldReady.current=false;coverage(false);
   if(live.current.motionCamera)live.current.motionCamera.current=null;
   live.current.onFailure();
  };
  const startup=setTimeout(fail,30000);
  void import('./webAtlas').then(({attachAtlas,detachAtlas,prefetchNationalTiles})=>{
   if(!active)return;
   const owner=live.current;
   const atlas=attachAtlas(host.current!,owner),instance=atlas.map;
   dispose=()=>detachAtlas(atlas,owner,false);
   map.current=instance;
   selectedId.current='';
   // 같은 rAF 틱 안에서 WebGL 동기 렌더와 오버레이 DOM 갱신을 완료해 React flushSync 스톨을 제거한다.
   const move=(camera:TileCamera,paint:()=>void)=>{
    instance.jumpTo({...camera,bearing:0,pitch:0});
    const canvas=instance.getCanvas();
    if(canvas.style.transform)canvas.style.transform='';
    if(instance.getLayer('world-land'))instance.redraw();
    painted.current={center:instance.getCenter().toArray(),zoom:instance.getZoom()};
    paint();
   };
   if(owner.motionCamera)owner.motionCamera.current=move;
   const decorate=()=>{
    appliedFilters.current={};
    for(const l of live.current.style.layers)if(l.type==='symbol'&&!alwaysVisibleSymbols.has(l.id)&&instance.getLayer(l.id))instance.setLayoutProperty(l.id,'visibility',live.current.labelsVisible===false?'none':'visible');
    for(const [id,f] of Object.entries(live.current.filters??{}))if(!SELECTED_LAYERS.has(id)&&instance.getLayer(id)){instance.setFilter(id,f);appliedFilters.current[id]=JSON.stringify(f);}
    syncSelection(instance,selectedProvince(live.current.filters),true);
   };
   type TileId={x:number;y:number;z:number};
   const missing=new Map<string,Map<string,TileId>>();
   let cancelRetry:(()=>void)|undefined,attempt=0;
   const subscriptions=[
    instance.on('render',()=>{
     painted.current={center:instance.getCenter().toArray(),zoom:instance.getZoom()};
     const canvas=instance.getCanvas();
     if(canvas.style.transform)canvas.style.transform='';
     const complete=atlas.worldReceived&&!!instance.getSource('world')&&instance.isSourceLoaded('world')&&!missing.has('world');
     if(active&&!announced&&complete&&instance.getLayer('world-land')&&instance.getLayer('province-overview')){
      announced=true;
      worldReady.current=true;
      clearTimeout(startup);
      instance.getContainer().style.visibility='';
      live.current.onReady?.();
      prefetchNationalTiles();
     }
     // 초기 world GeoJSON 로드 완료 후에는 확대 중 일시적 워커 타일 분할 때문에 배경 SVG를 깜빡이며 노출하지 않는다.
     if(active)coverage(worldReady.current?!!instance.getSource('world'):complete);
    }),
    instance.on('style.load',decorate),
    instance.on('idle',()=>{if(active&&!cancelRetry)attempt=0;}),
    instance.on('error',event=>{
     if(!active)return;
     const {sourceId,tile}=event as typeof event & {sourceId?:string;tile?:{tileID:{canonical:TileId}}};
     if(!sourceId||!instance.getSource(sourceId))return;
     if(!tile){fail();return;}
     const {x,y,z}=tile.tileID.canonical;
     const tiles=missing.get(sourceId)??new Map<string,TileId>();
     tiles.set(z+'/'+x+'/'+y,{z,x,y});missing.set(sourceId,tiles);
     if(!cancelRetry)cancelRetry=scheduleMapRetry(attempt++,()=>{
      cancelRetry=undefined;
      if(!active)return;
      for(const [source,ids] of missing)if(instance.getSource(source))instance.refreshTiles(source,[...ids.values()]);
      missing.clear();instance.triggerRepaint();
     });
    }),
    instance.on('webglcontextlost',fail),
   ];
   if(instance.getLayer('province-overview'))decorate();
   const observer=new ResizeObserver(()=>{
    const {clientWidth,clientHeight}=host.current!,canvas=instance.getCanvas();
    const density=Math.min(window.devicePixelRatio||1,2);
    if(instance.getPixelRatio()!==density)instance.setPixelRatio(density);
    else if(canvas.clientWidth!==clientWidth||canvas.clientHeight!==clientHeight)instance.resize();
   });
   observer.observe(host.current!);
   instance.triggerRepaint();
   dispose=()=>{
    if(owner.motionCamera?.current===move)owner.motionCamera.current=null;
    cancelRetry?.();observer.disconnect();
    subscriptions.forEach(subscription=>subscription.unsubscribe());
    map.current=null;painted.current=null;worldReady.current=false;selectedId.current='';appliedFilters.current={};coverage(false);
    detachAtlas(atlas,owner,announced&&!failed);
   };
  }).catch(fail);
  return()=>{active=false;clearTimeout(startup);dispose?.();};
 },[props.primary]);
 useEffect(()=>{
  const instance=map.current;
  if(!instance||activeStyle.current===props.style)return;
  activeStyle.current=props.style;painted.current=null;worldReady.current=false;selectedId.current='';coverage(false);
  void import('./webAtlas').then(({atlasStyle})=>{
   if(map.current===instance&&activeStyle.current===props.style)instance.setStyle(atlasStyle(props.style,live.current.labelsVisible));
  });
 },[props.style]);
 useEffect(()=>{const instance=map.current;if(instance)for(const l of props.style.layers)if(l.type==='symbol'&&!alwaysVisibleSymbols.has(l.id)&&instance.getLayer(l.id))instance.setLayoutProperty(l.id,'visibility',props.labelsVisible===false?'none':'visible');},[props.labelsVisible]);
 useLayoutEffect(()=>{
  const m=map.current;if(!m)return;
  for(const [id,f] of Object.entries(props.filters??{})){
   if(SELECTED_LAYERS.has(id)||!m.getLayer(id))continue;
   const key=JSON.stringify(f);
   if(appliedFilters.current[id]===key)continue;
   m.setFilter(id,f);
   appliedFilters.current[id]=key;
  }
  syncSelection(m,selectedProvince(props.filters));
 },[props.filters]);
 useLayoutEffect(()=>{
  const instance=map.current;if(!instance)return;
  const {center,zoom}=props.camera,current=instance.getCenter();
  const last=painted.current;
  const matchesPainted=!!last&&Math.abs(last.zoom-zoom)<1e-6&&Math.abs(last.center[0]-center[0])<1e-7&&Math.abs(last.center[1]-center[1])<1e-7;
  const matchesCurrent=Math.abs(instance.getZoom()-zoom)<1e-6&&Math.abs(current.lng-center[0])<1e-7&&Math.abs(current.lat-center[1])<1e-7;
  if(matchesPainted||matchesCurrent)return;
  instance.jumpTo({...props.camera,bearing:0,pitch:0});
  const canvas=instance.getCanvas();
  if(canvas.style.transform)canvas.style.transform='';
  if(instance.getLayer('world-land'))instance.redraw();
  painted.current={center:instance.getCenter().toArray(),zoom:instance.getZoom()};
 },[props.camera]);
 return <div ref={host} data-testid="tile-surface" aria-hidden style={{position:'absolute',inset:0,pointerEvents:'none'}}/>;
});
