import {legacyCodes,recordRegion,regions} from './regions';
import {provinceLabels} from './provinces';

export type SearchableTravelRecord = {
  id: string;
  start_date?: string | null;
  end_date?: string | null;
  title?: string | null;
  content?: string | null;
  locations?: {
    latitude?: number | null;
    longitude?: number | null;
    country_code?: string | null;
    country_name?: string | null;
    region_name?: string | null;
    city_name?: string | null;
    place_name?: string | null;
    address?: string | null;
  } | null;
};

function dateTokens(value?: string | null): string[] {
  if (!value) return [];
  const clean = value.slice(0, 10);
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return [clean];
  const [, y, m, d] = match;
  const monthNum = Number(m);
  const dayNum = Number(d);
  return [
    clean,
    `${y}.${m}.${d}`,
    `${y}/${m}/${d}`,
    `${y}년 ${monthNum}월 ${dayNum}일`,
    `${y}년 ${monthNum}월`,
    `${monthNum}월`,
  ];
}

const KOREA_ADMIN_PATTERN = /대한민국|한국|korea|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주/i;

export function buildTravelSearchText(record: SearchableTravelRecord): string {
  const loc = record.locations;
  const district = recordRegion(loc);
  const parentCode = district?.properties.parentCode;
  const provinceCode = parentCode ? legacyCodes[parentCode] : undefined;
  const provinceFull = parentCode ? regions.find(r => r.properties.code === parentCode)?.properties.name : undefined;
  const provinceShort = provinceCode ? provinceLabels[provinceCode]?.name : undefined;
  const locText = `${loc?.country_name ?? ''} ${loc?.region_name ?? ''} ${loc?.city_name ?? ''} ${loc?.address ?? ''}`;
  const isKorea = !!district || loc?.country_code?.toUpperCase() === 'KR' || KOREA_ADMIN_PATTERN.test(locText);

  const parts: (string | null | undefined)[] = [
    record.title,
    record.content,
    ...dateTokens(record.start_date),
    ...dateTokens(record.end_date),
    loc?.country_name,
    loc?.region_name,
    loc?.city_name,
    loc?.place_name,
    loc?.address,
    provinceFull,
    provinceShort,
    district?.properties.name,
    isKorea ? '대한민국 한국 korea' : undefined,
  ];
  return parts.filter(Boolean).join(' ').normalize('NFC').toLocaleLowerCase('ko');
}

export function matchesTravelQuery(record: SearchableTravelRecord, query: string): boolean {
  const normalized = query.trim().normalize('NFC').toLocaleLowerCase('ko');
  if (!normalized) return true;
  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const haystack = buildTravelSearchText(record);
  return tokens.every(token => haystack.includes(token));
}
