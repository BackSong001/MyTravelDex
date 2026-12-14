import {type PhotonCandidate, photonSearchCandidates} from './photon.ts';
import {corsHeaders} from './http.ts';

// FR-LOCATION-PIN-01: 카카오 로컬 응답은 지도 카메라 이동에만 쓴다.
// 이름·주소·좌표·ID를 저장하거나 캐시하지 않도록 no-store로만 응답한다.
type Fetch = typeof fetch;
type Hint = {id: string; name: string; address: string | null; latitude: number; longitude: number; provider: 'kakao' | 'photon'; camera_only: true};
const LIMIT = 5;
const MAX_OVERSEAS_PROMOTE = 2;
const MAJOR_PLACE_TYPES = new Set(['country', 'state', 'county', 'city']);
const MAJOR_PLACE_VALUES = new Set(['country', 'state', 'province', 'region', 'county', 'city', 'town', 'island', 'archipelago']);
const KOREAN_GEO_TYPES = new Set(['country', 'state', 'county', 'city', 'district', 'locality']);
const ADMIN_SUFFIXES = new Set([
  '특별시', '광역시', '특별자치시', '특별자치도',
  '시', '현', '도', '부', '군', '구', '주', '성', '섬', '공항', '국제공항',
  'city', 'prefecture', 'province', 'state', 'county', 'island', 'airport', 'metropolis',
]);
const text = (s: unknown) => typeof s === 'string' && s.trim() ? s.trim() : null;
const coordinate = (n: number, max: number) => Number.isFinite(n) && Math.abs(n) <= max;
const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '');

function isOverseasGeoPlace(p: PhotonCandidate): boolean {
  if (p.place_type && MAJOR_PLACE_TYPES.has(p.place_type)) return true;
  if (p.osm_key === 'place' && p.osm_value && MAJOR_PLACE_VALUES.has(p.osm_value)) return true;
  return p.osm_key === 'aeroway' && p.osm_value === 'aerodrome';
}

function isKoreanGeoPlace(p: PhotonCandidate): boolean {
  if (isOverseasGeoPlace(p)) return true;
  if (p.place_type && KOREAN_GEO_TYPES.has(p.place_type)) return true;
  return p.osm_key === 'place' || p.osm_key === 'boundary';
}

function matchesCoreName(q: string, n: string): boolean {
  if (!q || !n) return false;
  if (n === q) return true;
  return n.startsWith(q) && ADMIN_SUFFIXES.has(n.slice(q.length));
}

function matchesPlaceName(query: string, name: string | null, countryName: string | null): boolean {
  const q = normalize(query);
  const n = normalize(name ?? '');
  if (matchesCoreName(q, n)) return true;
  const c = normalize(countryName ?? '');
  if (c && q.startsWith(c) && q.length > c.length) {
    return matchesCoreName(q.slice(c.length), n);
  }
  return false;
}

const toPhotonHint = (p: PhotonCandidate): Hint => ({
  id: 'photon:' + p.id,
  name: p.name,
  address: p.address,
  latitude: p.latitude,
  longitude: p.longitude,
  provider: 'photon',
  camera_only: true,
});

async function kakao(path: string, query: string, key: string, request: Fetch): Promise<any[]> {
  const url = new URL('https://dapi.kakao.com/v2/local/search/' + path + '.json');
  url.searchParams.set('query', query);
  url.searchParams.set('size', String(LIMIT));
  let response: Response;
  try {
    response = await request(url, {headers: {Authorization: 'KakaoAK ' + key, Accept: 'application/json'}, redirect: 'error', signal: AbortSignal.timeout(8000)});
  } catch {
    throw Error('KAKAO_NETWORK');
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw Error(response.status === 429 ? 'RATE_LIMITED' : 'KAKAO_HTTP_' + response.status);
  }
  let data;
  try { data = await response.json(); } catch { throw Error('KAKAO_INVALID_JSON'); }
  if (!Array.isArray(data?.documents)) throw Error('KAKAO_INVALID_JSON');
  return data.documents;
}

function hint(doc: any, index: number, keyword: boolean): Hint | null {
  const longitude = Number(doc?.x), latitude = Number(doc?.y);
  if (!coordinate(latitude, 90) || !coordinate(longitude, 180)) return null;
  const address = text(doc.road_address_name) ?? text(doc.road_address?.address_name) ?? text(doc.address_name);
  const name = (keyword ? text(doc.place_name) : null) ?? address;
  if (!name) return null;
  return {id: 'kakao:' + (text(doc.id) ?? index), name, address: address === name ? null : address, latitude, longitude, provider: 'kakao', camera_only: true};
}

export async function kakaoPlaceSearch(body: unknown, key: string | undefined, request: Fetch = fetch, photonBase?: string): Promise<Hint[]> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('VALIDATION_ERROR');
  const {query} = body as {query?: unknown};
  if (Object.keys(body).some(k => k !== 'query') || typeof query !== 'string' || !query.trim() || query.length > 200) throw Error('VALIDATION_ERROR');
  if (!key) throw Error('KAKAO_CONFIGURATION');
  const q = query.trim();

  // 자체 Photon 서버가 설정된 경우 카카오와 병렬로 지명·행정구역·공항만 조회해 해외 주요 지명을 국내 상호와 함께 제시한다.
  const geoPhotonPromise: Promise<{rows?: PhotonCandidate[]; error?: unknown}> | null = photonBase
    ? photonSearchCandidates(q, request, photonBase, 8, ['place', 'boundary:administrative', 'aeroway:aerodrome']).then(
        rows => ({rows}),
        error => ({error}),
      )
    : null;

  let kakaoRows: Hint[] = [];
  let fromKeyword = false;
  for (const [path, keyword] of [['keyword', true], ['address', false]] as const) {
    const rows = (await kakao(path, q, key, request)).map((doc, i) => hint(doc, i, keyword)).filter((row): row is Hint => !!row);
    if (rows.length) {
      kakaoRows = rows.slice(0, LIMIT);
      fromKeyword = keyword;
      break;
    }
  }

  if (kakaoRows.length) {
    if (geoPhotonPromise && fromKeyword) {
      const photonResult = await geoPhotonPromise;
      if (photonResult.rows) {
        const hasKoreanGeo = photonResult.rows.some(
          p => p.country_code === 'KR' && isKoreanGeoPlace(p) && matchesPlaceName(q, p.name, p.country_name),
        );
        if (!hasKoreanGeo) {
          const overseas = photonResult.rows
            .filter(p => p.country_code && p.country_code !== 'KR' && isOverseasGeoPlace(p) && matchesPlaceName(q, p.name, p.country_name))
            .slice(0, MAX_OVERSEAS_PROMOTE)
            .map(toPhotonHint);
          if (overseas.length) return [...overseas, ...kakaoRows].slice(0, LIMIT);
        }
      }
    }
    return kakaoRows;
  }

  // 해외 지명 등 국내 결과가 없을 때 자체 Photon 전체 검색(역·터미널·명소 포함)을 사용한다.
  const places = await photonSearchCandidates(q, request, photonBase, LIMIT);
  return places.slice(0, LIMIT).map(toPhotonHint);
}

const headers = {...corsHeaders, 'Cache-Control': 'no-store'};
const send = (body: unknown, status = 200) => Response.json(body, {status, headers});

export async function handleKakaoSearch(request: Request, env: (name: string) => string | undefined, fetcher: Fetch = fetch) {
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers});
  if (request.method !== 'POST') return send({error: 'Method not allowed'}, 405);
  const bearer = request.headers.get('Authorization');
  if (!bearer) return send({error: 'UNAUTHENTICATED'}, 401);
  try {
    const session = await fetcher(`${env('SUPABASE_URL')}/auth/v1/user`, {headers: {apikey: env('SUPABASE_SERVICE_ROLE_KEY')!, Authorization: bearer}});
    if (!session.ok) return send({error: 'UNAUTHENTICATED'}, 401);
    let body: unknown;
    try { body = await request.json(); } catch { return send({error: 'VALIDATION_ERROR'}, 400); }
    return send(await kakaoPlaceSearch(body, env('KAKAO_REST_API_KEY'), fetcher, env('PHOTON_BASE_URL')));
  } catch (e) {
    const code = e instanceof Error ? e.message : 'EXTERNAL_SERVICE_ERROR';
    if (code === 'VALIDATION_ERROR' || code === 'RATE_LIMITED') return send({error: code}, code === 'RATE_LIMITED' ? 429 : 400);
    const reason = /^(KAKAO_(CONFIGURATION|HTTP_[0-9]{3}|NETWORK|INVALID_JSON)|PHOTON_(CONFIGURATION|HTTP_[0-9]{3}|NETWORK|INVALID_JSON|INVALID_FEATURES))$/.test(code) ? {reason: code} : {};
    return send({...reason, error: 'EXTERNAL_SERVICE_ERROR'}, code === 'KAKAO_CONFIGURATION' ? 503 : 502);
  }
}
