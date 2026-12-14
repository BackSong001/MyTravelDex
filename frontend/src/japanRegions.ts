import type {Feature, FeatureCollection, MultiPolygon, Point, Polygon} from 'geojson';
import rawJapanRegions from './data/maps/japan-regions.json';
import {containsRegion, regionAt} from './regions';

export type JapanRegionProperties = {
  code: string;
  name: string;
  regionName: string;
  level: 'japan-region';
  point: [number, number];
  bbox: [number, number, number, number];
};

export type JapanRegionFeature = Feature<Polygon | MultiPolygon, JapanRegionProperties>;

export const japanRegions = rawJapanRegions as unknown as FeatureCollection<Polygon | MultiPolygon, JapanRegionProperties>;

const SECONDARY_CITIES: readonly {name: string; point: [number, number]; minzoom: number}[] = [
  {name: '교토', point: [135.768, 35.012], minzoom: 6.5},
  {name: '고베', point: [135.195, 34.690], minzoom: 6.8},
  {name: '나라', point: [135.805, 34.685], minzoom: 7.2},
  {name: '요코하마', point: [139.638, 35.444], minzoom: 6.8},
  {name: '가나자와', point: [136.656, 36.561], minzoom: 6.5},
  {name: '다카마쓰', point: [134.046, 34.342], minzoom: 6.8},
  {name: '마쓰야마', point: [132.766, 33.839], minzoom: 6.8},
  {name: '나가사키', point: [129.878, 32.750], minzoom: 6.5},
  {name: '구마모토', point: [130.708, 32.803], minzoom: 6.8},
  {name: '가고시마', point: [130.557, 31.596], minzoom: 6.5},
  {name: '나하', point: [127.679, 26.212], minzoom: 6.5},
  {name: '아오모리', point: [140.747, 40.824], minzoom: 6.8},
];

export const japanRegionLabels: FeatureCollection<Point, {name: string; tier: 'major' | 'city'; minzoom: number; code?: string}> = {
  type: 'FeatureCollection',
  features: [
    ...japanRegions.features.map(f => ({
      type: 'Feature' as const,
      properties: {name: f.properties.name, tier: 'major' as const, minzoom: 4.0, code: f.properties.code},
      geometry: {type: 'Point' as const, coordinates: f.properties.point},
    })),
    ...SECONDARY_CITIES.map(city => ({
      type: 'Feature' as const,
      properties: {name: city.name, tier: 'city' as const, minzoom: city.minzoom},
      geometry: {type: 'Point' as const, coordinates: city.point},
    })),
  ],
};

// 연안·내해(도쿄만·세토내해·하카타만·오키나와 해역 등)로 살짝 벗어난 카메라 중심도 일본 영역으로 자연스럽게 인식한다.
const JAPAN_SEA_BOXES: readonly [number, number, number, number][] = [
  [129.55, 30.8, 132.2, 34.0], // 규슈·하카타만 연안
  [131.0, 33.4, 135.6, 34.8],  // 세토내해·오사카만
  [132.2, 32.4, 146.2, 45.8],  // 혼슈·시코쿠·홋카이도 본토 및 연안
  [123.5, 24.0, 131.2, 28.6],  // 오키나와·류큐 제도 해역
];

function validCoord(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

export function japanRegionAt(latitude: number, longitude: number): JapanRegionFeature | undefined {
  if (!validCoord(latitude, longitude)) return undefined;
  if (regionAt(latitude, longitude)) return undefined;
  for (const feature of japanRegions.features) {
    const [w, s, e, n] = feature.properties.bbox;
    if (longitude < w || longitude > e || latitude < s || latitude > n) continue;
    if (containsRegion(feature.geometry, [longitude, latitude])) return feature;
  }
  return undefined;
}

export function nearestJapanRegion(latitude: number, longitude: number, maxDegrees = 0.75): JapanRegionFeature | undefined {
  const exact = japanRegionAt(latitude, longitude);
  if (exact) return exact;
  if (!validCoord(latitude, longitude) || regionAt(latitude, longitude)) return undefined;
  let best: JapanRegionFeature | undefined;
  let bestDist = Infinity;
  for (const feature of japanRegions.features) {
    const [w, s, e, n] = feature.properties.bbox;
    const dx = longitude < w ? w - longitude : longitude > e ? longitude - e : 0;
    const dy = latitude < s ? s - latitude : latitude > n ? latitude - n : 0;
    const boxDist = Math.hypot(dx, dy);
    if (boxDist > maxDegrees) continue;
    const [px, py] = feature.properties.point;
    const dist = boxDist * 3 + Math.hypot(longitude - px, latitude - py) * 0.25;
    if (dist < bestDist) {
      bestDist = dist;
      best = feature;
    }
  }
  return best;
}

export function isInJapan(latitude: number, longitude: number): boolean {
  if (!validCoord(latitude, longitude)) return false;
  if (regionAt(latitude, longitude)) return false;
  if (japanRegionAt(latitude, longitude)) return true;
  // 울릉도·독도 주변 동해(130.5~132.2, 36.8~38.2)는 한국 해역으로 유지한다.
  if (longitude <= 132.3 && latitude >= 36.6) return false;
  return JAPAN_SEA_BOXES.some(([w, s, e, n]) => longitude >= w && longitude <= e && latitude >= s && latitude <= n);
}

export const JAPAN_REGION_LABEL_ZOOM = 6.5;

export function japanHeaderLabel(
  latitude: number,
  longitude: number,
  zoom: number,
  translate: (value: string) => string = v => v,
): string | null {
  if (!isInJapan(latitude, longitude)) return null;
  const japan = translate('일본');
  if (zoom >= JAPAN_REGION_LABEL_ZOOM) {
    const region = nearestJapanRegion(latitude, longitude);
    if (region) return `${japan} · ${region.properties.name}`;
  }
  return japan;
}
