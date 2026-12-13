import type {FilterSpecification, LayerSpecification, StyleSpecification} from 'maplibre-gl';
import type {FeatureCollection} from 'geojson';
import {worldLand,osmProvinces} from './osmAtlas';
import {districts} from './regionOutlines';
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
const districtAtlas = {
  type: 'FeatureCollection',
  features: districts,
} as FeatureCollection;

export function osmFilters(selection: string | null, eventDistricts: readonly string[] = []): Record<string, FilterSpecification> {
  const filter: FilterSpecification = ['==', 'code', selection ?? ''];
  const eventFilter: FilterSpecification = eventDistricts.length
    ? (['in', 'code', ...eventDistricts] as FilterSpecification)
    : ['==', 'code', ''];
  return {
    'selected-fill': filter,
    'selected-line': filter,
    'selected-detail-fill': filter,
    'selected-detail-line': filter,
    'event-district-overview': eventFilter,
    'event-district-line': eventFilter,
  };
}

export function osmDrawFilters(winnerCodes: readonly string[] = []): Record<string, FilterSpecification> {
  const winnerFilter: FilterSpecification = winnerCodes.length
    ? (['in', 'code', ...winnerCodes] as FilterSpecification)
    : ['==', 'code', ''];
  return {
    'draw-winner-fill-overview': winnerFilter,
    'draw-winner-fill-detail': winnerFilter,
    'draw-winner-halo-overview': winnerFilter,
    'draw-winner-halo-detail': winnerFilter,
    'draw-winner-line-overview': winnerFilter,
    'draw-winner-line-detail': winnerFilter,
  };
}

export function osmMapStyle(transparentOcean=false): StyleSpecification {
  const high = {source: 'regions', minzoom: detailZoom};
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
  // 웹(transparentOcean=true)은 feature-state로 0ms GPU 즉시 강조(워커 재버킷팅 0회), 네이티브는 TileSurface paint/filter로 구동.
  const webState = transparentOcean;
  const selectedOpacity = (alpha: number) => ['case', ['boolean', ['feature-state', 'selected'], false], alpha, 0] as any;
  const landFillColor = webState
    ? (['case', ['boolean', ['feature-state', 'selected'], false], '#D1DBEA', paper] as any)
    : paper;
  const foreignLand={type:'fill' as const,source:'world',filter:['all',['==','$type','Polygon'],['!has','level']] as FilterSpecification,paint:{'fill-color':paper}};
  return {
    version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      world: {type:'geojson', data: atlas, tolerance:.25, maxzoom:8, promoteId:'code'},
      districts: {type:'geojson', data: districtAtlas, tolerance:.25, maxzoom:neighborhoodZoom},
      regions: {type:'vector', tiles:[boundaryTileRoot()+version+'/{z}/{x}/{y}.pbf'], minzoom:8, maxzoom:11, bounds:[124,33,132,39], promoteId:{province:'code'}},
      neighborhood:{type:'vector',tiles:[boundaryTileRoot()+neighborhoodVersion+'/{z}/{x}/{y}.pbf'],minzoom:neighborhoodZoom,maxzoom:12,bounds:[124,33,132,39]},
    },
    layers: [
      {id:'ocean', type:'background', paint:{'background-color':sea,'background-opacity':transparentOcean?0:1}},
      // world-land와 province-overview에 maxzoom을 두지 않아 z=8.0 돌파 시 최초 버킷 생성 공백(바다 깜빡임)을 원천 차단한다.
      {id:'world-land',...foreignLand},
      // 웹은 feature-state로 즉시 강조하고, 네이티브(!webState)는 province-overview/domestic-land paint를 영구 고정하고
      // 정적 불투명 selected-fill/selected-detail-fill 필터만 갱신해 색상 버퍼 재업로드에 의한 1프레임 검은색(#000000) 깜빡임을 원천 차단한다.
      {id:'province-overview', source:'world', type:'fill', filter:provinceOnly, paint:{'fill-color':landFillColor,'fill-outline-color':border}},
      ...(!webState?[{id:'selected-fill', source:'world', type:'fill' as const, filter:off, paint:{'fill-color':'#D1DBEA'}}]:[]),
      // selected-line도 maxzoom 없이 불투명 tile-sea/domestic-land 아래에 유지해 최초 z=8 .pbf 워커 디코딩 중에도 테두리가 0으로 꺼지지 않게 한다.
      {id:'selected-line', source:'world', filter:webState?provinceOnly:off, type:'line', layout:{'line-join':'round','line-cap':'round'}, paint:webState?{'line-color':'#2563EB','line-width':2,'line-opacity':selectedOpacity(1)}:{'line-color':'#2563EB','line-width':2}},
      // 수신된 타일만 전국용 해안선을 불투명하게 덮는다. 반투명 바다를 육지 위에 깔지 않아 인접 지역 파란 물듦을 원천 차단한다.
      {id:'tile-sea',...high,'source-layer':'surface',type:'fill',paint:{'fill-color':sea,'fill-antialias':false}},
      {id:'world-detail-land',...foreignLand,minzoom:detailZoom},
      {id:'domestic-land', ...high, type:'fill', 'source-layer':'province', paint:{'fill-color':landFillColor}},
      ...(!webState?[{id:'selected-detail-fill', ...high, type:'fill' as const, 'source-layer':'province', filter:off, paint:{'fill-color':'#D1DBEA'}}]:[]),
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
      // 1차 클릭(시·도 이동, z=7.4~10.3) 구간은 regions 타일에 district 레이어가 없어 로컬 시군구 GeoJSON으로 먼저 표시하고, z=10.0~10.3에서 고해상도 OSM district 타일로 끊김 없이 교차 페이드한다.
      {id:'event-district-overview', source:'districts', minzoom:7.2, filter:off, type:'line', layout:{'line-join':'round','line-cap':'round'}, paint:{'line-color':'#963D2D','line-width':1.8,'line-opacity':['interpolate',['linear'],['zoom'],7.4,0,7.8,1,9.9,1,10.3,0] as any}},
      {id:'event-district-line', ...high, minzoom:neighborhoodZoom, 'source-layer':'district', filter:off, type:'line', layout:{'line-join':'round','line-cap':'round'}, paint:{'line-color':'#963D2D','line-width':1.8,'line-opacity':['interpolate',['linear'],['zoom'],neighborhoodZoom,0,neighborhoodZoom+.3,1] as any}},
      // 어디로가봥(랜덤 여행지 추첨) 당첨 시군구 하이라이트 레이어 (기본 off, 메인 지도 렌더 비용 0).
      {id:'draw-winner-fill-overview', source:'districts', filter:off, type:'fill', paint:{'fill-color':'#7C3AED','fill-opacity':['interpolate',['linear'],['zoom'],9.9,.22,10.3,0] as any}},
      {id:'draw-winner-fill-detail', ...high, minzoom:neighborhoodZoom, 'source-layer':'district', filter:off, type:'fill', paint:{'fill-color':'#7C3AED','fill-opacity':['interpolate',['linear'],['zoom'],neighborhoodZoom,0,neighborhoodZoom+.3,.22] as any}},
      {id:'draw-winner-halo-overview', source:'districts', filter:off, type:'line', layout:{'line-join':'round','line-cap':'round'}, paint:{'line-color':'#A78BFA','line-width':7,'line-opacity':['interpolate',['linear'],['zoom'],9.9,.38,10.3,0] as any}},
      {id:'draw-winner-halo-detail', ...high, minzoom:neighborhoodZoom, 'source-layer':'district', filter:off, type:'line', layout:{'line-join':'round','line-cap':'round'}, paint:{'line-color':'#A78BFA','line-width':7,'line-opacity':['interpolate',['linear'],['zoom'],neighborhoodZoom,0,neighborhoodZoom+.3,.38] as any}},
      {id:'draw-winner-line-overview', source:'districts', filter:off, type:'line', layout:{'line-join':'round','line-cap':'round'}, paint:{'line-color':'#6D28D9','line-width':2.5,'line-opacity':['interpolate',['linear'],['zoom'],9.9,1,10.3,0] as any}},
      {id:'draw-winner-line-detail', ...high, minzoom:neighborhoodZoom, 'source-layer':'district', filter:off, type:'line', layout:{'line-join':'round','line-cap':'round'}, paint:{'line-color':'#6D28D9','line-width':2.5,'line-opacity':['interpolate',['linear'],['zoom'],neighborhoodZoom,0,neighborhoodZoom+.3,1] as any}},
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
