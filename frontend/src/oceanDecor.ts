import type {FeatureCollection} from 'geojson';

// 네이버 지도 해양 표현 참고: 한반도 주변 연안 대륙붕(서해·남해)과 동해 심해 분지의 희미한 수심 색상층(장식용 경량 GeoJSON).
export const oceanBathymetry: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {band: 'shallow'},
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [118.2, 39.8], [122.4, 40.6], [125.6, 39.9], [126.9, 37.8],
          [126.4, 35.2], [128.4, 34.9], [129.6, 35.6], [130.6, 34.4],
          [131.0, 33.2], [129.4, 32.1], [126.2, 31.8], [122.5, 31.4],
          [120.2, 33.4], [119.3, 36.2], [118.2, 39.8],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: {band: 'deep-outer'},
      geometry: {
        type: 'MultiPolygon',
        coordinates: [
          [[
            [128.4, 39.9], [129.6, 41.3], [132.4, 42.6], [136.4, 43.4],
            [139.2, 41.6], [138.8, 38.4], [136.2, 36.4], [133.4, 35.7],
            [130.7, 35.5], [129.7, 36.6], [129.1, 37.9], [128.2, 39.0],
            [128.4, 39.9],
          ]],
          [[
            [131.5, 31.8], [134.8, 32.6], [139.5, 33.5], [142.5, 31.0],
            [140.0, 27.5], [133.0, 27.0], [129.2, 28.8], [131.5, 31.8],
          ]],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {band: 'deep-inner'},
      geometry: {
        type: 'MultiPolygon',
        coordinates: [
          [[
            [129.7, 39.6], [131.2, 41.2], [134.2, 42.0], [137.4, 41.4],
            [137.9, 39.4], [136.0, 38.1], [133.3, 38.2], [131.1, 38.4],
            [129.7, 39.6],
          ]],
          [[
            [130.0, 37.5], [131.3, 37.9], [132.9, 37.6], [133.5, 36.7],
            [132.2, 36.1], [130.5, 36.2], [129.8, 36.8], [130.0, 37.5],
          ]],
        ],
      },
    },
  ],
};

// 한반도 주변 주요 해양·해협 표기 (Zoom 레벨에 따라 자연스럽게 표시).
export const seaNames: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {type: 'Feature', properties: {name: '동해', minzoom: 4.5}, geometry: {type: 'Point', coordinates: [130.75, 37.15]}},
    {type: 'Feature', properties: {name: '서해', minzoom: 4.5}, geometry: {type: 'Point', coordinates: [124.85, 36.25]}},
    {type: 'Feature', properties: {name: '남해', minzoom: 4.5}, geometry: {type: 'Point', coordinates: [127.05, 33.75]}},
    {type: 'Feature', properties: {name: '대한해협', minzoom: 5.8}, geometry: {type: 'Point', coordinates: [129.38, 34.48]}},
    {type: 'Feature', properties: {name: '제주해협', minzoom: 7.4}, geometry: {type: 'Point', coordinates: [126.52, 33.92]}},
    {type: 'Feature', properties: {name: '울릉도', minzoom: 5.8}, geometry: {type: 'Point', coordinates: [130.86, 37.50]}},
    {type: 'Feature', properties: {name: '독도', minzoom: 5.8}, geometry: {type: 'Point', coordinates: [131.87, 37.24]}},
  ],
};
