import {describe, expect, it} from 'vitest';
import {matchesTravelQuery} from '../src/travelSearch';

const busanRecord = {
  id: 'rec-1',
  title: '광안리 밤바다 산책',
  content: '파도 소리와 야경이 정말 좋았다.',
  start_date: '2026-12-14',
  end_date: '2026-12-15',
  locations: {
    latitude: 35.1532,
    longitude: 129.1186,
    region_name: '부산광역시',
    city_name: '수영구',
    place_name: '광안리해수욕장',
    address: '부산광역시 수영구 광안해변로 219 어울림 305호',
  },
};

const tokyoRecord = {
  id: 'rec-2',
  title: '도쿄 시부야 카페',
  content: '라떼가 맛있었다',
  start_date: '2026-08-03',
  end_date: '2026-08-05',
  locations: {
    latitude: 35.6595,
    longitude: 139.7004,
    country_code: 'JP',
    country_name: '일본',
    place_name: '시부야',
    address: 'Tokyo Shibuya',
  },
};

describe('matchesTravelQuery', () => {
  it('matches 대한민국 for domestic records via coordinates even when country_name is omitted', () => {
    expect(matchesTravelQuery(busanRecord, '대한민국')).toBe(true);
    expect(matchesTravelQuery(tokyoRecord, '대한민국')).toBe(false);
  });

  it('matches location, detail address, date, title, and content keywords', () => {
    expect(matchesTravelQuery(busanRecord, '부산')).toBe(true);
    expect(matchesTravelQuery(busanRecord, '어울림 305호')).toBe(true);
    expect(matchesTravelQuery(busanRecord, '2026-12')).toBe(true);
    expect(matchesTravelQuery(busanRecord, '2026.12.14')).toBe(true);
    expect(matchesTravelQuery(busanRecord, '12월')).toBe(true);
    expect(matchesTravelQuery(busanRecord, '광안리 야경')).toBe(true);
    expect(matchesTravelQuery(busanRecord, '제주')).toBe(false);
  });

  it('returns true for empty or whitespace queries', () => {
    expect(matchesTravelQuery(busanRecord, '')).toBe(true);
    expect(matchesTravelQuery(tokyoRecord, '   ')).toBe(true);
  });
});
