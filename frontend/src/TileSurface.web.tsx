import React,{useEffect,useLayoutEffect,useRef} from 'react';
import type * as gl from 'maplibre-gl';
import {scheduleMapRetry} from './mapRetry';
import type {TileCamera,TileSurfaceProps} from './TileSurface.types';

export default function TileSurface(props:TileSurfaceProps){
 const host=useRef<HTMLDivElement>(null),map=useRef<gl.Map|null>(null),live=useRef(props);live.current=props;
 const activeStyle=useRef(props.style),painted=useRef<TileCamera|null>(null);
 useEffect(()=>{
  let active=true,failed=false,announced=false;
  let dispose:(()=>void)|undefined;
  const fail=()=>{if(active){active=false;failed=true;live.current.onFailure();}};
  const startup=setTimeout(fail,30000);
  void import('./webAtlas').then(({attachAtlas,detachAtlas})=>{
   if(!active)return;
   const owner=live.current;
   const atlas=attachAtlas(host.current!,owner),instance=atlas.map;
   dispose=()=>detachAtlas(atlas,owner,false);
   map.current=instance;
   const decorate=()=>{
    for(const l of live.current.style.layers)if(l.type==='symbol'&&instance.getLayer(l.id))instance.setLayoutProperty(l.id,'visibility',live.current.labelsVisible===false?'none':'visible');
    for(const [id,f] of Object.entries(live.current.filters??{}))if(instance.getLayer(id))instance.setFilter(id,f);
   };
   type TileId={x:number;y:number;z:number};
   const missing=new Map<string,Map<string,TileId>>();
   let cancelRetry:(()=>void)|undefined,attempt=0;
   const subscriptions=[
    instance.on('render',()=>{
     painted.current={center:instance.getCenter().toArray(),zoom:instance.getZoom()};
     const canvas=instance.getCanvas();
     if(canvas.style.transform)canvas.style.transform='';
     if(active&&!announced&&atlas.worldReceived&&instance.isSourceLoaded('world')&&instance.getLayer('world-land')&&instance.getLayer('province-overview')){
      announced=true;
      clearTimeout(startup);
      instance.getContainer().style.visibility='';
      live.current.onReady?.();
     }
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
    cancelRetry?.();observer.disconnect();
    subscriptions.forEach(subscription=>subscription.unsubscribe());
    map.current=null;painted.current=null;
    detachAtlas(atlas,owner,announced&&!failed);
   };
  }).catch(fail);
  return()=>{active=false;clearTimeout(startup);dispose?.();};
 },[props.primary]);
 useEffect(()=>{
  const instance=map.current;
  if(!instance||activeStyle.current===props.style)return;
  activeStyle.current=props.style;painted.current=null;
  void import('./webAtlas').then(({atlasStyle})=>{
   if(map.current===instance&&activeStyle.current===props.style)instance.setStyle(atlasStyle(props.style,live.current.labelsVisible));
  });
 },[props.style]);
 useEffect(()=>{const instance=map.current;if(instance)for(const l of props.style.layers)if(l.type==='symbol'&&instance.getLayer(l.id))instance.setLayoutProperty(l.id,'visibility',props.labelsVisible===false?'none':'visible');},[props.labelsVisible]);
 useEffect(()=>{const m=map.current;for(const [id,f] of Object.entries(props.filters??{}))if(m?.getLayer(id))m.setFilter(id,f);},[props.filters]);
 useLayoutEffect(()=>{
  const instance=map.current;if(!instance)return;
  const {center,zoom}=props.camera,current=instance.getCenter();
  if(instance.getZoom()===zoom&&Math.abs(current.lng-center[0])<1e-10&&Math.abs(current.lat-center[1])<1e-10)return;
  instance.jumpTo({...props.camera,bearing:0,pitch:0});
  const last=painted.current;
  if(!last)return;
  // 다음 GL 프레임까지 직전 화면을 현재 핀과 같은 평면 Mercator 좌표로 이동한다.
  const before=instance.project(last.center),after=instance.project(center);
  instance.getCanvas().style.transform=`translate(${before.x-after.x}px, ${before.y-after.y}px) scale(${2**(zoom-last.zoom)})`;
 },[props.camera]);
 return <div ref={host} data-testid="tile-surface" aria-hidden style={{position:'absolute',inset:0,pointerEvents:'none'}}/>;
}
