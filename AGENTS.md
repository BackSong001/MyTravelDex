# AGENTS.md

## 모바일 UX 최적화 · 폴라로이드 확대 · 스탬프 도감 · 하단 고정 탭

FR-MOBILE-UX-01에 따라 폴라로이드 확대(`PrintReader`)는 상단에 작성자를 즉시 표시하고, 다중 사진 겹침 스택·카드 넘김 모션, 앞면 더블클릭/더블탭 좋아요, 뒷면 전체 터치 앞면 복귀, 하단 즉시 좋아요·인라인 댓글 입력을 제공한다. 도감 기본 뷰는 `tiles`이며 상단 스탬프 리본·`스탬프 도감` 버튼과 `스탬프 + 여행사진` 합본 `사진첩`을 제공한다. `BrandMark`와 웹 파비콘은 스플래시 라벤더 가방(`travel-splash.png`)으로 통일하고, 웹 주요 탐색 탭(`홈·피드·지도·도감·My`)은 화면 크기와 무관하게 하단에 고정한다. 전국 지도 연속 클릭 이동은 `hold` 유지·`world` 커버리지 유지·동기 WebGL `redraw`로 깜빡임 없이 전환한다.

## Firebase 푸시 알림 및 알림 설정

FR-PUSH-NOTIF-01에 따라 Android 푸시는 Git 제외 파일 `frontend/google-services.json`(존재 시 `app.config.ts`에서 조건부 연결)과 `expo-notifications`, Supabase Edge Function `push-dispatch`(FCM HTTP v1)를 사용한다. 서버 Secret `FIREBASE_SERVICE_ACCOUNT_JSON`·`PUSH_DISPATCH_SECRET`은 클라이언트·문서·Git에 절대 기록하지 않는다. 알림은 고유 `tag`로 중첩되어 쌓이며, Android·웹 공통 `AppSettings`에서 전체 및 5개 항목별 ON/OFF를 관리한다.

## 사진 위치(EXIF GPS) 자동 추출 · 외부 갤러리 선택 · 작성 UX (핵심 정체성)

사진 메타데이터(EXIF GPS 위치·촬영일)를 자동으로 읽어 지도에 여행을 기록하는 것은 **여행가봥의 핵심 아이덴티티**이므로 어떤 리팩터링·권한 정리·출시 최적화 작업에서도 절대 깨뜨리지 않는다.
- Android 사진 선택(`photo-chooser`)은 시스템 Photo Picker가 가로채 GPS를 삭제하는 `ACTION_GET_CONTENT`를 메인으로 쓰지 않고, `ACTION_PICK` (`setDataAndType(EXTERNAL_CONTENT_URI, "image/*")`)을 메인으로, `ACTION_OPEN_DOCUMENT`를 보조(`EXTRA_INITIAL_INTENTS`)로 구성해 **구글포토 · 삼성 갤러리 · 파일** 등 외부 앱 선택기를 1회만 연다.
- Play Store 정책 준수를 위해 `READ_MEDIA_IMAGES`는 선언·요청하지 않되, `ACCESS_MEDIA_LOCATION`은 매니페스트에 선언하고 앱 시작 시가 아닌 **사진 선택(`사진 목록`) 직전**에 최초 1회 런타임 요청한다.
- `PhotoChooserModule.kt`는 AndroidX `ExifInterface`와 `MediaStore.setRequireOriginal(uri)`(폴백 포함)로 원본 스트림에서 GPS·촬영일을 직접 추출해 `exif`로 반환하며, HEIC/HEIF/WebP는 JPEG로 변환하면서도 추출한 EXIF GPS·촬영일을 반드시 보존한다.
- 모바일·웹 공통으로 `사진 목록`은 외부 갤러리/구글포토/파일에서 **최대 5장**까지 선택한다(Android 모바일 웹은 `accept="*/*"` + 매직 바이트 검사로 시스템 Photo Picker 우회를 방지한다).
- 작성 화면의 `작성 취소`·`×`·Android 뒤로가기는 확인 팝업 없이 즉시 종료하며, 사용자 노출 `임시저장`(`이어서 쓰기`·`임시저장 복구`) UI는 두지 않는다(내부 저장 RPC `finalize_travel_record` 계약과 완료 기록 수정은 유지).

## Android 출시 최적화 · 필수 약관 동의 · 사진 선택기

FR-TERMS-CONSENT-01에 따라 약관 미동의 계정(신규·기존 전체)은 Android·웹 공통으로 서비스 이용약관·개인정보·위치·사진 필수 4종에 동의(`accept_terms`)해야 시작할 수 있다. FR-PHOTO-CHOOSER-01에 따라 Android 사진 선택은 `READ_MEDIA_IMAGES` 권한 요청 없이 `photo-chooser` 로컬 모듈로 외부 사진 앱 선택기를 1회만 띄우며 `기기 사진`/`원본 파일`은 `사진 목록`으로 통일하고 아이콘 버튼으로 표기한다. 앱 아이콘은 `lavender-backpack.png` 기반 `icon`/`adaptiveIcon`을 사용한다.

### Android Play Store 제출용 AAB 빌드 지침

- 업로드 키스토어(`~/.android/keystores/mytraveldex-upload.jks`)와 서명 환경 파일(`~/.android/mytraveldex-prod.env`, `chmod 600`)은 저장소 밖에 보관하며 비밀번호·키는 문서·로그·Git에 절대 기록하지 않는다.
- 제출용 서명 AAB는 외부 환경 파일을 로드해 `scripts/android-bundle.mjs`로 빌드·서명 검증한다:
  ```bash
  set -a; source ~/.android/mytraveldex-prod.env; set +a
  nice -n 15 ionice -c 3 npm --prefix frontend run android:bundle
  ```
- Release R8(`android.enableMinifyInReleaseBuilds=true`) 단계에서 JVM 힙이 2GB 미만이면 GC 루프로 멈출 수 있으므로, 자원 제한 빌드 시에도 `-Xmx4096m -XX:MaxMetaspaceSize=768m`을 유지하고 CPU 부하는 `nice -n 15 ionice -c 3`·`--max-workers=4`·`-PreactNativeArchitectures=arm64-v8a,armeabi-v7a`로 조절한다. 결과물은 `frontend/android/app/build/outputs/bundle/release/app-release.aab`다.

## 수동 위치 지도 핀 확정

FR-LOCATION-PIN-01에 따라 카카오 로컬 검색은 `kakao-place-search`로 지도 카메라 이동에만 쓴다. 카카오 응답의 이름·주소·ID를 DB·캐시·입력칸에 넣지 않는다. 검색 이동 후 현재 또는 미세 조정한 지도 중심과 직접 입력 또는 OSM·로컬 경계 기본값 제목만 `source='manual'`로 저장한다. `KAKAO_REST_API_KEY`는 Supabase 서버 Secret이며 클라이언트에 노출하지 않는다.

## 실시간 비공개 음성 기록

웹 실시간 음성은 녹음 전 사진·장소를 준비하고, 실제 Oracle과 격리된 웹에서 녹음 종료부터 비공개 상세 표시까지 10초를 검증한다.

실시간 음성은 llm 시험 폴더에서 격리 55321과 별도 Oracle 추론으로 검증한다. 수용 기준은 FR-VOICE-LIVE-01이다.

## 지역 혜택 운영

FR-BM-003에 따라 운영자는 자료가 모호한 회차를 검토한다. 자동 발행은 정부24 후보와 대한민국 구석구석의 회차, 주관기관의 신청 안내와 지정 명소, TourAPI 위치·사진 권리를 구분한다. 공식 마감만 같은 회차에 적용하고 장애 시 마지막 정상본을 지킨다.

새 시군구의 코드는 현행 지도 자료에서 확인한다. 영업일·선착순 예산·여행일 기준 사전신청을 구분하고, 공고별 출처를 운영 문서에 남긴다.

검수된 공고와 정부24 후보를 구분한다. 참여 명소는 해당 회차 지정 목록과 TourAPI의 위치·사진 이용 조건을 대조한다. 실제 여행자 사진, 개인 정보, 계약 가격과 서버 키는 공개 카탈로그에서 제외한다. [지역 혜택 운영](docs/REGIONAL_BENEFITS.md)

## 촬영하고 말로 남기는 여행 · 교수 피드백

웹 지도 손동작 성능은 FR-MAP-MOTION-01을 따른다. 같은 로컬 정적 빌드 조건에서 이동 중 프레임 간격·합성 프레임과 CPU 작업 시간을 비교한다.

음성 배포는 연결된 DB에 대상 migration을 dry-run한 뒤 Edge와 Oracle 워커까지 확인한다. 새 사진 핀의 첫 시·도 맞춤과 사진·홈·현재 위치 750ms는 FR-MAP-INTERACTION-02를 따른다.

교수 피드백 작업은 FR-FEEDBACK-001~003을 따른다. 음성은 촬영자가 선택한 비공개 작성에서만 처리한다. 검증은 격리 55321과 별도 시험용 Oracle 추론으로 수행하며 운영 배포와 분리한다.

시·도 전체 선택은 750ms에 이동하고, 지형·시군구 표시 배율은 `a54640f`를 따른다. [지도 선택 기준](docs/FIGMA_WORKSPACE.md#fr-map-region-01)

웹 시작 시 공개 기본 지도의 준비와 재사용은 [FR-MAP-WARM-01](docs/FIGMA_WORKSPACE.md#fr-map-warm-01)을 따른다. 운영 URL과 로컬 웹은 같은 입력에서 첫 지도 표시와 실제 지형 렌더를 따로 잰다.

지도 탭의 단일 여행 핀·이동 반응·상세 해안은 [FR-MAP-INTERACTION-02](docs/FIGMA_WORKSPACE.md#fr-map-interaction-02)를 따른다. 전국 윤곽 대조와 지연된 상세 타일의 화면 회귀를 함께 확인한다.

도감 타일의 연월·지역 묶음과 현재 결과에 한정한 본인 기록 일괄 관리는 [FR-ARCHIVE-TILES-02](docs/FIGMA_WORKSPACE.md#fr-archive-tiles-02)를 따른다.

지도 경계는 `main`의 OSM 시도·세계 원본과 배율별 표시를 따른다. 사진 핀의 지역 확대·도감 보기 전환은 [FR-MAP-ARCHIVE-01](docs/FIGMA_WORKSPACE.md)을 따른다.

현재 앱 Figma 구현은 [FR-FIGMA-WORKSPACE-02](docs/FIGMA_WORKSPACE.md)와 t19c의 전체 화면 보드 40:56001 및 최신 지도 보드 65:8을 따르며, 홈은 여행 동행 캐릭터 스테이지를 상단 메인에 두고 최근 업로드 사진은 소형 타일(최대 6장)로 표시한다. 웹 검증은 격리 Local 55321에서 수행한다.

게스트 탐색·도감 도구·키보드 탭·홈 초안 집계는 [FR-WORKSPACE-01](docs/REQUIREMENT.md)을 따른다. 홈 요약과 초안 복구 목록의 요청을 구분한다.

피드 작성자 표시·반응과 지도 검색·준비 시점은 [FR-ALBUM-13](docs/TRAVEL_ALBUM.md#fr-album-13)을 따른다. 피드·도감에서 여는 독립 지도 창과 지도 탭의 선택 사진, 친구별 표시, 내 위치는 [FR-ALBUM-12](docs/TRAVEL_ALBUM.md#fr-album-12--사진에서-지도로)를 따른다.

여행 사진의 이중 저장소 호환과 썸네일 일괄 조회는 [FR-MEDIA-R2-001](docs/R2_PHOTO_STORAGE.md)을 따른다.

운영 사진 쓰기와 초기화는 FR-MEDIA-R2-002를 따른다. 두 사진 종류의 예약 바이트와 실제 버킷을 확인하고, 운영 자료 삭제는 대상 프로젝트와 시점을 지정한 일회 작업으로 수행한다. [사진 저장 계약](docs/R2_PHOTO_STORAGE.md)

여행 사진 압축·확대 화질·백그라운드 갱신과 사진첩·지도 표시의 최신 계약은 [FR-ALBUM-01~11](docs/TRAVEL_ALBUM.md)를 따른다.

## MOAI 첫 여행 체험 (2026-11-28)

게스트의 여행지 뽑기 → 공개 여행 사진·날짜 → 제주 스탬프 체험과 첫 기록·소개 웹 수용 기준은 docs/MOAI_UPDATE.md 및 FR-MOAI-001~006을 따른다. 실험의 모의 매출·반응은 서비스의 실제 요금·사용 후기나 제품 전환율로 표시하지 않는다.

## 아이콘 테마 (2026-11-25)

12월 한정 크리스마스 산책은 FR-ICON-THEME-002의 한국시간 기간·수동 선택·복원 규칙을 따른다.

아이콘 테마는 화면 모드와 독립적인 기기 설정이다. 탭과 미리보기, MY와 계정 관리, 지도와 설정의 여행지 뽑기는 같은 테마 에셋을 사용한다.


## 2026-11-21 공통 햄버거 메뉴

홈·MY는 공통 오른쪽 드로어를 사용한다. 지역 스탬프는 본인 완료 기록으로만 집계한다. 기존 배지 테이블·RPC와 지급 이력은 보존한다.

## 프로젝트 개요

MyTravelDex는 갤러리 사진의 메타데이터와 위치정보를 기반으로 여행 기록을 등록하고 공유하는 앱이다. Android를 우선 개발하고 웹에서 공통 흐름을 테스트하며, 추후 iOS를 지원한다.

## 여행가봥 UI·소셜 구현

- 2026-11-07 친구 요청 추가는 TRD 상단 계약을 따른다. 기존 follows는 유지하고 friend_requests의 pending→accepted만 수신자 RLS로 허용한다. 고유 코드는 기존 UUID를 사용하고 초대는 검색만 연다. 친구여도 complete/public만 제공하며 원격 migration은 승인 전 적용하지 않는다.

- 여행가봥 UI·소셜 구현 기준은 `docs/DISAN.md`, `docs/design/storyboard.png`, `frontend/src/design/colors.json`이며 루트 스토리보드 원본은 유지한다. 컬러 JSON 원본은 유지하고 `src/theme.ts`와 지도에서 참조한다. 글자·상태 색상만 접근성 의미 토큰으로 보완한다.
- FR-UI-001~011·FR-PROFILE-001·FR-SOCIAL-001·FR-STAMP-001의 UI와 API를 구현했다. 실제 검증 범위·미검증 조건은 `docs/TEST_CASE.md` 최신 실행 이력을 따른다. 구현 여부와 전체 수용 완료를 구분한다.
- 목표 표시명은 여행가봥, 하단은 홈·여행도감·+·친구·My다. package/scheme은 유지한다. 앱 코드 구현이 요청될 때만 UI·migration을 변경하고 백엔드→실제 Local HTTP→웹→Android 순서로 Red→Green→Refactor를 검증한다.
- 일방 팔로우는 complete/public만 조회하며 private/draft 접근 권한을 추가하지 않는다. 기존 profiles 본인 RLS를 열지 말고 공개 확인된 최소 projection만 별도로 제공한다. 관계 목록은 본인 전용이다.
- 신규 화면의 수동 위치는 숫자 입력 대신 서버 검색·place_id 상세·핀 보정을 사용한다. 기존 좌표 API·EXIF 파싱/압축·UUID 재시도·초안 복구·Storage 정책은 유지한다.

## 프로젝트 구조

- 프론트엔드와 백엔드는 디렉터리 수준에서 분리한다.
- 프론트엔드는 React Native·Expo·TypeScript를 사용한다.
- 백엔드는 Supabase Auth, PostgreSQL, Storage, PostgREST를 사용한다.
- 일반 CRUD는 PostgREST와 PostgreSQL RLS로 처리한다.
- service role key가 필요하거나 서버 비밀이 필요한 작업만 Supabase Edge Functions로 처리한다.
- 요구사항과 설계 문서는 `docs/`에 둔다.

### DB 핵심 구조 규칙

- `profiles`는 Supabase Auth 사용자와 1:1로 연결한다.
- `travel_records`는 `owner_id`, 필수 `start_date`·`end_date`, 필수 `location_id`, 선택 `title`과 `content`, `private`·`public` 공개 상태, `draft`·`complete` 생성 상태를 가진다.
- `locations`는 위도·경도와 장소명, 기존 Google 장소 ID와 추가 address·provider_place_id·attribution, 국가·지역·도시 필드를 저장해 지도 표시와 지역 필터를 지원한다.
- `photos`는 여행 기록에 여러 장 연결하고 압축 보관본·썸네일 경로(기존 original_path/thumbnail_path), EXIF 메타데이터, `is_cover`, `display_order`를 저장한다.
- MVP 사진 압축과 썸네일 생성은 Expo 클라이언트에서 수행하고, 서버 측 이미지 처리는 필요한 경우에만 Edge Function으로 추가한다.
- 여행 기록은 사진을 하나 이상 가져야 하며, 대표사진은 기록별 최대 하나만 허용한다.
- 사진 업로드 중인 `draft`는 소유자에게만 보이고, 사진·기간·대표 위치·대표사진 검증 후 `complete`로 전환한다.
- 사진·여행 기록·Storage 파일의 소유권은 `owner_id`와 RLS 정책으로 검증한다.
- 완료된 공개 기록은 비로그인·로그인 사용자에게 조회할 수 있지만, 공개 응답에서 원본 경로와 EXIF 정밀 위치를 제외한다.

## 기술 스택

- **Frontend**: React Native, Expo, TypeScript, Expo Router
- **Backend**: Supabase Auth, Supabase PostgreSQL, Supabase Storage, PostgREST
- **Authentication**: Google OAuth via Supabase Auth
- **Map**: MapLibre Native / MapLibre GL JS + WGS84 GeoJSON; Geoapify search
- **Backend tests**: Vitest, Supabase Local Development
- **Web tests**: Playwright, Expo Web
- **Android tests**: Android Studio Emulator and real Android devices

## 초기 설정 순서

1. Supabase 계정과 프로젝트를 생성한다.
2. Supabase CLI를 설치한다.
3. 로컬 Supabase를 초기화하고 실행한다.
4. Google Cloud 프로젝트를 생성한다.
5. Web·Android OAuth Client ID를 만들고 추후 iOS Client ID를 추가한다.
6. Supabase Auth의 Google Provider를 설정한다.
7. Geoapify 서버 키를 Supabase GEOAPIFY_API_KEY Secret으로 설정한다.
8. MapLibre 로컬 경계·웹 worker 경로와 Geoapify 플랜·쿼터를 확인한다.
9. `.env.example`을 참고해 로컬 환경변수를 설정한다.
10. 로컬 PostgreSQL, RLS, Storage, OAuth, MapLibre 렌더링·Geoapify 서버 Secret을 검증한다.

## 명령어

### Supabase 로컬 개발

현재 로컬 설정은 `backend/supabase/config.toml`이다. 루트에서 `npm ci`, `npm run backend:start`, `npm run test:auth`, `npm run backend:stop`을 사용한다. 아래 CLI 명령을 직접 사용할 때는 프로젝트 의존성을 사용하고 `npx supabase <command> --workdir backend`로 경로를 지정한다. 실제 `.env`와 원격 연결 없이 테스트하며 로컬 키를 로그에 출력하지 않는다.

```bash
supabase init
supabase start
supabase status
supabase migration new <migration_name>
supabase db diff
supabase db reset
```

`supabase db reset`은 로컬 데이터와 스키마를 초기화하므로 운영 프로젝트에서 실행하지 않는다.

### Supabase 원격 프로젝트

```bash
supabase link --project-ref <project_ref>
supabase db pull
supabase db push --dry-run
supabase db push
```

`supabase db push` 전에는 migration을 검토하고, `--dry-run` 결과를 확인한다.

### 타입·Edge Function

```bash
supabase gen types typescript --local
supabase functions deploy <function_name>
```

타입 생성 결과 파일과 Edge Function 구현은 별도 구현 작업에서 관리한다.

### 애플리케이션 실행

```bash
# Expo 개발 서버 실행
npx expo start

# Expo Web 실행
npx expo start --web

# Android Emulator에서 Expo 앱 실행
npx expo start --android

# 네이티브 Android 앱 빌드·실행
npx expo run:android

# Edge Function 로컬 실행
supabase functions serve
```

Android 실행 전 Android Studio Emulator가 실행 중이고 `adb devices`에 표시되는지 확인한다.

### 테스트 실행

```bash
# 백엔드·RLS·도메인 테스트 1회 실행
npx vitest run

# 백엔드 테스트 감시 모드
npx vitest --watch

# 웹 E2E 테스트
npx playwright test

# Playwright 브라우저를 표시하며 실행
npx playwright test --headed

# Playwright 디버그 모드
npx playwright test --debug

# 연결된 Android Emulator 확인
adb devices

# Android 로그 확인
adb logcat

# Android Emulator에 테스트 위치 입력
adb emu geo fix 126.9780 37.5665
```

### 테스트 순서

필수 개발 단계는 백엔드 → 프론트엔드 HTTP 통신 → 프론트엔드 프로토타입이다. 각 단계에서 Red → Green → Refactor를 반복하고 이전 단계 회귀 테스트까지 통과한 후 다음 단계로 이동한다. 아래 전체 흐름은 이후 구현 단계의 예시이며 현재 실행 범위는 `docs/TEST_CASE.md` 실행 이력을 따른다.

```text
supabase start
    ↓
supabase db reset
    ↓
npx vitest run
    ↓
화면 없는 프론트엔드 요청 코드로 Supabase Local HTTP 계약 검증 (Vitest)
    ↓
npx expo start --web
    ↓
npx playwright test
    ↓
npx expo run:android
    ↓
adb logcat
```

웹 테스트는 UI·브라우저 흐름을 검증하고, Android 테스트는 카메라·갤러리·GPS·권한·OAuth 딥링크·네이티브 지도 SDK를 검증한다. 웹 테스트 통과만으로 Android 기능 완료를 판단하지 않는다.

## 환경변수

- 사용자가 공개 공유를 승인한 EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY(anon/publishable만), GOOGLE_OAUTH_CLIENT_ID_WEB, GOOGLE_OAUTH_CLIENT_ID_ANDROID는 .env.example에 실제 공개값을 기록할 수 있다. 그 외 키·비밀번호는 placeholder로 유지하며 실제 .env와 서버 비밀값은 커밋하지 않는다.
- 실제 `.env` 파일과 비밀키는 Git에 커밋하지 않는다.
- `SUPABASE_SERVICE_ROLE_KEY`, Google OAuth Client Secret, GEOAPIFY_API_KEY 등 서버 Secret는 클라이언트 번들에 포함하지 않는다.
- `EXPO_PUBLIC_*` 값은 공개될 수 있으므로 반드시 플랫폼·API 제한을 설정한다.

## 금지 사항

### 데이터베이스·Supabase

- 운영 DB에서 검토 없이 `supabase db reset`을 실행하지 않는다.
- Dashboard에서 직접 변경한 스키마를 migration 없이 방치하지 않는다.
- RLS를 비활성화한 상태로 기능을 배포하지 않는다.
- Storage 파일을 DB 레코드와 무관하게 공개하지 않는다.

### 보안

- service role key를 소스코드·문서·로그에 기록하지 않는다.
- Google OAuth Client Secret을 클라이언트에 노출하지 않는다.
- GEOAPIFY_API_KEY를 클라이언트에 노출하지 않는다. 기존 Google 지도 key를 보존하면 기존 제한을 해제하지 않는다.
- 실제 비밀값을 `.env.example`에 작성하지 않는다.

### Git

- 사용자의 기존 변경사항을 임의로 삭제하거나 되돌리지 않는다.
- 작업 범위를 벗어난 파일을 수정하지 않는다.
- 문서와 구현의 요구사항이 불일치한 상태로 구현을 진행하지 않는다.

## 문서 일관성 규칙

Android 공개 피드의 광고 도입 범위, AdMob 설정과 검증은 [여행가봥 AdMob 도입 계획](docs/ADMOB_PLAN.md)을 따른다.

현재 홈 지도는 MapLibre + 로컬 KOSTAT 2018 17개 시·도 GeoJSON Polygon이며 배경 타일 없이 선택 지역만 테두리를 표시한다. MapLibre 렌더링 실패 시 국내 SVG 대체 보기를 제공한다. 출처·라이선스·기준 연도를 유지하고 내 스탬프는 친구/공개 범위와 별개로 본인 complete만 집계한다.

여행가봥 재설계의 기준은 `docs/DISAN.md`와 사용자 스토리보드/컬러 자산이다. 기존 UI를 최종 시안으로 간주하지 않는다. 디자인 변경은 Google OAuth·실제 Storage 업로드·기존 테스트 계약을 유지하고, 로컬 회귀 테스트를 위해 원격 프로젝트를 초기화하거나 환경을 자동 전환하지 않는다.

요구사항이 변경되면 다음 문서를 같은 작업에서 함께 검토·수정한다.

1. `docs/REQUIREMENT.md`: 요구사항 ID와 수용 기준의 기준 문서
2. `docs/PRD.md`: 사용자 흐름, 제품 정책, MVP 범위
3. `docs/TRD.md`: 데이터 모델, API, RLS, 환경변수, 테스트 계약
4. `docs/TEST_CASE.md`: 요구사항과 기술 계약을 검증하는 백엔드 테스트 케이스
5. `docs/API_SPEC.md`: 클라이언트가 사용하는 엔드포인트·요청·응답·권한 계약
6. `AGENTS.md`: 작업 규칙, 명령어, 보안·검증 절차
7. `.env.example`: 환경변수 이름 또는 서비스 구성이 바뀐 경우

문서 변경 시 다음 항목을 확인한다.

- 요구사항 ID가 중복되거나 누락되지 않았는가
- PRD 사용자 흐름이 REQUIREMENT 수용 기준을 반영하는가
- TRD 데이터·API·RLS·테스트가 PRD 동작을 지원하는가
- `private`·`public`, 테이블명, Storage bucket명이 일치하는가
- 환경변수명이 TRD와 `.env.example`에서 일치하는가
- 테스트 케이스가 변경된 요구사항을 검증하는가
- `docs/TEST_CASE.md`의 백엔드 테스트 케이스가 변경된 데이터·권한·API 규칙을 검증하는가
- `docs/API_SPEC.md`의 엔드포인트·필드·권한·오류 코드가 TRD와 일치하는가
- 비용·보안·개인정보 영향이 반영되었는가

문서 동기화가 완료되기 전에는 관련 구현 코드를 수정하지 않는다.

## 프로젝트 전용 프롬프트 이력 스킬

- 프로젝트 전용 스킬은 `.codex/skills/report-prompt/SKILL.md`에 둔다.
- 작업 이력은 `docs/prompts.md`에 `Asia/Seoul` 기준 날짜-시간별로 기록한다.
- `$report-prompt` 스킬이 적용된 작업은 종료 전에 사용자의 프롬프트 원문, 답변·결과 요약, 변경 파일을 기록한다.
- 프롬프트가 길어 가독성이 떨어지면 표 대신 날짜별 블록 형식을 사용한다.
- 이력에는 API key 값, OAuth secret, 비밀번호, 토큰, 개인정보를 기록하지 않는다.
- 스킬은 모든 대화를 자동 기록하지 않으며, 스킬이 적용된 요청만 기록한다.
- 기록 후 `git diff --check`와 변경 파일 범위를 확인한다.

## 워크플로우

1. REQUIREMENT의 기능·비기능 요구사항을 확정한다.
2. PRD의 사용자 흐름과 MVP 수용 기준을 갱신한다.
3. TRD의 데이터·API·RLS·환경변수·상태 전이 계약을 갱신한다.
4. API_SPEC와 TEST_CASE의 요청·응답·권한·오류 검증을 갱신한다.
5. README·README.local·planning·`.env.example`의 범위와 링크 영향을 확인한다.
6. 백엔드: Vitest·Supabase Local로 DB·RLS·파일 연결·완료·삭제 복구를 Red → Green → Refactor로 검증한다.
7. 프론트엔드 HTTP 통신: 화면 없이 실제 요청 코드로 로컬 Auth·PostgREST·Storage·Edge 계약을 Red → Green → Refactor로 검증한다.
8. 프론트엔드 프로토타입: 최소 Expo Web 화면을 통신 코드에 연결하고 Playwright로 Red → Green → Refactor를 수행한다.
9. Android Studio Emulator와 실제 기기로 네이티브 기능을 검증한다.
10. 모든 문서와 환경변수 샘플의 일관성을 재검토한다.

## 테스트 규칙

- 백엔드 핵심 도메인과 권한은 Vitest와 Supabase Local로 테스트한다. 사진 일자 집계, 첫 사진 위치 적용, 사진·Storage 일관성, RLS 공개 범위를 반드시 검증한다.
- 웹 UI와 브라우저 흐름은 Playwright와 Expo Web으로 테스트한다.
- 카메라·갤러리·GPS·Android OAuth 딥링크·네이티브 지도는 Android Studio와 실제 기기로 테스트한다.
- TDD 순서는 실패하는 테스트 작성 → 최소 구현 → 통과 확인 → 리팩터링이다.
- 세 단계의 TC·요구사항 연결과 통과 게이트는 `docs/TEST_CASE.md`를 따른다. 환경 오류는 Red 증거로 삼지 않고 실제 행동 실패를 확인한다.
- 공개 사진의 기본 테이블 조회는 소유자 전용이다. 공개 view는 고정 필드·완료/공개 필터를 서버에서 강제하고 직접 조회 우회를 검증한다.
- 완료·대표사진 교체·삭제는 같은 기록 잠금과 전용 RPC로 처리한다. 완료 기록의 마지막 사진 삭제·등록 파일 직접 삭제/덮어쓰기·소유권 변경은 차단한다.
- 삭제 시 파일 경로와 정리 작업을 DB 트랜잭션으로 보존하고 서버 전용 정리 작업이 Storage 삭제를 재시도한다. 상세 정책·기본값은 TRD를 따른다.
- 공개 대표 좌표와 사진 EXIF 좌표를 구분한다. URL 발급은 서버에서 권한·최대 300초 만료를 검증하고 기존 URL·다운로드의 즉시 회수를 보장하지 않는다.
- 웹 테스트 통과만으로 Android 기능 완료를 판단하지 않는다.

## 배포 계획

### MVP 기본 배포 구조

```text
Supabase
└── PostgreSQL · Auth · Storage · PostgREST · Edge Functions

Vercel
└── Expo Web 정적 웹 배포

Android
└── Android Studio 테스트 → APK/AAB → Google Play Store

Oracle Cloud
└── MVP에서는 사용하지 않음
└── 자체 서버가 필요한 경우에만 도입
```

- Backend는 Supabase에 배포한다.
- Expo Web은 Vercel에 배포한다.
- Android 앱은 Android Studio에서 검증한 후 APK/AAB로 배포한다.
- Android 앱 자체는 Vercel이나 Oracle Cloud에 배포하지 않는다.
- Supabase와 Vercel의 환경변수는 local·test·production을 분리한다.
- production 배포 전 REQUIREMENT·PRD·TRD 문서와 테스트 결과를 확인한다.

### Vercel 배포

현재 프로젝트는 Next.js를 사용하지 않고 Expo Web 결과물을 Vercel에 배포한다.

```bash
npx expo export --platform web
npx vercel login
npx vercel
npx vercel --prod
```

배포 전 확인:

- Expo Web build 성공 여부
- Vercel 환경변수 등록
- MapLibre 웹 worker·공유 모듈의 로컬 배포 경로 및 Geoapify 서버 Secret
- Google OAuth production Redirect URL
- Supabase production URL과 anon key
- Playwright 웹 테스트 통과 여부

Vercel에 등록할 공개 클라이언트 값:

```text
EXPO_PUBLIC_SUPABASE_URL
EXPO_PUBLIC_SUPABASE_ANON_KEY
EXPO_PUBLIC_APP_ENV=production
```

service role key와 Google OAuth Client Secret은 Vercel 클라이언트 환경변수에 등록하지 않는다. 서버용 Edge Function Secret은 Supabase Secret으로 관리한다.

### Supabase 배포

```bash
supabase link --project-ref <production_project_ref>
supabase db pull
supabase db push --dry-run
supabase db push
supabase functions deploy <function_name>
```

권장 흐름:

```text
Local Supabase → Vitest → Test/Staging Supabase → Playwright
→ Android Emulator → Production Supabase → Vercel Production
```

Supabase production 배포 전에는 RLS, SSL, 네트워크 제한, MFA, 비용·사용량 알림을 확인한다.

### Android 배포

제출용 로컬 AAB는 저장소 밖 production 환경 파일을 프로세스에 로드한 후 `npm --prefix frontend run android:bundle`로 생성한다. 공개 값과 ANDROID_UPLOAD_* 네 값을 검증하고 Gradle 환경 속성으로 서명하며 출력 인증서를 검증한다. 비밀번호를 명령행 인자로 전달하지 않는다. 시험용 `android:configured`와 구분하고 app.json versionCode를 제출마다 증가시킨다. 실제 Play 제출·production 변경은 승인 후 진행한다. 자세한 계약은 TRD의 Android 제출용 AAB 절과 TC-RELEASE-001을 따른다.

```bash
npx expo start --android
npx expo run:android
adb devices
adb logcat
adb emu geo fix 126.9780 37.5665
```

배포 전에는 실제 Android 기기에서 Google OAuth, 갤러리·카메라 권한, EXIF, GPS, MapLibre Native, Storage 업로드, production Supabase 연결, Geoapify 서버 Secret·쿼터을 검증한다.

Android release 빌드와 Play Store 제출은 Expo/EAS 또는 Android Studio로 진행하며, Vercel은 Android 앱 배포에 사용하지 않는다.

### Vercel과 Oracle Cloud 비교

| 항목 | Vercel | Oracle Cloud VM |
|---|---|---|
| MVP 웹 배포 | 적합 | 가능하지만 운영 부담 큼 |
| Expo Web 정적 배포 | 적합 | 직접 Nginx·웹서버 구성 필요 |
| Next.js | 매우 적합 | 직접 런타임 구성 필요 |
| 자체 백엔드 서버 | 제한적·서버리스 중심 | 적합 |
| 장기 실행 작업 | 부적합할 수 있음 | 적합 |
| OS·보안 패치 | 플랫폼 관리 | 직접 관리 |
| TLS·도메인 | 연결 중심 | DNS·Reverse Proxy·인증서 직접 관리 |
| 백업 | 배포 플랫폼 기능 활용 | 직접 설계 |
| 비용 예측 | 사용량·플랜 확인 필요 | VM·스토리지·네트워크 비용 확인 |
| 추천 시점 | MVP·웹 Preview·정적 웹 | 자체 서버·Docker·배치·특수 런타임 필요 시 |

Oracle Cloud는 Compute VM을 직접 운영하는 방식이므로 네트워크, SSH key, 방화벽, OS 패치, TLS, 백업, 모니터링을 직접 관리해야 한다. Always Free 조건은 리소스·지역·가용성·네트워크 제한을 배포 전에 확인한다.

Oracle Cloud는 다음 조건 중 하나가 발생할 때만 도입을 검토한다.

- Supabase Edge Functions로 처리하기 어려운 장시간 작업
- 자체 Docker 서버 또는 특정 런타임 필요
- 별도 백엔드 서버의 고정 IP 필요
- 대용량 이미지 변환·영상 처리
- 자체 모니터링·네트워크·OS 제어 필요
- Vercel의 실행시간·비용·런타임 제한이 문제가 됨

Oracle Cloud 도입 시 Ubuntu 또는 Oracle Linux, Docker Compose, Nginx 또는 Caddy, HTTPS 자동 갱신, 도메인 DNS, 방화벽, SSH key 관리, OS 보안 업데이트, 로그·모니터링, 백업, 장애 복구, 비밀정보 저장소를 별도로 설계한다.

### 도메인·OAuth 정책

- 웹 production 도메인은 Vercel에 연결한다.
- 로그인 후 앱 복귀 Web URL은 production 도메인에 맞춰 Supabase 허용 목록에 등록한다.
- Supabase Auth callback URL과 Google Cloud OAuth Redirect URL을 동일하게 관리한다.
- Android OAuth는 도메인만으로 처리하지 않고 Android package name·SHA-1 제한을 사용한다.
- Vercel 도메인 변경 시 Google OAuth의 허용 도메인을 변경하고 MapLibre worker의 로컬 배포 경로를 확인한다.
- Supabase custom domain은 별도 비용과 설정을 확인한 후 도입한다.

### 배포 테스트·수용 기준

Vercel Preview:

```bash
npx expo export --platform web
npx vercel
npx playwright test
```

수용 기준:

- 웹 build 성공
- Preview URL에서 로그인 화면과 지도 표시
- 여행 기록 CRUD와 사진 업로드 UI 확인
- 공개·비공개 권한 확인
- Playwright 통과

Production:

```bash
npx vercel --prod
supabase db push --dry-run
supabase db push
```

수용 기준:

- production 환경변수·OAuth·Geoapify 서버 Secret·쿼터 검증
- RLS와 Storage 권한 검증
- 핵심 사용자 흐름 수동 확인
- 비용·사용량 알림 확인
- 롤백 가능한 이전 배포 확인

### 롤백 원칙

- Vercel 웹 배포는 이전 정상 배포로 되돌린다.
- DB migration은 새 보정 migration을 우선 사용한다.
- 운영 DB에 무검토 `supabase db reset`을 실행하지 않는다.
- Supabase Storage 파일은 DB rollback만으로 복구되지 않으므로 별도 정리·복구 절차를 둔다.
- Oracle Cloud를 도입하기 전에는 Vercel을 기본 운영 경로로 유지한다.

### 배포 문서 일관성

배포 대상이나 인프라가 변경되면 다음 문서를 함께 갱신한다.

1. `docs/REQUIREMENT.md`: 운영 환경, 가용성, 비용, 보안 요구사항
2. `docs/PRD.md`: 배포 환경에 따른 사용자 오류와 서비스 접근 정책
3. `docs/TRD.md`: 환경변수, 도메인, OAuth Redirect URL, CI/CD, 서버 구성
4. `AGENTS.md`: 실제 배포 명령어와 운영 금지사항
5. `.env.example`: 배포 환경변수와 key 이름

## 공식 참고 문서

- [Supabase CLI](https://supabase.com/features/cli)
- [Supabase CLI Reference](https://supabase.com/docs/reference/cli)
- [Supabase Managing Environments](https://supabase.com/docs/guides/deployment/managing-environments)
- [Google Maps APIs by Platform](https://developers.google.com/maps/apis-by-platform)
- [Google Maps API Security](https://developers.google.com/maps/api-security-best-practices)
- [Google OAuth 2.0](https://developers.google.com/identity/protocols/oauth2)
- [Supabase Google Auth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
- [Vercel Next.js Deployment](https://vercel.com/docs/frameworks/full-stack/nextjs)
- [Supabase Production Checklist](https://supabase.com/docs/guides/deployment/going-into-prod)
- [Oracle Cloud Compute](https://docs.oracle.com/en-us/iaas/Content/Compute/Concepts/computeoverview.htm)

## 현재 저장소 실행 경로

- 실제 Android 지도는 React Native 0.81.5/Fabric과 MapLibre Native 11.5.1을 사용한다. 웹은 MapLibre GL JS 6.16.0과 Expo Babel import.meta 변환·로컬 worker/공유 모듈 복사 및 export를 사용한다. `npm --prefix frontend run android:configured`로 자체 APK의 MapLibre config plugin·표시명·스플래시를 동기화한다. Google 지도 key는 필요하지 않으며 Expo Go로 네이티브 수용을 판정하지 않는다.

- 실제 `.env` 프로젝트를 사용하는 Android 자체 테스트 APK는 `npm --prefix frontend run android:configured`로 빌드·설치한다. SDK는 `ANDROID_HOME` 또는 `~/Android/Sdk`를 사용한다. production JS를 내장하고 기본 개발 서명을 쓰므로 Play Store 배포 검증과 구분한다. Expo Go는 실제 Google OAuth 앱 복귀 검증 대상으로 사용하지 않는다.
- 실제 프로젝트 웹 실행은 `npm --prefix frontend run configured -- --web --localhost --port 8083`을 사용한다. SDK 54 개발 virtual env의 `.env.local` 우선 적용을 피하도록 기본 `--no-dev`와 `EXPO_NO_DOTENV=1`을 사용한다. 로컬 테스트 `.env.local`은 보존한다. Metro 변환 캐시는 Supabase URL·공개 키·앱 환경별로 구분한다. 값을 바꾸면 웹 서버를 재시작한다.

- 실제 `.env` 프로젝트는 `node scripts/configured.mjs --check`로 진단하고 `npm --prefix frontend run configured -- --web --port 8083`으로 별도 실행한다. Google Provider 비활성·테이블 404·관리 권한 부재를 로컬 테스트 성공과 구분한다. 다른 프로젝트로 자동 전환하지 않는다.

- 루트에서 `npm ci`, `npm run backend:start`, `npx supabase migration up --local --workdir backend`, `npm test`를 실행한다. 기존 로컬 데이터를 보존하는 작업에서는 reset 대신 migration up을 사용한다.
- Edge Function은 별도 터미널에서 `npx supabase functions serve --workdir backend`로 실행한다.
- Expo 명령은 `frontend/`에서 실행한다: `npm ci`, `npx tsc --noEmit`, `npx expo start --web --port 8082`, `npx expo start --android --localhost --port 8081`.
- 웹 서버 실행 후 루트에서 `npx playwright install chromium`, `npx playwright test`를 실행한다.
- Android Emulator의 localhost 접근에는 `adb reverse tcp:54321 tcp:54321`, `adb reverse tcp:8081 tcp:8081`을 설정한다. Android SDK 경로를 ANDROID_HOME으로 전달한다.
- `frontend/.env.local`은 Git에서 제외한다. 루트 `.env.example`의 공개 클라이언트 변수만 설정하고 service role·Geoapify 서버 Secret를 넣지 않는다.
- Expo Go 화면 표시와 release APK/AAB 검증은 별개다. 실제 Google 동의·취소·복귀, 실기기 권한·EXIF·GPS 및 운영 설정 미검증 항목을 자동 테스트 통과 수에 합산하지 않는다.

## 언어 규칙

- 코드, 변수명, 커밋 메시지: 영어
- 사용자 응답, 요약, 설명, 주석: 한국어
- 에러 메시지: 원문 영어 유지, 원인 설명은 한국어

## MapLibre 지도 작업 규칙

신규 지도·장소 검색·시스템/클라우드 사진 선택 계약은 docs/TRD.md 상단 2026-11-06 전환 절을 따른다. FR-MAPLIBRE-001~005·FR-PHOTO-CLOUD-001~003과 TC-MAPLIBRE-001~005·TC-PHOTO-CLOUD-001~003을 연결한다. 원격 migration·함수 배포 여부를 로컬 구현과 구분하며 원격에도 적용했다. Google 로그인과 지도 제공자를 혼동하지 않는다. GEOAPIFY_API_KEY는 Supabase 서버 Secret만 사용한다. Android 클라우드 사진 검증은 일반 갤러리 검증과 별도로 기록한다. 기존 Google 위치를 새 출처로 바꾸거나 미확인 결과를 정확한 위치라고 기록하지 않는다.

## 위치 비교 창과 지도 장식

2026-11-07 위치 비교 창 계약은 docs/TRD.md 상단을 따른다. 후보 선택과 위치 확정을 구분하고 닫기/오류 시 기존 입력을 보존한다. 지도 장식은 바다에만 배치하고 실제 위치/행정 경계로 오인시키지 않는다. 실제 사진 저장 후 지도 썸네일 반영을 확인하고, 검증용 기록만 정리한다.

## 밝은 파스텔 UI 개편

2026-11-07 DISAN/TRD 개편 절을 따른다. 홈 발자국 배지만 제거하고 My 스탬프·작성자 접근성·공개 프로필 동의·서명 URL과 기존 기능을 보존한다. 사진 갤러리는 공통 구현을 재사용하고 기존 원본 자산을 변경하지 않는다.

## 2026-11-08 추천·군집·도감 확장

FR-FRIEND-004·FR-UI-013~015와 TRD 상단을 따른다. 추천은 공개 동의된 최소 projection 최대50명이며 비공개/전체 Auth 개인정보를 내려받지 않는다. 기존 UUID 친구 ID/중복 닉네임을 재사용한다. 도감 지역/기간 입력은 검색과4정렬로 교체하되 기존 HTTP API호환/지도지역 선택/My집계를 유지한다. 사용자 요청에 따라 산/풀은 별도 육지 장식으로 허용하며 바다 장식의 바다 anchor 규칙은 유지한다. 지형 정확성을 주장하지 않고 보정 모드/줌9 이상에서 숨긴다. 원격 schema 적용·운영 변경은 승인 전 실행하지 않는다.

## 사진 자동입력과 위치 검색바

2026-11-08 FR-PHOTO-LOCATION-001~003/TRD상단을 따른다. 기존metadata의유효날짜min/max·첫GPS와수동edited보존을재사용한다. 입력형위치검색바는별도LocationPicker검색탭을열고사진GPS원좌표/source=exif를보존한역주소보완만수행한다. 늦은응답/오류/취소는수동위치·기간·사진을덮지않는다. 본문자동생성은추가하지않으며합성metadata·에뮬레이터·실기기수신을구분한다. AVD명은mytrveldex기본/Medium_Phone보조, serial만보고기기를판단하지않는다.

## 6자리 친구 ID와 공개 디렉터리 (2026-11-08)

UUID/FK를 유지한 서버 발급 불변 6자리 friend_code와 공개 동의된 최소 4필드 friend_directory를 사용한다. 전체 목록은 20명씩 페이지로 조회하고 비공개 프로필/Auth 정보는 노출하지 않는다. 기존 public_profiles·추천RPC 3필드/UUID 초대는 호환한다. 원격은 친구 요청→추천→코드 migration을 검토·승인 후 적용하고 새 앱을 설치한다. 이전 앱 우선 롤백하며 코드/sequence를 삭제·재번호·reset하지 않는다. 산·풀은 공통 SVG 선 표현만 사용하며 자세한 검증은 docs/TEST_CASE.md 최신 이력을 따른다.

## 산·풀 제거 및 ID 형식 검증 (2026-11-08)

지도에는 산·풀 장식을 표시하지 않으며 기존 바다 장식·사진/군집·경계·출처는 유지한다. 현재 friend_code는 영문혼합이 아닌 서버sequence 기반6자리숫자이며 UNIQUE/불변trigger로 중복·변경을 차단한다. 기존ID를 임의로 재번호하지 않는다. 영숫자 전환의 기존ID 호환 정책과 원격적용은 별도 확정한다. 자세한 관측/수용범위는 TEST_CASE 최신 이력을 따른다.

## 영문·숫자 유저 ID (2026-11-08)

현재표시ID는profiles.user_code의불변6자리영문·숫자혼합이며My/친구/접근성명칭은유저 ID다. 기존friend_code숫자값/UUID는보존하고새lookup_user_id는restrictedreader의공개동의RLS로만이전숫자alias/대소문자무시현재ID를최소4필드로해석한다. 신규계정의legacy숫자ID는발급하지않아null일수있으며구버전롤백의숫자ID전용조회제약을명시한다. user_code_seq의비순환공간436700160개/UNIQUE·불변/수용검증과원격적용은TRD·TEST_CASE최신절을따른다. 기존ID/sequence를재번호·reset하지않는다.

## 세션·빌드·짧은 화면 회귀 (2026-11-08)

Auth SDK 이벤트를 클라이언트 세션의 단일 원천으로 사용한다. 사용자 전환의 sessionEpoch와 작업별 busy 소유권을 유지하며, 이전 작업은 각 await 후 다음 저장 요청을 시작하기 전에 세대를 검사한다. 같은 사용자 token refresh는 작성 내용을 보존한다. Android prebuild는 공통 번들 task에 공개 환경의 SHA256 입력과 출력 target 검사를 추가하므로 환경 전환을 위해 generated JS를 수동 삭제하지 않는다. 낮은 화면 높이의 compact header/nav와 검색어만 지우는 동작은 기존 Feedback·최소48·접근성·동작 줄이기를 유지한다. 전체/대상 회귀·actual APK/QA AAB 및 미검증 배포 조건은 [TEST_CASE](docs/TEST_CASE.md) 최신 작업15 기록을 따른다.

## Figma 실제 구현 (2026-11-09)

새 사용자 구현 요청은 docs/FIGMA_IMPLEMENTATION.md의 최신 Batch 매핑을 따른다. 실제 자산을 로컬 번들에 사용하고 원본 PNG/색상/스토리보드와 기존 Auth·RLS·ID·초안·사진/지도를 유지한다. 시안의 가상 데이터를 실제 계정/여행으로 주입하지 않는다. 각 단계 명세→Red/Green→t14→수정→커밋/푸시→t9d답변→t12 순환을 지키며 운영 DB/배포는 별도 승인한다.


## Figma 바다·한 열 도감 구현 (2026-11-09)

바다PNG는고정anchor와외접원+8px의해안clearance를공유하고이동중/보정/줌9에서숨긴다. 도감은한열64dp/최대640dp·독립상태Text/행접근성이름을유지한다. 목록은count=exact/실제offset으로끝까지순회하고시작bearer·Home request세대를보존한다. metadata in40/대표URL작업당동시4와ListLoadError·listError 단일UI소유권/저장후실패중단을유지한다. 상세·삭제복귀는도감위치를복원하고query/order/scope/지역/초안/소유자변경은초기화한다. Native폰트검증은실시간변경과재시작후를구분하고설정을원복한다. 실제수용범위는TEST_CASE최신17C절을따른다.

## Figma 친구 내부 탭 (2026-11-09)

FriendsList는owner key와active/listRequest/searchRequest를유지하며내부탭은검색어/결과/20명directory페이지를초기화하지않는다. 초대는찾기탭만열고명시요청후소비한다. 관계전체조회는기존listPages를재사용하되follows=followee_id/requests=requester_id·recipient_id 복합키와유일정렬을사용한다. 비공개상대의기존관계/해제를보존하고공개projection/RLS를확대하지않는다. 실제Native읽기와Local관계쓰기검증범위는TEST_CASE17D를따른다.

## My 요약·17지역 카탈로그 (2026-11-09)

ProfileForm은마지막조회/저장성공snapshot과미저장편집을분리하며취소·실패입력보존/ID독립retry·명시사진·공개동의/owner key를유지한다. 본인complete만집계하고Home ownLoaded/loading/error로미확정0을막는다. 이름/방문수/스탬프버튼의접근성이름에동적값을포함한다. 카탈로그는같은GeoJSON/project의모든ring을동일축비율로163×94로컬좌표에정규화하며그림은제공된서울/부산에만사용한다. 원본/다른지도와권한은변경하지않는다. 재시작후font2/기기읽기와실시간설정변경·실기기/TalkBack수용은구분한다. 상세결과는TEST_CASE17E를따른다.

## My 최근 여행과 출처별 복귀 (2026-11-09)

My 최근행은현재feed가아닌ownRows complete최근3을사용한다. 기존Collection/상세/CRUD와metadata40·페이지순회/한작업URL4를공유하고실제표시URL의실패만명시retry한다. My출처상세/삭제는My스크롤로복귀하며계정전환시출처/복원/개인사진을무효화한다. 서명URL을문서/Git/로그에보관·노출하거나이미지오류자동재발급루프를추가하지않는다. 세부증거/미수용은TEST_CASE17F를따른다.

## 17G 동적 Android 글꼴 호환 경계

RN 정확0.81.5/STABLE/newArch의 withFontScale plugin과 앱 소유 FontText를 사용한다. Manifest fontScale/표준 stable provider의 단일 font flag/실제 delegate super 뒤 root.post의 requestLayout·DeviceInfo 한 모듈 알림을 보존한다. Application metrics/직접 measure/로그 실험은 최종 구현에 남기지 않는다. RN/Expo/Kotlin 변경시 내부 진입점·template·초기화 조건을 재검토하며 조용히 Canary나 다른 releaseLevel로 전환하지 않는다. Text element만 Android fontScale key로 갱신하고 input/부모/Modal/지도·카메라 key를 바꾸지 않는다. TalkBack 포커스·copy 선택 보존은 별도 검증하며 실제 사용자 화면/XML은 /tmp에만 둔다.

## 17H 사진 순서·멱등 저장

사진 수를 display_order로 사용하지 않는다. 저장 전 소유 photos 전체 조회로 실제 수/최대순서를 분리하고 동일 UUID/owner/record/두 경로가 일치할 때만 재사용한다. 일반23505를 성공으로 삼키지 말고 세대guard 아래 기존행 확인 후 판정한다. 순서 경쟁은 DB UNIQUE/부모잠금으로 거부하며 실패시 finalize·입력삭제 없이 명시 재시도를 제공한다. 기존 서버20장 제한·원본/초안·잠금/RLS를 보존한다.

## 저자원 실행 규칙 (사용자 지정)

- 에뮬레이터는 기본 mytrveldex를 CPU6코어/RAM8192MiB/GPU host로 실행한다. 2026-11-09 반복 증설 요청에 따라 실제6코어·RAM8192MiB 기동을 확인했다. VM heap1024MiB 요청은 실제576MiB로 기동되므로 요청값과 실측값을 구분한다. 기존 고사양 snapshot 대신 최초 한 번은 -no-snapshot-load를 사용한다. 시스템 swap은 변경하지 않는다.
- Android 빌드는 허용된CPU중2개(taskset -c 0,1), 에뮬레이터는6개(taskset -c 0,1,2,3,4,5)로 제한한다. 빌드는nice -n10, 에뮬레이터는기본우선순위(nice0)를 사용한다. 다른호스트에서는os.sched_getaffinity(0)로허용CPU를확인한다. SwiftShader 대신 host GPU 사용은 2026-11-09 끊김 완화 요청에 따른다.
- 빌드는 Gradle workers.max=1/parallel=false/daemon=false/JVM heap1536MiB·metaspace384MiB/Kotlin daemon512MiB, CMAKE_BUILD_PARALLEL_LEVEL=1을사용한다. 사용자 ~/.gradle/gradle.properties에적용했으며비밀값은기록하지않는다. Metro도위CPU affinity를상속시켜worker수를제한한다.
- 빌드와 에뮬레이터 기동/다른 고부하 검사를 동시에 실행하지 않는다. 빌드가 성공·실패로 끝나면 최소60초 쉬고 다음 고부하 작업을 시작한다. 사용자가 명시적으로 바꾸기 전까지 이 제한을 유지한다.


## 선택형 테마 (FR-FIGMA-009)

기존classic1+Batch03자산/04팔레트5+Batch06지도24를단일로컬선택30개로제공한다. 원본colors.json/PNG/GeoJSON은보존하며sampleData/title/sub/tag는제품데이터가아니다. ThemeProvider가불변테마/선택ID를공급하고초기읽기성공·실패세대와연속쓰기순서를보호한다. theme를화면/Modal/Map key·데이터effect의dependency로쓰지않는다. StyleSheet factory는테마별공유하고web기존map paint/marker와native고정source/Layer를갱신한다. classic지도stampBorder기존값과감성journal-v2를유지하고네온/화려한원본자산에임의tint를하지않는다. 새테마표면은절제하되대비·pressed·오류·focus·48dp·동적글꼴과상태보존을우선한다. backend/Local/web/native/실기기증거는TEST_CASE최신실행기록으로구분한다.


## 설정·개인 뱃지 (2026-11-09)

SETTINGS_DISCOVERY_SPEC의 guest/pane/footer 계약을 따른다. 설정의 탐색은 Modal 닫기 후 기존 navigate/startCreate를 재사용하며 composer/사진/지도 identity를 초기화하지 않는다. 모든 테마의 지도 그림자는 이번 사용자 요청에 따라 흰색1px/blur0/translate0으로 대체한다. 뱃지는 owner-only 신규 테이블/RPC만 확장하고 직접 DML/anon 변경을 열지 않는다. draw와 대표 변경은 동일 본인 profiles 잠금으로 직렬화하며 owner/request UUID 원결과를 보존한다. 이력 자동 TTL/drop/reset 롤백을 추가하지 않는다. pending UUID 수명과 UI 수명을 분리해 늦은 성공은 동일 owner/id의 pending만 확인하고, 새 pane의 stale 재시도는 새 지급 없이 inventory를 갱신한다. 명시 로그아웃/프로세스 재시작의 미확정 요청 복구 한계와 최신 inventory 확인을 안내한다. Local 적용을 원격 적용으로 확대하지 않으며 여행자/목적지 확인 전 목적지·스타일 결과 구현은 보류한다.


## 웹 우선 디자인·로그인 검증 (2026-11-09)

현재 사용자 우선순위는 웹이며 에뮬레이터를 재실행하지 않는다. WEB_LOGIN_DESIGN_SPEC/WEB_DEPLOYMENT를 따른다. MapOrnament는 세 종류의 공통 흰색 SVG 선만 표시하며 원본 PNG는 보존하되 런타임 ocean 모형 require는 사용하지 않는다. 모든 테마 그림자/바다 anchor·clearance/줌·이동·보정·지도 identity와 실제 사진은 유지한다. Google 계정 입력 화면 도달/설치SDK 대역/실제 동의·token·Home 완료/정적 산출물/실배포를 분리한다. production export는 공개 환경 검증과 dotenv 차단을 거치며, Vercel filesystem 우선과 callback 전용 fallback/누락asset404를 유지한다. 비밀번호/OTP/code/verifier/token 및 실제 계정 화면을 Git/로그에 남기지 않는다. t14 명세 확인 후 구현하고 t9d 결과 답변을 확인한다.


## 웹 지도 CSS와 크기 변경 (2026-11-09)

TC-WEB-MAP-LAYOUT-001을 따른다. 설치된 MapLibre CSS는 기존 prepare-maplibre/postinstall에서 worker/shared와 같은 버전으로 public/vendor에 복사하고 public/index.html의 전역 link로 소비한다. 지역 컴포넌트 CSS import나 테스트 CSS 주입만으로 실제 no-dev/export의 배치 수용을 대체하지 않는다. 창 크기/CSS 배율에서 지역명·사진 DOM anchor와 지도 투영점·52px 사진/24px 아바타 본문 크기를 확인하며 라벨은 현재 지도 줌 정책을 유지한다. 브라우저 접근성 확대를 역scale로 취소하지 않는다. 원본 좌표·offset·카메라·군집·Native는 변경하지 않는다.


## 웹 홈 지도 전체 맞춤 (2026-11-09)

TC-WEB-MAP-OVERVIEW-001을 따른다. Home의 web&&mapHome에만 지도 폭min(720px,가용높이*.9)/가운데 배치를 적용하고 상단 앱 이름·설정·테마도 같은 계산폭을 공유한다. 명시 homeOverview는 fullScreen 작성 지도와 구분하며 Native는 소비하지 않는다. 홈 전체 맞춤은 KOREA_BOUNDS/높이별여백·조작버튼영역을 사용하고 fill강제maxBounds는 홈에서 해제한다. 현재home/자동overview일 때만 resize-fit하며 원래사용자event/zoom버튼은auto를끄고 전체버튼이재개한다. 작성 전환은렌더에서auto를끄고 최신ref를읽어auto-fit을유입하지않으며기존PAN_BOUNDS/상세·보정경로를유지한다. 지도재생성/데이터effect/사진CSS정책은변경하지않는다. 실제모든label동시노출/직접drag·pinch수용/Android수용으로확대하지않는다.


## 2026-11-10 사용자13항목 개편

PRODUCT_UPDATE_20261110_SPEC의phase/확정범위와t14게이트를따른다. GPS를우선하고실File/Native수신·실HTTP·대역/웹을구분한다. 사진자동좌표는첫유효쌍,날짜min-max이며수동edited/계정세대/원본보존을지킨다. 작성drag는접기이고입력폐기가아니다. 이름설정은프로필공개동의가아니며ID필수공개는인증exact검색·친구요청만허용하고이름/사진공개동의를유지한다. 여행지뽑기는사용자가대상을확정했고스타일은이번디자인만이다. 모든제품변경은명세후진행,기존원본자산/관계/RLS/UUID재시도보존,main커밋/푸시하되외부package/lock/untracked변경은제외한다. 원격schema변경은별도승인전실행하지않고저자원빌드/후60초휴식을유지한다.


## Android 기본 선택의 기존 권한 활용 (2026-11-10)

기본 사진 선택은 Android에서 photo 범위의 기존 권한만 조회한다. granted 및 accessPrivileges all이면 설치 SDK의 legacy GET_CONTENT를 사용하고 limited/denied/조회 실패는 modern을 유지한다. 새 권한 요청·갤러리 열거를 추가하지 않으며 원본 버튼의 명시 권한, Web/iOS 경로는 유지한다. 실제 GPS 수신·저장과 parser/대역 검증을 구분한다.


## 2026-11-11 웹 작성·전체공개 프로필·지역 도감 계약

[WEB_PROFILE_JOURNAL_20261111_SPEC](docs/WEB_PROFILE_JOURNAL_20261111_SPEC.md)가 기존프로필opt-in/도감기본정렬을명시대체한다. FR-MY-CREDITS-001/TC-MY-CREDITS-001(My하단전체출처·지도필수표시보존), FR-WEB-KEYBOARD-001/TC-WEB-KEYBOARD-001(Web보이는viewport/키보드·입력보존), FR-PROFILE-002/TC-PROFILE-002(전프로필·ID최소공개/본인기본RLS·여행private별개), FR-JOURNAL-002/TC-JOURNAL-002(본인complete행Switch/PATCH성공과refresh실패분리), FR-CALENDAR-001/TC-CALENDAR-001(Web표준date/Native OS8.4.4·수동입력/순수달력날짜), FR-JOURNAL-003/TC-JOURNAL-003(지역가나다그룹/그룹내start_desc/id·기존4정렬/검색/복귀)로연결한다.

공개정책은 기존3/4필드view·readerRLS/ID를 재사용하고 모든flag true/CHECKtrue·새Auth이름기본여행자/첫설정false를 같은migration에 둔다. 기존flag/이름은 client접근불가backup에보존하며 invalid비어있지않은이름/avatar는preflight전체중단한다. Auth이메일/실명/사진자동공개와타인기본profiles/private/draft/정밀EXIF노출은없다. 구버전false쓰기는원자실패하며앱만롤백해복원된다고주장하지않는다. 명시보정SQL로원flag·안전한신규false를복원하고이후수정이름/사진·ID/sequence를보존한다. Local만적용/원격별도승인과공개후즉시회수불가를명시한다. 구현·테스트수용상태는TEST_CASE최신이력에별도로기록한다.


## 2026-11-11 웹 기본 원본 파일 선택

FR-PHOTO-WEB-FILE-001 / TC-PHOTO-WEB-FILE-001은 [명세](docs/WEB_ORIGINAL_PICKER_SPEC.md)를 따른다. Web 사진 선택만 일반 파일 선택으로 전환하며 JPEG/PNG·20장·실제20MiB·파일별 격리/기존 작성·수동입력·계정세대를 보존한다. Native/API/DB/권한·환경은 변경하지 않는다. 실제 파일경로/제공자 GPS 보존/Android OS 선택기 강제는 보장하지 않는다.


## 2026-11-12 Android 사진 GPS 선택 보존

FR-PHOTO-GPS-PICKER-001 / TC-PHOTO-GPS-PICKER-001은 [명세](docs/ANDROID_PHOTO_GPS_SPEC.md)를 따른다. 별도 사진전용 브랜치/t14 리뷰만 사용하며 Web 일반파일·Native 기존 SDK 원본/권한 경로를 비교·보강한다. 압축전 실제metadata·수동검색/edited·세대/UUID·JPEG/PNG 검증을 유지한다. 실제 Android Chrome OS picker/앱/Google 포토/파일 및 대역 결과를 분리하고 제거된 GPS 복원을 주장하지 않는다. main/원격/서버·타기능은 변경하지 않는다.

Native 클라우드 실제실패 뒤의 보강은 ANDROID_PHOTO_GPS_SPEC Native 플랫폼 요청 절을 따른다. 지원OS+EXIF 요청일 때만 기존 ImagePicker Intent에 플랫폼 위치metadata 요청을 연결하며 구OS/원본/Web/iOS·사용자동의·수동복구를 유지한다. Expo prebuild의 제한된 멱등patch/소스불일치빌드중단 및 실제Native 수용을 분리한다. SDK업그레이드/새NativeModule/서버변경은 없다.


## 2026-11-12 SVG 지도·단일 디자인 전환

FR-SVG-MAP-001 / TC-SVG-MAP-001은 [승인계획 명세](docs/SVG_MAP_REDESIGN_SPEC.md)를 따른다. Web/Android 전체SVG교체·지역중심지도·기록기반방문·2026-04-01 실제17시도·255시군구경계·전체화이트아쿠아단일UI가 이전MapLibre/30테마/원팔레트보존의 런타임계약을 대체한다. 원본자료/사용자데이터·Geoapify·Auth·사진·상태보호는 유지한다. DB/API 변경없음. 데이터확보·t14리뷰·단계별실행수용 전에는 구현완료로 간주하지 않는다.


## 2026-11-12 SVG 지역명 표시

FR-SVG-MAP-LABEL-001 / TC-SVG-MAP-LABEL-001은 [지역명 명세](docs/SVG_MAP_LABELS_SPEC.md)를 따른다. 공통 SVG text의 전국17시도는 코드별 명시약칭으로, 선택시도의모든시군구는 실제 GeoJSON 원문으로 표시한다. 내부기준점/작은지역우선충돌조정·긴이름줄바꿈·화면글자크기/투영유지·필요한가는연결선으로가독성을보강한다. 지도클릭/방문색/좌표·API/DB/권한은변경하지않는다.


## 2026-11-12 SVG 바다 배경

FR-SVG-OCEAN-001 / TC-SVG-OCEAN-001은 [바다 배경 명세](docs/SVG_OCEAN_SPEC.md)를 따른다. 기존 GeoJSON 국내육지 윤곽에서 사전 생성한 2048² PNG 한 장을 SVG Image로 배치한다. 전국은 기존17육지가, 상세는 원본전체육지의 불투명host색 벡터차폐가 바다색을 가린다. SVG Mask/실시간색상path는 사용하지 않는다. palette5색/현재투영·카메라/원본육지·방문색/지역명·입력·DB/API는보존한다. 실제수심이아닌디자인이며원본자료를변경하지않는다. Web/Native실행·자산/메모리비용·실배포미검증은별도기록한다.



- 고정자산 376,394bytes/디코딩계산16MiB, 깊은줌의 장식색상만 보간한다. 이미지 실패시 먼바다단색을 유지한다. 128path/luminance mask 후보의 성능실패와 최종 Native 기존이동지연은 TEST_CASE에 분리하며, 모바일 전체성능 수용 완료로 표시하지 않는다. TC-SVG-OCEAN-002는 실제 픽셀·hole·다중instance·decode실패를 확인한다.

## 2026-11-12 전국 지도 약칭

FR-SVG-MAP-LABEL-002 / TC-SVG-MAP-LABEL-002는 [지역명 명세](docs/SVG_MAP_LABELS_SPEC.md)의17개코드매핑을따른다. 전국SVG라벨의표시문자열과그문자열기준배치만변경한다. 시군구·상단/목록·접근성이름·원본GeoJSON·DB/행정코드·클릭/방문/전환·바다배경은유지하며새API/의존성은없다. 단위/SSR·웹반응형회귀와실Android수용은구분한다.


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

## 사진 중심 소셜 UI

소셜 화면의 최신 시각 기준은 흰 배경의 사진 중심 피드와 프로필 그리드다. 모바일 탐색은 접근성 이름을 가진 아이콘, 넓은 웹은 이름이 있는 탐색 레일을 사용한다.

## 여행기록 지도 통합

지도 탭·작성·도감 상세·위치 선택은 같은 지도 디자인을 사용한다. 위치 보정과 기록 상세에서는 원좌표를 유지한다.

## 사진 여행 스튜디오
최신 작성·지도·홈 계약은 `docs/TRAVEL_STUDIO.md`, 검토 전용 기능·BM은 `docs/TRAVEL_ROADMAP.md`를 따른다. 서버 API·RLS·기존 기록 상한을 유지하고 신규 UI 5장, 월말 날짜 확인, 도시 선택, 세계지도와 국내 상세 전환을 검사한다.

## 워크숍 출시 후보

Web/Android는 공통 여행 가방과 지도 스타일을 사용한다. 주변국 개요는 북한·중국·일본으로 한정하고 홈 마스코트는 놀이만 제공한다. 태그는 분류·아이콘 시안까지 다룬다. 상세 범위는 [워크숍 계획](docs/PLAN_MVP.md)을 따른다.

## 어디로 가봥? (2026-11-17)

FR-DRAW-001은 KOSTAT 2018 시군구로 추첨하며 스탬프는 기존 시도 기준을 유지한다.


## 홈 추첨 아이콘 (2026-11-18)

홈 추첨 진입은 여행지 랜덤 뽑기 접근성 라벨의 핀·주사위 아이콘을 사용한다. 공통 지도 오른쪽 하단 조작 묶음과 같은 레이아웃으로 배치한다.

PR #2 보정 — 홈 추첨 아이콘은 캔버스 아래 출처 옆 오른쪽 공간에 배치하여 지도 마커·조작 버튼·하단 내비게이션과 겹치지 않게 한다. 48dp 터치 영역과 접근성 이름을 유지한다.


## 여행지 추첨 단위 통합 (2026-11-18)

FR-DRAW-002와 TC-DRAW-007~008을 따른다. 추첨 원본 2018 경계는 보존하고 구를 상위 도시로 묶은 후보에서 균등 추첨한다. 광역시 군은 독립이며 모든 member 방문 시에만 완료다. 도감·스탬프 및 최신 홈 지도 원본은 변경하지 않는다.

## 2026-11-18 행정구역 데이터 갱신
FR-ADMIN-2026-001~002는 docs/ADMIN_REGIONS_2026.md를 따른다. 공식 데이터의 갱신일만으로 최신성/전국 완전성을 판단하지 않는다. 코드와 경계 검증 전 기존 자산을 유지하고 사용자 기록·과거 스탬프를 보존한다. 원격 적용은 별도 승인한다.

## 2026-11-19 공식 경계 감사 및 Windows 테스트

공식 NA21 전국 원본을 확보했지만 SIG 도형 오류/겹침으로 채택하지 않았다. docs/ADMIN_REGIONS_2026.md와 source-audit/comparison JSON을 따른다. artifacts/admin-boundaries의 후보는 운영 미승인이며 앱으로 복사하지 않는다. 현재 앱의 2026-10-01 SGIS 경계와 기존 기록은 보존한다. 테스트의 Supabase 상태는 scripts/local-supabase.mjs로 메모리에서만 처리하고 원본 JSON/키/CLI 오류 객체를 출력하거나 저장하지 않는다. Docker 환경 실패와 Native 미검증을 통과로 보고하지 않는다.

## 2026-11-19 공식 경계 보정·적용 계약

최신 공식 SIG(2026-11-09)를 기본 경계로 사용하며 기준일과 11월18일 변경자료 확인 범위를 구분한다. 명칭은 행안부 KIKcd_B.20261111을 따른다. 도형의 퇴화/자기교차는 make_valid로 보정하고 비면 요소·면적 차이를 로그에 남긴다. 공식 EMD와 국토지리정보원 비교본이 동시에 같은 지역을 뒷받침하는 겹침 부분만 제거하며, 변경자료가 있는 하위 지역과 근거 부족/불일치 부분은 제외한다. 국토지리정보원2025 자료는 독립적인 비교 근거일 뿐 최신 경계 자체로 교체하지 않는다.

보정 전후 전국 육지 union 보존과 신규 겹침 증가 방지, 16/256 코드 완전성·명칭·도형 유효성을 검증한다. 남는 겹침은 공식 원본 그대로 보존하고 GPS 다중 일치는 미확정으로 처리한다. 무근거의 지역 우선순위·buffer 확대·최근접 배정은 금지한다. 남은 불확실성을 숨기거나 전국 무오류/법적 관할 확정이라고 표시하지 않는다. 지도 렌더링/클릭·마커·여행지167개·광주 통합목적지·이전 스탬프 보존·DB 불변을 회귀 검증한 뒤 정적 경계와 파생 자산을 함께 전환한다. 기존 여행/사진/GPS/친구/획득기록을 UPDATE/DELETE하지 않으며 원격 migration은 없다. 배포는 별도 작업이다.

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

경계 갱신은 정밀 DB 입력과 경량 표시 자산을 동일 기준일로 생성하고 격리 Local에서 적재/권한과 실제 웹 번들 크기를 확인한다. 운영 적재는 별도 배포 작업이다.

## 국내 경계 벡터 타일

FR-MAP-TILES-001은 국내 표시 경계만 정적 XYZ 벡터 타일로 생성한다. 웹은 정적 배포 경로, Android는 같은 파일의 APK assets를 사용한다. 원본 경계·PostGIS·스탬프 판정은 따로 검증한다.

osm-test의 FR-MAP-OSM-001 / TC-MAP-OSM-001은 docs/OSM_TEST.md의 단일 지도·Photon 계약을 따른다.

FR-MAP-OSM-002 국내 일반지도(고속도로 제외)·수계 도식화와 해외 육지 윤곽 표시는 [OSM 지도 계약](docs/OSM_TEST.md)을 따른다. Photon 서버 권한·요청 계약은 유지한다.

약관 공개 문서는 legal/에서 관리한다. 공개 연락처와 서비스 실제 동작을 대조하고 [대한민국 스토어 등록 가이드](docs/STORE_RELEASE_KR.md)에 따라 데이터 보안·로그인 심사·삭제 경로를 확인한다. 심사 계정의 비밀번호는 문서에 기록하지 않는다.

## 홍보 사이트와 웹앱의 공개 주소
홍보 콘텐츠는 `site/generate.py`와 생성된 정적 HTML을 함께 관리한다. Cloudflare Pages 운영 홍보 사이트의 sitemap과 인증 파일을 보존하고, 웹앱은 모든 경로에 noindex를 적용한다. 웹 경로 회귀는 `ROUTING_BASE_URL`에 Expo Web 정적 결과 또는 Pages Preview 주소를 지정해 `npx playwright test workspace-routes`로 실행한다. 인증 상태를 바꾸는 시험은 격리된 Local에서 실행한다.

### 지도 배경 자동 복구

지도 장애는 기존 여행 상태를 유지한 채 자동으로 복구한다. 재시도 검증은 docs/TEST_CASE.md의 지도 배경 자동 복구 절을 따른다.

### OSM 상세 타일 부분 복구

상세 타일의 부분 실패는 정상 도로·건물을 가리지 않는다. WebGL 초기화·컨텍스트 손실 복구와 구분한다.

## 발견 피드와 관계 관리 (2026-11-24)

발견 피드는 전체 공개 완료 글을 작성자별 최신순 순번으로 섞는다. 팔로우 쓰기는 social_set_follow, 친구 수락은 기존 수신자 권한을 사용한다.

로그인한 여행자의 검색·둘러보기·팔로우에는 목록 공개 동의 조건을 사용하지 않는다. FR-SOCIAL-DIRECTORY-001에서 양방향 차단·정지·기록별 공개 범위를 검증한다.

도감·편집·온보딩의 최신 기준은 docs/JOURNAL_UPDATE.md의 FR-JOURNAL-REFRESH-01~05를 따른다. 이전 퍼즐·단일 테마·별도 미리보기 버튼 정책을 대체한다.

튜토리얼 자동 실행은 서버에서 최초 프로필 설정 완료가 확인된 세션에만 연결한다. 일반 로그인·기기 저장소 초기화로 안내를 시작하지 않는다.

스탬프 도감에서는 미획득 그림을 회색으로 표시하고 미확인 상태는 별도로 유지한다.


## 장소 검색과 사진 지도 선택 (2026-11-26)

장소 검색·사진 선택과 새 타일 단계는 docs/OSM_TEST.md의 최신 계약을 따른다. 표시용 지역 보정은 원본 좌표·도감·스탬프 판정과 분리한다.

추첨 명소(FR-DRAW-003)는 한국관광공사 TourAPI 공개 관광지 스냅샷을 사용한다. 갱신은 저장소 루트에서 node --env-file=.env scripts/refresh-draw-attractions.mjs 로 실행한다. MOLIT_API_KEY와 MOLIT_END_POINT는 동기화 전용이며 프런트엔드 환경에 주입하지 않는다.

선택 지역의 사진 묶음 탭은 실제 좌표에서 마커가 분리될 만큼만 확대한다. 최초 시도 맞춤 및 요약의 전체 보기와 구분한다.

홈 지도는 한 시도에서 지역/사진 탭으로 최대 세 번 확대한다. 이후 사진 탭은 최신 기록 요약을 연다.

명소 상세는 KR_TourAPI_KEY(인증키)와 KR_TourAPI_END_POINT(HTTPS 주소)를 동기화 단계에서만 읽는다. node --env-file=.env scripts/refresh-attraction-details.mjs 로 추천 목록 갱신 후 실행한다.


## MOAI 시험 계정 로그인

MOAI 웹 시험 로그인은 /login/moai를 사용한다. 시험 계정은 서버 관리자가 지정한 일반 회원이며 비밀번호를 저장소에 기록하지 않는다.

피드와 지역 도감의 최신 사진 탐색·접근권한·복귀 계약은 [FR-ALBUM-10](docs/TRAVEL_ALBUM.md)을 따른다.
