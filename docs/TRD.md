# MyTravelDex 기술 요구사항 문서

## 모바일 UX 최적화 · 폴라로이드 · 도감/스탬프 · 하단 고정 탭 · 지도 전환 (2026-12-09)

FR-MOBILE-UX-01. DB 스키마 변경 없이 기존 소셜 RPC(`social_set_reaction`, `social_comments`, `social_create_comment`)와 클라이언트 UI/렌더링을 개편한다. `PrintReader`는 상단 작성자 헤더·중앙 다중 스택/카드 넘김 애니메이션·앞면 더블탭/더블클릭 낙관적 좋아요·뒷면 전체 터치 뒤집기·하단 `InlinePrintSocial`(인라인 댓글 포함, 입력 중 좌우 화살표 가드)을 제공한다. `preferences.albumLayout` 기본값은 `'tiles'`이며, `RegionalArchive`/`PhotoBook`은 상단 스탬프 리본·`스탬프 도감` 버튼과 지역별 스탬프+사진 합본 `'album'` 뷰를, `StampCatalog`는 획득 스탬프→해당 지역 도감 이동을 제공한다. `BrandMark`와 웹 아이콘은 `travel-splash.png`로 통일하고, `JournalNav`/`AppWorkspace`/`TravelSheet`의 데스크톱 상단·좌측 레일(`184px`) 분기를 제거해 항상 하단 수평 고정한다. `TileSurface.web`은 최초 `world` 준비 후 일시적 타일 분할 중 `coverage(false)` 토글을 막고 `redraw()`로 동기 갱신하며, `SvgTravelMap`은 터치 시작 시 `moving` 유지(`hold` 연속 유지)·연속 클릭 리타게팅(`420ms`)·숨겨진 배경 SVG 재투영 생략으로 깜빡임과 프레임 드롭을 제거한다.

## Firebase 푸시 알림 및 항목별 알림 설정 (2026-12-06)

FR-PUSH-NOTIF-01. `public.push_tokens`(본인 전용 RLS), `public.notification_preferences`(본인 전용 RLS, 기본값 전체 true), `private.push_jobs`(서버 전용)를 추가한다. `social_notifications` INSERT와 `travel_records`의 `draft→complete` 공개 전환 트리거가 차단 관계와 수신자 설정을 확인해 `private.push_jobs`에 적재한다. Edge Function `push-dispatch`가 `FIREBASE_SERVICE_ACCOUNT_JSON`으로 FCM HTTP v1 API를 호출하며 고유 `tag`(잡 ID)와 `collapse_key` 미사용으로 알림이 중첩되게 전송하고 `UNREGISTERED` 토큰을 자동 정리한다. `frontend/google-services.json`은 Git 제외를 유지하고 `app.config.ts`에서 파일 존재 시에만 `android.googleServicesFile`을 연결한다.

## Android 출시 최적화 · 필수 약관 동의 · 사진 선택기 통일 (2026-12-06)

FR-TERMS-CONSENT-01. `public.profiles`에 `terms_version text`, `terms_accepted_at timestamptz`를 추가하고 직접 UPDATE 권한은 부여하지 않는다. `profile_setup_status()`가 `terms_version`과 `terms_accepted_at`을 함께 반환하며, `accept_terms(version text)` RPC(`security definer`, `auth.uid()` 검증, `authenticated` 전용)로 현재 버전 동의를 기록한다. 구 서버 호환을 위해 클라이언트는 응답에 `terms_version` 키가 있을 때만 약관 게이트를 강제한다.

FR-PHOTO-CHOOSER-01. Android 로컬 Expo 모듈 `frontend/modules/photo-chooser`가 `Intent.createChooser(ACTION_GET_CONTENT, image/*, EXTRA_ALLOW_MULTIPLE)`을 실행해 선택된 `content://` URI를 캐시로 복사한다. `MediaLibrary.requestPermissionsAsync` 호출과 `READ_MEDIA_IMAGES`·외부 저장소 권한을 제거해 Android 14+ 이중 포토피커 버그와 Play Store 권한 거절 위험을 제거한다. 선택된 캐시 파일은 기존 `exifr`로 촬영일·GPS를 읽는다.

FR-ANDROID-RELEASE-01. `frontend/app.json`에 `icon`·`android.adaptiveIcon`·`blockedPermissions`를 설정하고 `frontend/plugins/withAndroidRelease.cjs`로 prebuild 시 Release R8(`minifyEnabled`)·`shrinkResources`·ProGuard keep 규칙을 유지한다. `AppWorkspace`는 Android `BackHandler`로 열린 시트·위치 선택·작성·상세 화면을 순서대로 닫는다.

## 수동 위치 지도 핀 확정 (2026-12-05)

FR-LOCATION-PIN-01. 인증된 Edge Function `kakao-place-search`가 서버 Secret `KAKAO_REST_API_KEY`로 카카오 로컬 키워드 검색, 결과가 없으면 주소 검색, 그래도 없으면 기존 `PHOTON_BASE_URL` 검색을 호출한다. 자체 `PHOTON_BASE_URL`이 설정된 경우 카카오와 병렬 조회해 한국(`KR`) 지명 일치가 없고 해외 주요 지명(`country/state/county/city/town/island`·`aeroway=aerodrome`)이 검색어와 정확·행정접미사 일치할 때만 최대 2건을 카카오 결과 상단에 병합한다(Photon 병렬 실패 시 카카오 결과만 반환). 응답은 `Cache-Control: no-store`이며 서버·DB·클라이언트 저장소에 캐시하지 않는다. 앱은 검색 결과를 지도 카메라 이동 대상으로만 쓰고 카카오 상호명·주소·장소 ID는 저장 객체나 입력칸에 복사하지 않는다. `LocationPicker`는 검색 이동 직후 지도 중심을 확정 후보로 설정하며, 사용자가 지도를 끌기·핀치·휠·탭하면 변경된 지도 중심으로 갱신한다. 확정 후보의 주소·국가·지역은 기존 `photon-location` 역조회(OSM)로만 채우고 `source='manual'`, 사용자 제목 또는 기본값 `place_name`으로 기존 `locations` 경로·`edit_journal_record`에 저장한다. DB 스키마 변경은 없다. 키가 없으면 503 `EXTERNAL_SERVICE_ERROR`(`reason: KAKAO_CONFIGURATION`)이다. `osmMapStyle`은 Natural Earth v5.1.2 기반 일본 9개 대권역 경계(`japan-regions`)와 대표 도시 한국어 라벨(`japan-labels`)을 `world-detail-land` 위 레이어로 표시하며(세부 타일·지역 클릭 선택 없음), `SvgTravelMap`은 검색창 하단 `대한민국` 버튼을 제거하고 카메라 중심 판정(`japanRegionAt`/`isInJapan`)에 따라 `대한민국`·`일본`·`일본 · <권역명>`을 전환하며 일본 사진 핀 1차 클릭 줌인·2차 클릭 시트 열기를 제공한다.

## 실시간 비공개 음성 기록

웹 journal 모드는 서버 준비를 확인하고 기기 입력 배율에서 16 kHz로 변환한다. 원문과 문장별 Qwen 결과를 따로 관리하고, 마지막 발화를 확정한 뒤 제한된 시간만 정돈을 기다린다. 사진 업로드와 장소 선택은 녹음 전에 끝내고, 종료 시 기존 버전 검사·중복 방지 RPC로 저장한다.

local 앱이 16 kHz 모노 PCM16LE를 WSS로 전송한다. USB·SSH 터널에서는 loopback WS를 사용한다. 첫 메시지의 사용자 세션을 격리 Auth로 확인한다. 서버는 오디오·텍스트를 메모리에서 처리한다. 실시간 저장은 초안 버전과 녹음 ID를 확인한다.

## 지역 여행 혜택

FR-BM-003. 기본 브랜치의 예약 작업은 정부24 후보를 매일, 관광공사 지역·회차와 진행 중인 기관 공고를 매일 확인한다. 시군구·여행 시작 연도·차수로 대조하며 기존 캠페인 ID를 보존한다. 정부24 후보는 단독 발행 근거로 사용하지 않는다. 구조화된 기관 신청 기간·환급/자격, 해당 사업 지정 목록과 TourAPI 명소·좌표·허용 사진까지 검증한 무료 회차만 자동 추가한다. 운영자 검토 목록과 원천 실패는 실행 아티팩트에 기록한다. 같은 입력에 같은 결과를 내고, 검증한 공개 JSON과 사진만 한 Git 커밋으로 Pages에 전달한다. 원천 오류·누락은 종료로 오인하지 않고 마지막 공개본을 보존한다. 정부24 KR_BOON_API_KEY와 발행 단계 KR_TourAPI_KEY는 GitHub Actions Secret으로만 읽는다.

접수 종료일을 발표하지 않고 여행 며칠 전까지 신청해야 하는 회차는 마지막 여행일에서 이 일수를 뺀 날까지만 노출한다. 한국 날짜의 마지막 날을 포함하고 공고에 없는 마감 시각은 표시하지 않는다. 집계 보고의 유효 노출 기간에도 같은 날짜를 쓴다.

KR_BOON_API_KEY로 정부24 serviceList 전량을 최초 수집하고 이후에는 전 회차 기준일을 포함하여 변경분을 조회한다. 모든 페이지 검증 성공 후 서비스ID별 후보와 체크포인트를 원자 교체한다. 이 후보 작업은 게시 아티팩트만 만들며 단독 발행하지 않는다. 별도 발행 작업은 대한민국 구석구석의 회차 상태, 기관 공고, TourAPI 관광지·사진을 교차 확인한다. 운영자는 검증 실패·새 형식의 후보를 아티팩트에서 검토한다. 공식 접수 종료만 회차별로 표시하며 미수집·오류는 지난 공개본을 유지한다. 사전신청과 여행 및 사후 정산의 날짜를 별도로 해석한다.

피드와 주 지도는 카탈로그·진행 중 요청을 공유한다. 공개 캠페인의 venues에 지정 관광지 원문과 대조한 TourAPI 명소 ID·이름·주소·WGS84 좌표 및 사진 원본·공공누리 유형을 넣는다. 지도는 기존 경계와 고정 투영에서 해당 시군구 선과 티켓을 준비하고 이동 중 위치만 갱신한다. 발견의 첫 자리는 공개 기록 커서와 독립적이다. 유효 노출(절반 이상·연속 1초)과 공식 링크 클릭은 현재 보이는 캠페인·지면·한국 날짜로만 집계한다. 운영 절차와 출처는 [지역 혜택 운영](REGIONAL_BENEFITS.md)을 따른다.

발견 카드 안에서 가로 드래그는 사진을 따라 움직이고, 이전·다음은 210ms, 앞뒤 전환은 140ms로 표시한다. 동작 줄이기는 손가락 추적과 두 전환을 생략한다. 스크롤 위치와 초점은 카드의 같은 조작에 유지한다.

## 촬영하고 말로 남기는 여행 · 교수 피드백

FR-MAP-MOTION-01. 웹은 동일 프레임 입력의 최종 카메라를 공유하고 손가락 수 전환·손 떼기·키보드 개입에서 마지막 투영을 보존한다. 실제 마우스·터치 해제는 마지막 입력 좌표를 적용하고, 브라우저가 손동작을 취소하면 마지막으로 이동한 위치에 멈춘다. 이동하는 도형과 핀 위치는 기존 Mercator를 사용한다. 군집·레이블의 레이아웃은 입력이 끝날 때 갱신하되 권한 범위가 바뀌면 즉시 교체한다. 탭 이탈 시 예약된 작업을 정리한다.

웹은 사진 인화지의 크기를 고정하고 핀의 위치만 옮긴다. 손동작과 자동 이동 중에는 MapLibre가 기존 픽셀 밀도로 프레임을 그린 시점에 같은 카메라의 핀 위치를 반영한다. 그래픽 컨텍스트가 준비되기 전에는 브라우저의 다음 프레임에 핀과 SVG 윤곽을 함께 옮긴다. 현재 화면의 세계 지형이 그려지면 아래쪽 SVG 윤곽을 숨겨 중복 그리기를 줄이고, 새 지역의 지형을 기다리거나 그래픽 컨텍스트를 잃으면 즉시 윤곽을 노출한다.

음성 클라이언트는 서버에 쓸 수 있게 된 시점부터 기록 UUID로 부분 업로드를 추적한다. 음성 함수 배포 전인 PGRST202와 실제 접수의 응답 유실을 구별하고, 후자는 취소 결과를 확인한 뒤 수동 전환한다. 캐릭터 저장보다 먼저 시작한 조회는 나중에 도착해도 저장 결과를 덮지 않는다.

음성은 기존 사진 업로드와 소유자 private/draft를 사용한다. 격리된 비공개 travel-voice 버킷에 작업별 불변 음성을 임시 저장한다. 클라이언트의 재시도 UUID와 서버의 객체 UUID를 분리한다. 여행 삭제 뒤에도 시간당 접수량을 집계하고, 연결이 사라진 음성은 정리한다. 인증 소유자만 준비·업로드·접수·조회·취소할 수 있다. 서비스 전용 claim/finish/sweep와 임대 토큰으로 단일 OCI 워커의 동시·재시도·만료를 제어한다. 워커 전용 비밀은 서버에서만 사용하고 오디오·텍스트·서명 URL은 로그에 남기지 않는다. 완료 시 소유자와 수정 시점을 다시 확인하고 기존 finalize_travel_record로 비공개 저장한다. 캐릭터 설정은 유효 조합만 허용하고 social_profile 권한을 재사용한다.

공개 공유 페이지의 재방문에는 콘텐츠 해시로 이름이 정해진 Expo 웹 JS에만 장기 브라우저 캐시를 적용한다. HTML, 개인 API와 사진 서명의 현재 권한·만료는 유지한다.

설치·음성 보관·격리 시험은 [음성 여행 기록](VOICE_TRAVEL.md)을 따른다.

FR-MAP-REGION-01. `a54640f`의 전국 윤곽, 줌 8부터의 국내 기본 XYZ와 줌 10부터의 시군구·동네 자료를 사용한다. 지역 전체 맞춤은 기존 여백과 섬 분리 규칙을 사용한다. 시·도 선택 이동은 750ms이며 새 입력은 진행 중인 이동을 취소한다.

FR-MAP-WARM-01. 웹에서는 지도 탭의 공개 지형 렌더러 하나를 미리 준비하거나 탭 사이에서 재사용한다. 카메라·필터·사진 DOM은 화면 소유자에게 속하며, 보관 전 지형을 전국 기본 상태로 돌린다. 탭을 백그라운드로 보내거나 페이지를 떠날 때, 또는 WebGL 오류가 날 때는 대기 자원을 해제한다. 피드·작성 직접 진입은 계속 지연 로드한다. 고밀도 웹에서 배경 캔버스의 물리 픽셀 비율은 최대 2로 두고 핀·문자 UI와 좌표는 CSS 픽셀 기준을 유지한다. 연속 휠 입력은 첫 변화를 즉시 적용하고, 같은 프레임의 나머지는 방향과 누적량을 보존해 합친다. 새 제스처·선택은 대기 입력을 취소한다.

FR-MAP-INTERACTION-02. 국내 사진 핀은 현재 선택과 소속 시·도를 먼저 비교한다. 첫 선택은 시·도 맞춤, 같은 시·도의 단일 사진 선택은 기존 대표 좌표와 최소 줌 12를 사용한다. 시·도 맞춤에서 벗어나는 먼섬의 핀은 같은 배율에서 중심을 옮긴다. 지도 탭의 사진·홈·현재 위치와 시·도 맞춤은 하나의 750ms 카메라와 감속 곡선을 공유하고 새 입력이 이전 이동을 취소한다. 상세 경계 타일은 자체 바다 바탕과 육지 면을 한 번에 그려 도착한 영역의 전국용 윤곽만 덮는다. 시도선과 파란 선택선은 같은 면의 링을 재사용하며 지역 판정과 전국 모형은 기존 자료를 사용한다. 사진 군집은 기준 투영의 핀 간 거리로 계산하고 같은 배율에서 드래그하면 이미 묶인 핀의 위치만 옮긴다.

FR-MAP-ARCHIVE-01의 웹 지도는 세계·국내 윤곽의 첫 렌더가 성공한 뒤 같은 문서에서 MapLibre 워커를 재사용한다. 각 지도의 카메라와 핀은 화면이 소유하고, 지도 탭의 공개 지형과 유휴 워커 수명은 FR-MAP-WARM-01을 따른다. 홈에서는 지도 코드 수신과 렌더러 생성을 각각 유휴 시간에 시작한다. 지도에 다시 들어가면 현재 화면의 두 윤곽이 그려진 다음 스플래시를 닫는다.

FR-ARCHIVE-TILES-02. 도감 타일은 기존 완료 기록 목록의 정렬을 사용한다. 명시 정렬 전 타일의 기본값은 여행 시작일 내림차순, 사진첩은 기존 지역순이다. 타일의 묶음 키는 시작일의 YYYY-MM 또는 기존 journalRegion이다. 한 여행은 한 묶음에만 들어가고 같은 날짜는 기록 ID로 순서를 정한다. 일괄 대상은 현재 보이는 본인 완료 여행 ID만 사용하며 계정 변경 중단과 응답 유실 후 재조회는 기존 일괄 처리 경로를 따른다.

FR-MAP-ARCHIVE-01. 지도 경계의 기준은 `8aad89f`의 `outline-world.json`, `osm-provinces.json` 및 MapLibre·SVG 표시다. 세계 좌표는 원본 소수 4자리, 국내 시도는 5자리 정수로 정확히 표현되는지 빌드에서 확인한다. 링 안의 좌표 차이를 무손실 압축하고 표시와 시도 판정은 같은 복원 도형을 사용한다. 전국 경계와 선택 색·굵기는 기준판을 사용하고, 줌 8부터 도착한 상세 타일의 선과 면은 FR-MAP-INTERACTION-02를 따른다. 여러 건이 묶인 핀은 기존 단일 카메라의 지역 맞춤·군집 분리(지역 선택 포함 최대 세 단계)를 먼저 처리한다. 독립 위치 지도는 표시 중인 사진을 바로 연다. 도감 보기 방식은 기기에 저장하며 두 배치는 같은 대표사진 목록과 소유자 관리 로직을 사용한다.

시트는 호출 화면을 마운트한 채로 표시하고 키보드·뒤로·바깥 탭·손잡이에 동일한 닫기 수명을 적용한다. 홈은 여행 동행 스테이지를 메인에 두고 세부 의상·모자·가방 꾸미기는 시트로 분리하며, 본인 완료 기록(created_at 내림차순 상위 6건) 또는 공개 완료 기록(limit=6)의 사진 중 최대 6장을 소형 정사각 썸네일 타일로 표시한다. 지도 카메라, 계정별 조회 세대, 사진 ID·권한, 업로드 재개 수명은 기존 소유층에 둔다. [FR-FIGMA-WORKSPACE-02](FIGMA_WORKSPACE.md)

FR-WORKSPACE-01. 홈의 초안 요약은 계정별로 기존 PostgREST 정확한 개수를 읽는다. 일시 오류에는 같은 계정의 마지막 개수를 유지하고, 접근 거절 또는 계정 교체 시 폐기한다. 전체 초안은 복구 목록에서 조회한다. 웹 탭은 가로·세로 배치 방향키와 Home/End로 초점을 이동하고 Enter/Space로 화면을 연다. 도감 검색·정렬·지역 패널을 Escape로 닫으면 열었던 버튼으로 초점이 돌아간다.

경량 지도 윤곽의 후보 경계 상자는 생성기의 좌표 정밀도(소수점 여섯 자리)까지 바깥쪽을 포함한다. 최종 점 판정은 기존 polygon·hole과 중복 일치 규칙을 사용한다. 여행 저장과 스탬프의 정밀 경계는 기존 자료를 사용한다.

FR-ALBUM-13에서 지도 탭의 첫 준비 신호는 세계 윤곽과 국내 시도가 함께 담긴 atlas의 렌더 완료다. 검색 위치와 기록 대표 위치는 줌 15로 표시하고, 지역 뽑기는 기존 경계 맞춤을 쓴다.

FR-ALBUM-12는 사진 ID와 여행 ID를 분리한다. 위치는 여행의 대표 좌표를 사용하며 사진별 EXIF를 공개하지 않는다. 사진 지도 창은 독립된 카메라를 사용하고 현재 URL·지도 탭의 카메라와 필터를 유지한다. 지도 친구 선택은 계정 단위 화면 상태이고 위치 권한은 전경에서 한 번만 요청한다.

여행 사진의 이중 저장소 호환과 썸네일 일괄 조회는 [FR-MEDIA-R2-001](R2_PHOTO_STORAGE.md)을 따른다.

FR-MEDIA-R2-002. 두 업로더는 실제 저장할 바이트를 같은 PostgreSQL 행에서 원자적으로 예약한다. 같은 경로의 재시도는 한 번만 계산한다. 삭제에 성공하고 진행 중인 쓰기가 끝날 시간이 지난 뒤 정리 작업이 공간을 반환한다. 운영 R2 모드에서는 새 여행 사진의 Supabase 직접 쓰기도 거부한다. [사진 저장 계약](R2_PHOTO_STORAGE.md)

여행 사진 압축·확대 화질·백그라운드 갱신과 사진첩·지도 표시의 최신 계약은 [FR-ALBUM-01~11](TRAVEL_ALBUM.md)를 따른다.

## MOAI 첫 여행 체험 (2026-11-28)

FR-MOAI-001~004는 기존 화면 전환, 권역 추첨, 공개 기록 projection·사진 URL, 로컬 스탬프 자산, 사진 작성기를 조합한다. 추첨 결과에서 여는 사진이 해당 도시에서 촬영된 것이라고 표시하려면 실제 위치 일치가 확인돼야 한다. 여행 기간은 기록의 start_date/end_date를 사용한다. 이미지 로드 실패·URL 만료에 재시도할 때 현재 기록·세션만 갱신하며 자동 반복 요청을 막는다. 게스트 스탬프 목록은 로컬 카탈로그를 사용하고 소유자 획득 조회가 필요하지 않다. 계정 전환 뒤 이전 응답이나 개인 기록이 게스트 화면에 남아서는 안 된다. 웹 진입 링크는 새 세션·직접 열기·뒤로 가기에서도 작동해야 한다. 데이터베이스·원격 배포·과금 계약 변경은 없다.

FR-MOAI-005의 지도 초점은 소유 세션에서 완료한 해당 기록의 대표 위치에 연결한다. 완료 RPC 성공을 저장 경계로 삼고 후속 읽기만 재시도한다. 세션·화면 전환 후 이전 응답을 적용하지 않는다. 작성 복귀는 검증된 내부 경로만 사용한다.

FR-MOAI-006은 기존 공유 진입과 공개 상세를 재사용한다. 클립보드나 OS 공유 시트에는 기록 링크를 사용하고 파일 경로·서명 URL·EXIF 좌표를 싣지 않는다. 취소는 정상 종료이며 복사 실패를 성공으로 표시하지 않는다. 모바일·데스크톱 웹에서 운영 도메인을 로컬 테스트 데이터로 호출하지 않고 현재 환경에서 같은 기록을 연다.

## 스탬프 컬렉션 (2026-12-01)

전주 작품은 기존 ID KR-45와 이미지를 유지하며 전북(KR-45) 소속 도시 스탬프로 집계한다. 완료 기록의 시군구 코드 52111·52113만 인정한다.

파주(41480)·속초(51210)·인제(51810)·여수(12130)·김해(48250)는 현행 시군구 코드로 판정하며 여수는 통합특별시 소속이다.

광주 작품의 호환 ID는 KR-29, 현재 상위 지역은 KR-12다. 여행지 뽑기와 같은 옛 광주 5개 구 코드를 쓰며 동일 작품은 한 번만 집계한다.

현재 지도 feature의 호환 ID로 권역을 정하고 전남광주에 구 광주·전남 검색명을 연결한다. 작품 ID 단위로 합산하고 journal.stampView에 보기 방식을 저장한다.

## 스탬프 도감 정렬 (2026-11-26)

도감은 현재 세션의 본인 완료 기록 조회 결과로 획득 상태를 판정한다. 다른 목록의 로딩·오류는 도감 상태에 반영하지 않는다.

고정 KR 지역 ID와 기존 이미지 카탈로그를 연결한다. 권역 및 행정유형 내부와 수집률 동률은 ko-KR 이름순이다. 획득 시각 전용 필드가 없어 현재 조건을 만족하는 완료 기록의 최초 created_at을 최근순 기준으로 사용한다. 날짜 미상은 마지막이다. 탭별 정렬은 journal.* 기기 설정에 저장한다.


## 아이콘 테마 (2026-11-25)

FR-ICON-THEME-002. 일반 테마는 기존 문자열로 유지한다. 시즌 선택은 journal.iconTheme 한 값에 christmas, KST 선택 연도, 직전 일반 테마를 함께 기록한다. 시작·포그라운드 복귀·기간 경계에 재평가해 만료된 선택만 복원한다. 재선택 시 복원값을 보존한다.

FR-ICON-THEME-001은 기존 AsyncStorage 환경설정에 journal.iconTheme을 추가한다. picnic, spring, ocean, plum 중 유효한 값만 복원하고 누락·알 수 없는 값은 spring으로 처리한다. journal.theme과 독립적이며 공통 에셋에서 탭·설정·지도·미리보기를 렌더링한다.


## 2026-11-21 공통 햄버거 메뉴

FR-MENU-001은 공통 React Native Modal과 기존 화면 전환을 사용한다. StampCatalog는 본인 완료 기록의 ownGroups를 재사용한다. 드로어 하단은 로그인 상태에서만 기존 로그아웃 핸들러를 호출하는 고정 버튼을 표시한다. 계정은 기존 프로필과 로그아웃, 개인정보 및 공개 범위는 드로어에서 두 문서의 한국어 원문을 표시한다. 기록별 공개 범위 변경은 내 여행도감에서 제공한다. 앱 버전은 Expo 설정을 참조한다. 앱 정보와 계정 관리는 기존 LegalLink로 각각 공개 약관 허브와 삭제 요청 안내를 연다.

## 실제 Figma 자산 공통 UI (2026-11-09)

FR-FIGMA-001/002의 런타임 자산은 frontend/assets/ui의 로컬 PNG와 공통 source registry로 제공한다. 원격 아바타는 기존 검증된 URL/실패 경로를 유지하고 기본 곰만 대체한다. 원본/선택본·Figma node·SHA256으로 추적하며 사용하지 않는 보드 PNG는 번들에 포함하지 않는다. 후속 바다 PNG 적용은 두 플랫폼에서 같은 이미지/기존 좌표·줌/보정 숨김 계약을 사용하며, 17A에서는 기존 SVG 바다 장식을 유지한다. 공통 메뉴는 32/54 이미지와 선택 표시를 갖되 실제 터치 영역은 min50·compact/안전영역/큰 글꼴을 유지한다. 새 의존성·DB/API/환경변수 없음. 후속 테마/새 기능 계약은 FIGMA_IMPLEMENTATION을 따른다.


## 안전한 리팩터링 경계 (2026-11-08)

Home의인증수신을하나의사용자경계함수로모아이전/새UUID비교시소유자종속state와navigationVersion/listRequest를무효화한다. Auth초기getSession이후도착한실제Auth이벤트를덮지않게guard하고같은UUID refresh/중복SIGNED_IN은화면·작성보존. explicitlogout도같은정리경로를사용한다. 세션영속화는기존Auth SDK storage를단일원천으로사용하고읽는곳없는커스텀mytraveldex-session쓰기/API token중복반영을제거한다(기존키는초기청소). 비밀번호token응답은세션세대일치시SDK setSession만호출하고Google완료결과를Home에서재적용하지않는다. 브라우저교환전세대검사·작업세대busy소유권·저장후목록await뒤고정세대/nav검사로늦은작업이새소유자에영향주지않는다. save는 고정 sessionEpoch를 각 비동기 action 시작/응답 후 검사한다. found/locations 이후 UPDATE, 압축/Storage 이후 photos INSERT 및 finalize가 이전 세션의 작업을 새 권한으로 재개하지 않는다. 이미 전송된 요청의 취소/원자적 전체 업로드를 보장하는 것은 아니다. 새DB/API/권한/서버세션정책변경없음.

load의own배열을본인목록·ownRows에재사용하고ownRows그룹은useMemo로1회집계한다. list request/계정/상세지연guard·위치/사진UUID재시도는유지한다. native 번들 환경은 Expo withBundleEnvironment plugin이 공통 RN createBundle*JsAndAssets task의 SHA256 입력으로 추적한다. 필수 URL/key/APP_ENV 누락은 실행 전에, 생성된 Hermes bundle의 URL/key 불일치는 실행 후 차단한다. configured APK와 android-bundle AAB에 prebuild로 동일하게 적용하고 환경값·키를 새 명령행/로그/생성 스크립트에 쓰지 않는다. 환경이 같으면 UP-TO-DATE를 허용하며 수동 generated 파일 삭제는 필요하지 않다.

UI는height<500 compact shell과도감작은간격·명시검색지우기/emptySearch표시·지도범위menu높이제한을기존컴포넌트에서확장한다. min48/largefont/키보드/실시간reduced motion·현재선택값유지/실제좌표·출처보존. TC-SESSION-001/TC-PERF-001/TC-RELEASE-002/TC-DESIGN-008~009로관측하고평가전후크기/요청수를기록한다.


## 혼합 유저 ID와 숫자 alias 호환 (2026-11-08)

profiles.user_code text NOT NULL UNIQUE CHECK ^[A-Z][0-9][A-Z0-9]{4}$ 추가/default/backfill. sequence bigint 0..436700159 NO CYCLE의 n을영문26×숫자10×base36네자리의일대일코드로인코딩(A00000..Z9ZZZZ), 36^4=1679616. 공개클라이언트sequence/인코더실행거부, server role만인코더검사허용. 불변trigger/UPDATE열grant미허용. 기존UUID·friend_code/불변trigger/숫자alias·old public_profiles/추천RPC·friend_directory4필드유지. friend_code는nullable/default없음으로바꿔신규계정의폐기된숫자공간발급을멈춘다. 새계정은old앱숫자MyID조회가없을수있으나기존계정숫자alias·3필드/UUID관계API는보존한다.

새user_directory는기존restricted public profile reader가소유하는security_barrier view(id,display_name,avatar_url,user_code)다. 새lookup_user_id(user_id text)는고정search_path·동일reader소유SECURITY DEFINER의read-only SQL함수로공개동의행에서upper(user_code) 또는6숫자friend_code를exact해석하고동일4필드만최대1행반환한다. reader는public_profile_enabled RLS만통과하고서버secret/auth/여행/관계권한없음. anon/auth 조회허용·입력6숫자/6영숫자검증, 비공개alias유출금지. 이름/UUID검색은user_directory/기존escaped ilike·20페이지를재사용한다.

신규클라이언트는user_code/My·directory를사용하고영숫자/숫자exact는lookup RPC, UUID/name은view로조회한다. 기존friend 링크param/저장키는호환유지하고invite해석결과UUID로만관계액션/성공시원래alias초대를소비한다. 별도ID조회실패가프로필편집을막지않는다. DB먼저검토·Local→HTTP→웹→Android검증/리뷰후원격확인·클라이언트설치. 기존ID/sequence를삭제·reset하지않으며롤백은이전앱우선(새계정의old숫자ID조회제한은명시). 원격적용권한은기존승인범위와이번ID변경요청을확인해판단하며무검토적용하지않는다.


## 산·풀 장식 제거 계약 (2026-11-08)

FR-UI-017: 공통 MapOrnament의 mountain/grass 타입·path·landOrnaments를 제거하고 native/web TravelMap은 기존 oceanOrnaments만 사용한다. 실제 경계/style/camera·Marker 좌표/사진·ClusterBrowser·출처/검색모드는 변경하지 않는다. 새 dependency/DB/API/env 없음. TC-MAPLIBRE-011 native Marker 목록과 실제WebGL 장식DOM에서 산풀부재/기존바다·마커 유지로 검증한다.


## 6자리 ID 발급·전체 디렉터리 (2026-11-08)

FR-FRIEND-005: additive migration으로 profiles.friend_code text NOT NULL UNIQUE를 추가한다. 100000~999999 비순환 PostgreSQL sequence/default로 기존 행 backfill과 신규 Auth profile trigger INSERT를 원자적으로 지원한다. 클라이언트 UPDATE grant를 주지 않고 불변 trigger로 service role의 우발적 변경도 차단한다. UUID/FK/관계/기록·기존 public_profiles 3필드와 추천RPC 3필드는 유지한다. sequence 직접 사용은 public/anon/authenticated에 허용하지 않는다. 총900000개 발급 한계이며 고갈 시 잘라내기/재사용 대신 신규발급을 실패시킨다(용량 확장 시 별도 계약변경). 코드가 순차적이므로 비밀/인증수단으로 사용하지 않는다.

FR-FRIEND-006: 기존 최소 projection 전용 reader 역할에 friend_code SELECT 열만 추가하고 새 security_barrier friend_directory(id,display_name,avatar_url,friend_code)를 제공한다. 기존 공개동의 행 RLS만 사용하며 profiles 본인 정책을 변경하지 않는다. anon 기존초대검색 호환·authenticated 조회를 허용한다. UI는 20행씩 display_name asc/id asc로 페이지 조회하고 빈 검색 전체/6자리friend_code exact/UUID id exact/닉네임 부분검색을 지원한다. 기존 추천RPC는 이전클라이언트용으로 보존하고 새UI는 추천섹션을 전체목록으로 대체한다. 관계 액션은 UUID 검증을 계속 사용한다. 새ID 초대성공 시 code→profile.id 해석 후 저장된초대를 지우며 계정전환/늦은목록은 기존 key/request guard로 방어한다. My ID조회 실패가 기존 프로필 편집을 막지 않게 별도로 처리한다.

배포: 기존 friend_requests→추천RPC→friend_code/directory migration 순서로 검토·승인 후 원격 적용하고 새앱 설치. Local은 migration up/reset 없음. 이전클라이언트는 기존3필드/UUID API로 동작한다. 롤백은 이전 앱 우선/새열·코드·sequence 보존이며 재번호/삭제/sequence reset은 하지 않는다. 원격 DB 변경은 별도 승인 전 수행하지 않는다. 새 환경변수/의존성 없음.

## 사진 GPS 주소 보완과 위치 검색바 (2026-11-08)

FR-PHOTO-LOCATION-001~003은 기존 choose→photoMetadata→suggestRecord와 서버 geocode-location 좌표 역조회 계약을 재사용한다. 날짜 min/max/선택 순서상 첫 유효 GPS·edited refs/초안 재시도·사진 압축/Storage 정책은 유지한다. 위치 진입부는 입력창처럼 보이는 focus 가능한 button이며 클릭/키보드로 별도 Modal 검색 탭을 연다(읽기전용 TextInput의 포커스 복귀 재오픈/불필요한 키보드를 피한다). 검색어 입력/장소 확정은 기존 LocationPicker가 소유한다.

유효 EXIF 좌표를 즉시 placeInfo(source=exif,원 latitude/longitude)와 검색바에 표시한다. Home의 주소 보완 effect는 좌표·source·사진 선택·계정/작성 상태를 따라 취소하고 현재 자동 위치와 일치할 때만 응답의 장소/주소를 반영한다. 수동 편집 플래그는 즉시 검사하며 서버 반환 좌표/source보다 원사진 좌표/exif를 우선한다. 취소/오류는 기본 촬영위치와 좌표를 유지하고 저장을 주소 응답에 종속시키지 않는다. 응답 자체가 유효하지 않으면 적용하지 않는다. 공개 대표 위치와 사진 EXIF 정밀좌표의 기존 구분은 유지한다.

새 DB/API/환경변수·의존성 없음. 원격 migration/배포 권한은 포함하지 않는다. 검증은 metadata 파서/실제 Local HTTP 회귀→실제 Home의 사진 경계 대역 자동입력/지연 응답 회귀와 실제 Local 위치 UI→Android mytrveldex 최신빌드/검색바 조작으로 구분한다. 실기기/클라우드 전용 사진 EXIF 수신은 실제 기기 증거 없이 완료로 표시하지 않는다.

## 추천/도감/군집 확장 계약 (2026-11-08)

FR-FRIEND-004: additive migration의 `public.friend_recommendations()`는 security invoker, 고정 search_path, authenticated 실행만 허용한다. public_profiles projection의 공개 동의/RLS를 유지하며 auth.uid 본인·friend_requests 당사자(pending/accepted)·본인 follows 대상을 제외하고 무작위 후보 최대50행 반환한다. 인자/사용자ID/limit 우회를 허용하지 않는다. 새로고침 시 같은 후보가 나올 수 있고 다른 집합을 보장하지 않는다. 추천 RPC 실패와 관계 목록 실패는 별도로 표시한다. 검색/UUID/관계 API와 기존 private/draft·Storage 권한은 변경하지 않는다.

FR-UI-013: 기존 TravelApi.list/following 날짜·지역 인자 API는 호환성을 위해 유지하되 도감은 범위로 조회한 records에 공통 검색/정렬 함수를 적용한다. region_name(없으면 좌표의 시도), city_name/place_name, title/content를 검색하고 지역 정렬은 대표 지역·도시·장소 순 문자열을 한국어 비교한다. 기본 start_date desc, 모든 동률 id asc, 원본 배열 불변. 지도 시도 선택은 기존 지역 제한·해제를 유지한다.

FR-UI-014: native/web 양쪽의 기존 mapMarkerGroups와 최신 clusterIds→mapRecords 해석을 유지한다. 공통 군집 브라우저는 썸네일 가로 ScrollView와 세로 빠른 목록, 닫기·현재 객체 콜백을 제공한다. 모든 외부 텍스트는 React/textContent로 렌더하고 signed cover 만료 재발급은 기존 Home 흐름을 따른다. 사용 가능한 지도 높이와 측정된 MapAttribution 높이로 패널을 제한한다. 반응 효과는 기존 Feedback/MotionProvider, 최소48dp·큰 글꼴·동작 줄이기를 따른다.

FR-UI-015: 기존 province GeoJSON 아래 얕은 offset/line 측면을 추가하며 실높이/DEM/위성 타일은 도입하지 않는다. 고정 SVG 산/풀은 별도 landOrnaments로 선언해 지역 내부 anchor·aria-hidden/pointer-events none·줌9 숨김을 검증한다. 바다용 oceanOrnaments와 분리한다. 원본 palette/경계/좌표는 수정하지 않는다.

배포 순서: 기존 friend_requests migration→추천 RPC migration을 검토/승인 후 서버에 적용하고 클라이언트를 업데이트한다. 로컬은 reset 없이 migration up. 원격 적용은 이번 구현에 자동 포함하지 않는다. 이전 클라이언트 호환; 롤백은 이전 앱으로 먼저 되돌리고 신규 RPC는 사용하지 않는 상태로 보존한다. 강제 데이터 삭제/수축 migration은 하지 않는다. 환경 전환 빌드 시 이전 cached JS를 재사용한 이력이 있으므로 실제 번들의 target host를 확인한 후 설치한다.

## 사진첩 UI·공통 반응 표면 (2026-11-07)

FR-UI-012는 기존 React Native Animated/Pressable과 시스템 글꼴을 사용하며 새 의존성을 추가하지 않는다. 루트에서 reduceMotion 상태를 한 번 구독하고 기본/오류 시 감소 상태를 적용한다. 공통 Pressable은 ref·이벤트·disabled·접근성·style 콜백을 보존하며 눌림/호버 크기 효과와 키보드 포커스를 제공한다. 설정 변경/언마운트 시 움직임을 중지하고 비활성은 scale=1이다. API 요청을 애니메이션 종료에 연결하지 않는다.

도감의 필터 펼침은 로컬 UI 상태로 입력/적용 조건을 지우지 않는다. Collection의 제목 뒤에 기존 범위/필터 UI를 배치하며 320~1280 폭·fontScale 1/1.5/2에서 카드 열 수를 조절한다. 작성·미리보기는 모션 설정 조회 실패에도 즉시 내용을 보여준다. 기존 Storage/서명 URL·초안/UUID·서버/HTTP·OAuth·친구 요청·지도 카메라/좌표 계약은 변경하지 않는다. API_SPEC/환경변수/DB 검토 결과 변경은 없으며 Local HTTP 회귀 후 UI를 검증한다. TC-DESIGN-006~007과 기존 디자인/작성/친구/지도 검사를 연결한다.

최소 터치는 caller style 이후의 50dp 하한과 눌림 0.975배로 보장한다. MapAttribution의 onLayout 높이를 native/web TravelMap→Home→RecordPreview로 전달해 bottom=max(48,height+14)를 적용하고 남은 패널 높이를 계산한다. 미리보기와 출처가 겹치지 않으며 줄바꿈으로 출처 높이가 달라져도 다시 계산한다. 지도 전체 스타일·카메라를 재생성하지 않는다.

## 친구 요청·초대 계약 (2026-11-07)

`friend_requests(requester_id uuid, recipient_id uuid, status pending|accepted default pending, created_at timestamptz)`를 additive migration으로 추가한다. 양 ID는 profiles FK/on delete cascade, 자기 요청 금지, 순서 없는 두 ID 조합은 unique다. authenticated는 당사자 행만 SELECT/DELETE, 본인이 requester인 pending 요청의 두 ID 열만 INSERT하며 대상 public_profiles 존재를 검사한다. status 열만 UPDATE할 수 있고 수신자의 pending→accepted만 RLS로 허용한다. 직접 상태/소유권 위조·제삼자·anon은 거부한다. 거절/취소/친구 삭제는 해당 관계 행 DELETE다. 원래 profiles 본인 RLS와 public_profiles 세 필드는 변경하지 않는다.

`following_travel_records`는 기존 follows 또는 accepted 친구 관계를 조회하되 기존 security_invoker·complete/public 필터와 반환 필드를 유지한다. 상대의 private/draft·EXIF/원본 파일 접근은 확대하지 않는다. 관계 삭제는 legacy follows를 변경하지 않는다. 코드에는 기존 UUID를 사용해 새 식별자 테이블/개인정보를 추가하지 않는다. 설치된 앱 초대 링크 `mytraveldex:///?friend={UUID}`는 홈에서 친구 탭 검색으로 전달하고 명시적인 요청 전에는 관계를 쓰지 않는다. 잘못된 코드는 무시하며 URL은 Expo Linking으로 만든다. 유효 초대 UUID는 별도 AsyncStorage 키에 보관해 기존 OAuth callback의 `/` 복귀·재시작에서도 검색을 재개하며, 요청 성공 또는 명시적 초대 닫기 시 지운다. 기존 Google OAuth callback 계약은 변경하지 않는다. 실제 신규 OAuth 왕복과 미설치자 초대 fallback은 후속 수용 범위다.

검증: TC-FRIEND-001~005로 Local DB/RLS·실제 TravelApi HTTP·웹 요청/수락/거절/삭제·초대 검색을 연결한다. 원격 migration 적용은 승인 전 수행하지 않고 로컬 `migration up`만 사용한다.

전환은 migration 검토/승인·적용 후 새 클라이언트 배포 순서다. 구버전 클라이언트의 follows CRUD와 기존 feed 필드/FK 임베딩은 계속 지원하며 기존 관계 데이터를 변환하거나 삭제하지 않는다. 롤백은 우선 이전 클라이언트로 되돌리고, 필요하면 새 보정 migration으로 feed의 기존 follows 조건만 복원한다. friend_requests 행은 보존하고 테이블/데이터 삭제는 별도 승인 없이 수행하지 않는다. 링크 로그인은 Auth 이벤트와 지연 로그인 완료의 순서에 관계없이 남은 초대가 있으면 친구 탭으로 복귀한다.

## Android 제출용 AAB 계약 (2026-11-07)

`npm --prefix frontend run android:bundle`은 프로세스 환경의 `EXPO_PUBLIC_APP_ENV=production`, HTTPS Supabase URL, 공개 anon/publishable key와 `ANDROID_UPLOAD_STORE_FILE`, `ANDROID_UPLOAD_STORE_PASSWORD`, `ANDROID_UPLOAD_KEY_ALIAS`, `ANDROID_UPLOAD_KEY_PASSWORD`를 검증한다. 실제 설정 파일은 저장소 밖에서 로드하며 루트 .env나 frontend/.env.local을 자동 읽거나 변경하지 않는다. 업로드 키 경로는 저장소 밖 절대 경로여야 하고 keytool로 실제 인증서를 읽어 debug 인증서를 거부한다. JDK 17/Android SDK와 기존 Expo/Gradle 의존성을 사용한다.

Expo prebuild 후 Gradle init script의 AGP `finalizeDsl`에서 프로세스 `ANDROID_UPLOAD_*` 환경으로 release 서명을 지정해 `:app:bundleRelease`를 실행한다. 네이티브 생성 파일에 키/비밀번호를 쓰지 않으며 prebuild 재생성에도 실행 경로가 유지된다. 새 의존성·클라우드 빌드·배포는 추가하지 않는다. 출력 AAB의 JAR 서명과 업로드 인증서 일치를 확인한다. Gradle 실패 시 기존 산출물을 성공으로 보고하지 않는다. versionCode는 app.json에서 명시하고 다음 제출 전에 증가시킨다. 기존 `android:configured`의 개발 서명/환경은 유지한다.

NFR-RELEASE-001·TC-RELEASE-001 연결. Auth/DB/API/RLS 변경은 없다. Play App Signing 배포 인증서와 업로드 인증서는 다르므로 Play 설치본 OAuth는 별도 검증한다. 참고: [Android 앱 서명](https://developer.android.com/studio/publish/app-signing), [Gradle init scripts](https://docs.gradle.org/current/userguide/init_scripts.html), [AGP finalizeDsl](https://developer.android.com/reference/tools/gradle-api/8.9/com/android/build/api/variant/AndroidComponentsExtension).

## 지도 군집 선택 상태 보정 (2026-11-07)

FR-UI-004·FR-MAPLIBRE-002의 군집 선택은 기록 ID만 보관하고 현재 전달된 유효 지도 기록에서 표시·선택 데이터를 계산한다. 범위 변경·삭제·draft 전환·위치 무효화로 제외된 기록은 열린 목록에서도 즉시 제외한다. 같은 ID의 제목·날짜·위치 갱신은 최신 객체를 사용한다. 지도 카메라나 전체 스타일을 다시 생성하지 않는다. 기존 API·DB·RLS·공개 범위는 유지하며 TC-MAPLIBRE-007로 검증한다.

## 밝은 파스텔 UI 개편 (2026-11-07)

기존 기능 계약을 유지하는 디자인 개편이다. 원본 팔레트/스토리보드는 보존하고 theme 의미 토큰으로 하늘 #EFFAFF·민트 #E9F8F1·기존 코랄을 확장한다. 홈 발자국 배지만 제거하고 My 스탬프는 유지한다. 네 지도 범위는 선택기 하나로 통합하고 로그인/계정은 My로 접근한다. 지역명은 상자/체크 없는 회색 글자로 줌 5~9에서 11~15로 변화하며 충돌과 글꼴 확대를 고려한다. 기존 17개 실제 경계 아래 얕은 그림자·구분 레이어를 추가하되 좌표/경계와 선택 강조는 보존한다.

지도 기록은 최대 화면 높이 60%의 하단 사진 패널로 열고 대표사진 우선 가로 갤러리, 작은 제목/날짜, 기존 content의 두 줄 한줄평을 보여준다. 상세에서 전체 내용과 같은 갤러리를 제공한다. 사진 순서/대표 지정/삭제/권한/서명 URL 재발급은 유지하고 관리 동작을 접어 정리한다. 사진 아래 이름은 숨기고 공개 동의된 기존 프로필 사진 또는 로컬 여행 캐릭터 SVG만 표시한다. 접근성 작성자 이름과 친구/My의 이름은 유지한다. 전체 화면과 시작 스플래시·로그인 진입은 밝은 테마로 통일한다.

반응형은 320~1280 폭·가로·fontScale 1/1.5/2, 안전 영역/키보드에 대응하며 최소 48dp 터치·일반 텍스트 대비 4.5:1을 유지한다. 사용자 반응에만 짧은 효과를 쓰고 동작 줄이기를 존중한다. API/DB/RLS/migration 변경 없이 기존 조회·사진 압축·Storage·OAuth·EXIF·초안·소유자 권한을 사용한다. 참고: [Polarsteps](https://www.polarsteps.com/), [Mapicus](https://www.mapicus.app/), [MapLibre layers](https://maplibre.org/maplibre-style-spec/layers/). 자동 및 Android 실제 검증 결과와 미검증 조건은 TEST_CASE 최신 이력을 따른다.

## 바다 배경·위치 비교 창 (2026-11-07)

지도 배경은 원본 팔레트의 파란 바다색으로 표시하고 물결·구름·비행기·배 조형을 바다 위에만 장식한다. 장식은 터치·접근성 탐색을 가로채지 않으며 확대 시 숨겨 실제 지형/랜드마크와 구분한다. 지리 좌표·축척·선택 레이어 갱신 계약은 유지한다.

위치 입력은 작성 패널의 위치 선택 버튼으로 별도 전체 창을 연다. 지도 선택/장소 검색을 제공하고 인증된 기존 Geoapify 검색→이름·실제 주소 목록→장소 상세 조회→후보 핀/주소 비교→이 위치로 선택 순서를 따른다. 확정 전에는 작성 중인 위치를 바꾸지 않는다. 닫기/뒤로/검색 실패는 사진·기간·위치를 보존하며 늦은 응답은 닫힌 창이나 새 후보를 덮어쓰지 않는다. 주소는 제공자 원문 그대로 표시하고 모의 주소를 실제 검색 결과로 가장하지 않는다. 기존 저장 필수 조건·공개 범위·초안/재시도는 변경하지 않는다. 저장 후 홈 지도에 대표사진 썸네일이 실제 좌표로 즉시 반영되는 것을 실제 이미지 업로드와 재조회로 검증한다.

지도 표시 보완: 초기 카메라는 실제 좌표의 본토·제주 중심 영역(동경 125.6~129.9, 북위 33.1~38.7)을 크게 보여주며, 대한민국 전체 보기에서는 데이터에 포함된 서해 도서·울릉도까지 포함한다. 이동 가능한 영역은 국내 주변으로 제한하고 화면 크기에 맞춰 초기 표시 영역을 자동 계산한다. 확대해도 지역명을 제거하지 않는다. 행정 경계는 기존 2018 자료의 한계가 있으며 좌표를 화면 중앙/도 중심으로 옮겨 정확도를 가장하지 않는다.

지도 안정성: 지역 선택·내 방문 목록 갱신은 지도 전체 스타일을 다시 로드하지 않고 해당 레이어만 갱신한다. 입력·사진 URL·목록 갱신 시 현재 중심과 확대 수준을 유지한다. TC-MAPLIBRE-006으로 실제 WebGL 스타일 로드 횟수·카메라 불변을 검증하고 Android 마커/선택을 별도로 확인한다.

## MapLibre 전환 계약 (2026-11-06)

Android는 `@maplibre/maplibre-react-native` 11.5.1, 웹은 `maplibre-gl` 6.16.0으로 로컬 KOSTAT 2018 WGS84 17개 시·도 GeoJSON을 렌더링한다. 배경 타일·도로·주변 국가·연결선은 없으며 원본 브랜드 팔레트를 유지한다. 테두리는 선택 지역에만 표시하고 방문 여부는 면의 불투명도·체크·스탬프로 구분한다. 마커는 실제 대표 좌표에 놓고 군집 때문에 개별 좌표를 옮기지 않는다. 확대·축소·대한민국 전체 보기와 실패 시 국내 SVG 대체 보기·재시도를 제공한다. 경계는 단순화 자료이며 최신 법정 경계·측량 정확도를 보장하지 않는다.

장소 검색·상세·역지오코딩은 인증된 `geocode-location` Edge Function과 서버 Secret `GEOAPIFY_API_KEY`를 사용한다. 검색은 `id/name/address/latitude/longitude/provider` 배열, 상세는 `{provider:"geoapify",place_id}` 요청과 정규화된 위치 객체다. `locations`에는 nullable `address/provider_place_id/attribution`과 `source=geoapify`를 추가하며 기존 열·Google 장소 ID·데이터·RLS는 유지한다. Google 유래 좌표는 자동 변경하지 않고 지도 표시에서 제외한다. 소유자가 상세의 `위치 다시 확인`으로 검색·핀 보정 후 새 위치를 저장한다. EXIF/device/manual 좌표는 유지한다.

Android 기본 사진 선택은 시스템 Photo Picker이며 전체 갤러리 권한을 먼저 요청하지 않는다. Google 포토는 기기·계정·OS의 클라우드 제공자 설정이 지원할 때만 선택 가능하다. 선택적인 원본 파일 경로에서만 사진 권한을 요청하고, 허용된 MediaStore ID·EXIF를 원본 URI에서 먼저 확보한 뒤 문서 파일을 앱 캐시에 복사한다. 권한 부족 시 시스템 선택기로 진행한다. 클라우드/외부 파일의 메타데이터는 없을 수 있다. 최대 20장·수동 기간/장소 우선·취소/오류 시 입력 보존·기존 JPEG 압축/썸네일/Storage 흐름을 유지한다. 웹은 기존 파일 선택기이며 직접 Google Photos API/OAuth를 추가하지 않는다.

2026-11-06 KST 기준 원격 migration·함수 배포와 Geoapify 서버 Secret 설정을 적용했다. Geoapify 키 추가 후 한국어 5개 검색 HTTP 200은 확인했으나 정확한 장소 확인·운영 수용 완료와 구분한다. 전주한옥마을 검색은 주차장/안내소를 반환해 정확한 마을 좌표로 간주할 수 없다. 검색 결과는 공급자 이름·주소 그대로 표시해 사용자가 선택한다. 랜드마크는 전주한옥마을·경복궁·남산서울타워·해운대해수욕장·성산일출봉의 이름만 런타임 후보로 두고, 로그인 후 Geoapify에서 공백을 제거한 이름이 정확히 일치하는 결과만 표시한다. 비일치·실패·미인증은 생략하며 좌표를 만들거나 결과 이름을 바꾸지 않는다. Android 클라우드 전용 사진 저장은 별도 기기 수용 항목이다. TC-MAPLIBRE-001~005·TC-PHOTO-CLOUD-001~003의 실행 증거는 TEST_CASE 담당자가 기록하며 기존 날짜별 검증 이력은 보존한다.


## 1. 기술 방향

### 여행가봥 UI·소셜 구현 계약

DISAN·FR-UI-001~011·FR-PROFILE-001·FR-SOCIAL-001·FR-STAMP-001을 구현했다. `20261106163000_vnext_social.sql`은 공개 기본 false·소유자 관계 RLS·공개 projection·친구 view를 추가한다. 검증 범위와 남은 플랫폼 수용 조건은 TEST_CASE 최신 실행 절을 따른다.

**디자인/지도:** 상단 MapLibre 전환 계약의 로컬 스타일·선택 테두리·실제 좌표 마커를 따른다. 표시명은 여행가봥이며 package/scheme과 컬러 원본을 유지한다. 자체 APK로 네이티브 수용을 검증한다. 과거 react-native-maps 검사 결과는 당시 실행 이력이며 현재 엔진 검증으로 대체하지 않는다.

**레이아웃/상태:** 하단 홈·여행도감·+·친구·My와 독립된 작성 패널 상태를 둔다. 사진/정보/검색 단계를 내부 전환하고 다른 탭에서는 최소화하여 입력과 진행 중 저장을 유지한다. 시스템 갤러리/권한 창은 하단 유지의 예외다. root 세션·저장 상태와 폼 수명을 분리해 탭 전환이 작성 데이터를 지우거나 저장 완료가 다른 탭을 강제 전환하지 않게 한다. 서버 draft 복구와 미등록 사진 재선택 정책은 유지한다.

작성 상태는 화면/상세 수정과 분리하며 다른 서버 초안으로 전환할 때 기존 입력의 폐기를 확인한다. 저장 중에는 폼 편집을 잠그고 하단 탐색은 유지한다. 수동 기간·확정 장소는 사진 재선택의 EXIF 제안으로 덮어쓰지 않는다. 상세 사진도 목록과 함께 240초/앱 복귀/이미지 재요청 시 URL 권한을 다시 확인하며 같은 상세의 동시 갱신은 병합한다. 검증 오류는 도메인이 첫 입력 필드를 식별하고 UI가 해당 필드로 스크롤·포커스와 오류 상태를 제공한다.

**profiles 확장:** public_profile_enabled boolean not null default false를 추가하는 additive migration을 적용한다. 기존 display_name·avatar_url과 본인 전용 RLS를 재사용한다. 공개 설정 시 이름은 trim 후 1~30자, 공백만 불가·중복 허용이다. 아바타는 null(기본) 또는 명시적으로 선택한 Google HTTPS 사진만 허용한다. 서버에서 Google 호스트/URL을 검사하고 임의 외부 URL·직접 업로드는 받지 않는다. 기존 사용자는 false로 유지하며 이름/사진을 자동 공개하지 않는다. 공개 설정 false는 기록 visibility를 변경하지 않는다.

**public_profiles:** id·display_name·avatar_url만 반환하는 읽기 전용 security_barrier projection이다. 전용 NOLOGIN 역할은 공개 행과 네 열(id/display_name/avatar_url/public_profile_enabled)만 조회하고 view는 세 열만 반환한다. 서버에서 public_profile_enabled=true를 고정하며 제한된 소유자 권한으로 projection만 제공한다. anon/authenticated는 SELECT만 가능하다. profiles 원본의 소유자 전용 RLS를 넓히거나 이메일/Auth 메타데이터를 포함하지 않는다. 미설정/비활성 작성자는 UI 기본 표시이며 기록 작성을 차단하지 않는다.

**follows:** follower_id·followee_id(uuid, profiles FK)·created_at을 추가하고 (follower_id, followee_id) PK, 자기 팔로우 금지 check를 둔다. 관계는 profiles 삭제 시 cascade하되 기존 기록/계정 삭제 정책은 변경하지 않는다. authenticated만 본인이 follower인 행을 SELECT/INSERT/DELETE하며 UPDATE는 허용하지 않는다. INSERT는 공개 설정된 대상만 허용한다. 대상 프로필이 비공개가 되어도 기존 관계를 자동 제거하지 않고 소유자는 해제할 수 있다. 타인의 관계 열거·수정, anon 쓰기를 차단한다.

**following_travel_records:** authenticated 읽기 전용 security_invoker view다. 내부에서 follower_id=auth.uid() 관계, r.status=complete AND r.visibility=public을 고정하고 travel_records/locations RLS도 유지한다. 반환 필드는 기존 기록의 안전한 조회 필드와 location_id이며 사진은 public_photos와 photo-url을 사용한다. PostgREST FK 임베딩을 실제 HTTP로 검증한다. 기본 combined는 본인 complete 조회와 이 view를 합쳐 ID로 중복 제거한다. mine/following/public은 각각 본인/위 view/기존 공개 조회다. anon은 public만 사용한다.

**위치:** 장소 검색·상세·역지오코딩은 인증된 `geocode-location` Edge Function과 서버 Secret `GEOAPIFY_API_KEY`를 사용한다. 검색은 `id/name/address/latitude/longitude/provider` 배열, 상세는 `{provider:"geoapify",place_id}` 요청과 정규화된 위치 객체다. `locations`에는 nullable `address/provider_place_id/attribution`과 `source=geoapify`를 추가하며 기존 열·Google 장소 ID·데이터·RLS는 유지한다. Google 유래 좌표는 자동 변경하지 않고 지도 표시에서 제외한다. 소유자가 상세의 `위치 다시 확인`으로 검색·핀 보정 후 새 위치를 저장한다. EXIF/device/manual 좌표는 유지한다. 유효 EXIF 저장에는 외부 조회를 의무화하지 않는다. 숫자 좌표 입력 없이 장소 검색·핀 보정을 제공하고 오류 시 기존 입력을 유지한다.

**스탬프:** 기존 대표 좌표의 17개 지역 판정으로 본인 complete만 재계산한다. 별도 획득 테이블·보상 API는 추가하지 않는다. 도감/지도에서 친구·공개 범위를 보더라도 내 스탬프에 합산하지 않는다.

**접근성/비용:** DISAN의 대비 의미 토큰·48dp·320dp~태블릿·font scale 1.0/1.3/2.0·키보드/안전 영역·감소 설정을 따른다. 애니메이션 완료를 요청 실행의 조건으로 두지 않는다. 지도는 현재 화면에 필요한 썸네일을 우선 조회하고 만료 URL을 갱신한다. 필터/프로필 검색은 URL 인코딩·20개 페이지를 사용하고 관계는 사용자 ID로 식별한다. 지도 검색에는 서버 GEOAPIFY_API_KEY가 필요하며 프로필 사진 bucket은 추가하지 않는다. Geoapify 플랜·쿼터·예산/사용량을 검토한다. 기존 Google key를 보존하면 기존 제한을 해제하지 않는다.

검증 순서: 문서 확정 → additive migration/RLS·서버 계약 Red/Green/Refactor → 실제 Local HTTP → 웹 UI → Android 자체 APK 검증. 기존 공개 조회·소유자 프로필·압축/삭제/재시도 검사를 포함하고 신규 수용 결과와 구분한다.

### Android 에뮬레이터 실행·사진 계약

- 실제 프로젝트용 Android는 Expo Go 대신 `mytraveldex` scheme과 MapLibre 플러그인을 포함한 자체 APK를 설치한다. `npm --prefix frontend run android:configured`는 루트 .env의 공개 값만 사용해 release variant 테스트 APK를 빌드·설치한다. 로컬 테스트 환경과 비밀값은 변경하지 않는다. 이 APK는 개발용 서명이며 스토어 제출 빌드가 아니다.
- 실제 환경의 웹 실행은 기본 --no-dev로 고정해 SDK 54 개발용 virtual env가 frontend/.env.local을 우선 적용하는 문제를 피한다. Android APK도 production JS를 내장해 Metro와 독립적으로 실행한다.
- 기본 시스템 사진 선택에는 전체 라이브러리 권한을 선요청하지 않는다. 선택적 원본 경로에서만 사진·메타데이터 권한을 요청한다. 사진 위치 접근은 실시간 GPS 권한과 구분한다. 기간 입력·장소 검색/핀 보정을 제공하며 숫자 좌표 입력을 노출하지 않는다. 유효 EXIF의 촬영 위치는 외부 장소 조회 없이 유지한다. 앱에 카메라·마이크 권한을 추가하지 않는다.
- Expo ImagePicker와 MediaLibrary로 선택 사진의 EXIF/위치를 읽는다. DateTimeOriginal을 우선하고 유효한 촬영 날짜의 최소/최대를 기간으로, 표시 순서상 첫 유효 GPS를 대표 위치로 제안한다. 모든 사진에 유효 GPS가 없으면 수동 위치를 요구한다. Android가 이미 부호를 적용한 GPS를 다시 반전하지 않는다.
- 별도 원본 파일 선택에서 Android 전체 사진 접근을 허용하면 Expo DocumentPicker의 `ACTION_OPEN_DOCUMENT`로 MediaStore 문서 ID를 얻고 MediaLibrary로 허용된 원본 GPS를 조회한다. 기본 Photo Picker/클라우드 URI는 asset ID가 없고 GPS를 0·빈 방향값으로 마스킹할 수 있다. 제한 접근에서는 ImagePicker를 사용하고 마스킹된 GPS는 `null`로 처리한다. 실제 0도 좌표와 구분한다. Android의 GET_CONTENT 자동 Photo Picker 전환 때문에 ImagePicker의 legacy 옵션만으로는 보장하지 않는다.
- 원본 대신 압축본만 보존한다는 사용자 결정에 따라 새 업로드는 JPEG 보관본(긴 변 2048px·최대 5 MiB, 초기 quality 0.8)과 JPEG 썸네일(512px·512 KiB)만 저장한다. 원본 파일은 업로드하지 않는다. 압축 전에 추출한 메타데이터를 DB에 저장하고 이미지 파일에서는 EXIF를 제거한다. 원본을 서버에서 복원할 수 없음을 UI에 안내한다.
- `original_path`, `original.jpg`, variant `original`은 기존 API 호환 이름을 유지하되 새 클라이언트에서는 압축 보관본을 의미한다. width/height/file_size_bytes는 압축된 실제 파일 기준이다. 기존 서버의 JPEG/PNG·20 MiB 제한과 기존 저장 데이터는 유지한다.
- Android 원본 파일 경로는 원본 URI에서 MediaStore ID·EXIF를 먼저 확보하고 캐시 복사본의 존재·양수 파일 크기·이미지 크기를 검사한다. 실패하면 해당 캐시를 정리하고 기존 입력을 유지한다. 압축 결과의 실제 긴 변도 검사하고 초과 시 선택 URI에서 다시 리사이즈한다.

선택기 계약은 [Expo SDK 54 DocumentPicker의 ACTION_OPEN_DOCUMENT 구현](https://github.com/expo/expo/blob/sdk-54/packages/expo-document-picker/android/src/main/java/expo/modules/documentpicker/DocumentPickerModule.kt)을 따른다. 웹에서는 기존 ImagePicker를 사용한다.

### 현재 프로토타입 홈 시·도 지도 계약

웹 연결에 사용하는 `photo-url`, `cleanup-storage`, `geocode-location`은 OPTIONS preflight와 공통 CORS 응답을 제공한다. 실제 원격 Relay가 이를 대신 처리한다고 가정하지 않는다. CORS 응답과 별도로 각 함수의 사용자 JWT 또는 서버 전용 자격 검증을 유지한다.

- 홈/지도 탭은 상·하단 탐색을 제외한 전체 영역을 채우는 MapLibre 로컬 GeoJSON 지도로 통합한다. `react-native-svg`는 실패 시 국내 대체 보기에 사용한다. 작성·상세 위치 보정도 MapLibre와 Geoapify를 사용한다.
- WGS84 GeoJSON Polygon/MultiPolygon과 내부 링을 보존하고 Mercator 투영으로 공통 SVG 좌표를 만든다. 도·특별/광역/특별자치시를 포함한 17개 지역을 구분한다. 오프라인 번들에 경계를 포함하며 실행 시 외부 경계 API를 호출하지 않는다.
- 경계 출처는 southkorea-maps가 배포한 KOSTAT 2018 시·도 경계다. 출처·라이선스·단순화/반올림 내용을 함께 제공한다. 법정 최신 경계·측량·길 안내 정확도를 보장하는 데이터로 사용하지 않는다.
- 완료 기록의 대표 좌표를 Polygon/MultiPolygon과 hole을 고려해 지역에 배정하고 권한이 허용한 현재 조회 결과만 집계한다. 공개 사진 EXIF·원본은 사용하지 않는다. 대한민국 밖 좌표는 국내 방문 수에 포함하지 않는다.
- 사진 추가 진입점은 하단 + 하나로 통합한다. 필터·기록 목록·초안 복구는 여행도감에 유지하며 기존 CRUD·업로드·완료·삭제 계약은 유지한다.
- 실제 환경 실행과 로컬 회귀 실행의 설정을 분리한다. 실제 Google Provider 비활성·누락 테이블·관리 권한 오류를 진단하고 성공으로 위장하지 않는다. 원격 migration 전 대상과 dry-run을 검토한다.

여행가봥 UI 구현은 `DISAN.md`와 위 vNext 계약을 따른다. 기존 PostgREST·RPC·Storage 및 OAuth 교환 소유권을 유지하면서 신규 공개 프로필·팔로우 계약을 추가한다. 신규 화면·권한·위치 동작은 TEST_CASE의 별도 실행 증거로 검증한다. Android 인증 검증은 `mytraveldex` scheme을 포함한 자체 앱 빌드에서 수행한다.

백팩 로고와 탐색 아이콘은 SDK 54 호환 `react-native-svg`로 Android/Web에서 동일하게 그린다. 프론트엔드 Auth 단위 검사도 포함하므로 전체 검증 전에는 루트와 `frontend/` 양쪽에서 `npm ci`를 실행한다. 기존 순수 백엔드 인증 테스트는 `npm run test:auth`로 따로 실행할 수 있다.

### 클라이언트

- React Native
- Expo
- TypeScript
- Expo Router
- 웹 실행은 Expo Web을 사용한다.

### 백엔드

- Supabase Auth
- Supabase PostgreSQL
- Supabase Storage
- Supabase PostgREST 자동 생성 REST API
- 필요한 경우에만 Supabase Edge Functions를 사용한다.

### 외부 서비스

- Google OAuth
- MapLibre Native 11.5.1 / MapLibre GL JS 6.16.0 + Geoapify

### 테스트

현재 실행 기반은 루트 package.json·Vitest·Playwright 설정, `backend/tests/`, `frontend/e2e/`, `backend/supabase/config.toml`이다. Node.js 24 이상에서 `npm ci`, `npm run backend:start`, `npx supabase migration up --local --workdir backend`를 실행하고 별도 터미널에서 `npx supabase functions serve --workdir backend`를 구동한 뒤 `npm test`로 검증한다. CLI 2.122.1·Vitest 4.1.12·Vite 7.3.7을 고정한다. Expo SDK 54·React 19·React Native 0.81 기반 프로토타입은 `frontend/`에서 실행한다. 실제 Google 로그인은 TC-EXT-004의 별도 외부 수용 항목이다. 실행 범위와 남은 조건은 TEST_CASE 마지막 이력을 따른다.

- Vitest: 백엔드 도메인·권한·통합 테스트
- Playwright: 웹 브라우저 E2E 테스트
- Supabase Local Development: 로컬 DB·Auth·Storage 검증
- Android Studio Emulator: Android 권한·딥링크·네이티브 동작 검증

## 2. 시스템 구성

```text
React Native / Expo
        ├── Supabase Auth
        ├── Supabase PostgREST ── PostgreSQL
        ├── Supabase Storage
        ├── Edge Functions (선택)
        └── MapLibre + 로컬 GeoJSON / Geoapify 검색
```

일반 CRUD는 PostgREST와 RLS를 사용한다. 다음 경우에만 Edge Function을 사용한다.

- service role key가 필요한 작업
- Geoapify 서버 Secret을 보호하는 장소 검색·상세·역지오코딩
- 신뢰할 수 없는 클라이언트 입력을 서버에서 재검증해야 하는 작업
- 이미지 후처리·고아 파일 정리 등 비동기 작업

## 3. 데이터 모델

현재 구현 상태: 인증·사진·Storage·공개 조회·대표사진·삭제·공유 위치와 Expo 프로토타입이 구현되어 있다. `photo-url`, `cleanup-storage`, `geocode-location`을 로컬 `supabase functions serve --workdir backend`로 실행한다. 사진 INSERT는 부모 기록 잠금·소유권·경로·실제 객체 크기/MIME·개수/해상도 메타데이터를 검증한다. Storage 테이블에 사용자 constraint를 추가하지 않고 INSERT 정책으로 썸네일 제한을 강제한다. 고아 정리 큐에는 5분 lease를 두고 재시도한다. 운영 스케줄러의 1분 주기 호출과 Secret 등록은 배포 환경에서 별도 구성해야 한다. 자동 테스트의 통과를 외부 OAuth·실기기·전체 하위 수용 조건 완료로 해석하지 않는다.

### 3.1 `profiles`

| 필드 | 타입 | 규칙 |
|---|---|---|
| `id` | `uuid` | `auth.users.id`와 동일한 PK |
| `display_name` | `text` | nullable |
| `avatar_url` | `text` | nullable |
| `created_at` | `timestamptz` | 서버 기본값 |
| `updated_at` | `timestamptz` | 변경 시 갱신 |

`auth.users`는 Supabase Auth가 관리하고, 애플리케이션 프로필은 `profiles`에 둔다.

### 3.2 `locations`

| 필드 | 타입 | 규칙 |
|---|---|---|
| `id` | `uuid` | PK |
| `latitude` | `numeric` | -90 이상 90 이하 |
| `owner_id` | `uuid` | 생성자, `profiles.id` FK, not null, 변경 불가 |
| `longitude` | `numeric` | -180 이상 180 이하 |
| `place_name` | `text` | nullable |
| `google_place_id` | `text` | nullable, 기존 Google 장소 식별자 보존 |
| `address` | `text` | nullable, 공급자가 반환한 주소 |
| `provider_place_id` | `text` | nullable, Geoapify 장소 식별자 |
| `attribution` | `text` | nullable, 공급자 출처 표시 |
| `country_code` | `text` | nullable, ISO 국가 코드 |
| `country_name` | `text` | nullable |
| `region_name` | `text` | nullable, 시·도·주 등 |
| `city_name` | `text` | nullable |
| `source` | `text` | `exif`, `device`, `manual`, `google`, `geoapify` 중 하나 |
| `created_at` | `timestamptz` | 서버 기본값 |

### 3.3 `travel_records`

| 필드 | 타입 | 규칙 |
|---|---|---|
| `id` | `uuid` | PK |
| `owner_id` | `uuid` | `profiles.id` FK, not null |
| `title` | `text` | nullable, 길이 제한 |
| `content` | `text` | nullable, 길이 제한 |
| `start_date` | `date` | not null, `end_date` 이하 |
| `end_date` | `date` | not null, `start_date` 이상 |
| `location_id` | `uuid` | `locations.id` FK, not null |
| `visibility` | `text` | `private` 또는 `public`, 기본 `private` |
| `status` | `text` | `draft` 또는 `complete`, 기본 `draft` |
| `created_at` | `timestamptz` | 서버 기본값 |
| `updated_at` | `timestamptz` | 변경 시 갱신 |

### 3.4 `photos`

| 필드 | 타입 | 규칙 |
|---|---|---|
| `id` | `uuid` | PK |
| `travel_record_id` | `uuid` | `travel_records.id` FK, cascade 삭제 |
| `owner_id` | `uuid` | 업로드 사용자 ID |
| `original_path` | `text` | Storage 경로, not null |
| `thumbnail_path` | `text` | Storage 경로, not null |
| `is_cover` | `boolean` | not null, 기본 `false`, 여행 기록별 최대 하나 |
| `display_order` | `integer` | not null, 기본 `0`, 0 이상 |
| `captured_at` | `timestamptz` | EXIF 또는 수동값, nullable |
| `captured_date` | `date` | 촬영지 현지 날짜 또는 수동 날짜, 집계 기준, nullable |
| `exif_latitude` | `numeric` | nullable |
| `exif_longitude` | `numeric` | nullable |
| `width` | `integer` | nullable |
| `height` | `integer` | nullable |
| `mime_type` | `text` | 허용 이미지 MIME만 |
| `file_size_bytes` | `bigint` | 양수 |
| `created_at` | `timestamptz` | 서버 기본값 |

사진의 최종 기록 위치는 `travel_records.location_id`가 담당한다. EXIF 원본 좌표는 감사·재처리를 위해 `photos`에 선택적으로 보존한다.

### 3.5 필수 조건과 인덱스

- 여행 기록은 먼저 `draft`로 생성하고, 사진 하나 이상·`start_date`·`end_date`·`location_id`가 준비된 경우에만 원자적으로 `complete`로 전환한다.
- `draft`는 소유자에게만 조회되며 공개 목록·공개 상세에는 반환하지 않는다.
- `start_date <= end_date` check constraint를 적용한다.
- `captured_date`의 최소·최대를 기간 초깃값으로 제안한다. 수동 확정 기간을 우선하고 사진 편집 시 자동 덮어쓰지 않는다. 오프셋 없는 EXIF는 날짜만 보존하고 `captured_at`은 null로 둔다.
- 유효한 사진 촬영일이 모두 없으면 사용자가 `start_date`와 `end_date`를 직접 입력한다.
- 대표 `location_id`는 선택 순서상 첫 유효 GPS를 우선 사용한다. 모든 사진에 유효 GPS가 없으면 수동 위치 입력 전까지 기록을 완료하지 않는다.
- `photos.is_cover = true`에 대해 `travel_record_id`별 부분 unique index를 생성해 대표사진을 최대 한 장으로 제한한다.
- 대표사진을 선택하지 않으면 첫 번째 업로드 사진을 대표사진으로 지정한다.
- `travel_records(owner_id, start_date, end_date)`를 생성해 사용자별 기간 필터를 지원한다.
- `travel_records(status, visibility, start_date, end_date)`를 생성해 완료된 공개 기록 필터를 지원한다.
- `locations(country_code, region_name, city_name)`을 생성해 지역 필터를 지원한다.
- `photos(travel_record_id, is_cover)`를 생성해 대표사진 조회를 지원한다.
- 사진 최소 한 장 조건은 일반 FK만으로 보장되지 않으므로 `finalize_travel_record` DB 함수에서 잠금·검증·상태 전환을 한 트랜잭션으로 처리한다.

- 완료 함수는 소유자를 확인하고 원본·썸네일의 Storage 객체 존재·소유 경로·크기·MIME, 사진 수 1~20장, 대표사진을 검증한다. 대표사진이 없으면 최소 `display_order` 사진을 지정한다. 재호출은 변경 없이 완료 기록을 반환한다.
- `display_order`는 기록별 중복 없는 0 이상 정수다. 최초 순서는 사용자가 확정하며 업로드 완료 시각을 사용하지 않는다.
- `set_cover_photo`, `delete_photo`, `delete_travel_record` 함수와 완료 함수는 동일 부모 기록을 잠근다. 완료 기록의 마지막 사진 삭제는 거부하고 대표사진 삭제 시 남은 첫 사진을 지정한다.
- 일반 쓰기로 `status`, 소유자, 사진의 연결 기록·파일 경로·대표사진을 바꾸지 못하도록 권한과 DB 검증을 적용한다. DB 직접 DML에도 동일 무결성 검증을 적용한다.
- 원본 JPEG/PNG 최대 20 MiB·40메가픽셀, 썸네일 JPEG 최대 512 KiB·긴 변 512px, 제목 100자·내용 5,000자다. 파일 크기·MIME은 Storage에서도 제한한다. 디코딩·해상도·손상 여부는 클라이언트 검사로 명시하고, 서버의 실제 파일 내용 검사로 보장한다고 주장하지 않는다.

### 3.6 파일 정리 작업

서버 전용 `storage_cleanup_jobs`에 `id`, `owner_id`, `bucket_id`, `object_path`, `attempts`, `last_error`, `next_attempt_at`, `created_at`을 저장한다. 공개 Data API 접근은 금지한다. 파일 경로별 작업은 중복 등록해도 하나의 대기 작업으로 취급한다. 서버 스케줄러는 1분마다 정리 함수를 호출하고 처리 성공한 작업은 제거한다. 스케줄 호출은 서버 자격증명으로 인증하고 일반 사용자·anon의 실행은 거부한다.

기록·사진 삭제 함수는 경로 보존·작업 등록·메타데이터 삭제를 한 트랜잭션으로 처리한다. 서버 전용 `cleanup-storage` Edge Function을 주기 실행해 Storage API로 삭제하며, 객체 없음도 성공이다. 실패는 1분·5분·30분·이후 1시간 간격으로 재시도하고 오류를 추적한다. 처리 중 같은 작업을 중복 수행하지 않도록 작업 잠금을 사용한다.

24시간 이상 변경 없는 `draft`는 만료 정리 대상으로 삼고 재개 시 만료를 안내한다. 업로드는 소유자의 활성 초안 또는 존재하는 기록에만 허용하고 연결 전 파일은 24시간 유예 후 정리한다. 업로드 재시도는 동일 UUID 경로의 기존 파일을 확인해 재사용하며 덮어쓰지 않는다. 장기 업로드는 초안 활동 시각을 갱신한다.

## 4. 관계와 삭제 정책

```text
auth.users 1 ── 1 profiles
profiles  1 ── N travel_records
travel_records 1 ── N photos
travel_records N ── 1 locations
```

- 프로필 삭제 시 소유자 데이터 삭제 정책은 운영 전 확정하되, MVP에서는 명시적 삭제 작업으로 처리한다.
- 여행 기록 삭제 시 연결된 `photos` DB 레코드는 cascade 삭제한다.
- Storage 파일은 DB cascade만으로 삭제되지 않으므로 삭제 작업에서 원본·썸네일을 함께 삭제한다.
- DB 삭제 전에 파일 정리 작업을 같은 트랜잭션으로 등록한다. Storage 실패는 보존된 작업으로 재시도한다.
- `locations`는 여러 여행 기록에서 재사용할 수 있으므로 여행 기록 삭제 시 위치 레코드를 자동 삭제하지 않는다.

## 5. RLS 권한 정책

### `profiles`

- 본인 프로필만 조회·수정
- 신규 프로필은 Auth 사용자 생성 흐름에서만 생성

### `travel_records`

- `select`: 소유자이거나 `status = complete AND visibility = public`
- `insert`: `owner_id = auth.uid()`이고 생성 상태는 `draft`다.
- `update`: `owner_id = auth.uid()`
- `delete`: 소유자의 `delete_travel_record` 함수만 허용, 직접 DELETE는 금지

완료 전환은 일반 `PATCH`로 허용하지 않고 `finalize_travel_record(record_id)` 함수가 필수값·사진 수·대표사진을 검증한 뒤 수행한다.

### `photos`

- 기본 테이블 `select`: 연결된 여행 기록의 소유자만
- `insert`: `owner_id = auth.uid()`이고 연결 기록의 소유자
- `update`: 소유자만, 보호 필드는 전용 함수로만 변경
- `delete`: 소유자의 삭제 함수로만 수행
- `is_cover = true`인 사진은 연결된 여행 기록별 하나만 허용한다.

공개 사진 응답은 읽기 전용 `public_photos` view로 제한한다. 필드는 `id`, `travel_record_id`, `thumbnail_path`, `is_cover`, `display_order`, `captured_date`만 허용한다. 이 view는 기본 테이블의 소유자 전용 RLS와 별도로 작동하도록 제한된 view 소유자 권한을 사용하며, 내부에 `complete AND public` 조건을 고정한다. `security_barrier`를 적용하고 anon·authenticated에는 SELECT만 부여한다. 이 예외는 해당 공개 projection에만 적용하며 다른 view의 RLS 우회를 허용하지 않는다. 기본 테이블·관계 조회의 민감 필드 우회 테스트가 필수다.

### `locations`

- 생성 시 `owner_id = auth.uid()`; 생성자는 연결 전 위치도 조회할 수 있다.
- 그 외 조회는 연결된 `complete AND public` 기록이 있을 때만 허용한다. 기록 소유자는 자신이 참조하는 위치를 조회할 수 있다.
- 좌표를 포함한 위치는 생성 후 불변이다. 보정 시 소유자가 새 위치를 생성해 기록에 연결하며 공유 위치를 직접 수정하지 않는다.
- 새 연결은 본인이 만든 위치 또는 이미 공개 조회 가능한 위치만 허용한다. 비공개 위치 UUID를 추측해 연결할 수 없다.

RLS 우회가 필요한 서버 작업은 service role key를 Edge Function 내부에서만 사용한다.

DB의 권한 상승 함수는 호출자 `auth.uid()`를 명시적으로 검증하고 고정 `search_path`와 스키마 한정 이름을 사용한다. PUBLIC 실행 권한을 회수하고 필요한 역할에만 EXECUTE를 부여한다. 정리 작업은 클라이언트에서 호출할 수 없다.

## 6. REST API 계약

PostgREST 자동 생성 API를 기본으로 사용한다.

| 작업 | 자원 | 권한 |
|---|---|---|
| 목록 조회 | `GET /rest/v1/travel_records` | RLS 적용 |
| 상세 조회 | `GET /rest/v1/travel_records?id=eq.{id}` | RLS 적용 |
| 생성 | `POST /rest/v1/travel_records` | 인증·소유자 검증 |
| 수정 | `PATCH /rest/v1/travel_records?id=eq.{id}` | 소유자만 |
| 삭제 | `POST /rest/v1/rpc/delete_travel_record` | 소유자만, 파일 정리 등록과 DB 삭제 원자 처리 |
| 사진 조회 | `GET /rest/v1/photos?travel_record_id=eq.{id}` | 기록 RLS 적용 |
| 공개 사진 조회 | `GET /rest/v1/public_photos?travel_record_id=eq.{id}` | 고정 공개 필드·complete/public 조건 |
| 위치 생성 | `POST /rest/v1/locations` | 인증 사용자 |
| 기간 필터 | `GET /rest/v1/travel_records?start_date=lte.{date}&end_date=gte.{date}` | 지정일을 포함하는 기록, RLS 적용 |
| 공개 기록 지역 필터 | `GET /rest/v1/travel_records?status=eq.complete&visibility=eq.public&select=...&locations.region_name=eq.{region}` | 완료된 공개 기록·지역 조건을 모두 적용 |
| 기록 완료 | `POST /rest/v1/rpc/finalize_travel_record` | 소유자, 필수값·사진·대표사진 검증 후 `complete` 전환 |

사진 삭제는 `rpc/delete_photo`, 대표사진 변경은 `rpc/set_cover_photo`를 사용하며 요청·응답은 API_SPEC를 따른다. 직접 DELETE는 앱 계약에서 허용하지 않는다.

클라이언트에는 `anon key`만 제공한다. service role key는 절대 노출하지 않는다.

## 7. Storage 정책

버킷은 최소 다음 논리 영역을 사용한다.

- `travel-photos`: 압축 보관본과 썸네일. `original_path`는 기존 API 호환 이름이며 새 업로드는 선택 원본을 보존하지 않는다.

권장 경로:

```text
{owner_id}/{travel_record_id}/{photo_id}/original.{extension}
{owner_id}/{travel_record_id}/{photo_id}/thumbnail.{extension}
```

- 파일명은 사용자 입력값을 사용하지 않는다.
- 버킷은 private이다. 새 파일 업로드는 인증 소유자의 활성 기록 경로에만 허용한다. 등록된 파일 DELETE·UPDATE·upsert는 클라이언트에서 금지하고 정리 서버만 삭제한다.
- MIME type과 파일 크기를 검증한다.
- 목록에서는 썸네일 signed URL을 사용한다.
- 공개 기록의 파일만 공개 조회 정책에 따라 제공한다.
- 공개 기록은 썸네일만 공개 응답에 포함하고 원본은 signed URL 또는 인증 접근으로 제한한다.
- 공개 사진 조회는 `public_photos` view로 제한하고 EXIF 정밀 좌표와 원본 경로를 반환하지 않는다.
- 비공개 기록 파일은 소유자 세션을 검증한 서버 발급 signed URL로 제공한다.
- 원본 signed URL은 소유자에게만, 썸네일은 소유자 또는 완료된 공개 기록 조회자에게 발급한다. 만료는 최대 300초로 제한하고 캐시 설정도 함께 검증한다. 비공개 전환 후 새 URL 발급은 차단하지만 기존 URL·다운로드 파일의 즉시 회수는 보장하지 않는다.
- 최대 만료와 공개 권한은 `photo-url` Edge Function이 `photo_id`, `variant`를 재검증해 강제한다. 클라이언트의 Storage SELECT/sign 권한은 부여하지 않으며 서버가 URL을 발급한다. API_SPEC의 signed_url·expires_at 응답을 사용한다. Edge는 세션을 신뢰하기 전에 검증하고 anon은 공개 완료 썸네일만 허용한다.

## 8. 사진·EXIF 처리

1. 클라이언트가 사진을 선택한다.
2. Android/iOS에서 EXIF를 읽고 웹에서는 업로드 가능한 `File`을 확보한다.
3. 촬영일·GPS가 있으면 초깃값으로 표시한다.
4. 사진들의 촬영일 중 최소·최대 날짜를 여행 기간 초깃값으로 적용한다.
5. 선택 순서상 첫 유효 GPS를 대표 위치 초깃값으로 적용한다.
6. 사용자가 값을 수정하거나 지도에서 위치를 선택한다.
7. 기간·위치를 확정한 뒤 draft 기록을 생성한다. Expo 클라이언트가 EXIF 메타데이터를 먼저 읽고 EXIF를 제거한 압축 JPEG 보관본과 썸네일을 생성한다.
8. 압축 보관본과 썸네일만 Storage에 업로드하고 사진 메타데이터를 저장한다. original_path와 original.jpg는 호환성 이름이며 새 데이터의 원본 파일을 의미하지 않는다. width·height·file_size_bytes는 실제 압축 보관본 기준이다.
9. 완료 RPC로 검증한 뒤 complete로 전환한다.

정책:

- EXIF GPS가 없으면 실패가 아니라 `null`로 처리한다.
- iOS·메신저·편집 앱에서 GPS가 제거될 수 있음을 고려한다.
- 최종 여행 위치는 수동 입력값을 우선한다.
- 선택 순서상 첫 유효 GPS를 대표 위치 기본값으로 사용하고 각 사진의 EXIF 정보도 보존한다.
- MVP 사진 압축과 썸네일 생성은 Expo 클라이언트에서 수행한다.
- Edge Function의 서버 측 압축·검증은 클라이언트 우회 방지나 고급 이미지 처리가 필요할 때만 도입한다.
- 원본 EXIF 파일을 별도 보존하지 않고 촬영일·촬영 시각·GPS 등 필요한 필드만 소유자 전용 DB에 저장한다.

## 9. 인증·지도 연동

### Google OAuth

- Supabase Auth의 Google provider를 사용한다.
- 웹·Android·추후 iOS의 OAuth Client ID를 분리 등록한다.
- 리디렉션 URL은 환경별로 관리한다.
- OAuth 토큰은 앱이 직접 장기 보관하지 않고 Supabase 세션 관리에 위임한다.

### MapLibre·Geoapify

상단 전환 계약과 14.4의 웹 worker 설정을 따른다. 지도 스타일·경계는 로컬 자산이며 검색·상세·역지오코딩만 서버 Geoapify를 호출한다. 외부 키는 클라이언트에 전달하지 않는다.

## 10. 환경변수와 비밀정보

클라이언트 공개 가능 값:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- 현재 MapLibre 로컬 스타일은 지도 브라우저 키가 필요 없다. 기존 Google 지도 변수는 deprecated 호환 항목이다.

서버 전용 값:

- `SUPABASE_SERVICE_ROLE_KEY`
- Google OAuth Client Secret
- `GEOAPIFY_API_KEY` (Supabase Edge Function Secret)

`.env` 파일과 비밀키는 Git에 커밋하지 않는다. 환경별 개발·테스트·운영 값을 분리한다.

## 11. 오류 처리

기록 생성 응답 유실 복구: 클라이언트는 기록 POST 전에 생성 UUID와 위치 ID를 작성 상태에 보존한다. 재시도 시 본인 기록을 같은 UUID로 조회해 존재하면 이어서 수정·업로드하고, 없으면 같은 UUID로 생성한다. 서버가 이미 생성한 draft를 새 UUID로 중복 생성하지 않는다. 사진/파일/완료 응답 유실도 동일 사진 UUID·경로와 완료 RPC의 멱등성을 사용한다.

오류 종류를 다음처럼 구분한다.

- `UNAUTHENTICATED`: 로그인 세션 없음
- `FORBIDDEN`: RLS 또는 소유권 위반
- `VALIDATION_ERROR`: 필수값·형식·범위 오류
- `NOT_FOUND`: 존재하지 않거나 접근할 수 없는 리소스
- `UPLOAD_FAILED`: Storage 업로드 실패
- `EXTERNAL_SERVICE_ERROR`: Google OAuth·Geoapify 등 외부 서비스 실패
- `INTERNAL_ERROR`: 예상하지 못한 서버 오류

사용자에게는 이해 가능한 한국어 안내를 제공하되, 외부 서비스가 반환한 원문 에러는 로깅·디버깅 맥락에서 원문을 보존한다.

## 12. 테스트 전략

필수 개발 게이트: 1단계 백엔드 → 2단계 프론트엔드 HTTP 통신 → 3단계 프론트엔드 프로토타입. 각 단계는 Red → Green → Refactor를 반복하고 이전 단계 회귀 테스트가 통과해야 다음 단계로 이동한다. 상세 TC·요구사항 대응은 `TEST_CASE.md`를 기준으로 한다.

### 백엔드: Vitest + Supabase Local

#### 인증·프로필

- Google OAuth 인증 후 Supabase 사용자 ID와 `profiles.id`가 일치하는지 확인
- 인증 없는 요청 차단
- 잘못된 사용자 ID 또는 위조된 `owner_id` 차단

#### 사진·Storage

- 인증 사용자가 여러 사진을 업로드할 수 있는지 확인
- 원본과 압축 썸네일이 Storage에 생성되는지 확인
- 압축 후 허용 MIME type·파일 크기·이미지 크기가 저장되는지 확인
- 사진 원본·썸네일 경로와 `photos` 레코드가 연결되는지 확인
- EXIF 촬영일·GPS·이미지 크기·MIME type·파일 크기 조회 및 저장
- EXIF 값이 없는 사진에서 nullable 메타데이터와 수동 입력을 허용
- Storage 경로의 소유권 검증
- Storage 업로드 실패 시 DB 레코드가 완료 상태로 남지 않는지 확인
- DB 저장 실패 시 Storage 고아 파일 정리 대상이 되는지 확인

#### 여행 기록 생성·집계

- 사진이 0장인 초안의 완료 전환을 차단
- 제목 없이도 여행 기록 생성
- `start_date`와 `end_date`가 모두 저장되는지 확인
- 여러 사진의 captured_date 최소·최대를 기간 초깃값으로 제안하고 수동 최종값을 저장하는지 확인
- 촬영일이 없는 사진만 있을 때 수동 시작일·종료일을 허용
- 일부 사진에만 촬영일이 있을 때 유효한 날짜만 집계
- 선택 순서상 첫 유효 GPS가 대표 `location_id`로 적용되는지 확인
- 모든 사진에 유효 GPS가 없을 때 수동 위치를 요구
- 위도·경도 범위 및 `start_date <= end_date` 검증
- 완료 시 대표사진 미지정이면 표시 순서 첫 사진이 `is_cover = true`가 되는지 확인
- 한 여행 기록에 대표사진이 두 개 이상 저장되지 않는지 확인

#### RLS·조회

- 소유자의 여행 기록 CRUD 성공
- 소유자가 자신의 ID로 여행 기록·사진·위치 정보를 조회
- 타인의 비공개 기록과 연결 사진 조회 차단
- 타인의 공개 기록과 연결 사진 조회 허용
- 다른 사용자가 타인의 기록을 수정·삭제하지 못하는지 확인
- 다른 사용자 ID를 요청해도 전체 DB가 노출되지 않는지 확인
- 날짜 범위 필터가 올바른 기록만 반환하는지 확인
- 지역 필터가 올바른 기록만 반환하는지 확인

#### 관계·삭제

- 기록 삭제 후 연결된 `photos` DB 레코드가 cascade 삭제
- 기록 삭제 전 경로/작업 등록과 DB 삭제가 원자적으로 수행되고 서버가 Storage 삭제를 재시도
- 위치가 여러 기록에서 공유될 때 기록 삭제가 위치를 임의로 삭제하지 않는지 확인
- 삭제 중 일부 실패가 발생해도 고아 파일 정리 대상으로 추적되는지 확인

#### 외부 API 경계

- Geoapify 장소 검색·역지오코딩 호출은 외부 API 통합 테스트 또는 mock으로 분리
- Geoapify API key 오류·쿼터 초과를 `EXTERNAL_SERVICE_ERROR`로 변환
- Google OAuth 자체 성공 여부는 provider 설정 검증으로 확인하고, DB 테스트에서는 발급된 Supabase 세션을 사용

TDD 순서:

1. 실패하는 테스트 작성
2. 최소 구현
3. 테스트 통과 확인
4. 리팩터링

### 2단계 프론트엔드 HTTP 통신: Vitest + Supabase Local

화면 없이 실제 프론트엔드 요청 코드를 로컬 Auth·PostgREST·Storage에 연결한다. 로그인 세션·공개/소유자 조회·업로드·완료·대표사진 교체·삭제·오류 매핑·재시도를 테스트한다. Google OAuth·Geoapify는 외부 경계만 mock 또는 별도 테스트 환경으로 분리하며, 자체 백엔드 통신을 mock만으로 통과 처리하지 않는다.

### 3단계 프론트엔드 프로토타입: Playwright + Expo Web

검증 대상:

- 로그인 UI와 OAuth 시작
- 여행 기록 CRUD 화면
- 사진 업로드·EXIF 표시·수동 수정
- 지도 표시·위치 선택
- 공개 상태 전환
- 오류·권한 거부 UI
- 반응형 레이아웃

웹에서 대체하는 것:

- 파일 fixture로 갤러리 입력 대체
- mock 위치로 GPS 대체
- OAuth callback fixture 또는 테스트 계정 사용

### Android: Android Studio Emulator 및 실제 기기

검증 대상:

- 실제 앱 빌드와 설치
- Google OAuth 딥링크 복귀
- 카메라·갤러리 권한
- EXIF 사진과 EXIF 없는 사진
- 정확한 위치·대략적 위치 권한
- 지도 현재 위치
- 앱 재실행 후 세션 유지
- 회전과 화면 크기
- 네트워크 불안정
- Storage 업로드·다운로드
- 실제 기기 GPS와 사진 메타데이터

## 13. 모니터링·비용 관리

- Supabase DB 용량, Storage 용량, Egress, MAU를 모니터링한다.
- Geoapify 플랜·호출량·쿼터·비용을 확인한다.
- 업로드 파일 크기와 이미지 해상도를 제한한다.
- 실패한 비동기 작업과 고아 Storage 파일을 추적한다.
- 무료 플랜의 최신 한도와 과금 조건은 배포 전 공식 요금표로 재확인한다.

## 14. 초기 설정 절차

### 14.1 Supabase

1. Supabase 계정과 프로젝트를 생성한다.
2. 개발·테스트·운영 프로젝트 또는 명확히 분리된 환경을 만든다.
3. 서비스 Region은 주요 사용자와 가까운 위치를 우선하고, 데이터 보관 요구사항을 확인한다.
4. Auth, Database, Storage를 활성화한다.
5. 로컬에서 `supabase init`을 실행한다.
6. Docker 기반 로컬 서비스를 `supabase start`로 실행한다.
7. `supabase status`로 로컬 URL과 키를 확인한다.
8. 스키마 변경마다 `supabase migration new <migration_name>`으로 migration을 만든다.
9. `supabase db reset`으로 로컬 DB와 seed를 재현한다.
10. 원격 프로젝트는 `supabase link --project-ref <project_ref>`로 연결한다.
11. 기존 원격 스키마가 있으면 `supabase db pull`로 migration을 만든다.
12. `supabase db push --dry-run`으로 변경을 검토한 뒤 `supabase db push`를 실행한다.

로컬 테스트 DB와 운영 DB는 같은 프로젝트나 같은 키를 공유하지 않는다.

### 14.2 PostgreSQL

- `profiles`, `locations`, `travel_records`, `photos`와 서버 전용 `storage_cleanup_jobs`를 migration으로 생성한다.
- `visibility`와 `locations.source`에는 check constraint 또는 enum을 사용한다.
- 사용자·외래키·공개 상태·생성일 기준 조회에 필요한 index를 추가한다.
- 모든 주요 테이블에 `created_at`, 변경 가능한 테이블에 `updated_at`을 둔다.
- `travel_records.owner_id`, `photos.travel_record_id`에 foreign key를 둔다.
- 여행 기록 삭제 시 사진 DB 레코드는 cascade 삭제한다.
- Storage 파일은 DB cascade 대상이 아니므로 원본·썸네일 삭제를 별도로 처리한다.
- 삭제 전 같은 트랜잭션에 정리 작업을 등록하고 실패는 보존된 작업에서 재시도한다.
- 테이블 생성 후 RLS를 활성화하고 정책을 적용한다.

### 14.3 Google OAuth

1. Google Cloud 프로젝트를 생성한다.
2. OAuth consent screen과 사용자 범위를 설정한다.
3. Web OAuth Client ID를 생성한다.
4. Android OAuth Client ID에 package name과 SHA-1을 등록한다.
5. 추후 iOS OAuth Client ID에 bundle identifier를 등록한다.
6. Supabase Auth의 Google Provider에 Client ID와 Client Secret을 등록한다.
7. local·test·production Redirect URL을 분리한다.
8. Client Secret은 서버 전용 환경변수로 관리한다.

### 14.4 MapLibre·Geoapify 설정

MapLibre는 로컬 GeoJSON 스타일을 사용하므로 Google 지도 API 활성화·지도 key가 필요 없다. Geoapify 키는 Supabase `GEOAPIFY_API_KEY` Secret으로 설정하고 클라이언트에 전달하지 않는다. 기존 Google 지도 변수는 deprecated이며 과거 검사 도구 호환용으로만 남긴다. Google OAuth 설정은 14.3을 유지한다.

웹 6.16.0의 `import.meta`는 Expo Babel의 `unstable_transformImportMeta`로 변환한다. postinstall에서 worker와 공유 모듈을 설치 패키지로부터 `frontend/public/vendor/maplibre/`에 복사하고 `/vendor/maplibre/maplibre-gl-worker.mjs`로 worker URL을 지정해 Expo Web export에 포함한다. 외부 CDN을 사용하지 않는다. 5.24.0 다운그레이드는 보안 문제로 채택하지 않는다. 실제 번들·worker 로딩 검증 결과는 TEST_CASE 실행 이력을 따른다.

## 15. 환경변수 계약

사용자가 공개 공유를 승인한 EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY(anon/publishable만), GOOGLE_OAUTH_CLIENT_ID_WEB, GOOGLE_OAUTH_CLIENT_ID_ANDROID는 .env.example에 실제 공개값을 기록할 수 있다. 그 외 키·비밀번호는 placeholder로 유지하며 실제 .env와 서버 비밀값은 커밋하지 않는다.

### 공개 클라이언트 값

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
# Deprecated: 현재 지도에서 미사용, 기존 도구 호환용
EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY=your_restricted_web_maps_api_key
EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY=your_restricted_android_maps_api_key
EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY=your_restricted_ios_maps_api_key
EXPO_PUBLIC_APP_ENV=local
```

### 서버 전용 값

```env
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
GOOGLE_OAUTH_CLIENT_ID_WEB=your_web_oauth_client_id
GOOGLE_OAUTH_CLIENT_ID_ANDROID=your_android_oauth_client_id
GOOGLE_OAUTH_CLIENT_ID_IOS=your_ios_oauth_client_id
GOOGLE_OAUTH_CLIENT_SECRET=your_google_oauth_client_secret
GEOAPIFY_API_KEY=your_geoapify_server_key
# Deprecated: 기존 Google 검사 도구 전용, 현재 geocode-location에서 미사용
GOOGLE_MAPS_SERVER_API_KEY=your_restricted_server_maps_api_key
SUPABASE_PROJECT_REF=your_supabase_project_ref
SUPABASE_DB_PASSWORD=your_supabase_database_password
```

### Redirect URL 값

아래 기존 변수명은 유지한다. LOCAL 값은 Google Provider용 Supabase callback 예시이고 TEST·PRODUCTION 값은 앱 복귀 웹 URL 예시다. 같은 종류의 URL로 취급하지 않는다. 원격 Google Cloud에는 해당 Supabase 프로젝트의 `https://<project-ref>.supabase.co/auth/v1/callback`을 등록하고 앱 복귀 URL·Android deep link는 Supabase 허용 목록에 별도 등록한다. 환경별 실제 값을 혼용하지 않는다.

```env
GOOGLE_OAUTH_REDIRECT_URL_LOCAL=http://127.0.0.1:54321/auth/v1/callback
GOOGLE_OAUTH_REDIRECT_URL_TEST=https://your-test-domain.example/auth/callback
GOOGLE_OAUTH_REDIRECT_URL_PRODUCTION=https://your-production-domain.example/auth/callback
```

`SUPABASE_SERVICE_ROLE_KEY`, OAuth Client Secret, `GEOAPIFY_API_KEY`와 deprecated Google 서버 key는 앱 번들에 포함하지 않는다. `EXPO_PUBLIC_*` 값은 공개될 수 있으므로 반드시 제한된 key만 사용한다.

## 16. Supabase CLI 명령어

| 명령어 | 목적 | 실행 범위·주의사항 |
|---|---|---|
| `supabase init` | 로컬 Supabase 설정 생성 | 프로젝트 최초 1회 |
| `supabase start` | 로컬 Supabase 실행 | Docker 필요 가능 |
| `supabase status` | 로컬 서비스·키 확인 | 출력값을 공유하지 않음 |
| `supabase migration new <name>` | migration 생성 | 스키마 변경마다 사용 |
| `supabase db diff` | 로컬 스키마 차이 확인 | 결과 검토 후 migration 반영 |
| `supabase db reset` | 로컬 DB 초기화·seed 적용 | 운영 DB에서 실행 금지 |
| `supabase link --project-ref <ref>` | 원격 프로젝트 연결 | 프로젝트 ref 확인 |
| `supabase db pull` | 원격 스키마를 migration으로 가져오기 | Dashboard 변경 후 사용 |
| `supabase db push --dry-run` | 원격 반영 전 변경 확인 | 실제 변경 없음 |
| `supabase db push` | 원격 migration 적용 | 리뷰 후 실행 |
| `supabase gen types typescript --local` | 로컬 DB 타입 생성 | 구현 단계에서 출력 파일 관리 |
| `supabase functions deploy <name>` | Edge Function 배포 | 서버 환경변수 확인 |

## 17. 초기 설정 검증

- Supabase 로컬 서비스가 실행되는가
- Auth의 Google Provider가 활성화되는가
- Google Cloud의 redirect URI는 Supabase `/auth/v1/callback`이고, 로그인 후 앱 복귀 URL은 Supabase의 별도 허용 목록에 등록되어 있는가
- PostgREST 요청에 RLS가 적용되는가
- Storage 업로드와 signed URL 발급이 작동하는가
- Web 지도 key가 허용된 도메인에서 작동하는가
- Android 지도 key가 package name·SHA-1 제한에서 작동하는가
- API 제한 오류인 `REQUEST_DENIED`를 구분할 수 있는가
- 무료 한도와 비용 알림이 설정되어 있는가

## 18. 공식 참고 문서

- [Supabase CLI](https://supabase.com/features/cli)
- [Supabase CLI Reference](https://supabase.com/docs/reference/cli)
- [Supabase Managing Environments](https://supabase.com/docs/guides/deployment/managing-environments)
- [Google Maps APIs by Platform](https://developers.google.com/maps/apis-by-platform)
- [Google Maps API Security](https://developers.google.com/maps/api-security-best-practices)
- [Google OAuth 2.0](https://developers.google.com/identity/protocols/oauth2)
- [Supabase Google Auth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

## 19. 문서 일관성 유지

요구사항 변경 시 다음 순서로 모든 계약을 갱신한다.

1. `REQUIREMENT.md`의 요구사항 ID와 수용 기준을 변경한다.
2. `PRD.md`의 사용자 흐름·정책·MVP 범위를 반영한다.
3. `TRD.md`의 데이터 모델·API·RLS·환경변수·테스트를 반영한다.
4. `AGENTS.md`의 명령어·보안·워크플로우 영향 여부를 확인한다.
5. `.env.example`의 환경변수 변경 여부를 확인한다.
6. 테이블명, 상태값, Storage bucket, API 목록, 테스트 범위의 일관성을 검증한다.
7. 문서 검토가 끝난 뒤에만 구현 코드를 수정한다.

위치 비교 창 구현은 LocationPicker 컴포넌트에 두고 후보 데이터와 부모 폼의 확정 데이터를 분리한다. 상세 조회 후에는 주변 후보의 군집에 합치지 않고 선택한 장소 핀 하나만 표시한다. 검색 중인 목록의 후보는 아직 부모 위치가 아니며, 부모 폼은 명시 확정 콜백에서만 변경된다. TravelMap의 focus 좌표는 카메라 이동에만 사용하고 마커 원본 좌표를 변형하지 않는다.


## 17B — 바다 PNG 적용 계약 (2026-11-09)

FR-FIGMA-010: 실제 Batch01 cloud66/waves60/airplane70/boat68px 정사각 contain 슬롯을 양 플랫폼에 적용한다. 기존 바다 anchor 좌표와 지도를 유지한다. 기울기 비활성의 평면 Mercator 지도에서 각 이미지 외접원+8px가 실제 경계와 만나는 줌에서는 해당 장식을 숨겨 해안을 가리지 않는다. 카메라 이동 중에는 숨겨 이전 줌의 판정이 남지 않게 하고, 이동 종료 후 다시 판정한다. 줌9 이상과 위치보정 모드에서는 모두 숨긴다. 동일 이미지·크기·안전 판정을 공유하며 터치/접근성 제외·사진/군집/출처/카메라/실패fallback은 보존한다. 새 테마/산풀/서버변경은 이번조각에 넣지 않는다.


## 17C — 한 열 도감과 전체 탐색 계약 (2026-11-09)

FR-FIGMA-003 수용: Batch07 26:188의 한열 행(64px 대표사진/제목최대2줄/기간·장소·공개상태/오른쪽작성자·상세표시), 최대640px를 적용한다. 기존검색4정렬/기본시작일내림차순/지역선택/초안복구·작성·삭제/실제사진·유저ID·공개권한을 유지한다. 미리보기/상세에서돌아오면 도감스크롤을복원하고, 검색·정렬·조회범위·지역·초안모드·사용자전환은목록처음으로간다. 삭제후복귀는남은목록길이에맞게위치를제한한다.

기록조회는동일필터·안정ID동률정렬/최대100행요청과Content-Range의실제행수/총수를사용해다음offset을진행한다. 서버상한이더작아도실제반환수만큼전진하며끝까지받고ID중복을제거한다. 한읽기순회는시작시bearer를고정해계정전환후새사용자권한으로옛목록을이어읽지않고,Home의listRequest/owner세대guard가옛응답표시를거부한다. 서버동시수정의원자적스냅샷은보장하지않고새로고침으로재조회한다. 실패시불완전목록을전체완료로표시하지않는다. 사진/공개프로필in조회는40개씩/목록대표사진서명URL은한조회작업당동시최대4개로제한한다. 지도/My스탬프의본인complete집계/기존날짜·지역HTTP계약은유지한다. 새서버스키마/권한변경은없다.

17C 상태보강: 공개/나만보기/작성중은장소와분리된Text와행접근성이름에항상포함한다. 불러오는중에는확정0개/첫여행/목록끝을표시하지않고, 목록읽기오류는일반작성오류와분리해이전목록/입력보존·명시재시도를제공한다.


## 17D — Figma 친구 탐색 (2026-11-09)

FR-FIGMA-004: Batch08 31:8/31:114의친구헤더/팔로잉·여행자찾기탭/48dp아바타·공개식별/간결행·최대640dp를기존FriendsList에적용한다. owner key/active/request세대와busy 단일액션을유지하고탭전환은query/lastQuery/offset/검색결과를보존한다. 로그인기본은팔로잉, guest/유효초대는찾기탭이다. 내부친구탭과주요탐색tablist를접근성이름으로구분하고role/선택/키보드Enter/50dp타깃을유지한다. 실제6자리유저ID는축약하지않고현재mixed/숫자alias/UUID·초대소비를보존한다.

팔로잉은실제팔로우목록과친구/보낸·받은요청을구분해표시한다. pending/accepted·수신자수락·거절/취소/삭제, 일방팔로우·공개여행지도·공개해제상대의관계해제는보존한다. 찾기는기존공개20명페이지/명시검색·새로고침·입력/오류보존과초대공유를유지한다. 공개동의없는상대는기본표시와관계만남기며개인Auth/profile을추가조회하지않는다. 시안의가상곰/토끼/고양이표본은실제공개사진/기본아바타로대체하고회원/관계를자동생성하지않는다.

follows/friend_requests는기존listPages를재사용하되ID없는행은followee_id/요청당사자쌍을중복키로사용한다. 정렬은created_at.desc+followee_id.asc 또는created_at.desc+requester_id.asc+recipient_id.asc로안정화한다. 공개프로필metadata는20ID묶음+페이지순회로누락을막는다. directory 검색은20명페이지를그대로유지하고추천RPC/기존공개projection/RLS/DB·Auth·Storage는변경하지않는다.


## 17E My 상태 소유권

기존ProfileForm이프로필조회/편집/저장과마지막성공snapshot을한곳에서소유한다. owner key/active guard·useUserId독립effect를유지하고미저장form과요약snapshot을분리한다. Home ownRows의load성공여부를별도로추적해로그아웃/owner변경시무효화한다. groupProvinceRecords(ownRows)만재사용하며loading/listError/미조회에는확정방문수를표시하지않는다. 기존목록retry/세션epoch·request보호/본인complete조회API를그대로사용한다. 스탬프윤곽은기존provincePaths/GeoJSON과동일투영/비율이며KOSTAT2018출처를유지한다. 부산·서울PNG는실제Figma다운로드/원본hash추적을추가한다. API/DB/RLS/schema/환경변수변경없음.

17E Native표시보강: 같은GeoJSON/project의모든polygon/ring을동일scale·평행이동으로163×94로컬Path좌표에정규화해원점/그룹변환의존을줄인다. 원본자료·기존지도코드는보존하고축비율/각점내포/점수·ring명령을검사한다.

My내여행진입은friendOwner='',drafts=false,provinceFilter='',journalQuery='',albumScroll=0 및scope=mine/navigate(album)을같은이벤트에서적용한다. journalOrder는변경하지않는다. load의친구특정조회우선순위를전역변경하지않고진입자소유상태를정리해다른친구지도/초안계약을보존한다.


## 17F My 기록·사진·복귀 소유권

Home ownRows/ownLoaded를유일한본인목록원천으로재사용하고My행은owner/complete확인후최근3개만선택한다. 기존Home대표사진파이프라인을공통함수로옮겨My도metadata in40·listPages·URL동시4/오류/시작token·호출세대guard를사용한다. Parent cover가유효하면재사용하고My전용missing사진은표시3행에한해조회한다. 이미지오류는명시retry로만재발급한다.

상세진입은album/account 출처와스크롤을고정한다. 변경후재조회는출처를유지하고back/delete는My출처만account로복귀한다. account스크롤은프로필snapshot레이아웃준비후최종복원해비동기헤더높이변경에대응한다. 사용자가스크롤/터치하면예약복원을취소한다. owner전환/명시다른탐색은예약·출처를무효화한다. API/DB/RLS/환경변수변경없음.

## 17G 동적 글꼴 측정 경계

설치된RN/Expo의Android Configuration→DeviceInfo/Dimensions→Text/Fabric측정경로를먼저추적하고,실제동일프로세스에서font1→2→1/회전의표시·bounds/입력·사진·세션을검증한다. 책임소유자의측정갱신만보강하며컴포넌트전체재마운트/프로필재저장/세션초기화로우회하지않는다. generated Android직접수정이필요하면prebuild지속성의소유plugin/설정을사용한다. API/DB/RLS/환경변수변경은없다.

17G 호환 shim은RN정확0.81.5/newArch/STABLE에한정한다. 표준stableprovider 전체를delegate하고enableFontScaleChangesUpdatingLayout만true로두며해당internal loadWithFeatureFlags 호출부에만Suppress를제한한다. 기존SoLoader/newArch조건/edge조건/ExpoLifecycle초기화순서를보존하고지원전제가바뀌면prebuild/Gradle이명확히실패한다. RN/Expo/Kotlin업그레이드시shim제거또는재검토가필수다. 공식RN후속측정변경참고: https://github.com/facebook/react-native/commit/e02e7b1a2943b3ec6e1eb15723c86a8255b100a6 . 이코드가0.81.5에그대로있다고주장하지않는다.

17G 최종 구현은 withFontScale prebuild plugin이 Manifest fontScale과 단일 stable 초기화를 소유한다. 실제 anonymous DefaultReactActivityDelegate의 super.onConfigurationChanged 뒤 fontScale 변경 때만 같은 React root.post에서 requestLayout→기존 DeviceInfo 모듈 하나의 onHostResume(표준 Dimensions 변경 알림)를 호출한다. Activity/Host 전체 resume를 재호출하지 않는다. Application metrics/직접 EXACTLY measure/진단 로그 실험은 모두 제거했다. 초기화의 내부 API 억제는 helper 한곳에 한정되며 Kotlin의 INVISIBLE_REFERENCE 경고는 미래 호환성 제한이다. RN 0.81.5/STABLE/newArch/Expo template 전제가 달라지면 명확히 실패하고 업그레이드 때 재검토한다.

FontText는 앱 소유16모듈의 기존 RNText import를 대체하며 Android에서 RNText element의 key만 fontScale로 바꾼다. props/ref/children·style·allowFontScaling·link/press/a11y 정책은 전달하고 state 있는 input/부모/Modal/지도는 재생성하지 않는다. useWindowDimensions의 leaf별 구독 비용은 인지한 제한이며 병목 관측시 공통 구독으로 옮긴다. 같은 scale에서 state/회전은 Text key를 바꾸지 않는다. Text 자체 선택/접근성 포커스·읽기 보존은 이 전략으로 보증하지 않는다. Surface/Java SP cache 시점차이는 진단 가설이었고 원인으로 확정하지 않았다.

## 17H 사진 순서/멱등성 소유권

저장 오케스트레이션은 시작 세대 guard 아래 소유 기록의 photos를 안정 id/order 정렬·기존 listPages로 끝까지 조회한다. 등록 수와 선택 중 미등록 UUID 수의 합으로20장을 검증하며 다음 순서는 max(display_order)+1이다. 이미 같은 owner/record/id/두 경로가 등록됐으면 재POST 없이 재사용해20번째 응답 유실도 복구한다. 등록 중23505는 같은 UUID 조회로 동일 귀속/경로를 확인한 경우만 성공이고 순서·다른 제약 충돌은 원래 오류를 전달한다. max+1은 경쟁 예약이 아니며 최종 권한·최대수·순서 UNIQUE/부모 잠금은 기존 DB 소유다. 오류시 finalize/선택초기화를 건너뛰고 명시 재시도로 재조회한다. API/schema/RLS/운영 정리는 변경하지 않는다.

## 17I GPS metadata 소유 경계

readExif는 기존 부호처리 뒤 validCoordinates를 사용해 각 축의 비유한/허용범위밖 값을 null로 반환한다. photoMetadata는 EXIF 병합 후 MediaLibrary info.location의 두 축이 유효한 경우만 보완한다. 무효 info.location은 정상 EXIF를 덮지 않는다. 날짜/offset·출처/대표장소와 사진EXIF 구분·RLS/서버CHECK/API는 변경하지 않는다. Native 메타 수신은 경계대역, 실제 선택 UI/업로드·등록·완료는 Local HTTP로 구분해 검증한다.


## 2026-11-09 선택형 테마 — FR-FIGMA-009 / TC-FIGMA-THEME-001

사용자 승인: 기존 디자인 1개 + Batch03 자산/Batch04 팔레트의 동일 5개 + Batch06 지도 24개를 단일 테마 버튼의 30개 선택지로 제공한다. 기본은 기존 디자인이며 원본 colors.json/PNG/GeoJSON은 변경하지 않는다. 지도24도 앱 전체 의미 토큰·메뉴·지도색을 함께 적용한다. 시안의 title/sub/tag/가상 사용자·샘플 여행·오래된 목록 구성은 주입하지 않는다.

단일 로컬 선택 ID를 ThemeProvider가 소유하고 불변 팔레트/명시적 Metro 자산맵을 공급한다. 미지원 ID는 기존 테마로 대체하고 초기 읽기와 사용자 선택의 경합·빠른 연속 저장을 보호한다. 계정 DB/API/RLS는 변경하지 않는다. module-level StyleSheet는 테마 의존 factory로 옮기며 전역 colors mutation/Proxy는 금지한다. 원형 외 테마의 표면은 절제하고 실제 사진·지도·기존 자산에 색을 집중한다. 새 폰트/반복 모션/장식은 추가하지 않는다.

테마 전환은 화면/Stack/Modal/지도/입력 key를 바꾸지 않는다. 세션·UUID·미저장 입력·edited·사진·검색/정렬/페이지·후보/핀·상세 출처/스크롤·지역/군집/카메라를 보존한다. 데이터 load/저장 effect에 theme 의존성을 추가하지 않는다. 지도는 동일 지역 ID 순서의 색 매핑을 web/native/SVG에서 공유하며 web은 기존 인스턴스 paint와 marker만 갱신한다. Native는 고정 source와 Layer paint를 갱신하고 카메라 key를 유지한다. fontScale의 기존 Text leaf key 계약은 별개로 유지한다.

수용: 30개 정의와 자산 슬롯/감성 journal-v2, 각 배경·버튼·보조문자·오류·focus 대비, 선택 저장복구/읽기경합/연속쓰기, 전환 중 작성·사진·검색/상세·열린 위치창 상태/지도 identity·카메라 보존, 320px/큰글꼴/48dp/role·선택. 기존 backend/Local HTTP/웹 회귀를 재실행한 수치와 이전125/140+skip을 분리 기록한다. Android/실기기·실제 OAuth·TalkBack은 실제 실행 전까지 미수용이며 빌드/에뮬레이터는 저자원·빌드후60초 정책을 따른다. t14 제품리뷰와 t9d 구조/리팩터링 검토를 반영하되 미완료 실행을 성공으로 합산하지 않는다.


## 2026-11-09 설정/여행도구 신규 계약 초안

사용자 신규 요청의 구현 전 기준은 [SETTINGS_DISCOVERY_SPEC](SETTINGS_DISCOVERY_SPEC.md)이다. 지도 그림자는 모든 테마에서 흰색/폭1px로 축소하고 이름 옆3선설정은 원래화면/입력을보존한다. 예약011목적지·012개인뱃지·013스타일은이초안의server/RLS/멱등/소유자/미확정상태계약으로구체화하며 t14 승인 전 제품코드를바꾸지않는다. 원문의여행자/시안의여행지는사용자확인대기이고목적지기반구현은확정전보류한다. 원격DB/배포는Local검증과별도승인대상이다.


### 설정/여행 도구 확정 범위 구현 상태

FR-UI-019 설정/TC-SETTINGS-001, TC-MAP-THEME-SHADOW-001, FR-FIGMA-012/TC-BADGE-001~004는 [설정 계약 7절](SETTINGS_DISCOVERY_SPEC.md#7-구현-및-검증-상태-2026-11-09-1312-kst)의 실행 범위를 따른다. t14 명세·지정 제품 읽기 승인과 t9d 지연 성공 P2 보강 확인을 받았다. 신규 권한·멱등/동시성·대표/지도 검사 및 웹6을 확인했고, 최종 전체 backend t16x는148통과+1skip(37.39초)이다. 전체 웹 t16v는 최종 액션 시작 전 세대 guard 보강으로53통과/1중단/84미실행에서 의도 중단했으며 최종 전체 t16w는137통과/1실패(12.9분)이며 parent-cover 선행 HTTP 응답 대기를 보강한 t16y 대상 반복3은 별도 통과(19.6초)했다. 새 전체138 Green으로 합산하지 않는다. 또한 이전132+대상6을 전체 통과로 합산하지 않는다. 여행자/목적지 확인 전 FR-FIGMA-011/013 결과는 보류 안내만 있다. Local migration 적용과 원격 미적용, 기존 APK 유지와 신규 Native 미검증을 구분한다.


## 2026-11-09 웹 우선 로그인·지도 선 장식 계약

사용자 새 요청의 기준은 [WEB_LOGIN_DESIGN_SPEC](WEB_LOGIN_DESIGN_SPEC.md)이다. 모든 테마의 기존 흰색 지도 그림자를 유지하고 PNG 비행기/배 모형을 렌더링에서 제외하며 구름·물결·비행기는 공통 흰색 SVG 선으로 표시한다. 원본 자산·테마·지도 상태·RLS/실제 사진·SDK 세션은 보존한다. 웹 로그인/콜백 디자인과 PKCE·정적 배포 경계를 t14 승인 후 구현한다. actual localhost:8083/정적 export 검증과 실제 Google 동의 성공/원격 배포를 구분하며 에뮬레이터는 재실행하지 않는다.


웹 우선 구현·검증 결과는 [WEB_LOGIN_DESIGN_SPEC](WEB_LOGIN_DESIGN_SPEC.md)의 실행 결과와 [WEB_DEPLOYMENT](WEB_DEPLOYMENT.md)를 따른다. t14 명세 확인/구현/t9d 최종 답변을 반영했고 관련17/Node2/근접31/최종 지도·정적23을 유형·시점별로 구분한다. 실제 Google 로그인 후 앱 복귀는 사용자 확인이며 설치SDK 대역과 분리한다. 실제 Vercel 배포·원격 설정·Android 수용으로 확대하지 않는다.


웹 지도 창 크기 변경 보강 TC-WEB-MAP-LAYOUT-001은 [WEB_LOGIN_DESIGN_SPEC](WEB_LOGIN_DESIGN_SPEC.md) 최신 절을 따른다. 실제 앱의 MapLibre CSS 소유/좌표 anchor와 CSS 표시 크기를 검증하고 원본 좌표·카메라·군집·Native를 보존한다. map CSS를 수동 주입한 기존 단독 회귀와 실제 no-dev/정적 앱 수용을 구분한다.


웹 홈 지도 전체 맞춤 TC-WEB-MAP-OVERVIEW-001은 [WEB_LOGIN_DESIGN_SPEC](WEB_LOGIN_DESIGN_SPEC.md) 최신 절을 따른다. 상단 앱 이름/설정/테마와 폭·중앙축을 공유하는 지도 viewport 및 기존 국내 전체 경계 맞춤·자동 전체/사용자 탐색 수명을 분리하고 Native/작성·상세·보정/데이터·권한은 유지한다.


## 2026-11-10 사진 자동입력·작성·프로필·여행 도구 개편

사용자13항목의현행확정/답변대기·요구사항/TC·실행범위는 [PRODUCT_UPDATE_20261110_SPEC](PRODUCT_UPDATE_20261110_SPEC.md)을 따른다. 사진선택순서의첫유효GPS/웹실File추출/Android원본보완·수동입력보존을우선한다. 작성시지도폭/드래그접기·공개radio/헤더·온보딩·단일군집작성자·여행지랜덤/선반·스타일디자인을단계별검증한다. ID필수공개는로그인exact검색·친구요청만허용하고이름/avatar동의·목록/추천/anon·private/초안/서명URL보호를유지한다. 새서버항목은Local검증과원격별도승인/앱우선롤백으로분리하고main푸시·실배포수용은동일하지않다.

Native EXIF parser의 exifr7.1.3 기본배포본은 Node용 동적 import가 Hermes에 남아 Android컴파일이 실패했다. legacy UMD 후보는 PNG bytes 검사 실패로 폐기했다. Metro android/ios만 같은 설치본 core/JPEG/PNG/TIFF·EXIF/GPS사전만 정적으로 연결하고 Node전용 util/import만 browser의 undefined 반환으로 대체한다. 선택 Uint8Array만 파싱하며 Web 기본진입점/파싱·원좌표·날짜·권한 계약은 유지한다. 실제 배포본별 bytes/날짜 검사와 APK 빌드를 별도로 확인한다(사용자13항목 SPEC의 Native호환 보강 절).

Android 기본 선택의 Native실증 보강: 이미 전체사진/위치권한이 있으면 권한조회만 한 뒤 Expo ImagePicker legacy GET_CONTENT로 원선택 ID를 유지한다. 새broad권한요청은 원본 버튼에서만 수행하고 제한/미허용/조회실패는 modernPhotoPicker를 유지한다. Web/iOS·UUID/수동입력/계정세대·클라우드 GPS없음 안내는 보존한다. 구체 게이트는 사용자13항목 SPEC의 기본선택 절을 따른다.


## 2026-11-11 웹 작성·전체공개 프로필·지역 도감 계약

[WEB_PROFILE_JOURNAL_20261111_SPEC](WEB_PROFILE_JOURNAL_20261111_SPEC.md)가 기존프로필opt-in/도감기본정렬을명시대체한다. FR-MY-CREDITS-001/TC-MY-CREDITS-001(My하단전체출처·지도필수표시보존), FR-WEB-KEYBOARD-001/TC-WEB-KEYBOARD-001(Web보이는viewport/키보드·입력보존), FR-PROFILE-002/TC-PROFILE-002(전프로필·ID최소공개/본인기본RLS·여행private별개), FR-JOURNAL-002/TC-JOURNAL-002(본인complete행Switch/PATCH성공과refresh실패분리), FR-CALENDAR-001/TC-CALENDAR-001(Web표준date/Native OS8.4.4·수동입력/순수달력날짜), FR-JOURNAL-003/TC-JOURNAL-003(지역가나다그룹/그룹내start_desc/id·기존4정렬/검색/복귀)로연결한다.

공개정책은 기존3/4필드view·readerRLS/ID를 재사용하고 모든flag true/CHECKtrue·새Auth이름기본여행자/첫설정false를 같은migration에 둔다. 기존flag/이름은 client접근불가backup에보존하며 invalid비어있지않은이름/avatar는preflight전체중단한다. Auth이메일/실명/사진자동공개와타인기본profiles/private/draft/정밀EXIF노출은없다. 구버전false쓰기는원자실패하며앱만롤백해복원된다고주장하지않는다. 명시보정SQL로원flag·안전한신규false를복원하고이후수정이름/사진·ID/sequence를보존한다. Local만적용/원격별도승인과공개후즉시회수불가를명시한다. 구현·테스트수용상태는TEST_CASE최신이력에별도로기록한다.


## 2026-11-11 웹 기본 원본 파일 선택

FR-PHOTO-WEB-FILE-001 / TC-PHOTO-WEB-FILE-001은 [명세](WEB_ORIGINAL_PICKER_SPEC.md)를 따른다. Web 사진 선택만 일반 파일 선택으로 전환하며 JPEG/PNG·20장·실제20MiB·파일별 격리/기존 작성·수동입력·계정세대를 보존한다. Native/API/DB/권한·환경은 변경하지 않는다. 실제 파일경로/제공자 GPS 보존/Android OS 선택기 강제는 보장하지 않는다.


## 2026-11-12 Android 사진 GPS 선택 보존

FR-PHOTO-GPS-PICKER-001 / TC-PHOTO-GPS-PICKER-001은 [명세](ANDROID_PHOTO_GPS_SPEC.md)를 따른다. 별도 사진전용 브랜치/t14 리뷰만 사용하며 Web 일반파일·Native 기존 SDK 원본/권한 경로를 비교·보강한다. 압축전 실제metadata·수동검색/edited·세대/UUID·JPEG/PNG 검증을 유지한다. 실제 Android Chrome OS picker/앱/Google 포토/파일 및 대역 결과를 분리하고 제거된 GPS 복원을 주장하지 않는다. main/원격/서버·타기능은 변경하지 않는다.

Native 클라우드 실제실패 뒤의 보강은 ANDROID_PHOTO_GPS_SPEC Native 플랫폼 요청 절을 따른다. 지원OS+EXIF 요청일 때만 기존 ImagePicker Intent에 플랫폼 위치metadata 요청을 연결하며 구OS/원본/Web/iOS·사용자동의·수동복구를 유지한다. Expo prebuild의 제한된 멱등patch/소스불일치빌드중단 및 실제Native 수용을 분리한다. SDK업그레이드/새NativeModule/서버변경은 없다.


## 2026-11-12 SVG 지도·단일 디자인 전환

FR-SVG-MAP-001 / TC-SVG-MAP-001은 [승인계획 명세](SVG_MAP_REDESIGN_SPEC.md)를 따른다. Web/Android 전체SVG교체·지역중심지도·기록기반방문·2026-04-01 실제17시도·255시군구경계·전체화이트아쿠아단일UI가 이전MapLibre/30테마/원팔레트보존의 런타임계약을 대체한다. 원본자료/사용자데이터·Geoapify·Auth·사진·상태보호는 유지한다. DB/API 변경없음. 데이터확보·t14리뷰·단계별실행수용 전에는 구현완료로 간주하지 않는다.

### SVG 상세 읽기 재진입 경계
지역/도감/My의 상세 조회는 navigation 세대와 읽기 operation 소유권으로 종료한다. 홈 이동·새 작성·새 상세 읽기에서 이전 상세 읽기만 무효화하고 새 읽기를 허용한다. 이전 성공/실패/finally는 새 화면·오류·busy를 변경하지 않는다. 저장/삭제/사진선택의 mutation busy는 이 취소 대상이 아니며, mutation 진행 중 새 상세 요청은 세대 변경 전 거절한다. 실제 요청을 취소하지 못해도 이전 요청의 후속 요청/UI 적용을 중단한다. save/mutateSelected 내부 상세 재조회는 mutation 소유권을 유지한다.


## 2026-11-12 SVG 지역명 표시

FR-SVG-MAP-LABEL-001 / TC-SVG-MAP-LABEL-001은 [지역명 명세](SVG_MAP_LABELS_SPEC.md)를 따른다. 공통 SVG text의 전국17시도는 코드별 명시약칭으로, 선택시도의모든시군구는 실제 GeoJSON 원문으로 표시한다. 내부기준점/작은지역우선충돌조정·긴이름줄바꿈·화면글자크기/투영유지·필요한가는연결선으로가독성을보강한다. 지도클릭/방문색/좌표·API/DB/권한은변경하지않는다.


## 2026-11-12 SVG 바다 배경

FR-SVG-OCEAN-001 / TC-SVG-OCEAN-001은 [바다 배경 명세](SVG_OCEAN_SPEC.md)를 따른다. 기존 GeoJSON 국내육지 윤곽에서 사전 생성한 2048² PNG 한 장을 SVG Image로 배치한다. 전국은 기존17육지가, 상세는 원본전체육지의 불투명host색 벡터차폐가 바다색을 가린다. SVG Mask/실시간색상path는 사용하지 않는다. palette5색/현재투영·카메라/원본육지·방문색/지역명·입력·DB/API는보존한다. 실제수심이아닌디자인이며원본자료를변경하지않는다. Web/Native실행·자산/메모리비용·실배포미검증은별도기록한다.



- 고정자산 376,394bytes/디코딩계산16MiB, 깊은줌의 장식색상만 보간한다. 이미지 실패시 먼바다단색을 유지한다. 128path/luminance mask 후보의 성능실패와 최종 Native 기존이동지연은 TEST_CASE에 분리하며, 모바일 전체성능 수용 완료로 표시하지 않는다. TC-SVG-OCEAN-002는 실제 픽셀·hole·다중instance·decode실패를 확인한다.

## 2026-11-12 전국 지도 약칭

FR-SVG-MAP-LABEL-002 / TC-SVG-MAP-LABEL-002는 [지역명 명세](SVG_MAP_LABELS_SPEC.md)의17개코드매핑을따른다. 전국SVG라벨의표시문자열과그문자열기준배치만변경한다. 시군구·상단/목록·접근성이름·원본GeoJSON·DB/행정코드·클릭/방문/전환·바다배경은유지하며새API/의존성은없다. 단위/SSR·웹반응형회귀와실Android수용은구분한다.


## 2026-11-13 사진 중심 연속 지도

FR-PHOTO-MAP-001 / TC-PHOTO-MAP-001은 `docs/PHOTO_MAP_EXPLORATION_SPEC.md`를 따른다. 내여행 기본/선택 친구·팔로우 한 명/공개탐색 UI 제거(서버권한 유지), 등록일 대표사진·기록수·단일카메라 연속확대·사진군집·요약시트·동작줄이기를 기존 SVG/사진/권한 경계에 연결한다. 이전 시도별 화면교체와 사진핀 종료 계약은 이 범위에서 대체한다. jhyun/t14 리뷰, 단위·Web·Android 실제수용을 구분하고 원격배포하지 않는다.


## 2026-11-13 지도 중심 홈
FR-MAP-HOME-002 / TC-MAP-HOME-002는 docs/MAP_FIRST_HOME_SPEC.md를 따른다. 홈 도구축소/차분한해안색/방문색제거/기본12×fontScale(배치도동일)/홈전용탐색bounds124~132·32~40/최소전국fit/전국사진우선확대/원형친구선택을 적용한다. 기존 scope권한·집계·작성/보정은 유지하며 DB/API변경없음. jhyun 관련변경만 검증후커밋·푸시한다.


## 2026-11-13 홈 선택 범위와 복귀 도구
FR-MAP-HOME-003 / TC-MAP-HOME-003은 docs/MAP_FIRST_HOME_SPEC.md의 최신 절을 따른다. 홈 선택시도만 정확한파란테두리/18%색으로 강조하고 +/−/홈 한글자표시(48px입력),지역찾기버튼제거·지도키보드/스크린리더목록대안을 연결한다. 홈/대한민국은선택·요약·진행중이동을해제하고현재전국fit으로복귀한다. 비홈·기존데이터·권한/API/DB는유지하며Web/Native실행증거를구분한다.


## 2026-11-13 경기도 표시 간소화와 전국 복귀 모션
FR-MAP-HOME-004 / TC-MAP-HOME-004는 docs/MAP_FIRST_HOME_SPEC.md 최신 절을 따른다. 홈 경기도 중간확대8개시 union/31시군 표시·깊은확대 원래구 복원, 회색지도라벨,350ms전국복귀·완료camera=null/reduced즉시·중단보호를 적용한다. 원본행정코드/DB/API/권한/기록·비홈경계를 유지하고Web/Native수용은분리한다.


## 2026-11-16 홈 단순 사진지도
FR-MAP-SIMPLE-001 / TC-MAP-SIMPLE-001은 docs/SIMPLE_PHOTO_MAP_SPEC.md의 사용자 승인 계획을 따른다. 홈만 MapLibre/실제Geoapify타일·단색바다·시도선·단계라벨/기록수마커로 대체하고 비홈SVG/원본geometry/DB/API/권한/사진·상태보호는 유지한다. 별도 공개지도키와 서버검색비밀키를 분리하며 t14/실Web/Native수용·무료quota·원격배포를 구분한다. 이전 홈 SVG 전용/바다그라데이션/시군구선 계약은 이 범위에서 대체된다. 제품 구현과 지정 Web·에뮬레이터 기능 확인을 마쳤다. 전체 E2E·실휴대폰·Native 성능 수용은 완료되지 않았으며 실행별 결과와 환경 차단은 TEST_CASE 최신 이력을 따른다.

2026-11-16 추가: FR-MAP-SIMPLE-001/TC-MAP-SIMPLE-001의 홈 선택은 최소zoom10.1로 지형을 표시한다. 사진은 대표기록 원좌표 중심, 지역은 기존fit 중심이며 비홈/DB/API와 전국복귀는 유지한다. 상세계약은 SIMPLE_PHOTO_MAP_SPEC 마지막 절을 따른다.


## 2026-11-16 지도 출처 간소화 (FR-MAP-CREDITS-001 / TC-MAP-CREDITS-001)
현재 Geoapify 검색·타일/MapLibre/SVG·DB/API는 유지한다. 지도에는 줄바꿈 가능한 10px 출처 띠로 SGIS·vuski 경계 출처 링크와 필요한 Powered by Geoapify·© OpenStreetMap contributors·© OpenMapTiles 링크를 표시한다. 원본 attribution 추가 문구는 삭제하지 않는다. My 하단에는 기준일2026-04-01/CC BY4.0·원자료·라이선스 링크와 제공자 출처를 유지·보완한다. 자동숨김/시작화면 대체/글자크기 추가축소는 적용하지 않는다. 정적 렌더에서 타일/검색/추가출처와 링크를 검증하며 실기기·법률검토 완료로 확대하지 않는다.


## 2026-11-17 선택 시도 전체 맞춤 정정
FR-MAP-SIMPLE-001은 사진/시도 선택 시 기존 fitProjection의 전체 시도 경계+16px 여백을 사용한다. 11월16일 최소zoom10.1/사진좌표 중심 강제 계약을 대체한다. 지형의 수계·녹지·주요도로는 minzoom0으로 제공자 데이터가 있는 배율부터 표시하고 세부도로13/건물16은 유지한다. 원좌표/군집/요약/350ms 모션은 유지한다. 로그인 화면에만 출처를 표시하는 요청은 Geoapify 제공자 허용이 확인되지 않아 미적용이며 현재 최소 출처를 유지한다.


## 2026-11-17 홈 타일 실패 표시 보강
FR-MAP-SIMPLE-001: 홈 키없음/렌더러실패 SVG도 단색하늘색/연한시도선/기존육지를 표시하며 과거 OceanBackground는 비홈에만 유지한다. 렌더러 실패는 사용자에게 알리고 수동 재시도로 TileSurface만 재생성한다. camera/선택/요약/기록/owner는 유지한다. 키없음 안내와 실패 안내를 구분하고 비밀값/전체요청URL은 표시하지 않는다. 실제 사용자 브라우저의 실패원인은 별도 확인하며 대역 contextloss를 동일원인 증거로 해석하지 않는다.


## 2026-11-17 OpenFreeMap 홈 지도 전환
FR-MAP-OFM-001 / TC-MAP-OFM-001은 docs/OPENFREEMAP_SPEC.md를 따른다. 이전 Geoapify 홈타일/지도키·홈SVG라벨 계약을 대체하고 전국행정지도↔Positron 단계·시도전체fit/타지역사진먼저이동·국내외차폐를 Web→Android 순으로 검증한다. Geoapify 검색/비홈SVG/DB/API/RLS/기록원좌표는 유지한다. 구현·실타일·Native 수용은 실행결과로 구분한다.


## 2026-11-17 홈 지도 가독성·섬 탐색
FR-MAP-READABILITY-001 / TC-MAP-READABILITY-001은 docs/MAP_READABILITY_SPEC.md를 따른다. 이전 홈 전체시도fit은 본토+30km이내 연안섬fit/먼섬10km그룹 별도선택으로 대체한다. 원본행정경계·DB/좌표/비홈은보존한다. 선택직후무라벨→사용자확대11/13/14/16 이름단계, 파스텔실지형/국외지형차폐와국내글자분리, 사진대상분할/복귀를Web→Android로검증한다. t14검토·관련커밋/푸시와실배포/전체수용을구분한다.


## 2026-11-17 선택 시도 이름 표시 보강
FR-MAP-READABILITY-002 / TC-MAP-READABILITY-002: 홈에서 시도 또는 그 사진을 선택하면 해당 시도의 정식 이름 하나를 연한 회색 SVG로 표시한다. 기존 본토 내부anchor·공통투영/사진충돌배치·12px×fontScale·입력비간섭을 재사용하고 약칭하지 않는다. 전국복귀/대상해제 시 지우며 먼섬전용선택은 기존 상단명칭을 유지한다. 선택직후 다른 타일이름 숨김/추가확대 공개는 유지하고 비홈·DB/API/원본경계는 변경하지 않는다. 이전 무라벨은 선택한 시도 이름 하나의 예외로 대체한다.


## 2026-11-17 사진 일기 SNS 개편
FR-SNS-001~005 / TC-SNS-001~005는 docs/SOCIAL_TRAVEL_SPEC.md를 따른다. 5탭·모바일우선 SNS/개인퍼즐·차단우선/공개관계count와본인명단·512px공개사진 계약을 적용한다. 이전 홈지도는지도탭으로이관하며 원본기록/EXIF/초안/원좌표/기존ID를보존한다. 구현/실행/원격적용을구분하고현재전체수용미완료다.

### SNS 서버 1단계 계약 (FR-SNS-002/003)
신규 record_likes/saved_records의 PK=(record_id,actor_id), record_comments의 PK=client UUID, parent_id는 같은record의최상위댓글만허용한다. social_notifications는recipient전용이며actor/record/comment참조를보유하고본문복사없음. account_blocks PK=(blocker_id,blocked_id), social_rate_limits는서버전용집계다. 신규표는RLS+직접쓰기권한회수/RPC만변경한다.
RPC 잠금순서는 참여profile UUID오름차순 FOR UPDATE → travel_record FOR UPDATE → 부모댓글 → 대상댓글/반응/알림이다. record소유자/댓글작성자는불변이다. 기존record삭제/공개변경은record잠금만소유하며profile잠금을역획득하지않는다. 요청UUID재사용은owner/record/parent/최초본문이모두같을때만기존행반환하고다르면22023으로거절한다. 수정후에도최초payload를서버비공개열에보존한다.
legacy 관계 직접쓰기의행잠금은PostgreSQL이먼저획득할수있으므로40P01/40001은명시재시도오류이며성공으로표시하지않는다. 신규관계RPC는profile선잠금으로직렬화한다. 차단commit후동일쌍의새관계/알림이남지않게직접쓰기trigger도차단을재확인한다.
read predicate는현재viewer/recordowner/actor의차단·계정활성·record complete/public을확인한다. 본인private기록CRUD와소셜읽기는분리한다. 신규social count는읽을수있는반응만집계하고private/draft에서조회되지않는다.
cursor는{created_at:ISO8601,id:UUID}이며둘다null이거나둘다유효해야한다. 서버조건적용후 DESC tuple < cursor로21개를읽어20개와has_more/next_cursor를반환한다. 응답cursor는마지막반환행이며수정/비공개변경은등록시각을변경하지않는다.
서버오류:42501인증/권한,PT404미존재또는현재접근불가,22023형식/UUID충돌,P0001요청제한,40001/40P01명시재시도. 실제서버영문오류를로그토큰없이사용자문구로매핑한다.
댓글생성의전역UUID경합은profile잠금뒤/record잠금앞의UUID advisory xact lock을추가해직렬화한다. 최초payload비교는공백정규화된본문을기준으로한다. photo-url은새DB의social_record_visible을호출해요청자차단을검사하므로DB migration검증후함수를배포한다. 함수만구서버에선배포하지않으며검사실패는503이다.

## SNS 서버 2단계 계약 — 2026-11-18
- `social_reports(id,actor_id,target_kind,target_id,reason,status,created_at)`와 service 전용 `social_moderation_audit`는 RLS/직접 client 권한 없음. report UUID는 최초 payload 불변·동일 재시도 반환, pending 동일 대상 중복 거절, 500자/5일당이 아닌 **5회/일**. 대상은 현재 읽을 수 있는 record/comment/profile이며 자신 신고 불가.
- `social_report(report_id,target_kind,target_id,reason)` → id/status. `social_moderate(report_id,decision,action,note,operator)`는 service_role만: decision resolved/dismissed, action none/hide_record/hide_comment/suspend/restore_record/restore_comment/restore_account. 대상종류와 일치 검증·근거1~500자·운영자1~100자. profile→record→comment/report 잠금, 감사행+상태변경 원자적. 정지는 모든 사회적 쓰기와 공개조회 차단, 자신의 기록 정리/로그아웃은 허용. 운영자가 실제 호출하기 전 원격 미적용.
- `social_profile(target_id)` → id/user_code/display_name/avatar_url/bio/travel_count/follower_count/following_count/following. 타인 travel_count는 public complete만, 명단은 `social_people(kind,cursor_id)`의 본인 following/followers/blocked20개. blocked는 본인이 차단한 최소프로필만 반환. `social_search(query,cursor_id)`는 인증/1~100자/60분당, literal 부분검색/코드검색·UUID 오름차순20개, active/차단필터 후 페이지. 어떤 응답에도 Auth 정보 없음.
- `social_record_item(record_id)`는 현재 공개권한과 반응을 재확인한 피드 projection. `social_saved(cursor_time,cursor_id)`는 본인 저장 중 현재 공개로 읽을 수 있는 기록만 같은 등록일 keyset. profile grid `social_profile_records(target_id,cursor_time,cursor_id)`는 본인 private complete 포함/타인 public complete만, 최소 기록 projection. 소셜댓글은 삭제 tombstone의 id/parent는 유지하되 권한 없는 부모 댓글 본문을 복원하지 않는다.
- `social_set_follow(target_id,enabled)`는 profile 정렬잠금 후 기존 follows를 멱등 조작한다. 기존 직접 follows/친구 경로의 trigger도 유지한다.
- 업로드 avatar는 기존 Google avatar_url과 별도 `avatar_asset_id`를 사용한다. `profile_avatar_assets(id,owner_id,object_path,sha256,created_at,retired_at)`/service-only cleanup queue. private `profile-avatars` bucket, client 직접 쓰기/읽기 금지. Edge `profile-avatar`가 bearer 검증 후 최대5MiB JPEG/PNG 실디코딩(20MP 사전차원검증),512px JPEG 재인코딩/메타제거·512KiB 검증 후 저장한다. UUID/hash 재시도 충돌은409. 연결은 검증완료 asset만 `social_update_profile(display_name,bio,avatar_mode,avatar_id)`에서 profile 잠금 후 원자적, Google은 auth.identities의 HTTPS 검증을 재사용. 실패/취소는 기존사진 유지; 교체asset/24h 미참조asset은 service-only 삭제큐로 정리한다. `profile-avatar-url`은 현재 viewer의 profile 읽기권한을 재검사해300초 URL을 발급한다. 기존 Google URL projection은 유지하고 신규 avatar_id를 SNS profile/author projection에만 추가한다. 파일은 로그인·공개사진과 같은 기존 URL 즉시 회수불가 제한을 따른다.
- capability `social_capabilities()`의 version=1은 신고/프로필/피드 계약 준비를 표시하며 앱은404일 때 새 SNS 요청만 닫고 기존여행/지도/초안은 유지한다. 계정세대+사회적 revision 변경 시 요청/사진URL/Modal목록을 폐기하고 다시 조회한다.

## SNS 클라이언트 연결 — 2026-11-18
Home은 기존 작성·상세·Auth세대 소유를 유지한다. JournalTab에feed/map을추가하고friends는My의보조화면으로남긴다. 지도 `homeMap`은실제map탭에서만true이며지도snapshot을Home ref로유지한다. 상세origin은home/feed/map/album/account를구분하고탭별스크롤을복구한다. OAuth초대는기존friends화면으로진입한다.
신규SNS컴포넌트는owner key와캡처한bearer의독립TravelApi를사용한다. 공개상태/차단/제재/관계/반응뒤revision변경시공유SNS snapshot·Modal본문/URL을폐기하고현재권한으로재조회한다. feed는FlatList20keyset/화면내카드사진만요청,프로필/알림/검색도20페이지+명시더보기. 404미지원은새SNS영역에만표시하고기존My편집/기록/지도/작성은작동한다. 저장성공후refresh실패는실패안내와재조회이며서버mutation을되돌리지않는다.
Avatar업로드ID는쿼리upload_id(비밀아님)로전달가능하고본문은rawbytes다. DB예약은파일쓰기전등록·검증완료후만연결가능;실패예약은24h청소. 출력이미지서버처리에ImageScript1.3.0한개를Edge전용고정추가하며클라이언트의존성은추가하지않는다.

프로필 사진은 Edge에서 JPEG APP1 또는 PNG eXIf의 기본 이미지 Orientation(1~8)을 읽어 회전과 반전을 픽셀에 적용한 뒤 512px JPEG로 변환한다. 방향 태그가 없거나 유효하지 않으면 원래 픽셀 방향을 유지한다. 웹·네이티브는 같은 서명 URL의 결과를 표시한다.

### avatar 정리 경합 보강
퇴역asset행은삭제하지않고retired_at/cleanup_queued=true의tombstone으로보존한다. 같은owner/UUID의경로는영구재사용불가이며reserve/verify/프로필연결모두거절한다. 계정삭제cascade만metadata를제거하며해당owner는Auth삭제되므로경로새연결이불가하다. 정리후job ack와asset tombstone수명은분리한다. cleanup 후보는현재프로필참조없음을LIMIT100전에적용하고profile→asset잠금뒤참조를다시검사한다. 미queued 전용 후보는 후속 재수거 절의 순환 후보로 대체한다. Storage DELETE실패/중복worker의늦은DELETE는불변퇴역경로에만작용한다. 기존활성avatar/이전GoogleURL/여행Storage는변경하지않는다.

### 퇴역 avatar의 늦은 Storage 쓰기 재수거
예약→Storage POST 사이에 정리가 완료될 수 있으므로 tombstone은 정리 job ack 후에도 재수거 후보로 남긴다. `cleanup_requested_at` 오름차순(NULL 우선)으로 미참조 asset 최대100개를 순환하고 profile→asset 잠금 후 재확인한다. 처음 퇴역하는 asset과 이미 퇴역한 경로 모두 같은 불변 경로 job을 재등록한다. 따라서 POST 후 verify 직전 Edge가 중단돼도 이후 cleanup 호출이 잔존 객체를 회수한다. 새 client 타이머/즉시 무조건 DELETE는 없으며 활성 참조는 재수거하지 않는다. 재수거는 service cleanup 호출 시 진행되고 상시 스케줄러 배포 완료를 의미하지 않는다. 비용은 batch당 최대100개 퇴역 경로의 반복 DELETE이며 계정 삭제 전 tombstone을 삭제하지 않는다.
재수거 후보100개는 cleanup_requested_at 순으로 먼저 고정한 뒤, 실제 처리 루프는 owner_id,id 오름차순이다. 계정쌍 관계 쓰기와 동일한 profile 잠금 순서를 유지하며, 후보 공정성 정렬을 잠금 순서로 사용하지 않는다.

### SNS 클라이언트 수명 보강
capability의 지원 상태는 같은 owner token refresh 중 유지하고 404/PGRST202만 legacy fallback한다. 일시 실패는 기존 입력을 유지한 재확인 안내다. owner 교체는 지원 확인/편집/업로드 재시도 상태를 폐기한다. 카드별 로컬 상태 수명과 서버 mutation 완료 invalidation을 분리하여 카드 unmount 후에도 같은 sessionEpoch이면 목록을 갱신한다. My 복귀는 이전 페이지 수를 최신 권한으로 재조회하고 프로필·목록 준비 뒤 기존 pendingAccountScroll을 적용하며 사용자의 직접 스크롤은 예약을 취소한다.
프로필 지연 응답은 요청 시작 때의 edit 값 대신 응답 시점의 편집 ref로 입력 동기화 여부를 판단한다. 페이지 복귀 snapshot에는 본문/사진 URL 없이 조회 identity+읽었던 count+offset만 보관한다. revision 변경 시 본문은 새로 읽되 같은 owner/target의 count까지 조회하고, owner/target 전환은 복귀 정보도 폐기한다. 새 My/피드의 상세 진입 버튼은 기존 Home busy를 그대로 표시해 저장/복귀 조회 중 무반응 클릭을 만들지 않는다.

## 사진 중심 소셜 UI

사진의 서명 URL, 권한별 RPC, 사용자별 목록 복귀와 편집 수명은 기존 소유층을 쓴다. 화면 너비로 사진 페이지와 탐색 레이아웃을 결정한다.

## 여행기록 지도 통합

공통 TravelMap의 바탕·오버레이·타일 전환을 재사용한다. 지도 탭의 국내 카메라 제한은 작성·상세·보정의 해외 좌표에 적용하지 않는다.

## 사진 여행 스튜디오
최신 작성·지도·홈 계약은 `docs/TRAVEL_STUDIO.md`, 검토 전용 기능·BM은 `docs/TRAVEL_ROADMAP.md`를 따른다. 서버 API·RLS·기존 기록 상한을 유지하고 신규 UI 5장, 월말 날짜 확인, 도시 선택, 세계지도와 국내 상세 전환을 검사한다.

## 워크숍 출시 후보

최초 로컬 준비·지도 탭 진입의 레이아웃 준비를 각 소유 화면에서 처리한다. 북한·중국·일본의 경계와 대표 지명은 번들 데이터다. 공통 카메라가 화면 크기와 Mercator 탐색 범위로 최소 배율을 계산하며, 범위 밖 기록과 보정의 명시 좌표는 보존한다. 상세 범위는 [워크숍 계획](PLAN_MVP.md)을 따른다.

## 어디로 가봥? (2026-11-17)

FR-DRAW-001 · KOSTAT 2018 시군구 코드 250개를 후보로 쓰고 본인 complete 대표 좌표를 같은 판정 함수로 경계와 대조한다. 수도권(서울·인천·경기), 강원권, 충청권(대전·세종·충북·충남), 전라권(광주·전북·전남), 경상권(부산·대구·울산·경북·경남), 제주권으로 구분한다. 스탬프는 기존 시도 집계를 읽는다. 결과를 먼저 결정하고 화면 이탈 시 타이머를 해제한다.


### PR #1 상태 전환 보정 (2026-11-18)

당첨 위치로 이동할 때 이전 지역·군집 패널을 닫는다. Web 홈에서 목적지 focus 해제 시 전체 맞춤을 복원한다. 움직임 감소 설정 변경은 완료 결과를 보존하고 진행 중 추첨은 이미 선정한 결과로 즉시 완료한다. TC-DRAW-002~004로 검증한다.

### PR #1 main 통합 (2026-11-18)

main의 공통 SvgTravelMap·최신 지역 데이터·단일 테마 구조에 추첨 화면을 연결한다. 추첨 후보는 기존 FR-DRAW-001의 2018년 250곳을 유지하며 당첨 좌표와 이름을 공통 지도에 표시한다. 목적지 이동 시 이전 지도 선택·사진 요약을 닫고 목적지 focus 해제 시 홈 전체 보기를 복원한다. 기존 MapLibre 전용 테스트의 목적지 회귀는 SvgTravelMap 테스트로 이관한다.


## 홈 추첨 아이콘 (2026-11-18)

공통 SvgTravelMap의 오른쪽 하단 조작 묶음에 onDraw 콜백이 있을 때만 48dp 아이콘을 추가한다. 기존 react-native-svg 선 아이콘 방식을 재사용한다. 지도 출처와 하단 내비게이션 위의 지도 영역 안에 배치한다.


### PR #2 작은 화면·마커 비중첩 보정 (2026-11-18)

추첨 아이콘은 지도 캔버스 아래 출처 영역 옆의 오른쪽 48dp 전용 공간에 배치한다. 출처 텍스트는 남은 폭에서 줄바꿈하며 하단 내비게이션 위에 머문다. 기존 확대·축소·홈 조작 묶음은 유지한다. 추첨 버튼만큼 하단 영역 높이를 확보하여 지도 마커와의 겹침을 구조적으로 방지한다. TC-DRAW-006으로 짧은 화면 경계와 클릭을 검증한다.


## 2026-11-18 여행지 추첨 단위 통합

FR-DRAW-002는 앞선 250개 독립 후보 계약을 대체한다. KOSTAT 2018 원본 250개 geometry/id를 유지하고 별도 변환 모듈에서 province와 상위 도시명으로 그룹화한다. 후보는 member ids, 연결한 SVG path, 합집합 bounds/frame을 보유한다. 추첨 전 그룹화를 완료하고 각 후보에 같은 난수 구간을 배정한다. 방문 판정은 기존 본인 complete 좌표의 하위 지역 집합에 every를 적용한다. 강조는 모든 member path를 동시에 표시하며 지도 handoff는 bounds를 화면에 맞춘다. 2018 행정경계 기준으로 최신 행정구역 개편을 소급 적용하지 않는다. 스탬프/DB/API는 변경하지 않는다.


### 2026-11-18 PR #3 리뷰 보완

목적지 focus와 마지막 자동 맞춤 navigation 상태를 기억한다. 같은 focus에서 크기만 바뀌었을 때 사용자가 navigation을 변경했다면 자동 맞춤을 생략한다. 새 목적지와 focus 해제 동작은 유지한다.


## 2026-11-18 행정구역 갱신 검증

FR-ADMIN-2026-001~002 / TC-ADMIN-2026-001~002는 [행정구역 갱신 검증](ADMIN_REGIONS_2026.md)을 따른다. 공식 갱신일과 경계 기준일을 구분하며 전국 완전성·코드·기하 검증 전에는 기존 자산을 교체하지 않는다. 기존 기록/좌표/사진/권한은 보존하며 과거 스탬프와 최신 수집 상태를 분리한다. 2026-10-01 경계(16시도/256시군구)를 최신 법정 코드와 대조해 로컬 앱에 연결했다. 전체 수용·운영 배포 완료와 구분하며 실행 결과는 TEST_CASE 및 상세 명세를 따른다. API/환경변수 변경과 원격 migration은 없다.
## 2026-11-19 공식 경계 추가 대조 및 Windows 테스트 계약

브이월드 법정구역정보 NA21의 2026-11-09 전국 전체본과 이후 변동본을 추가 대조 대상으로 삼는다. 로그인 후 원본 확보·CRS·코드·기하 검증 전에는 현재 자산을 교체하지 않는다. 기존 사용자 DB는 변경하지 않는다. 테스트용 Supabase CLI는 저장소에 설치된 Node 진입점으로 실행해 Windows/Unix 실행 경로를 통일한다. 상태 JSON은 메모리에서만 처리하고 실패 시 stdout/stderr/키를 노출하지 않는다. API_URL이 로컬 고정 주소가 아니면 테스트를 중단한다. Docker/기기 부재는 환경 차단으로 기록하며 통과나 행동 Red로 계산하지 않는다.

공식 SHP 원본의 오류는 조용히 수정하지 않는다. 감사용 비교에서는 make_valid의 결과와 제거된 비면 요소·면적 차이를 기록하고 후보를 운영 자산과 분리한다. 원본 SIG의 PRJ(EPSG:5186), CPG(949), 구성파일 SHA256을 기록하며 면적 비교는 투영 좌표계의 제곱미터로 수행한다. 원본의 위상 오류 및 겹침은 코드 완전성과 별개로 검증한다.

## 2026-11-19 공식 경계 보정·적용 계약

최신 공식 SIG(2026-11-09)를 기본 경계로 사용하며 기준일과 11월18일 변경자료 확인 범위를 구분한다. 명칭은 행안부 KIKcd_B.20261111을 따른다. 도형의 퇴화/자기교차는 make_valid로 보정하고 비면 요소·면적 차이를 로그에 남긴다. 공식 EMD와 국토지리정보원 비교본이 동시에 같은 지역을 뒷받침하는 겹침 부분만 제거하며, 변경자료가 있는 하위 지역과 근거 부족/불일치 부분은 제외한다. 국토지리정보원2025 자료는 독립적인 비교 근거일 뿐 최신 경계 자체로 교체하지 않는다.

보정 전후 전국 육지 union 보존과 신규 겹침 증가 방지, 16/256 코드 완전성·명칭·도형 유효성을 검증한다. 남는 겹침은 공식 원본 그대로 보존하고 GPS 다중 일치는 미확정으로 처리한다. 무근거의 지역 우선순위·buffer 확대·최근접 배정은 금지한다. 남은 불확실성을 숨기거나 전국 무오류/법적 관할 확정이라고 표시하지 않는다. 지도 렌더링/클릭·마커·여행지167개·광주 통합목적지·이전 스탬프 보존·DB 불변을 회귀 검증한 뒤 정적 경계와 파생 자산을 함께 전환한다. 기존 여행/사진/GPS/친구/획득기록을 UPDATE/DELETE하지 않으며 원격 migration은 없다. 배포는 별도 작업이다.

### 공식 정적 경계 실행·성능 한계 (2026-11-19)

원본 판정용 GeoJSON은 단순화하지 않는다. 라벨 육지만 1e-6도 정밀도로 축소한 뒤 원본 육지와 재교차하며 sourceHash를 검증한다. 공식 union의 서로 다른 링 방향은 regions.renderFeature에서 각 외곽/내부 링별로 d3 방향을 정규화한다. 원본 좌표/regionAt 판정에는 영향을 주지 않는다. 자세한 보정량·미확정514쌍·원본 및 이전 정적 자산 복원 위치는 ADMIN_REGIONS_2026 최신 결과를 따른다.

이번 정밀 경계의 웹 export JS는92.8MB다. Android 실측 없는 상태에서 성능 수용 완료로 간주하지 않는다. TypeScript 검증은 프로세스에 NODE_OPTIONS=--max-old-space-size=8192를 지정해야 기본4GB OOM을 피한다. 지도 Playwright fixture는 esbuild minify를 사용해 DevTools pipe100MB 전송 한도를 피한다. 앱 동작 및 검사 assertion을 생략한 환경 우회가 아니다. 운영 적용 전에 모바일 초기 로딩/메모리 검증과 로컬 Docker HTTP 회귀가 남아 있다.

## 2026-11-19 경계 번들·모바일 성능 최적화 계약

FR-ADMIN-2026-002의 공식 좌표·미확정 다중 귀속·이전 스탬프 보존은 유지한다. 배포용 경계는 원본 JSON과 별도로 무손실 Float64 압축 자산을 생성하며 모든 숫자/링/코드/속성의 복원 일치를 검증한다. 공식 원본 파일과 hash는 변경하지 않는다. geometry 지연 복원·반복 위치 판정의 보수적 bounds 캐시·추첨 표시 경로 지연 생성을 허용하되 표시/선택/추첨 확률/스탬프 정책을 바꾸지 않는다. 원격 API·DB·Storage 변경 및 사용자 데이터 migration은 없다.

TC-ADMIN-PERF-001: 원본 전체 좌표 및 속성 복원 동일성, 경계/내부/hole/겹침 GPS 판정 동등성, 압축 자산 재생성·원본 해시 불변, 번들 크기 전후 및 모바일 viewport 성능 측정, 지도/추첨/스탬프 회귀를 검증한다. 환경 차단과 Android 실기기 미측정은 구분한다. 기본 TypeScript 메모리 한도와 웹 export를 재검증하며 성능을 위해 정확도를 낮추지 않는다.

표시 성능 보완: 4배 CPU 제한의 첫 검사에서 확대 조작이60초 제한을 넘겼다. 최종 구현은 경계를 단순화하지 않는다. 화면 밖 후보 판정에 공식 원본을 감싸는 사각형을 사용하고, 실제 보이는 시군구만 원래 좌표로 SVG 경로를 생성한다. 사각형은 GPS/스탬프 판정에 사용하지 않는다. 상세·라벨·도서·추첨 하이라이트 회귀 및 CPU 제한을 재검증한다.

## 2026-11-19 최초 지도 표시 사전 계산 계약

TC-ADMIN-PERF-002/FR-ADMIN-2026-002: 공식 좌표·기존 사용자 기록·판정 알고리즘을 유지하고 표시용 Mercator bounds/라벨 anchor/전국 SVG 경로를 빌드 시 계산한다. 원본 hash와 직접 계산한 투영/anchor/링 보존을 대조한다. 표시 캐시는 GPS/스탬프 획득 판정에 쓰지 않는다. 미등록/사용자 지정 도형은 기존 계산으로 fallback한다. 첫 화면에 필요 없는 스탬프 윤곽·지역 도형 복원은 지연하며 지도/도서/클릭/추첨/스탬프 회귀와 동일 CPU4배 조건의 준비시간을 측정한다. 표시 경로는 원본 정점을 유지하며 단순화하지 않는다. DB/Storage/API 계약과 환경변수 변경은 없다.

홈 첫 화면에서는 SVG 전국 지도를 먼저 표시하고 숨겨진 MapLibre 인스턴스/대용량 스타일 직렬화를 시작하지 않는다. 첫 상세 진입에 MapLibre를 만들고 스타일 준비 전에는 기존 SVG를 유지한다. 한 번 열린 지도는 홈 복귀 시 유지하여 반복 초기화를 방지한다. 오류·재시도·사진/선택 표시를 회귀 검증한다. 사전 계산 SVG는 기존 화면 좌표 반올림보다 세밀한 정밀도를 쓰고, 동일 좌표의 연속 L 명령만 제거하며 M/Z·링 순서를 유지한다.


## 2026-11-19 상세 지도 바다 차폐 보정

TC-MAP-EXTERIOR-001: 경상북도 상세 배율(8.3976)에서 바다 차폐의 대형 다중 홀 도형이 타일 렌더링 중 육지를 직선으로 덮는 문제를 수정한다. 표시 전용 차폐를 작은 셀로 분할하고, 분할 전후 합집합의 대칭차 면적 및 육지 교차 면적을 검증한다. 공식 위치 판정 경계·여행 기록·스탬프·API 및 기존 색상은 유지한다. 육지/바다 픽셀과 여러 확대 배율에서 회귀 검증한다.


2026-11-19 전국 상세 추가 검증: TC-MAP-EXTERIOR-002에서 1도 차폐 셀의 일부 해안·도서 누락을 재현했다. 표시 셀을 0.25도로 세분화하여 공식 육지 합집합과 동등성을 재검증한다. 원본 행정구역 판정·스탬프 경계 및 사용자 DB는 보존한다. 전체 252개 화면의 픽셀 대조와 48개 실제 시도 선택 흐름으로 검증한다.


TC-MAP-EXTERIOR-002 보완: 0.25도 기본 셀의 해안 부분은 최대 0.0625도까지 추가 분할하며, 폴리곤 홀 수가 128개를 넘으면 더 분할한다. 차폐의 실제 영역 및 공식 판정/기록 보존 계약은 동일하다.

TC-MAP-EXTERIOR-002의 표시 차폐 GeoJSON 소스는 tolerance=0으로 설정하여 인접 분할 셀의 타일 단순화로 인한 1px 틈을 방지한다. 판정용 원본 및 사용자 데이터는 변경하지 않는다.

## 2026년 지도 경량화

위치 생성/좌표 변경 시 private PostGIS 경계와 GiST 인덱스로 지역·섬·이전 스탬프를 계산한다. 버전 전환과 기존 위치 파생 필드 채움은 한 트랜잭션에서 수행한다. 시군구·섬 다중일치는 미배정이다. 공개 범위는 기존 locations RLS를 따른다. 표시 자산만 사전 단순화한다.

스키마 migration `20261119010000_location_regions.sql` 적용 후 `scripts/load-location-regions.py`가 생성한 psql 트랜잭션으로 데이터 적재와 기존 위치 갱신을 완료한다. 실행 순서·재생성·구버전 클라이언트 데이터 호환은 [지도 자산 README](../frontend/src/data/maps/README.md)를 따른다. 정밀 도형을 요청별로 PostgREST에 반환하지 않는다. 상세 화면용 파일은 웹 정적 배포 및 APK에 포함된다.

## 국내 경계 벡터 타일

2026-11-09 원본의 표시 전용 XYZ/MVT(두 레이어, z5~11, 이후 overzoom)를 빌드 시 생성한다. 세계 외부 차폐는 고정 사각형으로 유지한다. 상세 이름은 사용자 확대 후 보이는 범위의 보수적 국내 영역으로 제한한다. 기존 OpenFreeMap·PostGIS·지역 판정과 구서버 호환은 유지한다.

osm-test의 FR-MAP-OSM-001 / TC-MAP-OSM-001은 docs/OSM_TEST.md의 단일 지도·Photon 계약을 따른다.

FR-MAP-OSM-002 국내 일반지도(고속도로 제외)·수계 도식화와 해외 육지 윤곽 표시는 [OSM 지도 계약](OSM_TEST.md)을 따른다. Photon 서버 권한·요청 계약은 유지한다.

Photon 전용 호스팅은 Supabase Edge Secret `PHOTON_BASE_URL`로 연결한다. 앱의 입력으로 호스트를 바꿀 수 없으며, 전달받은 Supabase 인증정보를 Photon으로 보내지 않는다. 전용 주소 설정 시 공개 데모로 우회하지 않는다. 운영 확인은 로그인 검색과 원좌표 역조회 각각의 실제 200 응답을 기준으로 한다.

FR-LEGAL-001. 약관은 서버리스 정적 HTML로 제공한다. 앱은 고정 HTTPS 주소만 열며 계정·토큰·현재 화면을 전달하지 않는다. 열람과 동의 기록을 구분한다. 정적 배포 원본은 legal/이다.

### 시작·홈·지도 스플래시
앱 시작과 홈·지도 진입 시 투명 배낭을 최소 1.2초 표시한다. 대상 화면은 동시에 마운트한다. 시작은 기존 로컬 준비, 홈은 콘텐츠 레이아웃, 지도는 실제 캔버스 크기 확정 후 공개하며 원격 요청은 계속 진행한다. 다른 탭으로 나가면 해당 진입 타이머를 정리한다.

### 전국 사진 합계와 시·도 선택 배율
대한민국 기본 화면에서는 지역별 사진을 유지한다. 전국 맞춤의 75% 이하로 축소하고 대한민국 전체·칭다오·후쿠오카가 화면에 들어오면 현재 범위의 대표사진을 한 묶음으로 표시한다. 기존 사진 위에 2건 이상일 때만 개수를 표시한다. 가운데 사진 묶음을 선택하면 지도 홈과 같은 동작으로 대한민국 기본 배율과 지역별 사진을 복원한다. 홈 지도에서 시·도 선택은 기존 맞춤 배율과 생활 도로 타일이 시작되는 줌 10 중 큰 값을 쓴다. 확대가 더 필요할 때는 선택 사진 또는 시·도 본토 내부점을 중심에 둔다. 섬·시군구·비홈의 기존 맞춤과 이동 시간은 유지한다.

동아시아 화면의 합쳐진 사진은 대한민국 전국 맞춤 지도의 중심 좌표에 표시하고, 확대 후 개별 마커는 기존 지리 좌표를 따른다. 남북 접경의 바탕 육지는 표시 전용 세계 윤곽에서 연결하며 방문 판정·사진 좌표·선택 경계는 기존 자료를 사용한다.

### 피드 작성일·작성자 순환

서버는 조회 권한 적용 후 작성일별로 seed 기반 저자·기록 순서를 만들고 작성자별 순번을 교차한다. 페이지는 동일 seed와 최초 조회 상한 시각을 사용한다.

추가 조회 중 현재 스크롤 위치를 보존하고 동일 요청 중복 실행을 막는다. 서버의 마지막 커서가 없거나 조회 실패 시 자동 요청을 중단한다.

발견·팔로잉·저장됨의 같은 계정·조회 조건에서 반응 및 정기 재조회는 기존 카드·스크롤·선택 사진을 유지하고 새 응답으로 갱신한다. 계정·범위 전환, 차단 및 권한 재조회 실패 시 기존 목록을 재사용하지 않는다.

### 홍보 검색과 웹 화면 주소
공개 홍보 HTML·sitemap은 site/에만 제공하고 웹앱은 noindex를 사용한다. 웹 주소는 홈·피드·지도·도감·My·설정·작성·기록·지역·친구·여행 추첨·로그인을 구분한다. 기존 Auth/RLS와 Native 화면을 유지하고 배포 전 두 Preview에서 주소 왕복, 크롤러 응답, 초기 번들을 검사한다.
기존 Expo Router의 공통 레이아웃이 웹 화면을 유지한다. 웹에서 지도와 피드·도감·대시보드는 필요할 때 청크를 받으며 지도 탭에 키보드 포커스가 오면 미리 받는다. 피드 페이지 메타와 지도 카메라는 기존 계정별 소유 경계를 사용한다. Native는 기존 동기 화면 모듈을 사용한다. 웹앱 Pages에는 SPA 경로 처리를, 홍보 Pages에는 독립적인 404.html을 적용한다.
브라우저 뒤로 가기에서 설치된 Expo Router가 resetRoot를 호출하므로 React 상태 소유자는 웹 ExpoRoot의 wrapper에 배치한다. 라우트 컴포넌트 재생성과 지도·피드·작성 화면의 수명을 분리한다. Android 진입점은 기존 expo-router/entry를 호출한다.

### 지도 배경 자동 복구

렌더러 오류는 TileSurface만 다시 생성하고 웹 XYZ 오류는 MapLibre의 refreshTiles로 실패한 좌표를 재요청한다. 재시도는 지수 백오프(최대 60초)로 간격을 두며 웹 오프라인·숨김 중에는 보류하고 화면 해제 시 정리한다.

### OSM 상세 타일 부분 복구

웹에서 벡터 타일 오류는 해당 XYZ 재시도 큐가 소유한다. 경계 타일이 빠지면 기존 world 소스의 국내 육지를 상세 레이어들 아래에 임시 표시한다. 정상 MapLibre 프레임을 불투명한 SVG로 차폐하지 않는다.

## 발견 피드와 관계 관리 (2026-11-24)

조회 가능 글만 대상으로 작성자별 created_at DESC, id ASC 순번을 매기고 순번·서울 작성일 내림차순·seed 기반 작성자 키·id 순으로 20건씩 읽는다. 팔로잉 및 이미 발급된 구형 커서는 기존 순서를 따른다.

로그인한 계정의 둘러보기·검색·팔로우는 과거 directory_listed 값이나 공개 기록 유무를 조건으로 사용하지 않는다. social_visible_owner와 social_pair_allowed로 양방향 차단·정지를 검사하고, 여행기록은 별도로 social_record_visible을 적용한다. 기존 public_profile_enabled는 DB 제약으로 항상 참이다. 친구 화면의 listed_travelers는 제한된 reader와 기존 최소 필드를 사용하며 로그인하지 않은 사용자의 기존 조회 범위를 넓히지 않는다.

도감·편집·온보딩의 최신 기준은 docs/JOURNAL_UPDATE.md의 FR-JOURNAL-REFRESH-01~05를 따른다. 이전 퍼즐·단일 테마·별도 미리보기 버튼 정책을 대체한다.

최초 설정 성공 응답의 first_completion=true를 받은 계정 세션만 홈 준비 후 가이드를 연다. 프로필 상태 조회와 기기 저장소에는 자동 실행 권한이 없다. 필드가 없는 구 서버는 수동 다시 보기만 제공한다.

미획득 전용 그림은 원본에서 추출한 중성 회색 도안을 투명 배경으로 표시한다. 전용 그림이 없는 지역은 같은 윤곽을 미획득 시 회색, 획득 시 청록색으로 표시한다. 조회 중·실패에도 등록된 미리보기를 표시하고 획득 여부와 수집 개수는 각각 확인 중·확인 필요로 표시한다.


## 장소 검색과 사진 지도 선택 (2026-11-26)

검색은 300ms debounce와 요청 세대를 사용한다. 상세 주소는 국가→광역→군·시→구→동→도로→번지 순서로 있는 필드만 중복 없이 구성한다. 지역 fit은 16px 여백, 웹 홈 자동 카메라는 750ms, 동작 줄이기는 즉시 반영한다. 누락·이전 경계의 표시 판정은 원좌표로 해결하며 DB와 스탬프 기준은 보존한다.

FR-DRAW-003 · 서버 측 갱신 스크립트가 한국관광공사 KorService2의 관광지를 페이지별로 수집한다. 법정동 시도+시군구 코드가 앱의 원본 구역과 일치하는 후보에서 대표점 거리와 유형을 기준으로 소규모 목록을 번들에 저장한다. 여행지의 members로 조회하며 개인 위치·계정·DB 접근은 필요 없다. 갱신 실패 시 이전 파일을 유지한다.

지역 선택 후 사진 묶음 탭은 대표사진과 가장 먼 사진의 투영 거리가 약 88 화면 단위가 되는 축척과 기존 뷰포트 맞춤 축척 중 작은 값을 사용한다. 64단위 군집 기준 및 최대 줌에서 분리 불가능하면 요약을 연다.

탭 확대 횟수는 홈 MapNavigation에 보존한다. 지역 선택 및 군집 확대가 같은 횟수를 사용하고 수동 줌은 소모하지 않는다. 전국 복귀·owner 변경 시 초기화한다.

추천 contentid의 변경 시각을 비교하여 상세를 사전 동기화한다. 갱신 중단 시 체크포인트에서 이어가고 최종 스냅샷은 완료 후 교체한다.


## MOAI 시험 계정 로그인

웹 /login/moai는 기존 Supabase 비밀번호 인증과 세션 처리를 사용한다. Auth 서버가 반환한 app_metadata.moai_trial이 true인 경우에만 이 화면에서 세션을 설치한다. RLS와 회원 권한은 일반 계정과 같다.
