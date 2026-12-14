import {describe, expect, it} from 'vitest';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {
  japanRegions,
  japanRegionLabels,
  japanRegionAt,
  isInJapan,
  japanHeaderLabel,
  JAPAN_REGION_LABEL_ZOOM,
} from '../../frontend/src/japanRegions';
import {osmMapStyle} from '../../frontend/src/osmMapStyle';

describe('japan map regions and labels', () => {
  it('provides 9 compact Japan major regions covering major travel cities', () => {
    expect(japanRegions.features).toHaveLength(9);
    expect(japanRegions.features.map(f => f.properties.name)).toEqual([
      '삿포로', '센다이', '도쿄', '나고야', '오사카', '히로시마', '시코쿠', '후쿠오카', '오키나와',
    ]);
    const raw = readFileSync('frontend/src/data/maps/japan-regions.json');
    expect(gzipSync(raw).length).toBeLessThan(30_000);
    expect(japanRegionLabels.features.filter(f => f.properties.tier === 'major')).toHaveLength(9);
    expect(japanRegionLabels.features.filter(f => f.properties.tier === 'city').length).toBeGreaterThanOrEqual(10);
  });

  it('classifies Japanese cities into their major regions and never misclassifies Korean areas', () => {
    const japanCases: [string, number, number, string][] = [
      ['후쿠오카', 33.5902, 130.4017, '후쿠오카'],
      ['도쿄', 35.6762, 139.6503, '도쿄'],
      ['오사카', 34.6937, 135.5023, '오사카'],
      ['교토', 35.0116, 135.7681, '오사카'],
      ['삿포로', 43.0618, 141.3545, '삿포로'],
      ['나고야', 35.1815, 136.9066, '나고야'],
      ['히로시마', 34.3853, 132.4553, '히로시마'],
      ['다카마쓰(시코쿠)', 34.3428, 134.0466, '시코쿠'],
      ['센다이', 38.2682, 140.8694, '센다이'],
      ['나하(오키나와)', 26.2124, 127.6809, '오키나와'],
    ];
    for (const [, lat, lng, expected] of japanCases) {
      expect(isInJapan(lat, lng)).toBe(true);
      expect(japanRegionAt(lat, lng)?.properties.name).toBe(expected);
      expect(japanHeaderLabel(lat, lng, 5.2)).toBe('일본');
      expect(japanHeaderLabel(lat, lng, JAPAN_REGION_LABEL_ZOOM)).toBe(`일본 · ${expected}`);
    }

    const koreaCases: [string, number, number][] = [
      ['서울', 37.5665, 126.9780],
      ['부산', 35.1796, 129.0756],
      ['제주', 33.4996, 126.5312],
      ['울릉도', 37.50, 130.86],
      ['독도', 37.24, 131.87],
    ];
    for (const [, lat, lng] of koreaCases) {
      expect(japanRegionAt(lat, lng)).toBeUndefined();
      expect(isInJapan(lat, lng)).toBe(false);
      expect(japanHeaderLabel(lat, lng, 9)).toBeNull();
    }
  });

  it('places Japan region boundaries and labels above world-detail-land in osmMapStyle', () => {
    const style = osmMapStyle(true);
    expect(style.sources['japan-regions']).toBeDefined();
    expect(style.sources['japan-labels']).toBeDefined();
    const ids = style.layers.map(l => l.id);
    const detailLandIdx = ids.indexOf('world-detail-land');
    const jpBorderIdx = ids.indexOf('japan-region-boundaries');
    const jpRegionLabelIdx = ids.indexOf('japan-region-names');
    const jpCityLabelIdx = ids.indexOf('japan-city-names');
    expect(detailLandIdx).toBeGreaterThan(-1);
    expect(jpBorderIdx).toBeGreaterThan(detailLandIdx);
    expect(jpRegionLabelIdx).toBeGreaterThan(jpBorderIdx);
    expect(jpCityLabelIdx).toBeGreaterThan(jpRegionLabelIdx);
  });
});
