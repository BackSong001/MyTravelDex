import type {FilterSpecification, LayerSpecification, StyleSpecification} from 'maplibre-gl';
import type {FeatureCollection} from 'geojson';
import {worldLand,osmProvinces} from './osmAtlas';
import version from './data/maps/osm-version.json';
import neighborhoodVersion from './data/maps/osm-neighborhood-version.json';
import {boundaryTileRoot} from './boundaryTileRoot';

const paper = '#F2EFE7';
const sea = '#AED9EC';
const border = '#A3AEAE';
const detailZoom = 8;
export const neighborhoodZoom = 10;
export const streetZoom = 12;
const inlandWater = '#B7D9E8';
// 광역 화면에서 이어서 보여줄 본류의 OSM 표기명.
const mainRivers = ['한강', '북한강', '남한강', '낙동강', '금강', '영산강', '섬진강', '남강'];
const atlas = {
  type: 'FeatureCollection',
  features: [...worldLand, ...osmProvinces],
} as FeatureCollection;

export function osmFilters(selection: string | null): Record<string, FilterSpecification> {
  const filter: FilterSpecification = ['==', 'code', selection ?? ''];
  return {'selected-fill': filter, 'selected-line': filter, 'selected-detail-fill': filter, 'selected-detail-line': filter};
}

export function osmMapStyle(transparentOcean=false): StyleSpecification {
  const high = {source: 'regions', minzoom: detailZoom};
  const low = {source: 'world', maxzoom: detailZoom};
  const detailLineFade = ['interpolate', ['linear'], ['zoom'], detailZoom + 0.2, 0, detailZoom + 1, 1] as const;
  const off: FilterSpecification = ['==', 'code', ''];
  const provinceOnly: FilterSpecification = ['==', 'level', 'province'];
  const stroke = (color: string, width: number) => ({
    type: 'line' as const, layout: {'line-join': 'round' as const, 'line-cap': 'round' as const},
    paint: {'line-color': color, 'line-width': width},
  });
  const riverLine = (id: string, minzoom: number, membership: 'in' | '!in', width: number): LayerSpecification => ({
    id, ...high, minzoom, 'source-layer':'detail', ...stroke(inlandWater,width),
    filter:['all',['==','kind','river'],['!=','name',''],[membership,'name',...mainRivers]],
    paint:{
      'line-color':inlandWater,
      'line-width':['interpolate',['linear'],['zoom'],minzoom,width,17,width*2.5],
      'line-opacity':['interpolate',['linear'],['zoom'],minzoom,0,minzoom+1,1],
    },
  });
  const name = (id: string, layer: string, minzoom: number): Extract<LayerSpecification,{type:'symbol'}> => ({
    id, type: 'symbol', source: 'regions', 'source-layer': layer, minzoom,
    layout: {'text-field': ['get','name'], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate',['linear'],['zoom'],8,12,14,15], 'text-padding': 8,
      ...(id==='station-names'?{'text-anchor':'top' as const,'text-offset':[0,.55] as [number,number]}:{})},
    paint: {'text-color': '#505E66', 'text-halo-color': paper, 'text-halo-width': 1.4},
  });
  const neighborhood = {source:'neighborhood','source-layer':'neighborhood'};
  const road = (id: string, kind: string, minzoom: number, color: string, width: number): LayerSpecification => ({
    id, ...neighborhood, ...stroke(color,width), minzoom, filter:['==','kind',kind],
    paint:{'line-color':color,'line-width':['interpolate',['exponential',1.25],['zoom'],minzoom,width,18,width*6]},
  });
  // 웹(transparentOcean=true)은 feature-state로 0ms GPU 즉시 강조(워커 재버킷팅 0회), 네이티브는 filter 유지.
  const webState = transparentOcean;
  const selectedOpacity = (alpha: number) => ['case', ['boolean', ['feature-state', 'selected'], false], alpha, 0] as any;
  const highlight = webState
    ? {'fill-color':'#3B82F6', 'fill-opacity': selectedOpacity(.18)}
    : {'fill-color':'#3B82F6', 'fill-opacity':.18};
  const foreignLand={type:'fill' as const,source:'world',filter:['all',['==','$type','Polygon'],['!has','level']] as FilterSpecification,paint:{'fill-color':paper}};
  return {
    version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      world: {type:'geojson', data: atlas, tolerance:.25, maxzoom:8, promoteId:'code'},
      regions: {type:'vector', tiles:[boundaryTileRoot()+version+'/{z}/{x}/{y}.pbf'], minzoom:8, maxzoom:11, bounds:[124,33,132,39], promoteId:{province:'code'}},
      neighborhood:{type:'vector',tiles:[boundaryTileRoot()+neighborhoodVersion+'/{z}/{x}/{y}.pbf'],minzoom:neighborhoodZoom,maxzoom:12,bounds:[124,33,132,39]},
    },
    layers: [
      {id:'ocean', type:'background', paint:{'background-color':sea,'background-opacity':transparentOcean?0:1}},
      {id:'world-land',...foreignLand,maxzoom:detailZoom},
      {id:'province-overview', ...low, type:'fill', filter:provinceOnly, paint:{'fill-color':paper,'fill-outline-color':border}},
      {id:'province-tile-backdrop',source:'world',minzoom:detailZoom,type:'fill',filter:provinceOnly,paint:{'fill-color':paper,'fill-outline-color':border}},
      // 종이 위에 파랑 18%를 한 번 합성한 색이다. 뒤의 SVG 선택과 겹쳐도 짙어지지 않는다.
      {id:'selected-fill',source:'world',type:'fill',filter:webState?provinceOnly:off,paint:webState?{'fill-color':'#D1DBEA','fill-opacity':selectedOpacity(1)}:{'fill-color':'#D1DBEA'}},
      {id:'selected-line',source:'world',filter:webState?provinceOnly:off,type:'line',layout:{'line-join':'round','line-cap':'round'},paint:webState?{'line-color':'#2563EB','line-width':2,'line-opacity':selectedOpacity(1)}:{'line-color':'#2563EB','line-width':2}},
      // 수신된 타일만 전국용 해안선을 불투명하게 덮는다. 반투명 바다를 육지 위에 깔지 않아 인접 지역 파란 물듦을 원천 차단한다.
      {id:'tile-sea',...high,'source-layer':'surface',type:'fill',paint:{'fill-color':sea,'fill-antialias':false}},
      {id:'world-detail-land',...foreignLand,minzoom:detailZoom},
      {id:'domestic-land', ...high, type:'fill', 'source-layer':'province', paint:{'fill-color':paper}},
      {id:'parks', ...high, minzoom:10, type:'fill', 'source-layer':'detail', filter:['==','kind','park'], paint:{'fill-color':'#C9DDB6'}},
      riverLine('river',9,'in',2),
      riverLine('tributaries',13,'!in',1.25),
      {id:'water', ...high, minzoom:13, type:'fill', 'source-layer':'detail', filter:['==','kind','water'],
        paint:{'fill-color':inlandWater,'fill-opacity':['interpolate',['linear'],['zoom'],13,0,14,1]}},
      {id:'buildings', ...neighborhood, minzoom:14, type:'fill', filter:['==','kind','building'],
        paint:{'fill-color':'#DBD7D0','fill-outline-color':'#CDC8C0','fill-opacity':['interpolate',['linear'],['zoom'],14,.65,16,1]}},
      road('lanes','lane',15,'#FAF9F5',1.2),
      road('streets','street',streetZoom,'#FFFFFF',1.7),
      road('collectors','collector',11,'#FFFFFF',2),
      road('arterial-edge','arterial',neighborhoodZoom,'#DCCEA9',1.7),
      road('arterials','arterial',neighborhoodZoom,'#FAE8B4',1.2),
      {id:'railways', ...neighborhood, minzoom:13, type:'line', filter:['==','kind','rail'],
        paint:{'line-color':'#ABA9A7','line-width':1.4,'line-dasharray':[3,2]}},
      {id:'province-boundaries', ...high, 'source-layer':'province', type:'line', layout:{'line-join':'round','line-cap':'round'}, paint:{'line-color':border,'line-width':.85}},
      {id:'district-boundaries', ...high, minzoom:8, 'source-layer':'district-line', type:'line', layout:{'line-join':'round','line-cap':'round'}, paint:{'line-color':'#AAB5B4','line-width':.9,'line-opacity':detailLineFade as any}},
      {id:'selected-detail-fill', ...high, 'source-layer':'province', type:'fill', ...(webState?{}:{filter:off}), paint:highlight},
      {id:'selected-detail-line', ...high, 'source-layer':'province', ...(webState?{}:{filter:off}), type:'line', layout:{'line-join':'round','line-cap':'round'}, paint:webState?{'line-color':'#2563EB','line-width':2,'line-opacity':selectedOpacity(1)}:{'line-color':'#2563EB','line-width':2}},
      {...name('major-places','detail',10),filter:['==','kind','place']},
      name('district-names','district-labels',9),
      {...name('river-names','detail',14), filter:['all',['==','kind','river'],['!=','name','']], layout:{
        'symbol-placement':'line','text-field':['get','name'],'text-font':['Noto Sans Regular'],'text-size':11,'symbol-spacing':320}},
      name('mountains','peaks',14),
      {...name('street-names','neighborhood',14),...neighborhood,
        filter:['all',['in','kind','arterial','collector','street'],['has','name']],
        layout:{'symbol-placement':'line','text-field':['get','name'],'text-font':['Noto Sans Regular'],'text-size':11,'symbol-spacing':320}},
      {id:'stations', ...neighborhood, minzoom:14, type:'circle', filter:['==','kind','station'],
        paint:{'circle-radius':3,'circle-color':'#7697AD','circle-stroke-color':'#FFFFFF','circle-stroke-width':1.5}},
      {...name('station-names','neighborhood',14),...neighborhood,filter:['==','kind','station']},
      {...name('place-names','neighborhood',16),...neighborhood,filter:['==','kind','place']},
    ],
  };
}
