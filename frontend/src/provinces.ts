import {regions,regionAt,recordRegion,REGION_DATE,legacyCodes,containsRegion} from './regions';
import {colors as palette} from './theme';
import {validCoordinates} from './domain';
type Position = number[];
type Geometry = {type: 'Polygon'; coordinates: Position[][]} | {type: 'MultiPolygon'; coordinates: Position[][][]};
type Feature = {properties: {shapeISO: string; shapeName: string}; geometry: Geometry};
export const provinceFeatures = regions.map(f=>({properties:{shapeISO:legacyCodes[f.properties.code],shapeName:f.properties.name},get geometry(){return f.geometry;}})) as Feature[];
export const provinceLabels: Record<string, {name: string; point: Position; offset?: Position}> = {
  'KR-11': {name: '서울', point: [126.98,37.56], offset: [-7,-21]},
  'KR-28': {name: '인천', point: [126.7,37.45], offset: [-40,0]},
  'KR-41': {name: '경기', point: [127.25,37.15]},
  'KR-42': {name: '강원', point: [128.25,37.72]},
  'KR-43': {name: '충북', point: [127.8,36.8]},
  'KR-44': {name: '충남', point: [126.75,36.6]},
  'KR-50': {name: '세종', point: [127.28,36.56], offset: [0,-15]},
  'KR-30': {name: '대전', point: [127.38,36.35], offset: [0,14]},
  'KR-45': {name: '전북', point: [127.15,35.8]},
  'KR-12': {name: '전남광주', point: [126.9,34.7]},
  'KR-47': {name: '경북', point: [128.75,36.5]},
  'KR-27': {name: '대구', point: [128.6,35.88]},
  'KR-48': {name: '경남', point: [128.1,35.35]},
  'KR-31': {name: '울산', point: [129.3,35.54], offset: [25,-3]},
  'KR-26': {name: '부산', point: [129.07,35.18], offset: [25,16]},
  'KR-49': {name: '제주', point: [126.55,33.4]},
};

export function polygons(geometry: Geometry): Position[][][] {
  return geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
}

export function contains(geometry: Geometry, point: Position) {
  return containsRegion(geometry,point);
}

export function provinceAt(latitude: number, longitude: number) {
  if (!validCoordinates(latitude,longitude)) return undefined;
  const district=regionAt(latitude,longitude);return district?legacyCodes[district.properties.parentCode!]:undefined;
}

export function groupProvinceRecords(records: any[]) {
  const grouped: Record<string, any[]> = {};
  for (const record of records) {
    if (record.status !== 'complete' || !record.locations || record.locations.latitude == null || record.locations.longitude == null) continue;
    const parent=recordRegion(record.locations)?.properties.parentCode;
    const id=parent&&legacyCodes[parent];
    if (id) (grouped[id] ??= []).push(record);
  }
  return grouped;
}

// 색은 데이터 배열 순서가 아니라 고정 지역 ID 순서로 배정한다.
export function provincePalette(regions: string[]): Record<string,string> {
 const previous=['KR-11','KR-26','KR-27','KR-28','KR-29','KR-30','KR-31','KR-41','KR-42','KR-43','KR-44','KR-45','KR-46','KR-47','KR-48','KR-49','KR-50'];
 return Object.fromEntries(Object.keys(provinceLabels).map(id=>[id,regions[previous.indexOf(id==='KR-12'?'KR-46':id)%regions.length]]));
}
export const provinceColors = provincePalette(palette.map.regionPastels);
export type MapNavigation = {
  detail?: boolean;
  island?:string|null;
  fitScale?:number|null;
  tapZoomCount?:number;
  labelRevealed?:boolean;
  summaryIds?:string[];
  summaryExpanded?:boolean;
  summaryOffset?:number;
  province: string|null;
  selected: string|null;
  camera: {center:[number,number];scale:number}|null;
  regionOffset: number;
  recordOffset: number;
};
export type TravelMapProps = {
  onCanvasReady?:()=>void;
  homeMap?: boolean;
  onDraw?: ()=>void;
  navigation?: {current:MapNavigation|null};
  navigationOwner?: string|null;
  records: any[];
  focus?: {latitude:number;longitude:number;label?:string;bounds?:number[];kind?:'photo'|'device'|'place'|'event';eventId?:string};
  covers?: Record<string, string>;
  authors?: Record<string, {display_name: string | null; avatar_url: string | null}>;
  ownerColors?:Record<string,string>;
  onHome?:()=>void;
  selectedRecordId?:string;
  onPhotoOpen?:(record:any)=>void;
  onPhotoGroup?:(records:any[],fit:()=>void)=>void;
  onSelect?: (record: any) => void;
  onRegion?: (id: string, name: string, district?:string) => void;
  ownRecords?: any[];
  onCoordinate?: (latitude: number, longitude: number) => void;
  /** 중앙 고정 핀 모드: 사용자가 끌기·핀치·휠·탭을 마친 뒤의 지도 중심을 전달한다. */
  onCenterChange?: (latitude: number, longitude: number) => void;
  /** 위치 고정 모드: 중심 이동 없이 확대/축소만 허용한다. */
  lockedCenter?: boolean;
  /** 증가 시 전국 홈 지도로 초기화한다. */
  resetSeq?: number;
  /** 네이티브 사전 마운트 지도가 현재 화면에 표시 중인지 여부 */
  active?: boolean;
  expanded?: boolean;
  fullScreen?: boolean;
};
export function mapRecords(records: any[], correction = false) {
  return records.filter(record => record.locations?.source !== 'google' && (record.status === 'complete' || (correction && record.status == null)) &&
    record.locations?.latitude != null && record.locations?.longitude != null &&
    validCoordinates(Number(record.locations.latitude), Number(record.locations.longitude)));
}
export function visitedProvinceIds(records: any[], ownerId: string | null | undefined): string[] {
  return ownerId ? Object.keys(groupProvinceRecords(records.filter(record => record.owner_id === ownerId))).sort() : [];
}

export function legacyStampNames(records:any[]){
 const names=new Set<string>();
 for(const record of records){
  const p=record.locations;
  if(record.status!=='complete'||p?.latitude==null||p.longitude==null)continue;
  const lat=Number(p.latitude),lng=Number(p.longitude);
  if(!validCoordinates(lat,lng))continue;
  if(p.boundary_date===REGION_DATE&&p.legacy_stamp_name)names.add(p.legacy_stamp_name);
 }
 return [...names].sort();
}
