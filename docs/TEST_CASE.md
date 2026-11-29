# MyTravelDex 단계별 TDD 테스트 케이스

TC-ALBUM-13은 작성자 겹침 위치·원비율, 뒷면 즉시 반응, 지도 첫 준비 지연, 지도 검색과 작성 후보 및 작은 상세 지도의 초점·상세 타일을 검사한다.

격리 Local 55321과 Chromium에서 관련 피드·지도 흐름 12/12 통과. 지도 worker 응답을 보류하는 동안 스플래시가 유지됐으며, 응답 후 여수시 게스트 검색과 로그인 장소 검색 결과의 중앙 핀을 확인했다. 로그인 검색은 Photon 응답 대역을 사용했다. 실제 벡터 타일을 사용한 별도 MapLibre 검사 3/3에서 사진 지도 창·기록 상세·작성 후보의 서울시청 중심, 줌 15, 도로 또는 건물 렌더를 확인했다. 지도 단위·Native 콜백 대역 10/10 및 프런트엔드 타입 검사 통과. 로컬 8003에서 비로그인 여수시 검색도 확인했다. Android 실기기와 운영 배포는 이번 검증 범위 밖이다.

TC-ALBUM-12는 아바타 단독 표시, 긴 여행평 펼침/접기, 비대표 사진 선택→독립 창 단일 핀·줌 15→같은 사진 재열기, 현재 URL 유지와 닫기·Esc 후 같은 뒷면 복귀, 친구별 색·켜기/끄기·최대 5명, 현재 위치 허용/거부를 검증한다.

사진 지도 창 변경 후 격리 Local 55321과 Chromium에서 TC-ALBUM-12 6/6 통과. 390px 피드·도감의 두 번째 사진을 열어 같은 URL, 핀 1개, 상세 타일 응답, 닫기·Esc 후 같은 뒷면과 버튼 초점을 확인했다. 1280px에서는 부산에 맞춰 둔 지도 탭의 카메라 변환과 친구의 보라색 선택이 서울 사진 지도 왕복 후에도 같았다. 비공개 전환 후 게스트는 핀을 볼 수 없었고 닫으면 피드로 돌아왔다. 중간 실행에서 친구 핀이 움직이는 동안 측정한 좌표로 클릭해 한 번 실패했다. 핀 위치가 안정된 뒤 클릭하도록 검사한 전체 재실행 결과다. Android 실기기는 이번 검증 범위 밖이다.

격리 Supabase Local 55321과 390px Chromium에서 피드·도감·지도 관련 12/12 통과. 두 번째 사진의 서명 썸네일과 재개 위치(2/2), 비공개 전환 후 게스트 차단을 검사했다. 수락된 친구와 팔로우 계정을 구분한 최종 친구 검사 2/2에서는 색 선택·작성자명·위치 권한 거부 및 브라우저 시험 좌표, 관계 해제 후 선택 수 감소를 확인했다. 별도 MapLibre 검사 2/2에서 1280px 줌 15의 실제 도로 또는 건물 렌더와 중앙 핀 위치를 확인했다. 단위·Native 정적 렌더 14/14 및 프런트엔드 타입 검사 통과. 이전 지도 코드에서도 실패한 초기 윤곽 관련 정적 기대 3건은 타일 준비 전 윤곽을 먼저 그리는 현재 계약에 맞췄다. Android 실기기 GPS와 운영 배포는 미검증이다.

## FR-ALBUM-11 · 사진 화질과 화면 갱신 (2026-11-29)

격리 Local 55321·Chromium 대상 15/15. 피드 재조회 503에도 기존 사진 DOM이 디코딩 상태로 유지됐고 공개 취소가 확인된 뒤 제거됐다. 내 도감 확대에서는 서명과 이미지 응답을 각각 지연시켜 썸네일에서 보관본으로 전환할 때 rAF로 관측한 빈 프레임이 0개였다. 상세에서는 선택한 본인 사진만 보관본을 요청했고 타인 기록은 썸네일을 사용했다. 계정 전환·차단, 피드 페이지 이동, JPEG 초안 및 대체 업로드 재시도를 함께 검사했다. 프로필 업로드 응답 유실 검사는 실제 Local 응답 성공과 브라우저의 요청 실패를 기다리도록 보정한 뒤 통과했다.

Chromium 압축 3/3. 공개 시험 사진 jeonju.jpg 538,779바이트에서 이전 237,390바이트, 변경 후 325,334바이트였다. 같은 1080px 기준 영상에 대한 RGB 평균제곱오차는 37.65에서 18.63으로 감소했다. 한 사진의 실측이며 다른 사진의 압축률·체감 화질은 달라질 수 있다. 클라이언트·표지·API 단위 27/27, 실제 격리 DB와 R2 응답 대역 검사 1/1. 실기기·운영 배포는 이 기록의 범위 밖이다. [표시 계약](TRAVEL_ALBUM.md#fr-album-11--사진-화질과-백그라운드-갱신)


여행 사진의 이중 저장소 호환과 썸네일 일괄 조회는 [FR-MEDIA-R2-001](R2_PHOTO_STORAGE.md)을 따른다.

TC-ALBUM-10은 도감 진입 즉시 전체 여행 표시, 책 펼침·감소 모션과 재진입, 지역 필터, 사진의 자연 비율과 반응형 위치, 피드·도감 확대/복귀, 본인 관리와 게스트 제한을 검사한다.

**흰 사진 앨범 (2026-11-29).** t19c가 격리 Supabase Local의 실제 여행 사진 일곱 장으로 Chromium 390·1280px와 320px 큰 글씨에서 피드와 도감을 확인했다. 세로·정방·가로 비율과 순서가 유지됐고 320px의 세로 사진은 276×368px로 표시됐다. 필터의 빈 지역, 두 번째 사진까지 넘기기, 뒤집기, 닫은 뒤 원래 사진 포커스를 확인했다. 전체 지역에서 확대한 영등포 사진의 흰 여백과 장소명도 확인했다. 별도 관리 검사에서 두 건을 길게 눌러 선택하고 삭제 확인을 취소한 뒤 비공개로 전환해 해당 두 행의 값을 조회했다.

첫 진입 애니메이션의 Chromium 관측 구간은 390px에서 283ms, 1280px에서 263ms였다. 양쪽 흰 면이 가용 영역 전체를 덮고 열렸고 데스크톱 왼쪽 탐색은 그대로 보였다. 감소 모션에서 전환 프레임은 0개였고 탭 왕복으로 재생되지 않았다. [피드·도감 시안과 동작](https://www.figma.com/design/47hQfvh6xBs1RGCoGsQVhE/?node-id=38-13162)

최종 격리 Local의 피드·도감·소셜 집중 검사 36/36(3.1분), 별도 게스트 흐름 9/9, 행 배치·지역·일괄 작업 단위 검사 7/7, 프런트엔드 타입 검사와 Expo 웹 정적 내보내기가 통과했다. 초기에는 영어 탐색 검사가 지운 책장 버튼을 찾아 35/36이었다. 지역 필터로 바꿔 기존 영어 탐색·상세 확인까지 재검사했다. 종이 두 면의 경계선을 포함한 실제 폭과 화면 전체 높이도 별도로 1건 통과했다. `npx playwright test -c playwright.sns.config.ts -g TC-ALBUM-10`으로 현재 비율·모션 동작을 재현할 수 있다. 8003의 게스트 도감과 필터도 Chromium에서 확인했다. Android와 운영 배포는 이번 범위 밖이다.


TC-ALBUM-09는 대표 한 장·실제 장수, 한 지면 세 여행과 작성일·장소, 같은 화면의 흐린 배경과 비율 보존, 같은 여행의 넘김·뒤집기·포커스 복귀, 본인 기록 길게 누르기·선택 및 확인을 검사한다.

**폴라로이드 앨범 (2026-11-29).** t19c가 격리 Local의 보성·죽녹원·순천만 기록으로 390×844와 1280×900에서 열네 화면을 촬영했다. 피드는 각각 2열과 3열이며, 도감은 네 여행을 3+1 지면으로 나눴다. 작성일과 여행일이 다른 사례, 원본 비율, 다장 표시, 원래 사진으로의 초점 복귀, 두 건 삭제 확인과 취소를 확인했다. 사진을 뒤집기 전후 조작 버튼의 세로 위치 차이는 최대 0.5px였다. 긴 뒷면을 540px 스크롤해도 인화지와 버튼은 같은 위치를 유지했다.

중간 검사에서 이전 12장 기록이 열 장으로 잘리고, 짧은 피드의 빠른 스크롤과 탭 왕복 시 일부 사진 또는 읽던 위치가 복구되지 않았다. 격리 Local에 저장한 12장의 마지막 장 도달을 확인했다. 피드 페이지 추가·도감 왕복 뒤 360px 스크롤 복구·도감 사진의 터치 드래그와 500ms 길게 누르기는 Chromium에서 두 차례씩 통과했다. 터치 검사는 Chromium의 터치 입력을 사용했다.

최종 격리 Local에서 피드·도감·소셜 집중 검사 34/34(2.8분), 별도 게스트 검사 9/9(48초), 지역 분류·일괄 처리 단위 검사 5/5, 프런트엔드 타입 검사와 Expo Web 정적 내보내기가 통과했다. 소셜 집중 검사는 실제 Auth·PostgREST·Storage를 사용하며 차단·지연 등 일부 상황은 응답 대역으로 재현했다. 새 동작은 `npx playwright test -c playwright.sns.config.ts -g TC-ALBUM-09`로 재현한다. 8003에서도 게스트가 공개 피드 사진을 확대하는 것을 확인했다. 검증 범위는 웹이며 Android 실기기·운영 배포는 별도다.

TC-ALBUM-08의 360ms 책 넘김과 즉시 넘김은 이전 지역 앨범의 검증 이력이다. 공통 책장·스탬프·초안·검색과 관리 진입은 현재도 회귀 검사한다.

**지역 책 넘김 (2026-11-29).** 변경 전 TC-ALBUM-08은 기존 색인에서 지역 책장을 열지 못해 실패했다. 변경 후 격리 Local(55321)의 실제 저장 사진으로 일반·감소 모션 2건이 통과했다. t19c는 별도 Chromium에서 보성·담양·순천의 서로 다른 사진을 사용해 390×844와 1280×850의 첫 장·가운데 장·정보 면을 촬영했다. 정·역방향 책등 회전은 여섯 번의 프레임 관측에서 약 355~366ms, 동작 줄이기에서는 두 폭 모두 중간 프레임 0개였다. 같은 사진에 대응하는 여행 정보와 원래 책 표지로 돌아온 키보드 포커스도 확인했다.

이전 목록의 직접 제목과 중복된 스탬프 머리글을 찾던 중간 검사 두 건을 새 책장·스탬프의 실제 진입 경로로 수정했다. 최종 집중 실행은 `npx playwright test -c playwright.sns.config.ts -g 'TC-ALBUM-0[23678]|locked recovery|guide, device preferences|edit a completed journal entry|composer, position picker and journal|moai-guest.spec.ts'`에서 27/27(3.2분)이었다. 실제 Local의 소유자 수정·삭제/취소·공개 설정·초안·일괄 실패와 재시도, 계정 전환, 320px 큰 글씨, 피드와 게스트 스탬프 흐름(일부 응답 대역)을 포함한다. 프런트엔드 타입 검사도 통과했고 8003의 /dex에 새 책장이 표시되는 것을 Chromium에서 확인했다. Android 실기기와 운영 배포는 이번 검증 범위 밖이다.

TC-ALBUM-07은 당시 여행과 날짜 소인, 실제 사진 수에 따른 지역 편집, 누른 장 열기·엽서 정보·복귀, 모바일과 데스크톱 배치 및 소유자 관리를 검증한다.

**지역 사진 색인 (2026-11-29).** 변경 전 390px에서 최근 엽서를 찾는 검사가 실패했다. 격리 Supabase Local(55321)과 Chromium에서 같은 여행의 두 번째 사진 직접 선택, 필름·키보드 넘김, 앞뒤 전환·원래 사진 포커스, 빈 제주 지역에서 색인 스크롤 복귀를 검사한다. 서울 대표사진 서명만 503으로 만든 뒤 재시도한 요청의 사진 ID가 해당 한 장과 일치하는지 검사한다.

t19c는 보성·담양·순천 사진을 사용하는 동일한 로컬 여행으로 390×844와 1280×850에서 색인·지역·사진 앞뒤 여덟 화면을 다시 촬영했다. 데스크톱 최근 엽서 크기는 약 663×495px, 뒷면은 828×389px였다. 모바일의 한 단과 데스크톱의 제목·평/장소·기간 두 단, 짧은 지명이 온전히 들어간 소인, 앞면에만 보이는 필름과 Escape 복귀를 확인했다. 이번 시각 수용은 Chromium 웹 범위다.

최종 타입 검사와 `npx playwright test -c playwright.sns.config.ts -g 'TC-ALBUM-0[2367]|moai-guest.spec.ts'`가 통과했다. 한 차례 실행에서 도감·피드 14건(실제 Local Auth·Storage와 실패 대역 포함), 게스트 9건(응답 대역 포함), 총 23건·2.6분이다. 별도 Android 실행과 운영 배포는 수행하지 않았다.

TC-ALBUM-06은 피드에서 여행당 실제 대표사진 한 장과 작성자를 표시하고, 대표사진을 열어 두 번째 장까지 넘긴 뒤 닫으면 대표사진에 포커스가 복귀하는지 검사한다. 도감은 두 번째 썸네일 직접 확대를 검사한다. 같은 여행 내 넘김·양 끝, 앞뒤 정보와 위치 지연 조회, 상세 왕복은 공통이다.

**대표사진 피드 (2026-11-29).** 격리 Local에서 나중에 올린 사진을 대표로 지정했다. 변경 전에는 목록에 두 장이 나와 검사가 실패했다. 변경 후에는 대표 ID 하나, 사진 아래 작성자, 확대 후 터치로 다음 장 넘김, 상세 왕복과 대표사진 포커스 복귀를 확인했다. 게스트 응답 대역을 포함한 Chromium 집중 검사 9건과 타입 검사가 통과했다. 320px 한 열에서 마지막 카드가 빠지던 스크롤 검사는 카드별로 가상 목록의 행을 나눈 뒤 별도 4회 연속 통과했다.

**웹 검증 (2026-11-29).** 격리 Supabase Local(55321)과 Expo Web에서 앨범·소셜 집중 회귀 13건이 통과했다. 마지막 집중 재실행 9건은 피드·도감 각각의 두 번째 사진 열기·복귀, 위치 오류와 계정 교체, 피드 페이지 추가·반응, 도감 일괄 관리를 확인했다. 별도의 게스트 시나리오 9건은 네트워크 응답 대역으로 사진 서명 실패·지연, 빈 목록, 320px 큰 글씨, 강원 추첨부터 제주 스탬프까지의 키보드 탐색을 확인했다. 재현 명령은 `npx playwright test -c playwright.sns.config.ts -g TC-ALBUM-06`과 `npx playwright test -c playwright.sns.config.ts frontend/e2e/moai-guest.spec.ts`다.

**전환 검토.** 첫 구현에서는 사진을 닫는 첫 프레임에 목록이 잠깐 드러났다. 확대 중에도 전환 이미지를 유지한 수정본에서 t19c가 390·1280px의 피드·도감 열기와 닫기 8개 전환을 촬영했다. 관측한 전환 프레임 114개 모두 이미지가 디코딩되어 있었고 닫기 끝점과 시작 썸네일의 차이는 각각 최대 0.3px·1.5px였다. 네 경로 모두 원래 타일에 포커스가 복귀했고, 390px 동작 줄이기 설정에서는 애니메이션 없이 열고 닫혔다. 이 결과는 Chromium 웹 관측이다.

여행 사진 보관·사진첩·지도 표시의 최신 계약은 [FR-ALBUM-01~09](TRAVEL_ALBUM.md)를 따른다.

TC-ALBUM-05는 320·390·1280px에서 여행 열람실 지면과 갈색 양장본을 확인한다. 피드 뒷면의 실제 대표 위치·조회 오류 복구·비공개 전환 후 접근, 도감의 대표 위치 표시와 상세 왕복을 검사한다.

**실행 결과.** 격리 Local 55321과 Expo Web에서 열람실·책장·소셜·게스트 회귀 18건, 위치 조회와 계정 교체 집중 검사 4건을 별도로 실행해 통과했다. 여행 위치는 앞면에서 요청하지 않고, 펼친 기록의 표시 필드만 요청했다. 503 재시도, 주소 없는 기록, 공개→비공개와 차단, 이전 게스트 응답이 지연된 상태의 계정 교체를 검사했다. 320px 최소 글꼴 28px의 여행 날짜가 줄 높이를 벗어난 첫 검사는 실패했고 줄 높이를 보정한 후 통과했다. t19c와 같은 전주 기록·실제 서명 사진으로 390·1280px의 피드 앞/뒤, 책장, 도감 앞/뒤를 비교했다. 피드 뒷면에서 장소명과 도로명 주소를 읽고 키보드로 앞면에 복귀하는 검사는 두 폭에서 독립 통과했다. Android 실기기와 운영 배포는 이번 범위 밖이다.

**독립 수용.** `19697f4`의 Expo Web 정적 산출물을 격리 Local(55321)에 연결했다. Chromium에서 공개 기록을 비공개로 바꾸거나 작성자가 열람자를 차단한 뒤 뒷장을 다시 열면 이전 장소가 표시되지 않았다. 503 재시도, 다른 여행의 늦은 응답, 게스트에서 차단된 계정으로 전환, 책장 왕복과 큰 글씨를 포함한 9건이 통과했다. 별도로 같은 전주 기록을 390×860과 1280×860에서 열어 두 경우 모두 피드 앞면의 위치 요청 0회, 첫 뒤집기 1회, 도감 뒷면의 추가 요청 0회를 확인했다. 실제 위치 응답에는 `place_name`, `address`, `city_name`, `region_name`, `country_name` 다섯 필드만 있었다. 이 수용 범위는 웹이다.

## TC-ALBUM-04 이동 중 지도 표시

상세 타일 응답을 보류한 상태에서 시도 선택·연속 확대와 드래그를 수행한다. 실제 합성 화면에서 육지와 선택색을 검사하고, 응답 후에는 같은 위치에 상세 타일과 사진이 표시되는지 검사한다. 작은 트랙패드 입력, 수평 스크롤 및 사진군집 전환도 확인한다.

**웹 실행 (2026-11-28).** 기준판 `6b92c73`에서 서울을 선택하고 줌 8을 지나는 동안 PBF를 보류하자 390px와 1280px 모두 선택색이 사라졌다. 중간판 `62d894e`는 육지를 유지했지만 두 폭 모두 2프레임에서 선택색이 두 번 합성됐다. `9c17c5a`의 두 폭 × 두 차례 독립 Chromium 녹화에서는 줌 경계의 내륙 표본 204개와 빠른 드래그·휠 중 450개가 모두 같은 선택색이었다. 팬·휠 구간 사진 중심의 투영 오차는 소수 둘째 자리까지 0px였고, 군집 전환 중 최소 불투명도는 1이었다.

스크린캐스트를 끈 조건에서 프레임 간격 p95는 기준판→수정판 순으로 390px에서 23.1→23.3ms, 1280px에서 28.9→36.5ms였다. 수정판 표본 442간격 모두 50ms 이하였다. 독립 검사는 로컬 웹과 실제 타일을 사용했고 타일 응답을 의도적으로 보류했다. Android 실기기와 운영 배포는 검증 범위 밖이다.

`npx playwright test frontend/e2e/simple-map.spec.ts -g TC-ALBUM-04` 4건은 두 폭의 프레임 색상, 수평·미세 휠, 로컬 육지 타일 생성 지연 시 도쿄의 핀 인근 픽셀을 검사한다. 지도 목록이 포커스를 받기 직전 Escape가 누락되던 경로도 수정한 뒤 서울·부산 선택, 요약, 키보드 포커스 복귀를 각각 세 번 반복해 9건을 통과했다.

## TC-ALBUM-01~04 사진첩과 지도 · 2026-11-28

- **사진 보관.** Chromium 실제 인코딩 검사 2건과 분리된 Local(55321)의 Auth·Storage·DB·Edge에서 첫 기록 6건을 검사했다. 구버전 JPEG의 보관본만 남은 초안과 썸네일까지 남은 초안은 새 브라우저로 각각 복구했다. 저장 전 보관본 GET은 각 1회, 기존 파일과 UUID가 유지됐으며 다른 사용자는 원본 서명을 받을 수 없었다. 부분 전송된 사진은 개별 빼기·편집이 잠기고 기존 확인 절차로 초안 전체를 지울 수 있다. JPEG 대체 보관본을 1080×720으로 생성한 뒤 썸네일에 503을 주고 재시도했을 때 내려받은 이미지와 DB가 일치했다.
- **읽기와 관리.** 320·390·1280px의 지역 책장, 뒤집기, 상세 왕복, 키보드, 최소 글씨 28px와 터치 넘김을 검사했다. 비공개 변경의 응답 유실과 부분 실패는 실제 Local 응답 앞뒤에서 대역으로 제어했다. 재조회로 미처리만 다시 보내며 기존 공유 링크는 새 게스트에게 닫혔다. 작업 중 Auth 계정이 바뀌면 이전 계정의 후속 쓰기는 0건이었다. 앨범·피드·사진 복구 집중 실행은 13/13, 로그인 없는 공개 경로 4/4를 별도로 기록한다.
- **지도.** 실제 브라우저 검사 5건에서 서울 동네 지형, 부산 선택·복귀, 지연된 서울 경계와 부산 선택, 렌더러 실패 시 국내 윤곽·사진 요약, 타일 전송 중 새 카메라의 육지를 검사했다. t19c가 같은 Chromium 정적 export 조건에서 첫 국내 윤곽을 각각 다섯 번 측정했다. 기준 c5201c3에서 7e097e1로 모바일 중앙값이 1687→1653ms, 데스크톱은 1691→1651ms였다. 초기 표시의 체감 개선은 확정하기 어렵다. 7b6717f는 지도 JS 2800ms·타일 1200ms 지연 조건에서 두 폭 각 3회, 첫 윤곽 이후 제주가 사라진 캡처 프레임이 없었다. 미리보기와 실제 지도 사이 제주 위치 차이는 최대 0.3px였다. 이전 프리뷰의 세로 이동은 24.4·46.9px였다.
- **재현.** 격리 Local에 두 사진 마이그레이션과 `photo-url`을 적용하고 저장소 루트에서 `npx playwright test -c playwright.sns.config.ts -g 'TC-ALBUM|첫 기록'`을 실행한다. 이 테스트는 55321 격리 환경을 확인한다. `npx playwright test frontend/e2e/simple-map.spec.ts -g 'an in-flight regional tile|Renderer failure preserves|delayed Seoul tile|Seoul neighborhood draws|Busan reads viewport'`로 지도 회귀를 실행한다. Android 빌드·실기기 및 운영 배포는 검증 범위 밖이다.

### 정적 웹 빌드 독립 수용 · 2026-11-28

- `40a686f`에서는 첫 저장 후 내 지도에서 목적지 표시만 남고 사진 핀이 사라지는 문제가 3회 재현됐다. 기록 조회가 성공한 뒤 작성자 조회만 503이 되어도 열어 둔 사진첩이 닫혔다. `8b43f08`의 Expo Web 정적 빌드를 격리 Supabase Local(55321)에 연결해 두 수정을 확인했다. 내 지도 사진 핀을 확인했고, 작성자·표지 조회가 각각 실패해도 현재 장에서 해당 자료만 다시 불러올 수 있었다.
- 같은 빌드의 Chromium에서 첫 기록·앨범·소셜 회귀 20건과 게스트 시나리오 9건이 모두 통과했다. 부분 업로드 초안의 삭제 취소·확정, 비공개 변경 응답 유실 후 미완료 건만 재시도, 계정 교체 시 쓰기 중단을 포함한다. 사진 클라이언트와 일괄 관리 단위 검사도 19건 통과했다.
- `5485832`의 별도 정적 빌드에서 320px 화면으로 책장 → 지역 사진첩 둘째 장 → 상세 → 둘째 장 → 책장 순서를 5회 반복해 모두 통과했다. 격리 웹 재현 명령은 `npx playwright test -c playwright.sns.config.ts -g 'detail return 320' --repeat-each=5`다. 이 실행의 수용 범위는 웹이며 Android 실기기와 운영 배포는 별도다.

## MOAI 첫 여행 체험 수용 시나리오 (2026-11-28)

수용 시나리오와 이번 실행에서 사용한 데이터·환경을 아래에 기록한다.

| 케이스 | 검증 |
|---|---|
| TC-MOAI-001 ↔ FR-MOAI-001 | 새 게스트 세션에서 강원권 뽑기 → 결과의 도시와 지도 위치 → 공개 사진 날짜 → 제주 스탬프를 한 흐름으로 완주한다. 중간 메뉴·로그인 강제 없이 연결되고 기존 위치와 복귀 경로를 추적한다. |
| TC-MOAI-002 ↔ FR-MOAI-002 | 날짜가 게시일과 다른 사진, 다일 기록, 빈 목록, 지연·실패 후 재시도와 응답 순서 역전을 검증한다. 게스트에서 소유자 요청 없이 제주 모양과 이름이 보이고 내 획득 수를 늘리지 않는다. |
| TC-MOAI-003 ↔ FR-MOAI-003 | 첫 화면에서 제공 가치와 저장 조건을 읽고 소개 웹에서 실제 앱의 게스트 입구까지 이동한다. 표시 제목·설명·FAQ·버튼과 도착 화면이 일치한다. 웹 390px와 1280px에서 핵심 동작을 실행한다. |
| TC-MOAI-004 ↔ FR-MOAI-004 | 게스트는 계정 없이 저장할 수 없고 로그인 후 기존 첫 기록 경로가 열린다. GPS 있는 사진/없는 사진, 기간·위치 수동 보완, 비공개 기본값 또는 기존 설정과 저장 전 공개 범위, 초안 보존을 기존 회귀와 연결한다. |
| TC-MOAI-005 ↔ FR-MOAI-005 | 실제 Local에 비공개 첫 기록을 저장하고 내 지도의 초점·지역과 대상 기록을 확인한다. 완료 후 다음 읽기 실패→복구에서 동일 ID·사진 한 세트·기존 공개 범위가 유지되고 중복 저장 요청이 없는지 검사한다. |
| TC-MOAI-006 ↔ FR-MOAI-006 | 소유자가 공개 완료한 여행 상세에서 받은 링크를 새 게스트 세션으로 열고 같은 ID·기간·사진을 확인한다. 비공개 또는 초안의 공유 버튼 부재, 공개 후 비공개로 전환한 링크 재열기, 웹 공유 지원 차이와 취소/복사 실패를 확인한다. |

핵심 이동은 키보드와 큰 글씨에서도 사용할 수 있어야 한다. 웹 결과와 네이티브 Android 실행 이력은 구분한다.

### 2026-11-28 refactor 웹 검증

- TC-MOAI-001·002. 기존 화면에서 권역 선택, 사진 재시도와 작은 화면의 탭 이름을 기대한 검사 4건이 실패했다. 변경 후 게스트 Web 9건이 통과했다. 390px 터치와 1280px 데스크톱에서 강원 추첨 결과의 지도 핀 → 실제 디코딩된 공개 썸네일과 다일 여행 기간 → 제주 회색 스탬프 그림까지 확인했다. 320px에서 확대 글씨, 이미지·목록 오류, 키보드 재시도, 빈 결과, 재진입 후 이전 목록이 뒤늦게 도착하는 경우를 포함한다. 이 묶음은 공개 API 응답 대역을 쓴다.
- TC-MOAI-003. 소개 사이트의 기존 320·390·768·1440px와 JS 없는 본문 검사를 통과했다. 390·1280px에서 운영 주소인 CTA의 목적지를 로컬 앱 동일 경로로 연결해 뽑기·새로고침·뒤로 가기를 확인했다. 실제 Expo Web export와 저장소 라우트로 직접 진입 시 404를 재현하고 보강 뒤 게스트 뽑기, 보호된 작성 경로, OAuth HTML, 기존 JS·PNG 및 누락 자산 404 검사 2건을 통과했다. 공개 설정 대역으로 정적 파일을 빌드했다.
- TC-MOAI-004·005. 신규 작성이 공개로 시작하는 실패와 게스트 지도 작성 버튼에서 로그인 복귀가 누락된 실패를 확인했다. 격리 Supabase Local 55321의 임시 계정에서 실제 로그인·파일 업로드·등록·완료·읽기를 사용했다. 1280px에서 합성 JPEG의 EXIF 날짜·좌표, 390px에서 메타데이터 없는 JPEG의 날짜·장소 직접 입력을 확인했다. 장소 검색·역주소는 Photon 응답 대역이다. 최초 비공개, 공개로 선택한 서버 초안의 복구, 완료 후 목록/상세 503에서 읽기만 재시도, 내 지도 위치와 기록 마커를 확인했다. 명시적으로 게스트로 돌아간 뒤 일반 로그인할 때 예전 작성기가 열리던 문제도 재현해 보강했다.
- TC-MOAI-006. 격리 Local의 공개 완료 여행에서 얻은 링크를 새 게스트 세션으로 열어 같은 ID·여행 기간·실제 Storage 사진을 확인했다. 소유자의 비공개 기록과 공개 설정 상태의 초안에는 공유 버튼이 없었다. 같은 기록을 비공개로 변경한 뒤 게스트의 새 조회는 거부됐다. 이미 발급한 사진 URL의 기존 만료 정책은 유지된다.
- 390px에서는 시스템 공유 호출·취소와 클립보드 거절을 대역으로 재현해 성공 안내가 뜨지 않고 필요한 경우 수동 복사 링크가 보이는지 검사했다. 1280px 키보드 검사는 첫 시도에서 스플래시가 끝나기 전에 포커스를 요청해 실패했다. 스플래시 종료와 입력 가능 상태를 확인한 뒤 실제 포커스·Enter·Chromium 클립보드 값을 검사했고, 두 화면 크기를 각 2회 반복해 4건이 통과했다(51.3초). 웹 현재 주소와 네이티브 운영/시험 주소 선택은 단위검사로 확인했다.
- 검증 묶음별 결과는 게스트·첫 기록 Web 12건, 공유 반복 4건, 최신 Expo Web export의 정적 라우팅 2건, 공유 주소·스탬프 단위검사 9건이다. 소개 FAQ에서 게스트 열람과 발견 피드의 공개 범위도 확인했다.
- 관련 SNS Web 회귀 3건(5탭·작성 접기, 공개/비공개 상세 링크, 다섯 장의 날짜·도시 비교 후 공개 피드 등록), 프론트엔드 타입 검사, 정적 라우트·export 설정 Node 검사 3건 통과. 테스트 계정·파일은 격리 프로젝트에서만 생성·정리했다. 실제 Google 동의, 운영 배포, 네이티브 Android 실행·성능과 MOAI 중단율 변화는 측정하지 않았다.
- 재현은 격리 앱 8086에서 `npx playwright test -c playwright.sns.config.ts moai-guest.spec.ts moai-first-record.spec.ts`, 소개 사이트는 `node scripts/test-site-home.mjs http://127.0.0.1:8097 http://localhost:8086`를 사용한다. 공유 반복은 `npx playwright test -c playwright.sns.config.ts social-travel.spec.ts -g TC-MOAI-006 --repeat-each=2 --workers=1`, 별도 정적 검사는 `WEB_EXPORT_DIR=/path/to/export npx playwright test frontend/e2e/static-web.spec.ts -g 'TC-MOAI-003|callback serves actual'`이다.

## 모바일 웹 여행 사진 저장 (2026-11-26)

- 운영 Android Chrome 로그에서 두 초안의 반복 시도(각 3회)를 확인했다. 각 시도의 사진 목록 조회는 HTTP 200이었고 해당 기록 ID로 전송된 Storage 업로드는 없었다. 운영 브라우저의 예외와 메모리 사용량은 수집되지 않았다.
- 배포 번들의 압축 함수에 3000×4000 JPEG·PNG를 전달했다. Android 에뮬레이터 Chrome에서 정상 미리보기 URL은 성공하고, 같은 File을 유지한 채 URL을 해제하면 HTMLCanvasElement로 거부되어 일반 오류로 표시되는 경로를 재현했다.
- 수정 후 Android Chrome은 두 조건에서 보관본 1536×2048, 썸네일 384×512를 생성했다. Chromium 회귀 테스트 2건, 사진·API Vitest 48건, 프론트엔드 타입 검사와 Expo Web export를 통과했다. Windows WebKit에서 4032×3024 JPEG·PNG 압축을 확인했다.
- iOS Safari 실기기, 제보 기기에서의 배포 후 저장, Supabase Local을 통한 다중 사진 업로드·재시도 E2E는 이번 실행 범위에 포함되지 않았다.

## 아이콘 테마 (2026-11-25)

TC-ICON-THEME-001. 저장값이 없는 기기에서 봄날 산책을 확인하고 네 테마를 차례로 선택한다. 행의 체크·미리보기·실제 탭, MY와 계정 관리 이미지 일치, 재실행 후 복원, 화면 모드의 독립 전환 및 선택 탭 상태를 확인한다.

2026-11-25 실행: Expo Web export와 TypeScript 통과. 테스트 계정 응답을 사용한 Chromium 설정 시나리오 5건 통과(기존 메뉴 3건, 아이콘 선택과 복원 2건). 320px에서 이름·미리보기·체크의 경계가 겹치지 않음을 확인했다. 라이트·다크 캡처는 [검증 이미지](../artifacts/icon-themes/)에 보관했다. Android 실기기와 원격 서비스는 이번 검증 범위에서 제외했다.



## 2026-11-21 공통 햄버거 메뉴

TC-MENU-001은 홈·MY 메뉴 구성, 드로어 닫기, 메뉴 하단에서 직접 로그아웃, 게스트 로그아웃 버튼 숨김 및 로그인 연결, 로그인·게스트의 약관 열람과 메뉴 복귀, 앱 버전, 여행도감·메뉴의 스탬프 일치와 기존 추첨 동작을 검증한다. 이전 배지·스타일 UI 수용 항목은 이 개편으로 대체한다.

실행 결과(2026-11-21) — TypeScript 통과. Vitest 대상 5파일 18건(지역 집계·추첨·여행도감·스탬프·배지 호환)과 Chromium Playwright 12건 통과. Expo Web에서 320px 기본 프로필과 1280px 소셜 프로필, 본인 완료 여행 1건의 스탬프 수집 수, 공개 범위 변경, 메뉴·지도 양쪽의 추첨을 확인했다. 메뉴 테스트의 Auth 세션과 PostgREST 응답은 합성 데이터다. 전체 Supabase 통합 및 Android 기기 검증은 이번 실행 범위 밖이다.

후속 Android 실행 — Medium_Phone_API_37.0(x86_64)에 현재 작업본의 자체 APK를 설치하고 사용자가 Google 로그인한 세션에서 확인했다. 홈·MY의 햄버거를 각각 눌러 동일한 3개 영역·5개 항목과 배지·스타일 메뉴 제거를 확인했다. 홈·MY·여행도감에서 스탬프 도감을 열어 세 경로의 방문 지역 수가 일치했다. 양쪽 드로어에서 계정 관리의 로그아웃 항목과 내 프로필 관리 → 프로필 편집, 개인정보 및 공개 범위 → 내 여행 기록으로 이동했고 기록별 공개 스위치 표시를 확인했다. 공개 상태 변경·로그아웃은 실행하지 않았다. 종료 화면은 홈이다.

정책 링크 병합 검증 — 게스트가 앱 정보 → 약관정보, 계정 관리 → 계정 및 데이터 삭제 요청에서 각각 올바른 주소를 새 탭으로 여는지 확인했다. Chromium 메뉴·링크 5건 및 TypeScript 통과. 두 공개 주소도 직접 조회해 HTTP 200과 해당 문서 제목을 확인했다.

TC-LEGAL-001 Android 후속 실행 — 원격 main 병합 커밋 `b707940`과 동일한 소스로 자체 APK를 다시 빌드하고 Medium_Phone_API_37.0(x86_64)에 설치했다. 로그인된 앱에서 앱 정보 → 약관정보를 누르면 Chrome에서 `https://backsong001.github.io/MyTravelDex/`와 제목 ‘약관정보 · 여행가봥’을 확인했다. 앱으로 복귀해 계정 관리 → 계정 및 데이터 삭제 요청을 누르면 `https://backsong001.github.io/MyTravelDex/deletion.html`과 제목 ‘계정 및 데이터 삭제 요청 · 여행가봥’이 표시됐다. 두 문서 모두 뒤로 가기로 앱에 복귀했다. 삭제 요청은 제출하지 않았다.

프로필 사진 방향 회귀(TC-SNS-004)는 비대칭 JPEG와 PNG에 EXIF 방향 1~8을 각각 넣고 Storage에 보낼 JPEG를 다시 디코딩해 가로·세로, 네 모서리 색, EXIF 제거를 확인한다. 태그가 없거나 유효하지 않은 사진은 원래 방향을 유지해야 한다.

2026-11-20 실행에서 수정 전 Orientation 6 입력은 두 형식 모두 512×256으로 출력됐다(기대 256×512). 수정 후 각 형식의 방향 8종·태그 없음·범위 밖 값 등 총 20개 입력과 기존 헤더 검증이 통과했다. 검증 대상은 ImageScript 1.3.0의 실제 인코딩 결과이며, Supabase Storage 왕복과 Android 실기기 표시는 미검증이다.

## Figma 17A 수용 계획 (2026-11-09)

TC-FIGMA-ASSET-001 ↔ FR-FIGMA-001: 실제 이미지·원본 SHA256·로컬 경로/디코딩·비어 있지 않은 크기를 확인한다. 17A는 백팩/기본 곰/5개 메뉴7개가 대응하는 Figma 슬롯에 있으며 사용자 원격사진 성공/실패 fallback을 유지한다. 바다4종 PNG는 후속 지도 단계에서 해안 비가림·크기까지 검증하며 현재 SVG 바다 장식 회귀는 유지한다.
TC-FIGMA-NAV-001 ↔ FR-FIGMA-002: PNG 메뉴32/추가54·선택 표시/role·탭 및 작성 액션·초안/세션 guard·실제이미지load를 검증한다. 320/390/768 및 가로/큰글꼴·min48/키보드/동작줄이기/스크린리더 중 실제 확인한 범위를 구분한다. 기존 지도/사진/소셜과 backend/unit→실제LocalHTTP→웹→Android를 순차 검증하며 형식 검사와 실기기 수용을 혼동하지 않는다.


### 17A 첫 적용 실행 (2026-11-09 02:29 KST)

- 실제 Figma context `6:34`/`2:46`의 개별7 PNG를 다운로드해 canonical SHA256/bytes 일치 확인(t9m). 완성보드/가상사진은 UI로 넣지 않았고 임시 URL은 runtime/manifest에 없다. 기본 곰·백팩·5개메뉴 적용이며 바다PNG/테마/목록/My/새뽑기 기능은 후속 대기다.
- 실제Local 새계정 메뉴 PNG 부재 Red(t9n)→Green(t9p). 단위12(t9r: manifest1+기존지도/디자인11), 웹21(t9s), types(t9t) 통과. 320/390/768 경계·48px 타깃 보강 대상1(t9w) 추가 통과는 웹21과 중복 대상이며 전체합계에 더하지 않는다. 새 nav 전용PNG만 저장, 기존 자동 생성6개 증거는 원본 복원했다.
- t14 리뷰의 웹DOM 이전SVG P2를 null/404 원격아바타 실제WebGL 회귀 Red(t9x)→Green(t9y)로 보강했다. avatarAsset은 Metro web source.uri로 같은 기본곰을 사용하며 remote우선·onerror=null 유지. types(t9z) 통과. t14 독립 manifest1/slot UI1/후속avatar1 승인, t12 결과와 합산하지 않는다.
- actual.env standalone 개발서명APK49초(t9v), AVD명 mytrveldex/serial5556 확인후설치. 설치APK와 빌드bytes/hash·실제.env URL/key 포함 일치: `ac8da88eeb125076f6272153e423ab95ed23b54d53bd14cc793b086f080e8f67`. APK내7 PNG의 디코딩된크기/보이는pixel 일치(완전투명RGB 제외)를 확인했다. 최초검사기의 원본파일명/압축바이트 동일 가정은 Android resource최적화와 맞지 않아 실패했으며 제품Red로 계산하지 않았다.
- Native 백팩/메뉴 표시·도감탭 전환/여행검색 입력 존재·홈 복귀를 관측. 기존로그인 유지, 사용자기록/관계/사진/프로필 쓰기 없이 Appium세션만 종료하고 기존AVD/앱 실행 유지. 실제사용자 화면/코드는 Git에 저장하지 않았다. 웹전용 avatarAsset 보강후 native코드/자산 변화는 없으나 이 APK를 전체후속Figma 구현완료로 간주하지 않는다.
- 새DB/API/환경변수/원격변경 없음. 실제 Google 재동의·실기기·TalkBack·native 전체큰글꼴/전체기능/Play수용은 이번 범위 미검증이다.


## 전체 기능·개선 수용 계획 (2026-11-08)

TC-SESSION-001 ↔ FR-AUTH-SESSION-001: 실제Local두탭로그아웃/다른계정로그인으로개인상세/작성사진·입력정리,지연open무효화·같은계정TOKEN_REFRESHED 작성/선택보존. 서버초안/기록은삭제하지않는다. 지연 비밀번호/Google 완료가 최신 Auth 이벤트를 덮지 않는지, 이전 picker가 새 계정 busy를 점유/해제하지 않는지, A→null→A 재로그인 후 기존 초안의 old locations 응답이 새 저장값을 PATCH하지 않는지 검사한다.
TC-PERF-001 ↔ NFR-CLIENT-LOAD-001: 실제Local범위변경갱신중owner GET1회/스탬프·목록회귀·My집계재사용확인.
TC-RELEASE-002 ↔ NFR-ANDROID-CONFIG-001: 빌드스크립트별환경A→B stale generated bundle무효화/최종target검증·비밀값비노출,실제configured APK설치hash/env일치.
TC-DESIGN-008~009 ↔ FR-UI-018 (`compact.spec.ts` 및 `journal.spec.ts`의 검색/clear 회귀): 320/390/768/1280 및844×390/fontScale1/2에서compact본문·nav최소48/입력보존·menu출처비가림·검색지우기정렬보존·empty검색문구. 완전히 디코딩된 대표사진의 접근성 image가 정확히 1개인지 검증한다. 기존motion/a11y·기록CRUD·사진/지도/소셜전체회귀를유지한다. backend/node/types/web baseline과개선후전체재실행수/외부skip·실기기미검증을구분한다.


## 2026-11-08 19:52 KST — 전체 회귀·세션/빌드 경계 리팩터링·compact 디자인

- **범위/기준:** `c7ee7e4`에서 명세를 먼저 동기화하고 기존 기능/권한/팔레트/원본 자산을 유지했다. t14 단계1 정적 분석→단계2a 세션/성능→단계2b 번들 환경→단계3 짧은 화면/검색 순으로 지정 리뷰했다. 원격 migration·함수 배포·실제 사용자 기록/프로필/친구 관계 쓰기는 실행하지 않았다. Local 테스트 자체 fixture만 생성/정리했으며 reset하지 않았다.
- **Baseline:** backend/domain 전체 **129 passed + 외부1 skipped**(17파일, t7x), node 빌드검사9(t7y), types(t7z), 전체 웹82(t80) 통과. 건수는 순수/mock/실제 Local HTTP가 섞여 있으므로 모두 실제HTTP/실제 OAuth로 계산하지 않는다. 제외1개는 기존 TC-EXT-004 실제 Google 동의/취소/Android 딥링크 수용이다.
- **세션 Red→Green:** t81 외부 로그아웃 정리/owner GET 횟수 두 행동 실패, t85 지연 Google·비밀번호 완료/이전 picker busy/old save 목록 이동 네 행동 실패, t8c A→null→A 재로그인 후 old draft locations 응답이 새값에 PATCH하는 행동 실패를 각각 고정했다. SDK 세션을 단일 원천으로 사용하고 owner/sessionEpoch·operationVersion과 각 저장 action 앞뒤 검사로 수정했다. 같은 owner TOKEN_REFRESHED 작성/사진은 보존한다. 최신 focused14(t8d)·types(t8f) 통과. 실제 Local 두탭/Storage 회귀와 Auth·사진 경계대역 React/Chromium 검사를 구분한다. 이미 전송된 요청 취소나 전체 업로드 트랜잭션을 새로 보장하지 않는다.
- **성능 개선:** public 범위 갱신의 본인 complete HTTP GET **2→1**을 실제 요청 카운터로 확인했다. My의 반복 지역 집계35회는 ownRows 변경당1회 useMemo로 재사용한다. 카메라/지도 기록 범위/서명URL 정책을 변경하지 않았으며 속도·메모리 벤치마크 개선율은 측정하지 않았다.
- **번들 환경:** 신규 plugin/mod 계약검사 t8g 실패는 등록/모듈 부재에 대한 구현전 검사이며 실제 빌드 행동 Red와 혼동하지 않는다. RN Gradle 공통 bundle task의 환경 입력 누락을 SHA256 입력으로 해결하고 필수3값/생성 Hermes URL·key 일치 검사를 추가했다. t8j prebuild→fixture A APK→actual B APK에서 generated 파일 수동 삭제 없이 각 target 존재/직전 target 부재를 assert했다. A는 설치하지 않았다. AAB도 같은 task를 사용하고 기존 업로드 서명 검증을 보존한다.
- **디자인/접근성:** 844×390 nav89px가 상한78을 넘는 Red(t8k) 뒤 compact header/nav·scope 메뉴 스크롤로 수정했다. compact+design6+journal8개(t8m), 확대 nav CSS24px/필터/검색 추가2개(t8p) 통과. 검색어 지우기는 정렬·지역을 초기화하지 않으며 검색0건과 처음 기록0건 안내를 분리한다. 기존 Feedback의 누름/호버/키보드 포커스/실시간 reduced motion 검사는 그대로 유지한다. 웹 CSS24px 검사를 native 전체 fontScale2 수용과 동일시하지 않는다.
- **전체 웹 중간 실패와 보정:** 최초 개선후 전체93 중89 통과/4 실패(t8s). 2건은 즉시 로그아웃 login 전환 후 사라진 My를 재클릭하던 기대, 1건은 검색0건 새문구 미동기화였다. 나머지 친구 사진 카드는 RN Web outer image role+inner img alt 중복이었으며 실제 decode 완료후 role2→기대1 Red(t8y)로 재현했다. web만 explicit role을 제거하고 native image role/label/동작은 유지했다. 대상4개 통과(t8z). 2차 전체93에서는91 통과/2 실패(t92)로, 남은 두 검사가 outer[role=img]→inner img의 옛 구조를 강제하고 있었다. 모든 caller를 검색해 해당2곳만 실제 getByRole(img) 직접 선택으로 보정했으며 decode/naturalWidth·교체된 사진 ID의 src 검사는 보존했다. 대상2개(t96) 및 types(t97) 통과 뒤 3차 전체를 실행했다. 추가 제품 변경은 없다. 새 image 검사에 DOM 타입 좁히기가 빠진 t90 타입 실패를 instanceof HTMLImageElement로 보정했고 t91 통과했다. 이를 제품 행동 Red로 합산하지 않는다.
- **최종 자동 회귀:** backend/domain 전체 **130 passed + 외부1 skipped**(17파일, t8q), node11(t8r), TypeScript(t97) 통과. 최종 3차 전체 웹 **93 passed (4.5분, t98)**. 앞선 대상 통과를 합쳐 계산한 수가 아니라 최종 코드의 단일 전체 재실행 결과다. 웹 export는 최종 코드로 `/tmp/mytraveldex-task15-web` 생성 성공(t94). 새 dependencies/API/DB 스키마 변경은 없다.
- **실제 Android 빌드/전달:** AVD명을 확인한 **mytrveldex, emulator-5556**만 사용했다. 초기 actual configured APK38초(t8t) 후 web 역할 분기 보강까지 포함한 최신 APK34초(t93)를 동일 명령으로 재빌드/설치했다. 최신 설치 base.apk와 빌드 APK의 바이트/SHA256 일치 및 실제 .env의 정확 URL/key 포함·fixture target 부재를 assert했다. 최신 SHA256=`30061e4a8d9f50df6f779f4fd94afc7e5d33bbf128a0e6fa3d180a38d7d52ca8`, 보관 `/tmp/mytraveldex-task15-configured.apk`. 이전38초 artifact와 구분하며 최신 설치는 개발 서명 시험용이고 Play용이 아니다.
- **Native 수동 확인:** 기존 로그인 유지, 도감 스크롤·검색/clear·정렬, 실제서버 친구 목록 새로고침·schema cache 오류 없음, My 혼합 유저 ID 조회를 확인했다. 기존 기록/관계/사진은 수정·삭제하지 않았다. 같은 primary AVD 가로 XML에서 도감 scroll viewport는 baseline `[0,231][2400,801]` **570px**→compact fontScale1 `[0,179][2400,839]` **660px**(+90px, 약34.3dp)로 늘었고 검색 입력 전체가 보였다. 최신 APK에서도 시스템 font_scale=2.0·가로에서 scroll `[0,199][2400,839]` **640px**, 각 탐색 target136px/밀도2.625≥48dp·스크롤 후 기록 선택→여행 사진 표시를 확인했다. 이는 과거의 카드 목록35px 관찰을 동일 조건으로 재측정한 값이 아니라 **실제 scroll container 높이 비교**다. 모든 내용이 스크롤 없이 보인다고 주장하지 않는다. font_scale를 원래1.0/세로로 복원하고 cold restart 후 SDK 로그인 복원을 확인했다. Appium 세션만 종료했고 기존 AVD/앱은 홈에서 실행 중으로 유지했다. 현재 앱 프로세스 AndroidRuntime FATAL EXCEPTION0 관찰은 장시간/전체 시스템 무오류 보증이 아니다.
- **AAB:** 최종 코드로 QA 서명 AAB44초(t95) 생성·공통 번들 target/서명 검증 통과. 이전 QA AAB48초(t8w)와 구분한다. 실제 공개 프로젝트 설정/APP_ENV=production을 사용했으나 저장소 밖 단기 QA 업로드 key를 생성해 finally 삭제했다. `/tmp/mytraveldex-task15-qa-only.aab`는 제출할 수 없고 운영 key 등록/Play 제출·실기기 수용을 수행하지 않았다.
- **리뷰/증거:** t14 단계2a 회차3 승인(마지막 draft gate 독립 Local1 통과, 이전 OAuth mock5 별도), 단계2b 회차1 승인(독립 node7), 단계3 회차2 승인(회차1 독립 compact/journal2, 회차2 역할 분기는 정적 확인). 이 독립/대상 재통과는 전체 건수에 더하지 않는다. [가로 지도](design/verification/compact-map-20261108.png)·[큰 탭 글꼴/검색·정렬](design/verification/compact-album-20261108.png)은 공개지도/폐기 Local fixture UI이며 실제 사용자 이미지/ID/계정값을 보관하지 않는다. 기존 자동 생성 verification PNG는 원본으로 복원했다.
- **최종 기록 리뷰:** t14가 실행 건수/단계별 독립성/두 이미지/개인정보/최신 산출물 구분을 정적으로 승인했다. 추가 기기·원격·전체 QA 재실행으로 합산하지 않는다.
- **남은 gate:** 계정 삭제 앱/웹 흐름은 기존 정책 답변 대기 P1로 미구현이다. 실기기·클라우드 전용 사진·권한 거부·새 Google 동의/취소/만료·TalkBack·Play 서명/16KB 기기 실행은 이번 전체 자동검사나 native 읽기 조작으로 수용 완료하지 않는다. 위 범위의 기능 유지/개선을 확인하는 작업이며 모든 기기/외부 서비스 정상 보증이 아니다.


## 2026-11-08 16:32 KST — 영문·숫자 유저 ID 구현·실제 반영

- 사용자 “영문 숫자 조합으로 바꿔주고…유저 ID로 이름 바꿔줘” 요청을 기존·신규 사용자에게 혼합 유저 ID를 제공하는 범위로 처리했다. 기존숫자값을재번호/삭제하지않고user_code를추가·backfill하며old ID 검색/초대는alias로유지했다. 명세선반영후Local migration up/reset없음. 제품코드리뷰된구현은 `f52d920`으로작업브랜치에커밋/푸시했다.
- Red: 신규user_code부재의실제Local HTTP실패(t77, setup4개skipped는행동4실패로합산안함), 실제My의유저IDlabel부재웹실패(t79). Green: friend-codes4+friends5+vnext4+photo44 = 실제Local HTTP **57 passed**(t78). 동시24계정의혼합6자/유일/metadata강제무시/불변client·admin403, 기존최소projection·private0·숫자alias, 인코더0/35/36/36^4/10×36^4/최대/범위밖 및1024표본역변환·중복없음·client인코더접근차단/신규숫자ID미발급을검증했다. 전체436700160개전수실험이라고표현하지않으며일대일변환/sequence+UNIQUE불변조건과표본검사를구분한다.
- 웹: friends **11 passed**(t7b, 소문자mixed검색/새초대/UUID·숫자alias초대성공소비/새My명칭/동명계정요청·수락/실제Local사진·친구사진회귀/페이지·독립ID실패). 동시실행한invite-session1은기존domain mock의validCoordinates미export컴파일실패였고제품행동Red가아니다. 순수domain실물을재사용하도록보정한뒤 invite1+photo-autofill3+vnext14 **18 passed**(t7d). TypeScript t7c/최종t7v통과. 불필요한제품리팩터링/새dependency없음.
- t14 회차1승인: 코드/역할RLS/정적lookup·고정search_path·혼합진법일대일·불변/포맷/구·신규클라이언트제약검토, 독립HTTP4(t7j)와mixed초대/My+UUID/독립실패/숫자alias4(t7m)통과. old앱의새계정숫자ID부재제약은명세대로이며기존계정숫자alias/UUID·기존3/4필드API는유지한다.
- 실제서버: dry-run **20261108073000_user_codes.sql 1건**(t7g)→리뷰후1건적용성공(t7p)→후속dryrun **up to date**(t7r). 기존프로필UUID/숫자ID/공개여부의최소snapshot과여행·사진·위치·관계/follows계수를비공개로기록한뒤비교했다(t7k→t7q). profile1개혼합/유일·숫자alias보존·기존계수동일·공개4필드directory1행/소문자현재ID·숫자alias가동일사용자로해석됨확인. 이는계수/식별자비교이며모든데이터바이트를백업/전수비교한보증이아니다. 기존숫자ID/sequence는삭제·reset하지않았다.
- 실제신규발급(t7s): 별도admin-confirmed QA2계정을생성/비밀번호로그인해user_code혼합형·friend_code null/metadata ID강제무시·기본private lookup0·client user_code PATCH403을확인한후두계정을삭제했다. 일반사용자메일회원가입/새Google가입수용이아니다. 정리후snapshot비교(t7t)에서원래profile1/공개1·oldalias/계수동일재확인. 실제ID/계정/host/키·토큰을로그·문서·이미지에남기지않고credential/snapshot임시파일및CLI임시경로를삭제했다.
- Android: 실제.env standalone개발서명APK **38초성공**(t7f), AVD명 **mytrveldex(5556)** 확인후설치base.apk와빌드바이트/hash일치: `58472373572eb395aaae0a4df9bf922cc9a23990b2449ed0ef137317b8fe3cd9`. 설치bundle actual.env프로젝트URL정확일치확인/Local서버또는테스트로그인APK아님. 기존로그인유지/My영숫자6자·유저ID명칭·old내친구ID문구부재·profile정상, 친구탭소문자mixed조회/이전숫자alias조회가동일새유저ID1행으로표시됨을Appium확인. 결과가화면아래있을때스크롤후관측했다. 실제사용자화면/코드는증거이미지로저장하지않았다.
- Appium만종료하고최신앱홈/mytrveldex유지. 사용자기존관계/여행/사진쓰기·새OAuth·Play제출·실기기/모든큰글꼴수용은이번범위가아니다. 산/풀제거상태는유지된다. 최종검증기록은제품리뷰와별도정적리뷰대상이며이수동/원격관측을기존자동통과수에합산하지않는다.


## 혼합 유저 ID 수용 계획 (2026-11-08)

TC-USER-ID-001 ↔ FR-USER-ID001~003: Local동시24계정의user_code6자·영숫자둘다포함/유일·metadata강제무시·불변/권한·인코더경계0/35/36/36^4/10×36^4/최대/범위밖과표본1024코드일대일·sequence직접소모RPC거부. 기존숫자ID→user_code해석/비공개alias0/공개4필드·legacy3/4필드·신규숫자ID미발급확인. 웹My명칭/소문자ID/영숫자초대·숫자/UUID호환·요청후alias초대소비/친구사진회귀. native는기존계정새MyID/명칭·실제서버schema·설치hash/target을구분하고기존관계/사진보존한다.


## 2026-11-08 16:10 KST — 산·풀 제거 및 기존 ID 발급 검증

- TC-MAPLIBRE-011 Red(t6w): 기존native산/풀Marker가남아신규부재assert실패(기존3개통과/신규1개실패). 선명세후공통타입/path/landOrnaments와native/web사용처를삭제했다. map-ocean4+maps-native4 **8 passed**(t70), 실제WebGL지도전체 **8 passed**(t71), TypeScript통과(t72). 사진군집/최신payload·출처/카메라/위치보정·SVG실패fallback/바다장식회귀를포함한다. 과거land추가/선표현전용테스트는FR-UI-017로대체했다.
- ID검증: 생성기/소유UUID/FK/코드/스키마는변경하지않았다. 현재6자리숫자는비순환sequence `100000..999999`의원자적nextval/default로발급하고UNIQUE/format/불변trigger·열UPDATE grant제한으로중복/형식/수정을방어한다. 삭제후sequence를되돌리거나코드를재사용하지않으며900000개고갈시신규발급실패로차단한다. 영어가섞인생성기가아니며무작위코드/인증비밀이라고설명하지않는다.
- 기존 TC-FRIEND-008/009 실제Local HTTP **2 passed**(t6x): 24동시QA계정6숫자·유일·user_metadata강제값무시·닉네임변경후불변·client/admin코드변경403·타인profiles0·공개4필드/기존3필드·비공개제외/페이지확인. 실제서버는최소friend_code필드만페이지읽기하여profile1/중복0/숫자6자리1/영숫자혼합0확인(t6z). 표본에서중복0이라는관측과DB UNIQUE/sequence에의한불변조건을구분하며원격계정생성/코드수정은하지않았다. 관리자key임시파일및CLI임시경로는삭제했고값/실제코드는기록하지않았다.
- t14 제품회차1승인: 별도 map-ocean/native8(t74), 실제WebGL TC011/군집·출처·바다1(t75) 통과와좁은diff검토. IDmigration/Social/Auth/API구현변경없음확인. 원본cluster검증PNG는테스트재생성분만baseline으로복원했다.
- 실제.env standalone개발서명APK **37초빌드성공**(t73), 생성JS삭제후실제target반영. AVD이름 **mytrveldex(5556)** 확인후업데이트했고설치base.apk와빌드바이트/hash일치: `ac809f9bfbf171e1661ba2ed1a7eda6373f08de7bfe463f007463d11e71258c3`. 설치bundle에서산풀anchor4개ID부재/기존west-boat존재·정확한actual.env프로젝트URL포함확인. LocalAPK/QA로그인APK를설치하지않았다.
- 실제native기존로그인·지도·출처·탭유지, 확대/대한민국전체보기조작·시각검토로산풀없음/바다장식과사진·군집유지확인. 실제사용자사진이포함될수있는native화면은Git/문서증거로저장하지않았다. 기존로그인/사진/기록/친구코드/원격관계쓰기없음. Appium만종료하고사용자mytrveldex/최신앱홈유지. 새OAuth·실기기/큰글꼴전체수용은이번범위가아니다.
- 영숫자혼합6자리로전환시기존발급ID보존/전환·이전검색호환의정책선택을사용자에게질문했다. 응답전임의재번호/혼합IDmigration/원격변경은하지않는다. 이번확인결과는“현재숫자ID는중복없음/영문혼합아님”이다.

## 산·풀 제거/ID 생성 검증 계획 (2026-11-08)

TC-MAPLIBRE-011 ↔ FR-UI-017: native 전체지도·보정지도에서 mountain/grass Marker 부재/기존바다Marker유지, 실제WebGL 산풀DOM부재·사진/군집/카메라/출처회귀검증. 기존ID는TC-FRIEND-008의동시발급/UNIQUE/변경차단/유출제한을재검증하고숫자와영숫자혼합여부를구분한다. 기존ID재발급/원격스키마변경은형식정책확정및승인전수행하지않는다.


## 2026-11-08 14:55 KST — 실제서버 신규 QA계정·Android 사진/친구 흐름 보완

- 사용자 “왜 검증안해? 문제가있어?”에 대해 앞선 설치/읽기 확인으로 끝낸 검증 범위 부족을 인정하고 실제서버 쓰기 흐름을 보완했다. 기존제품소스/스키마/함수배포변경은 없다. 기존관리권한으로 임시 QA계정2개를 생성·이메일확인 처리했고 같은generic닉네임/서로다른6코드를 확인했다(t6j). 이는 admin-confirmed 계정과 비밀번호Auth를 사용한 신규계정 검증이며, 일반회원가입/메일전달/신규Google계정생성 검증이 아니다. 관계·기록·Storage 쓰기/정리는 이번생성UUID의전용fixture만 대상으로 했다.
- AVD이름으로 보조 **Medium_Phone(5558/read-only)** 을 확인했다. 일반actualAPK에서는 Google로그인만 표시하므로 native업무흐름은 실제.env URL/공개key를 그대로 사용하고 기존 `EXPO_PUBLIC_APP_ENV=local` 테스트로그인 진입만 켠 별도APK를 빌드했다(t6k). 저장/지도/친구 코드는 같고 새인증우회/코드변경없음. 설치base.apk와빌드 바이트/hash일치 및 실제project URL포함 확인: `9a9796f974728d5a097075d3b265864dcd34c5a9c690e423aef57a869388776a`. LocalSupabase를사용한검증이아니다. 사용자 mytrveldex5556의일반actualAPK/로그인/기록은변경하지않았다. 보조기기에서만앱데이터를지워계정을분리했고 실제사용자에대한전역Auth signOut은호출하지않았다.
- **실제 native 업로드:** QA A로그인→원본파일선택으로공개fixture사진에합성한유효EXIF수신→두날짜2026-11-08/원GPS자동입력→실제서버역주소보완→제목/출처입력→저장→공개전환. native상세사진1/1을확인했다. 소유자실제HTTP에서complete/사진1/공개, signed URL로 Storage 압축보관본445200 bytes·썸네일78797 bytes읽기성공(t6n). 실기기원래촬영정보/클라우드전용사진수용으로확대하지않는다. 첫완료검사는저장처리중에조회해t6m실패했고 완료UI관측뒤재검사통과했으므로제품데이터손실실패로합산하지않는다.
- **실제 친구 흐름:** native QA B로그인→A의6코드검색→친구요청/pending UI. 실제서버수신자A 토큰으로HTTP수락→친구feed에A public/complete기록존재(t6p). 수락버튼의native조작은이번범위가아니며앞선Local UI검증과구분한다. B에서목록갱신→친구도감1개/사진썸네일→상세사진실제표시확인. B가공개썸네일signed URL로HTTP200/78797 bytes다운로드성공(t6r). 최초B의original발급404(t6q)는기존소유자전용원본정책에맞는거부이며허용된공개thumbnail경로로검사를보정했다.
- **실제 비공개 방어:** A토큰HTTP로검증기록만private전환→B feed에서제외·새thumbnail URL HTTP404거부(t6s), B native친구도감0개·검증제목없음확인. 이미발급된URL/다운로드를즉시회수한다는주장은없다(기존최대300초정책유지).
- **일반APK Google 경로 관측:** QA로그인APK설치전일반actualAPK의Google로그인화면→Google버튼실행→home/처리중종료→My프로필/6코드서버조회정상관측. 별도비밀번호입력없이인증후앱화면으로복귀했다. 브라우저계정선택/동의화면은독립관측하지않았으며기존SSO캐시가능성을배제하지않는다. 새Google동의/사용자생성·취소·만료·강제재동의/실기기OAuth수용으로합산하지않는다. 실제Google계정값/코드/사진은증거에저장하지않았다.
- **정리/잔여:** 전용QA2계정/프로필·관계·여행·사진·위치·등록Storage경로/전용cleanup job정리, 각QA Storage prefix/프로필잔여0 확인(t6t). 정리후원격공개목록1행복귀·기존3필드projection/비공개profiles0·anon관계/추천401확인. 관리key와QA계정정보를저장했던저장소밖임시파일도삭제했다. Appium세션/우리보조AVD만종료, 기존mytrveldex유지. 현재QA앱프로세스fatal표시0이며전체시스템/장시간성능무오류를보증하지않는다.
- [실제서버 친구도감](design/verification/actual-friend-album-20261108.png), [친구상세](design/verification/actual-friend-detail-20261108.png), [비공개전환후0개](design/verification/actual-friend-private-20261108.png). 세이미지는공개라이선스fixture사진/출처·generic검증제목만포함한다. 실제사용자정보/계정/친구코드/host/서명URL/key/token을포함하지않는다. 이번결과는수동native+전용HTTP검사이며기존자동테스트통과수에합산하지않는다. 확인범위에서제품결함을발견하지못했고추가코드수정은없다.


## 2026-11-08 14:17 KST — 승인된 실제서버 migration·mytrveldex 설치 확인

- 사용자 “진행해줘”는 직전 제안한 실제서버 친구요청/추천/6자리ID migration3건 및 mytrveldex 최신APK설치를 승인한 응답으로 적용했다. 재검토 dry-run(t69)은 승인대상 `20261107140000_friend_requests.sql`, `20261108010000_friend_recommendations.sql`, `20261108040000_friend_codes.sql`만 표시했다. `db push --linked --yes` **3건 적용 성공**(t6b), 후속 dry-run **Remote database is up to date**(t6d). reset/기존테이블삭제/코드재번호/원격fixture생성/함수배포/Play제출은 실행하지 않았다.
- 원격 읽기 검증(t6c exit0): anon friend_directory HTTP200·공개동의1행/정확히4필드·6숫자코드, legacy public_profiles HTTP200·정확히기존3필드·1행, profiles HTTP200·0행. 추천RPC와관계목록anon은각HTTP401거부. 공개1행을 DB전체회원1명으로 해석하지 않는다. 인증후관계변경·신규계정전체RLS회귀는 Local검증과 구분하며 이번실제서버에서는실행하지 않았다.
- AVD이름을 재확인해 **mytrveldex(5556)** 에만 `adb install -r` 업데이트. 이전에검토/빌드한actual설정APK `/tmp/mytraveldex-task10-configured.apk`와 설치base.apk의바이트/SHA256일치: `be2bc6805ad7c9da7f3188d71523231e4bd19974262cfddf692498298d0d8383`. 이번새빌드는하지않았다. 설치bundle의신규friend_directory/friend_code문자열 및 실제.env의정확한프로젝트URL포함을검사했고실제host/키값은기록하지않았다. LocalAPK를설치하지않았다.
- 실제 Android/Appium 읽기조작: 기존로그인유지→My6자리코드/프로필편집표시/ID오류없음→전체공개목록1행→새로고침→실제공개6코드검색1행을확인했다. 기존schema cache/테이블404오류는발견하지못했다. 기존도감viewport에보였던날짜카드2개의접근성표시가설치전후동일함을확인했으며 DB전체기록수/원본사진보존을독립입증한결과로확대하지않는다.
- 개인정보보호: 실제닉네임/친구코드/사진·계정/host·키·토큰을로그/문서/새스크린샷에남기지않았다. 원격관계요청/수락·팔로우·프로필편집·여행CRUD쓰기는하지않았다. 현재앱프로세스AndroidRuntime fatal표시0; 전체시스템로그/실기기/새Google동의·만료·복귀/Play설치수용은미검증이다. Appium세션만종료하고mytrveldex와최신앱홈은열어두었다.
- 앞선작업10의실제서버승인대기/actual미설치는당시이력이며이번승인적용으로해소됐다. 제품소스변경없음. 구현리뷰는작업10 t14회차1승인을유지하고이번기록은별도정적리뷰대상이다.

## 6자리 ID·전체 목록·선 장식 수용 계획 (2026-11-08)

TC-FRIEND-008 ↔ FR-FRIEND-005: 실제Local Auth 신규/동시계정에6숫자·중복없음·닉네임수정후불변, 클라이언트/관리자의코드변경거부·타인profiles RLS·공개디렉터리최소4필드/비공개제외. 기존UUID/API3필드·친구수락후공개사진회귀를 유지한다.
TC-FRIEND-009 ↔ FR-FRIEND-006: My ID표시/6숫자검색요청·새6코드초대/기존UUID초대·요청성공초대소비, 초기전체목록·20페이지이전/다음·새로고침·오류입력보존·기존관계표시. 새코드조회오류가프로필편집을막지않음. 계정전환지연guard 및반응형을 확인한다.
TC-MAPLIBRE-010 ↔ FR-UI-016: native/web 공통산/풀SVG의 모든 path fill=none, 기존anchor/줌/보정/a11y·터치제외·실제지도회귀를 확인한다. Android는AVD이름mytrveldex확인/최신설치파일해시 및서버schema적용여부를 구분한다.

### 2026-11-08 12:42 KST — 작업10 구현/검증 결과

- Red(t5q): 신규 Local HTTP 요청에서 profiles.friend_code 부재를 확인했다. setup 실패로 본문2개는 skipped이며 두 행동 실패로 합산하지 않는다. reset 없이 신규 migration up 후 실제 Local HTTP friend-codes2+friends5+vnext4+photo44=**55 passed**(t5r). 동시24계정 유일/6숫자·metadata 주입무시·불변/권한·공개4필드/기존3필드·비공개제외·20+3페이지를 확인했다.
- 단위: map-ocean **5 passed**(t5v), 산/풀 native/web 공통 path fill=none·기존anchor/줌/터치제외 포함. TypeScript 통과(t5x). 웹 friends8+vnext13=**21 passed/1 failed**(t5t), 실패는 관계행/전체목록의 중복 팔로우해제 locator다. 대상 UUID행으로 좁힌 follow 회귀+실제WebGL outline/군집 **2 passed**(t64); 전체22 재실행으로 표시하지 않는다. 별도 My/legacy초대+공개21/비공개1 pagination **2 passed**(t5w, My는 앞선8과 중복), ID조회실패중프로필편집/독립재시도 **1 passed**(t61). 초기전체·6코드검색/초대·UUID호환·요청수락/거절/취소·실제사진업로드와친구공개사진조회·오류입력보존을 확인했다.
- t14 회차1 승인: 독립 Local friend-codes2/outline5=7(t5z), My/페이지2(t62), 조회실패독립1(t63) 및 코드/권한/호환 검토. 새필수결함없음. 승인된 제품diff의 추가리팩터링은 하지 않았다.
- Android: 실제 .env 설정 standalone 개발서명 APK assembleRelease **50초 성공**(t60), SHA256 `be2bc6805ad7c9da7f3188d71523231e4bd19974262cfddf692498298d0d8383`. 원격schema미적용이라 사용자 mytrveldex에는 설치하지 않았다. 빌드 생성JS를 지워 대상환경을 새로 반영했다. 실제서버용 파일은 `/tmp/mytraveldex-task10-configured.apk`이며 이후 Local 빌드의 기본 출력과 구분한다.
- 별도 Local APK **51초 성공**(t65), AVD목록/adb이름으로 확인한 보조 **Medium_Phone(5558/read-only)** 에만 설치했다. 설치base.apk와 빌드 바이트/해시 일치: `620b27af3d22e22b7ec953b5bd4617b3f84f683f7fcf84f7844d23ddc195a91f`. 실제 Local 신규2계정 중1계정 비밀번호로그인→My6코드 서버일치→native선산/풀→6코드검색으로다른동명계정조회→친구요청/요청취소 및 pending DB행→전체목록/새로고침을 Appium으로 확인했다. native페이지넘김/실사진추가/수락·OAuth·실기기/큰글꼴 전체수용은 이번미검증이며 웹 결과와 구분한다.
- 증거: [선 지도](design/verification/outline-map-native-20261108.png), [My 코드](design/verification/six-code-profile-native-20261108.png), [코드 검색](design/verification/six-code-search-native-20261108.png). generic 검증닉네임/폐기할 Local코드만 포함하며 이메일/비밀번호/토큰은 없다. 첫 back 조작은 키보드가 이미 닫힌 상태여서 앱을 종료했고 재기동해 검증을 이어갔다(제품실패로 합산하지 않음). 검증2계정은 삭제했고 Appium/우리보조AVD만 종료했다. 기존 mytrveldex5556/로그인/기록·원격은 변경하지 않았다.
- 원격 dry-run(t5y) 성공: `20261107140000_friend_requests.sql`→`20261108010000_friend_recommendations.sql`→`20261108040000_friend_codes.sql` **3건 미적용**. 실제서버6코드/전체목록은 DB적용승인→migration→읽기확인→실제설정APK설치 후 수용해야 한다. 기존UUID/기록/Storage변환·삭제없음, 롤백은이전앱우선/새코드보존. 현재 실제서버 수용완료로 표시하지 않는다.

## 사진 자동입력·위치 검색바 계획 (2026-11-08)

TC-PHOTO-LOCATION-001 ↔ FR-PHOTO-LOCATION-001: metadata/날짜 min-max/선택 순서상 첫 유효 GPS/null·권한제한을 재검증한다. 실제 Home+사진선택 경계 대역으로 자동 기간/좌표와 수동편집 보존을 확인하며 대역 결과를 실기기 EXIF 수신으로 계산하지 않는다.
TC-PHOTO-LOCATION-002 ↔ FR-PHOTO-LOCATION-002: GPS없는 실제 Local UI에서 빈 검색바→키보드/클릭으로 별도 검색창→장소/핀확정·취소/오류 시 날짜·사진/위치 유지. 기존 위치선택 버튼 없음과 확정 전 위치필수 검증을 확인한다.
TC-PHOTO-LOCATION-003 ↔ FR-PHOTO-LOCATION-003: GPS 즉시표시→역조회 장소/주소 표시, 서버가 다른 좌표/source를 반환해도 원EXIF좌표/source 유지. 조회 실패·새사진·수동확정·작성취소/초안/계정전환 후 지연응답 무시. Android는 mytrveldex AVD명을 확인하고 최신APK 설치해 실제 검색바/별도창과 metadata수신/누락 증거를 구분한다.

### 2026-11-08 12:16 KST — 사진 자동입력/위치 검색바 결과

- Red: 기존 위치선택 버튼이 남아 새 진입부 부재를 실제 UI 실패로 확인(t53). 검색기본탭의 aria-selected 누락도 실제 UI 실패(t55) 후 명시 상태 전달로 보정했다. 관련 사진/메타데이터/실제 Local HTTP·Storage·위치 provider 경계 혼합 **75 passed**(t54: photo44, photos-client6, photos-picker19, geocode6). 전체75를 실제HTTP로 표시하지 않는다.
- 최종 UI: 실제 Home/LocationPicker/React/RNW의 사진·Auth·지도·서버 경계 대역3개 + 실제Local 위치UI6개 = **9 passed**(t5m). metadata 유효일 min/max/첫GPS즉시·응답이동좌표에도 EXIFsource/원좌표 유지, 수동기간/수동장소·새사진/누락/주소오류·지연응답 보존, Enter 검색바진입·기본검색탭/닫기·기존검색/핀확정/실제사진저장회귀를 확인했다. 최초 harness의 미처리 MapLibre CSS/runtime 경계 연결 실패는 제품 Red로 합산하지 않았다.
- 확대 UI는 **50 passed/2 failed**(t58). 옛 위치 버튼 disabled locator를 새 검색바로 동기화하고, 지도 지역패널을 먼저 닫은 뒤 그 아래 마커를 선택하는 실제 조작으로 검사를 보정했다(작업7 stack isolation 이후의 가림, 지도제품변경 없음). 두 대상은 **2 passed**(t5j). 전체52 재실행으로 표시하지 않는다. TypeScript 통과(t5n).
- t14 회차1/3 승인: 별도 focused9 passed(t5f)와 코드검토로 source/원좌표/수동edited/취소guard·기존metadata/본문미생성·검색바 접근성을 확인했다. 계정전환 지연 주입은 미실행이며 코드guard 확인이다. 추가 제품 결함/필수 수정은 없었다.
- Android: AVD이름을 확인해 `mytrveldex`(이번 연결5556)를 사용했다. 현재5554는 dsu_nofiter이므로 조작하지 않았다. 실제 `.env` 설정의 standalone APK빌드 성공(t5c Gradle47초) 후 기기명으로 연결을 다시 확인하고 명시 설치했다. 설치 base.apk를 추출해 빌드와 바이트/해시 일치 확인: `1c605182fa826d1c53071fcf199cf24c6759d7ec4dda6e7b82a1075f02cbb35b`. 개발 서명이며 운영 제출 산출물이 아니다. Expo 자동 기동 프로세스 종료 후 기기가 내려가 별도 지속 터미널로 재기동/설치확인을 했고 DB/앱 데이터 reset은 실행하지 않았다.
- Native 실제수신: 공개라이선스 사진 복사본에 합성 EXIF IFD(촬영일2026-11-01/GPS35.8151,127.1539)를 넣어 원본 파일 선택→실제 MediaLibrary/photoMetadata를 통과시켰다. 날짜 두 필드2026-11-01, 검색바 사진GPS35.81510/127.15390 자동표시, 실제 서버 역조회 주소(전주 태조로) 보완을 XML/화면으로 확인했다. 이는 합성 metadata 수신 증거이며 원래 사진의 실제 촬영일/GPS나 실기기 촬영 성공을 주장하지 않는다.
- Native 누락: 시스템 선택 경로 첫 검증파일은 metadata 미수신으로 기간/검색바가 빈 상태였고 검색바→별도 기본검색창·미확정 상태의 위치 확정(이 위치로 선택) 버튼 비활성을 확인했다. 첫 파일의 날짜IFD를 올바른 nested EXIF로 수정한 뒤 원본 경로에서 수신을 확인했으므로, 두 선택 경로의 파일/반환정보 차이를 Android 전체정책 또는 모든 클라우드 사진의 누락으로 단정하지 않는다.
- 정리: 이번 사진·기간 입력만 명시적으로 버리고 새 빈 작성 화면(0/20·빈 장소검색바)을 열어두었다. 검증용 기기사진/MediaStore 항목0 확인, 사진캐시 정리는 기존 cleanup 흐름을 사용했다. Appium 세션만 종료하고 mytrveldex/최신 앱은 열린 상태다. 실제서버 여행기록 생성/수정/삭제·원격migration/함수배포는 하지 않았다. 앱 AndroidRuntime fatal 항목은 발견하지 못했다. 기존사진/닉네임/계정정보는 증거에 포함하지 않았다.

화면: [원본 metadata/주소 자동입력](design/verification/photo-location-native-metadata-20261108.png), [빈 검색바의 별도 검색창](design/verification/photo-location-native-search-20261108.png). 사진 fixture 라이선스는 [README](../frontend/e2e/fixtures/README.md)를 따른다. 실기기·클라우드전용사진·권한거부 조합/새Google왕복/전체Android수용은 미검증이다.

## 2026-11-08 10:55 KST — 실제 mytrveldex 최신 APK 설치 보정

직전 앱 실행 요청에서는 기존 설치 APK만 열었고 작업7 최신 APK를 사용자 기본 AVD에 설치하지 않았다. 작업7의 Android 검증은 별도 Medium_Phone/Local APK였으며 이를 사용자 기기에 반영된 상태처럼 받아들일 수 있게 전달한 점을 정정한다.

- AVD 이름을 직접 확인해 `mytrveldex`/emulator-5554를 선택했다. 보조 Medium_Phone와 다른 실행 기기는 조작하지 않았다. 기존 계정/기록 데이터 초기화 없이 실제 `.env` 프로젝트 설정의 최신 자체 APK를 `android:configured -- --device mytrveldex`로 빌드/설치(t51, Gradle50초)했다. cached Local 설정 방지를 위해 생성 JS bundle만 제거하고 재생성했다.
- 기기에 설치된 base.apk를 직접 꺼내 빌드 APK와 SHA256 일치를 검증했다: `2bddab2c67ce431407531e3bdaf1846aae090f1e8138205a10e13d637bb0a4b5`. bundle에 실제 서버 host 및 `friend_recommendations`/검색/정렬/군집 새 문자열이 포함됨을 assert했다. 개발 서명이며 Play 제출용이 아니다.
- 같은 기기의 실제 native XML/화면에서 기존 로그인·기록3개 유지, 검색창·정렬4개/default시작일desc, 시작일asc 실제선택, 검색0건·초기화, 지도측면/산/풀, 숫자군집2개→가로썸네일/빠른목록→선택미리보기를 확인했다. 앱 AndroidRuntime fatal 항목은 발견하지 못했다. 자동 테스트 통과 수에 합산하지 않는다.
- 실제 친구 탭에서 `public.friend_requests` schema cache 오류를 재확인했고 실제 프로젝트 공개 REST도 HTTP404였다. 최신 클라이언트 설치와 별개로 원격 친구 요청/추천 migration2개의 승인/적용은 여전히 미완료다. 원격 DB 변경·새 실제계정 로그인·기존 기록 수정/삭제는 하지 않았다.
- Appium 세션만 종료하고 앱/AVD를 그대로 열어둔다. 실제 사용자 이름/사진이 포함된 화면/XML은 `/tmp` 검증 증거로만 사용하며 저장소에 커밋하지 않는다. 이전 Local 사진업로드/친구수락 통과를 실제 서버 수용으로 합산하지 않는다.

## 추천·군집·검색 수용 계획 (2026-11-08)

- TC-FRIEND-006 ↔ FR-FRIEND-004: 실제 Local HTTP로 50명 상한/고정 필드/anon 및 인자 우회 거부, 비공개·본인·양방향 pending/accepted·팔로우 제외, 새로고침·실패/재시도 입력 보존. 친구 ID/중복 이름과 기존 RLS 회귀 유지.
- TC-FRIEND-007 ↔ FR-FRIEND-001/003/004: 새 계정 둘의 실제 UI 로그인→사진 선택/Storage 업로드(공개와 비공개)→UUID 친구 요청→수신자 수락→친구 범위 공개 사진 렌더링. 직접 private/draft/원본 조회 차단은 기존 HTTP 게이트와 함께 확인. 실제 Google 동의/원격/Android 수용과 구분한다.
- TC-JOURNAL-001 ↔ FR-UI-013: 네 정렬·최신 시작일 기본·동률 안정성·한글 지역/제목/한줄평 검색·trim/case/빈값·원본 불변. 실제 Local UI에서 순서/검색/초기화/0건·반응형·기존 지도/My 집계 독립 확인.
- TC-MAPLIBRE-008 ↔ FR-UI-014: 실제 WebGL+native로 겹친 카드/숫자, 동일 좌표 고배율 보존, 가로 썸네일/빠른 목록 모두 선택 가능, 열린 상태 갱신/삭제/범위 최신객체, 390/가로/큰글꼴 및 출처 비가림.
- TC-MAPLIBRE-009 ↔ FR-UI-015: 실제 경계/좌표 불변, 측면·그림자 순서, 산/풀 anchor 지역 내부/바다 장식 외부, 줌9/핀보정 숨김·장식 터치/a11y 제외. 자동 및 Android 실제 검증 범위를 별도 기록한다.

순서: 명세 동기화→실제 행동 Red→DB/Local HTTP Green 및 기존 회귀→UI Green→t14 지정 diff 리뷰/보정(최대3회)→Android 자체 APK/기기 검증. 환경오류는 Red로 계산하지 않는다. 미검증/실패 결과를 전체 수용으로 합산하지 않는다.

### 2026-11-08 09:26 KST — 작업7 검증 결과

명세 선반영 후 추천RPC 부재 실제 HTTP 실패(t3r), 겹친 카드 부재 실제 WebGL 실패(t3s)를 확인했다. journal helper의 최초 모듈부재는 행동 Red로 합산하지 않는다. 이후 도감 기본 정렬의 web aria-checked 누락이 실제 UI에서 실패(t47)해 명시 상태 전달로 수정했다. 로컬 additive migration만 `migration up`으로 적용했다.

- 실제 Local HTTP/DB/RLS/Storage: friends5+vnext4+photo44 **53 passed**, 정렬 순수함수 journal2 **2 passed**, 묶음 총 **55 passed**(t3v). 추천 fixture56명을 생성해 서버50상한·고정3필드·anon401·인자우회404·본인/양방향pending/accepted/follows/비공개 제외를 확인했다. 기존 UUID·중복 닉네임·profiles 본인 RLS는 유지한다.
- 단위/native mock: 지도/장식/정렬 **18 passed**(t44, 앞의 journal2와 중복). 산/풀 내부anchor·바다장식외부·줌숨김·실제경계불변·sort4/tie/NFC/검색/배열불변을 확인했다. static native mock의 Animated 경계 미정의는 대역을 기존 Pressable로 연결해 해결했으며 제품 결함으로 계산하지 않는다.
- UI: 새 계정 둘의 실제 JPEG 업로드(공개/비공개)→UUID 요청→상대 수락→친구 공개 사진/상세 디코딩, 추천refresh/오류복구·입력보존·추천직접요청/팔로우닉네임유지 포함 **친구7 passed**(t4r). 실제 Local Auth/PostgREST/Storage를 사용하며 위치검색 경계만 기존 고정 대역이다. 실제 Google 로그인/운영 계정 테스트는 아니다. 새 native fixture가 공개 후보를 늘리자 기존 초대의 전체버튼 locator가 다중 일치하고 수락 전에 sender POST 대기 누락이 드러났다. 대상ID/요청취소표시 대기로 완료조건을 보정했다.
- UI: 도감 검색4정렬/기본최신순·검색0건/초기화·My스탬프 독립 **1 passed**(t48). 네 지역/날짜 정렬의 실제 문자열 순서는 unit에서, UI는 날짜 순서와 지역 선택상태를 검증한다. 확대 기존회귀는 **51 passed/2 failed**(t46): 새 썸네일/목록 때문에 옛 정규식이 두 버튼에 일치하고 초대 harness가 새 import를 empty로 처리한 검사 연결 실패다. 목록prefix/실제정렬모듈 연결 후 design6+invite1+maps8 **15 passed**(t49). 전체 큰 회귀 재실행으로 표시하지 않는다.
- 시각 추가 결함: 지도 라벨이 군집 패널 위로 비치는 elementFromPoint 실제실패(t4f)→web map host를 자체 stack context로 격리→**지도8 passed**(t4j). 사진좌표·camera/style effect 의존성은 변경하지 않았다. 가로썸네일/빠른목록 양경로·선택payload 최신title·범위삭제·출처간격 회귀를 포함한다.
- t14 회차1: 추천 직접 액션이 검색 results에서만 공개프로필을 찾아 새 관계의 이름을 잃는 P2 재현. 회차2 전 results→recommendations fallback 두 줄 보정; 저장소 회귀 Red(t4n)→Green. t14 독립 직접요청/팔로우회귀1 passed(t4t), 기존 오류/거절1 passed(t4s), 회차2 최종승인. 최초 독립 HTTP/단위14(t4c), journal/maps9(t4d), stack수정대상1(t4m, 앞과 중복)도 통과했다. t14는 아래 Android 실행을 독립 수행하지 않았다.
- TypeScript 통과(t4w). 최신 Local web export `/tmp/mytraveldex-feature7-web` 성공(t4y). 최초 export는 루트 cwd 오류로 실패했으며 frontend cwd로 바로잡았다.
- Android: 사용자5554/실제 계정은 그대로 두고 별도 read-only API37/5556에 Local 자체 APK를 설치했다. 최종 `assembleRelease` 성공(t4q,56초), Local host 포함/실제 서버 host 미포함 확인. APK `/tmp/mytraveldex-feature7-local-qa.apk`, SHA256 `e6f4e55daeaab9efc7252509a8305772e7fc952afc71600ac0fe2b99a59b8151`, 개발 서명. 환경 변경 cached JS 재사용 방지를 위해 생성 JS bundle만 제거하고 빌드했으며 영구 빌드 스크립트 수정은 이번 범위에 포함하지 않았다.
- Android 실제 조작: 같은 닉네임 새 Local 계정A/B(실제 Storage 사진 fixture)로 A추천→친구요청/닉네임보존→로그아웃→B로그인→받은요청수락→친구범위 기록1개 확인. native 지역정렬 radio/default 선택, 함께보기 군집2개→가로썸네일선택→사진2장 미리보기를 확인했다. fontScale2로 앱 재시작 후 군집 내부스크롤→빠른목록 선택도 확인했다. 군집 XML bottom1654/source top1720px로 간격66px이며 출처를 가리지 않는다. 앱 AndroidRuntime fatal 항목은 발견하지 못했다. 수동 검사는 자동 통과 수에 합산하지 않는다.
- 정리: native fixture 두 계정의 Auth/기록/사진/위치/Storage/삭제큐 잔여0, 임시로그인파일 삭제·설정복원·Appium/read-only기기 종료 확인. 실제 사용자기기/원격데이터는 변경하지 않았다. 화면 증거는 `design/verification/cluster-photo-browser-20261108.png`, `interactive-*20261108.png`, `feature7-native-*20261108.png`. 사진은 Mobius6 CC BY-SA4.0/[fixture README](../frontend/e2e/fixtures/README.md), 사용자 개인정보/원본팔레트/이전날짜증거는 보존한다.

원격은 **dry-run만** 완료(t4v): 적용 대상은 `20261107140000_friend_requests.sql`, `20261108010000_friend_recommendations.sql` 두 개다. 초기 사용자 규칙에 따른 운영DB 변경 승인을 요청했으며 답변 전 실제 push/사용자앱 업데이트를 하지 않는다. 실기기/클라우드전용사진/권한거부/새Google왕복/TalkBack·가로+큰글꼴 전체수용·production/Play는 미검증이다. 추천은 공개동의프로필만이며 전체 Auth 개인정보를 조회하지 않는다. 도감 검색은 현재 로드된 범위(기존 PostgREST 최대행 제한 포함)에 적용되므로 전체 서버 검색으로 간주하지 않는다.

## 사용자 실행 에뮬레이터 검증 — 2026-11-08 08:51 KST

사용자가 켜 둔 `mytrveldex` / API37 / `emulator-5554`에서 Appium/UiAutomator2로 검증했다. 새 AVD가 아니다. `android:configured -- --device mytrveldex`로 같은 실제 `.env` 프로젝트의 최신 자체 APK를 데이터 초기화 없이 업데이트했다. 제품 코드 변경·원격 migration·사용자 기록 생성/수정/삭제는 수행하지 않았다. 공개 API 설정으로 Auth/Google Provider 활성 및 기존 주요 테이블 HTTP200을 확인했지만 새 Google 동의/복귀 성공으로 계산하지 않는다.

- 최종 실제 서버 APK SHA256: `00a9ad088533eb3a630267f39509ae3a909b639aa02881b7e5cf1ceacab85a8b`. 개발 서명이며 Play 제출용이 아니다. 업데이트 후 기존 로그인·여행 기록3개·대표사진/상세 조회를 확인했다.
- 새 디자인의 접힌 필터를 열고 지역 입력 후 닫기/재열기에서 입력 보존을 확인했다. 검증 입력은 해제했다. 지도 숫자 군집의 기록2개 목록→하나 선택→해당 사진/제목 미리보기를 확인했다. 작성 화면→실제 시스템 Photo Picker→선택 없이 취소→홈 복귀를 확인했다. 이번에는 실제 계정 사진을 새로 업로드하거나 CRUD하지 않았다.
- 친구 화면은 `Could not find the table 'public.friend_requests' in the schema cache`를 표시했다. 실제 프로젝트 공개 REST 검사도 `friend_requests: HTTP404`였다. 새 친구 요청 기능의 원격 schema 수용은 미완료다. `following_travel_records` anon 검사 HTTP401은 인증 필요 결과이며 단독 권한 결함으로 판정하지 않는다.
- 빌드 결함 관찰: 첫 configured 빌드(t3n, Gradle3분14초)는 성공했지만 생성 APK의 JS bundle이 이전 Local 설정을 재사용했다(실제 Supabase host 없음/127.0.0.1 있음). 그래서 로그인 화면·연결 오류가 나타났다. 생성된 `frontend/android/app/build/generated/assets/createBundleReleaseJsAndAssets/index.android.bundle`만 삭제하고 동일 configured로 다시 빌드/설치(t3p)하자 실제 프로젝트 host가 포함되고 기존 로그인이 복원됐다. 환경 변경 시 생성 번들 무효화의 영구 수정은 하지 않았으며, cached 빌드 성공만으로 환경 전환을 수용하지 않는다.
- 기기 AndroidRuntime 로그에서 앱 fatal 항목은 발견하지 못했다. 앱/에뮬레이터는 종료하지 않고 최신 홈 화면으로 남겼다. Appium 세션만 정리했다. 실제 사용자 이름/사진·계정정보가 포함될 수 있는 화면/XML은 저장소에 추가하지 않았다.

미검증: 새 Google OAuth 왕복, 실제 계정의 새 사진 업로드/CRUD, 친구 요청의 원격 동작, 실기기/권한 거부/클라우드 전용 사진/TalkBack/Play. 이전 Local CRUD 통과를 이번 실제 프로젝트 통과로 합산하지 않는다. 빌드 캐시 문제와 원격 친구 schema 누락은 별도 후속 항목이다.

## Android Studio AVD 네이티브 검증 — 2026-11-08 00:16 KST

제품 기준 `62ce084`. Android Studio `Medium_Phone` API 37의 별도 read-only `emulator-5556`에 Local 전용 자체 APK를 설치하고 Appium/UiAutomator2로 실제 화면을 조작했다. Expo Go/웹 대역/IDE 단위 테스트가 아니다. APK SHA256: `bf56c8ae8cae87298b0dd4d822462dfd088396caacc688682936748db98c1284` (`/tmp/mytraveldex-design-local-qa.apk`, 개발 서명). 이번 요청은 검증·기록만 수행했으며 제품 코드는 변경하지 않았다.

- Local 비밀번호 로그인, Native 지도 표시·도감 탐색, 지역 필터 `전주` 닫기/재열기 입력 보존, 사진 갤러리 `1 / 2`→`2 / 2`를 확인했다.
- 실제 Local DB로 두 번째 사진 대표 지정·제목 수정 저장·다른 사진 삭제(2→1)를 확인했다. 마지막 사진 삭제는 `Cannot delete last photo`를 표시하고 complete 기록/대표사진 1장을 보존했다. 이후 명시적 기록 삭제는 DB 목록 `[]`로 확인했다.
- Android 시스템 Photo Picker에서 저장소 fixture `jeonju.jpg` 한 장을 선택했다. 제목/사진 입력은 My→+ 이동 후에도 유지됐다. 날짜와 수동 지도 핀을 확정하고 저장해 실제 Local DB `complete/private`, 사진 1장을 확인했다. 주소 역조회는 실패했으며 좌표 보존 안내 후 수동 확정으로 진행했다. Geoapify 실검색 성공 증거는 아니다.
- 소유자 서명 URL로 실제 업로드 파일을 다운로드/디코딩했다. JPEG 보관본 **1280×853, 469262 bytes**, 썸네일 **512×341, 79048 bytes**, 두 파일 EXIF **0**. 앱 종료→재실행 후 로그인 및 저장된 기록 조회를 확인했다. 격리 기기 AndroidRuntime 로그에서 앱의 fatal 항목은 발견하지 못했다.
- 추가 관찰: 글꼴1.0 가로 화면에서 상단 헤더/필터와 하단 탐색 사이 사진 목록 가시 높이가 약35px로 좁아졌다(XML/스크린샷). 가로 화면 전체 수용은 보류하며 작은 높이의 헤더/목록 배치 개선 대상으로 남긴다. 데이터 손실/크래시로 판정하지 않는다.
- 정리: 이번 fixture Auth·기록·사진·위치·Storage·삭제 큐 잔여 0을 실제 요청으로 확인했다. 임시 로그인 파일 삭제, Appium 세션/read-only 기기 종료. 기존5554·사용자 기록·원격 프로젝트·실제 환경 파일은 변경하지 않았다. 자동 테스트 통과 수에 합산하지 않는다.

증거: [업로드 후 상세](design/verification/android-studio-upload-20261108.png), [재시작 후 도감](design/verification/android-studio-restart-20261108.png), [마지막 사진 보호](design/verification/android-studio-last-photo-guard-20261108.png), [가로 화면 관찰](design/verification/android-studio-landscape-20261108.png). 사진: Mobius6, CC BY-SA 4.0, [fixture 출처](../frontend/e2e/fixtures/README.md).

미검증: 실제 Google 동의/취소/만료/복귀, 클라우드 전용 사진·권한 거부·촬영 EXIF/GPS·TalkBack·실기기·Play 서명 및 production 연결. 기존 실시간 글꼴 변경 잘림은 이번에 재검증하지 않았다. 전체 Android/배포 수용 완료로 표시하지 않는다.

## 사진첩·반응 효과 수용 계획 (2026-11-07)

TC-DESIGN-006 / FR-UI-012: 실제 버튼의 포인터 누름/호버·포커스, 동작 줄이기 시 transform 생략, 비활성 차단과 기존 작성/탭 동작 보존을 검증한다. TC-DESIGN-007: 접힌 필터 진입/펼침 상태·입력 보존·적용/해제, 320/390/768/1280·가로·큰 글꼴/안전 영역의 도감·패널과 사진 갤러리를 검증한다. 실제 사진 fixture를 Local Storage에 저장한 화면의 스크린샷을 남기며 검증 기록만 정리한다. DB/HTTP 계약은 변경하지 않으며 백엔드/Local HTTP 회귀를 통과한 후 UI를 검증한다. Android 빌드와 실제 조작 증거는 웹 검사와 별도로 기록한다.

### 2026-11-07 23:47 KST — 사진첩·반응 효과 검증 결과

Local HTTP/DB/RLS/Storage **52 passed**(t2m) 후 UI Red(필터 진입 없음, t2n)→디자인 Green. 최종 단위/native mock/OAuth **19 passed**(t3f), MapLibre 실제 WebGL **7 passed**(t3d), TypeScript(t35)·최신 Web export(t39) 통과. 확대 작성/친구/초대 회귀는 **49 passed/2 failed**(t2v)이며 두 실패는 변경된 소개 문구의 이전 기대값이다. 이를 새 문구로 갱신한 대상 2개+디자인 6개 **8 passed**(t33), 최종 이미지 디코딩/출처 회귀 **1 passed**(t3c). 전체 회귀를 재실행한 것으로 표시하지 않는다.

t14 회차1은 눌림 터치 영역 46.8px와 미리보기의 KOSTAT 출처 가림을 발견했다. 공통 최소50dp 적용 순서와 실제 출처 onLayout 높이 전달로 수정했다. 회차2 독립 디자인 **6 passed**(t37), min48 caller 누름 **48.75px**(t38), 390/768/1280 및 출처 글자18px 확대 후 패널 아래 출처 간격≥8px를 확인하고 승인했다. 모션 설정 조회 실패의 static fallback은 코드 검토이며 실패 주입을 실행한 것으로 계산하지 않는다.

Android Local 자체 APK(t36, 49초)와 최신 QA AAB 생성/서명 검증(t3b, 31초) 통과. 별도 read-only `emulator-5556`에서 Appium으로 실제 Native 지도/대표사진·도감·필터 입력 유지·갤러리 1/2→2/2, 글꼴2/모션 감소 설정 후 앱 재시작의 1열/탭 줄바꿈·출처 보존을 확인했다. Native XML preview bottom1688/source top1720px. 글꼴 변경 직후 일부 잘림은 재시작 후 정상이며 실시간 설정 변경/실기기 복귀 수용은 미완료다. 실제 Google·TalkBack·클라우드 사진 선택/네이티브 업로드·저사양 성능은 이번 미검증이다. 수동 검사는 자동 통과 수에 더하지 않는다.

실제 사용자 기기/앱인 기존5554와 원격 프로젝트는 변경하지 않았다. Local 검증 fixture와 파일을 삭제하고 별도 기기 설정 복원·세션 종료·에뮬레이터 종료를 확인했다. 화면 증거는 `docs/design/verification/interactive-*20261107.png`, 사진 출처는 [fixture README](../frontend/e2e/fixtures/README.md)다. QA AAB는 `/tmp/mytraveldex-design-qa-20261107.aab`이며 운영 제출 금지다.

## 친구 요청 검증 계획 (2026-11-07)

| TC | 요구사항 | 검증 |
|---|---|---|
| TC-FRIEND-001 | FR-FRIEND-001 | Local HTTP로 pending 생성·본인/수신자만 조회, 자기 요청·제삼자·anon·중복/역방향·accepted 삽입 거부 |
| TC-FRIEND-002 | FR-FRIEND-001 | 수신자만 수락·당사자만 거절/취소/삭제, ID/상태 위조 거부·재시도 오류 표시 |
| TC-FRIEND-003 | FR-FRIEND-003 | 실제 Storage/완료 RPC fixture로 accepted 친구의 complete/public만 feed 포함, 기존 follows·profiles/RLS·private/draft/사진 권한 회귀 |
| TC-FRIEND-004 | FR-FRIEND-001 | 실제 Local 웹에서 요청→수신자 수락/거절→친구/취소/삭제 UI·오류·입력 유지 |
| TC-FRIEND-005 | FR-FRIEND-002 | UUID 코드·초대 URL 검색, 자동 관계 생성 없음·guest 로그인 필요·잘못된 코드 무시 |

2026-11-07 23:04 KST 실행: 새 기능 Local Red 4개 후 additive migration을 로컬에만 적용했다. `friends/vnext/photo` 실제 TravelApi HTTP·RLS·Storage **52 passed**(t1w). UI 코드 부재 Red 후 친구 E2E 3개 통과, 최종 친구 E2E 4개+초대 로그인 경합 1개 **5 passed**(t2d), frontend TypeScript 통과(t2f). 요청/수락/거절/취소/삭제·동일 이름 코드 구분·네트워크 실패 시 입력 보존·잘못된 코드·초대 저장/로그인/재시작/소비를 검증했다.

t14 회차1이 실제 Home/React/Chromium의 네이티브·Google 경계 대역에서 SIGNED_IN 후 지연 Google 완료가 친구 탭을 홈으로 덮어쓰는 P2를 발견했다. 저장소 `invite-session.spec.ts`로 Red(t2c)를 고정하고 두 로그인 완료 경로를 보정한 뒤 회차2에서 독립 **5 passed** 및 승인(t2h). 이 검사는 실제 Google·네이티브 SDK 수용 증거가 아니다.

기존 확대 회귀는 maps/travel/vnext/friends **55 passed/1 failed**(t20). 실패는 TC-UI-004의 완료 대기 조건이 갤러리 도입 후 삭제 전에도 참이어서 DB를 조기 검사한 경합이다. 갤러리 `1 / 1`과 삭제 버튼 1개를 기다리도록 검사를 보정해 대상 **1 passed**(t26), t14는 마지막 사진 보호·대표사진 교체/삭제·잘못된 초대 **3 passed**(t29). 전체 56개를 다시 실행한 것으로 표기하지 않는다. 새 최종 코드의 Android QA AAB 생성/strict 서명·인증서 검증도 통과(t2g, 40초). 원격 migration·실제 Android 공유/초대/새 OAuth·실기기·Play 제출은 미실행이다.

## TC-RELEASE-001 — Android 제출 빌드

NFR-RELEASE-001: 누락된 서명 설정·production 아닌 설정·서버 key·저장소 내부/상대 경로·실제 debug 인증서를 거부한다. 외부 QA 전용 키로 실제 Expo prebuild→Gradle bundleRelease→AAB JAR 서명·인증서 일치를 확인한다. QA 키/공개 fixture 설정으로 만든 AAB는 제출용 운영 산출물이 아니다. 재생성 후 동작과 기존 configured 개발 APK 계약을 회귀 검증한다. 실제 업로드 키·Play 제출/서명 OAuth·실기기 검증은 별도 수용 항목이며 성공 수에 합산하지 않는다. 데이터/API 변경은 없어 Local HTTP 계약은 유지한다.

2026-11-07 22:47 KST: `node --test scripts/android-bundle.test.mjs scripts/configured.test.mjs` **9 passed**(t1q)、t14 독립 재실행도 **9 passed**(t1s). 미서명·다른 인증서·추가된 미서명 파일·변조 거부를 실제 JDK 도구로 확인했다. t14는 만료/미래 인증서 거부도 별도 assert로 확인했다. 초기 AAB는 debug 서명이 남아 인증서 비교에서 실패(t1n), Gradle init 수정 후 실제 prebuild와 AAB 생성·strict JAR/인증서 일치 검증 **2회 통과**(t1p/t1r). QA 2일 키와 fixture 공개 설정만 사용했고 키는 삭제했다. AAB는 `/tmp/mytraveldex-qa-20261107.aab`에 보관하며 제출 금지다. t14 회차1/3 승인 범위는 로컬 빌드 경로다. 실제 운영 키·Play 업로드/설치·서명 OAuth·실기기 수용은 미실행이다. Gradle 9 비호환 경고와 기존 module type 경고는 남아 있으며 Gradle 버전을 변경하지 않았다.

## TC-MAPLIBRE-007 — 열린 군집의 최신 기록 동기화

FR-UI-004·FR-MAPLIBRE-002 회귀: 같은 ID의 제목 갱신 후 최신 제목으로 선택하고, 삭제·범위 변경으로 제외된 기록은 열린 목록에서 제거한다. 카메라 중심·줌·스타일 로드 횟수는 유지한다. `frontend/e2e/maps.spec.ts`의 `open cluster`가 실제 WebGL로 검증한다. 최초 Red는 기존 객체 보관으로 수정한 제목을 찾지 못하는 행동 실패다. Android 실제 조작은 별도 수용 증거로 기록한다. DB·API·RLS 계약 변경은 없어 기존 Local HTTP 게이트를 유지한다.

2026-11-07 22:36 KST: 지도 실제 WebGL **7 passed**, 지도 단위/native mock **12 passed**, frontend TypeScript 통과. t14 회차 1/3 독립 재실행·코드 리뷰 승인. 새 검사는 최신 제목 표시·삭제·범위 변경 및 카메라/스타일 보존을 확인하며 선택 콜백은 ID까지만 기록한다. Android 실제 군집 조작·새 APK/AAB는 미실행이다. 초기 t14 Local HTTP/RLS/Storage **48 passed**는 API·DB·권한 계약 회귀 증거이며 이번 UI 수정의 플랫폼 수용 완료를 의미하지 않는다.

## 2026-11-07 14:12 KST — 밝은 파스텔 UI 검증

자동 검사는 **182 passed / 1 skipped**이다. Vitest 116 passed/1 skipped(실제 Local DB·RLS·HTTP 포함), 기존 웹 57개+새 디자인 4개=61개 통과, 설정 스크립트 5개 통과. 전체 웹 실행은 60개 통과 후 지연 응답 방어 검사를 추가했으며 마지막 디자인 4개를 다시 실행해 통과했다. 중복 실행은 합계에 더하지 않는다. 기존 실제 Google OAuth CI 1개는 건너뛰었다. TypeScript 및 최종 Expo Web export 통과.

| TC | 검증 결과 |
|---|---|
| TC-DESIGN-001 | 하늘·민트·코랄 토큰·밝은 하단 메뉴·스플래시 배경, 원본 팔레트 보존. 설정·웹·Android 초기 화면 확인. |
| TC-DESIGN-002 | 홈 발자국 배지 제거, My 스탬프 유지, 단일 범위 선택기, 상자/체크 없는 회색 줌 라벨, 실제 좌표를 옮기지 않는 그림자 레이어. 줌/경계/스타일 재로딩 회귀 통과. |
| TC-DESIGN-003 | 대표사진 우선 갤러리·다음/이전·웹 키보드·관리 메뉴, 대표 교체/삭제/마지막 사진 거부·서명 URL 갱신·닫은 이전 응답 실패가 재개 갤러리를 덮어쓰지 않음 통과. |
| TC-DESIGN-004 | 기록 아래 이름 없이 아바타만, 접근성 작성자 이름 유지, 프로필 미동의/사진 실패 시 로컬 여행 캐릭터, 친구/My 이름 유지 통과. |
| TC-DESIGN-005 | 320/360/412/768/1280 폭 및 844×390 가로, 홈/도감/친구/My에서 가로 넘침 없음·하단 메뉴 접근, 동작 줄이기 통과. native fontScale을 반영한 라벨 충돌/크기 계산 단위 검사 통과. |

Red는 줌 크기 헬퍼·그림자 레이어·갤러리 순서 동작이 없는 상태의 3개 실패를 확인했다. Green 후 기존 메뉴 직접 접근 테스트는 My/여행 관리/범위 선택기로 진입하도록 변경했고 기존 권한·저장·오류 검증을 보존했다. 사진 정렬은 화면에만 적용하며 DB 순서는 변경하지 않는다. API·DB·RLS·서버 배포 변경은 없다.

Android 자체 APK에서 실제 기존 세션의 홈·회색 라벨·그림자·캐릭터·공개 라이선스 전주 샘플 큰 사진 패널을 확인했다. 최종 APK build 후 일시적으로 기기 연결이 끊겼으나 사용자 재실행 후 **최종 설치 성공**, 글꼴 1.5 홈·글꼴 2.0 홈/하단 5개 메뉴의 접근 영역, 실제 2400×1080 가로 여행도감·필터/하단 메뉴를 확인했다. 기본 글꼴 1.0·원래 자동 회전/세로 설정을 복원하고 앱을 재시작했다. 글꼴 확대에서 마커와 지역명이 일부 겹칠 수 있으므로 모든 조합의 지도 라벨 무겹침을 보장하지 않는다. **Android 다중 사진 스와이프·큰 글꼴의 모든 상세/입력 화면·실기기·실제 음성 스크린리더·신규 Google 동의 화면은 미검증이다.** 기존 사용자 기록과 비공개 전주 샘플은 수정/삭제하지 않았다. 로컬 자동 검사 fixture는 정리했다.

최종 Android 화면: [사진 패널·출처·밝은 메뉴](design/verification/pastel-photo-panel-20261107.png). 사진은 Mobius6의 CC BY-SA 4.0 공개 이미지이며 [출처·라이선스](../frontend/e2e/fixtures/README.md)를 유지한다. 최종 APK에서도 지도 출처가 패널 아래에 노출되는 것을 확인했다.

## 밝은 파스텔 UI 개편 (2026-11-07)

기존 기능 계약을 유지하는 디자인 개편이다. 원본 팔레트/스토리보드는 보존하고 theme 의미 토큰으로 하늘 #EFFAFF·민트 #E9F8F1·기존 코랄을 확장한다. 홈 발자국 배지만 제거하고 My 스탬프는 유지한다. 네 지도 범위는 선택기 하나로 통합하고 로그인/계정은 My로 접근한다. 지역명은 상자/체크 없는 회색 글자로 줌 5~9에서 11~15로 변화하며 충돌과 글꼴 확대를 고려한다. 기존 17개 실제 경계 아래 얕은 그림자·구분 레이어를 추가하되 좌표/경계와 선택 강조는 보존한다.

지도 기록은 최대 화면 높이 60%의 하단 사진 패널로 열고 대표사진 우선 가로 갤러리, 작은 제목/날짜, 기존 content의 두 줄 한줄평을 보여준다. 상세에서 전체 내용과 같은 갤러리를 제공한다. 사진 순서/대표 지정/삭제/권한/서명 URL 재발급은 유지하고 관리 동작을 접어 정리한다. 사진 아래 이름은 숨기고 공개 동의된 기존 프로필 사진 또는 로컬 여행 캐릭터 SVG만 표시한다. 접근성 작성자 이름과 친구/My의 이름은 유지한다. 전체 화면과 시작 스플래시·로그인 진입은 밝은 테마로 통일한다.

반응형은 320~1280 폭·가로·fontScale 1/1.5/2, 안전 영역/키보드에 대응하며 최소 48dp 터치·일반 텍스트 대비 4.5:1을 유지한다. 사용자 반응에만 짧은 효과를 쓰고 동작 줄이기를 존중한다. API/DB/RLS/migration 변경 없이 기존 조회·사진 압축·Storage·OAuth·EXIF·초안·소유자 권한을 사용한다. 참고: [Polarsteps](https://www.polarsteps.com/), [Mapicus](https://www.mapicus.app/), [MapLibre layers](https://maplibre.org/maplibre-style-spec/layers/). 자동 및 Android 실제 검증 결과와 미검증 조건은 TEST_CASE 최신 이력을 따른다.

## 바다 배경·위치 비교 창 (2026-11-07)

지도 배경은 원본 팔레트의 파란 바다색으로 표시하고 물결·구름·비행기·배 조형을 바다 위에만 장식한다. 장식은 터치·접근성 탐색을 가로채지 않으며 확대 시 숨겨 실제 지형/랜드마크와 구분한다. 지리 좌표·축척·선택 레이어 갱신 계약은 유지한다.

위치 입력은 작성 패널의 위치 선택 버튼으로 별도 전체 창을 연다. 지도 선택/장소 검색을 제공하고 인증된 기존 Geoapify 검색→이름·실제 주소 목록→장소 상세 조회→후보 핀/주소 비교→이 위치로 선택 순서를 따른다. 확정 전에는 작성 중인 위치를 바꾸지 않는다. 닫기/뒤로/검색 실패는 사진·기간·위치를 보존하며 늦은 응답은 닫힌 창이나 새 후보를 덮어쓰지 않는다. 주소는 제공자 원문 그대로 표시하고 모의 주소를 실제 검색 결과로 가장하지 않는다. 기존 저장 필수 조건·공개 범위·초안/재시도는 변경하지 않는다. 저장 후 홈 지도에 대표사진 썸네일이 실제 좌표로 즉시 반영되는 것을 실제 이미지 업로드와 재조회로 검증한다.

## 2026-11-07 00:37 KST — 바다 장식·별도 위치 비교·실제 사진 지도 반영

자동 검사 **175 passed / 1 skipped**: Vitest 113 passed/1 skipped, Playwright 57 passed, 설정 스크립트 5 passed. 기존 실제 Google OAuth CI 항목은 건너뛴 상태로 성공 수에 포함하지 않는다. TypeScript, Expo Web export, Android 자체 APK build/install 통과. 마지막 네이티브 글꼴 레이아웃 변경은 관련 단위 검사 6개와 재빌드·에뮬레이터 화면으로 추가 확인했다.

| TC | 요구사항 | 검증 내용·결과 |
|---|---|---|
| TC-OCEAN-001 | FR-MAP-DECOR-001 | 원본 파란 ocean/연한 해안선, 실제 바다 좌표에 물결·구름·비행기·배, zoom 9 이상 숨김, 터치/접근성 제외 및 웹·Android 표시 통과. |
| TC-LOCATION-001 | FR-LOCATION-SELECT-001 | 별도 전체 창에서 검색·주소 목록·상세 좌표 핀 비교 후 명시 확정, 닫기 시 기존 입력 보존 통과. |
| TC-LOCATION-002 | FR-LOCATION-SELECT-001 | 닫힌 창·이전 검색·이전 상세의 지연 응답이 재개 창/부모 값을 덮어쓰지 않음 통과. |
| TC-LOCATION-003 | FR-LOCATION-SELECT-001 | 빈 결과·검색/상세 오류·입력 보존 통과. 기존 위치는 확정 전 변경하지 않음. |
| TC-LOCATION-004 | FR-PHOTO-MAP-001 | 공개 라이선스 실제 JPEG 선택→압축→Local DB/Storage 저장→서명 썸네일 실제 디코딩→홈 마커→미리보기/상세 통과. 웹 자동 검사는 외부 검색 응답만 대역이며 HTTP/DB/Storage는 실제 Local을 사용. |
| TC-LOCATION-005 | FR-LOCATION-SELECT-001 | Red: 근접한 두 검색 결과가 군집으로 남아 선택 핀이 보이지 않음. Green: 상세 선택 후 해당 후보만 실제 좌표 단일 핀으로 표시, 나머지 후보는 주소 목록에 유지. 자동 및 실제 Android 검색으로 통과. |

실제 Android 자체 APK: 기존 Google 로그인 세션과 실제 Geoapify 서버 검색을 사용했다. 시스템 사진 선택기에서 공개 사진 `jeonju.jpg`를 선택하고 **[샘플] 전주 한옥마을** 기록을 complete/private로 저장했다. 장소는 제공자가 반환한 **전주한옥마을 관광안내소**, 주소 **한지길, 풍남동2가, 전주시, 55042, 대한민국**, 좌표 **35.8181704, 127.1535973**이다. 마을 중심이라고 바꾸어 기록하지 않았다. 압축 보관 JPEG 1280×853·469262 bytes, 썸네일 79048 bytes, 대표사진 1장과 실제 Storage 재조회를 확인했다. 재실행 후 홈에 사진 썸네일과 내 발자국 1/17이 표시된다. 사용자가 확인할 수 있도록 **비공개 샘플 1개와 사진을 남겼으며 기존 사용자 기록은 변경하지 않았다.**

화면 증거: [홈 사진 마커](design/verification/ocean-home-20261107.png), [실제 주소·선택 후보 비교 창](design/verification/location-picker-20261107.png). 사진 출처: Mobius6, CC BY-SA 4.0, [fixture 라이선스](../frontend/e2e/fixtures/README.md). 기록 내용에도 출처를 보존했다.

미검증/한계: 실기기·실제 음성 스크린리더·클라우드 전용 파일 다운로드·신규 Google 동의 흐름·스토어 서명은 이번 검증 범위 밖이다. 글꼴 2배에서 지역 태그/사진 마커 높이 잘림을 보완했지만 지도 라벨 간 겹침은 남아 전체 큰 글꼴 수용 완료로 판정하지 않는다. 글꼴 설정 변경 시 Activity가 재생성되므로 기본 1.0으로 복원 후 앱을 재시작해 홈에 두었다. 실제 주소 검색 품질은 Geoapify 데이터에 따르며 타일 없는 도 경계 지도에는 상세 도로가 없다. 서버·DB·Secret 변경이나 배포·커밋·푸시는 하지 않았다.

## 2026-11-06 23:53 KST — MapLibre·Geoapify·Google 포토 및 지도 표시 보완

실행 결과: Vitest **109 passed / 1 skipped**, Playwright **52 passed**, 설정·로컬 worker 검사 **5 passed**. 합계 자동 검사 **166 passed / 1 skipped**. TypeScript·Expo Web export·Android 자체 APK build/install 성공. 건너뛴 기존 실제 OAuth CI 항목을 성공에 합산하지 않는다. 이번 Android 검증은 기존 Google 세션을 사용했으며 신규 동의 화면을 다시 검증한 것으로 계산하지 않는다.

| TC | 요구사항 | 검증 내용과 결과 |
|---|---|---|
| TC-MAPLIBRE-001 | FR-MAPLIBRE-001 | 실제 WebGL로 로컬 모듈 worker·공유 파일, 17개 경계·색상·홀·섬 렌더링, Google 지도 요청 없음 통과. Expo export에도 worker 포함. 서버 Geoapify 키가 웹 번들에 없음을 확인. |
| TC-MAPLIBRE-002 | FR-MAPLIBRE-002 | 실제 좌표 투영·줌·전체 보기·겹침 그룹·지역 도감·컨텍스트 손실 대체/재시도 통과. Android에서는 본토/제주 확대 초기 화면과 썸네일 마커·미리보기·상세 이동 확인. |
| TC-MAPLIBRE-003 | FR-MAPLIBRE-003 | 실제 Local Auth/HTTP/DB와 외부 제공자 대역으로 검색/상세/역지오코딩·권한·오류·필드 저장 통과. 실제 키로 검색/상세 5건 확인하고 앱에서 전주 검색→주소 결과 선택→서버 저장까지 확인. |
| TC-MAPLIBRE-004 | FR-MAPLIBRE-004 | 기존 Google source 제외·원본 데이터 미변경, 새 source·필드/RLS 회귀 통과. 소유자 상세에서 위치 재확인 경로 제공. 기존 원격 Google 기록을 일괄 변환하지 않았다. |
| TC-MAPLIBRE-005 | FR-MAPLIBRE-005 | 실제 검색에서 경복궁·남산서울타워·해운대해수욕장·성산일출봉은 정확한 이름 결과 확인. **전주한옥마을은 마을 자체 대신 주차장/안내소 반환**. 자동 랜드마크에서 제외하고 공급자 결과를 이름·주소 그대로 표시한다. 5개 랜드마크 모두 정확히 확보한 것으로 판정하지 않는다. |
| TC-MAPLIBRE-006 | FR-MAPLIBRE-002 | Red: 선택/내 기록 갱신 때 style.load가 1→3회. Green: 전체 스타일 재로딩 없이 레이어 갱신, 실제 WebGL에서 로드 횟수·중심·줌 불변. 초기 본토/제주 프레임·국내 이동 범위·확대 후 지역명 유지 적용. |
| TC-PHOTO-CLOUD-001 | FR-PHOTO-CLOUD-001 | 전체 사진 권한 선요청 없이 시스템 선택기 사용 단위 검증. Android에서 **Search Google Photos**가 있는 실제 제공자 선택기 진입·선택·복귀 확인. 웹용 Google Photos OAuth는 범위 밖. |
| TC-PHOTO-CLOUD-002 | FR-PHOTO-CLOUD-002 | 선택적 원본 문서의 ID/EXIF 보존·content URI 캐시 스트림 복사·실제 파일 크기·취소/오류 정리 단위 회귀 통과. 기존 EXIF/압축 테스트 유지. |
| TC-PHOTO-CLOUD-003 | FR-PHOTO-CLOUD-003 | 시스템 제공자에서 앱 화면 캡처 1장을 선택→기간 직접 보정→Geoapify 장소 선택→실제 Supabase complete/private 저장. 압축 JPEG 1344×2048·126125 bytes·대표사진 1장 및 썸네일 저장 확인. 입력 보존/20장/재시도 자동 회귀 통과. **선택 사진이 기기에 없는 클라우드 전용 파일인지는 검증하지 않았다.** |

Android에서 선택한 실제 위치는 공급자가 반환한 전주한옥마을 실내공영주차장(35.8181831, 127.1530423)이며 마을 중심으로 이름/좌표를 바꾸지 않았다. 확인용 기록·사진 1장·Storage 파일 2개·해당 정리 작업·고아 위치만 삭제하고 기존 사용자 기록은 보존했다.

원격: additive migration `20261106164000_geoapify_locations.sql`을 로컬 회귀와 원격 dry-run 후 적용했고 Geoapify 서버 Secret·geocode-location 함수를 반영했다. 사용자 입력 없이 프로젝트를 바꾸거나 DB를 reset하지 않았다. Vercel/스토어 배포는 하지 않았다.

발견·해결: v6 웹 모듈의 import.meta/worker 때문에 Expo 화면이 비는 문제는 Expo 공식 변환 옵션·동일 버전 로컬 worker 배포로 해결했다. 보안 취약점이 있는 v5 하향은 채택하지 않았다. Android ViewAnnotation의 빈 스냅샷은 실제 View 기반 Marker로 교체해 확인했다. 넓은 초기 바다 영역·확대 시 지역명 소실·선택 시 전체 스타일 재로딩을 보완했다. 상세 기본 줌은 주변 맥락이 남도록 8, 좌표 보정은 12다.

미검증/한계: 실기기·실제 음성 스크린리더·production 서명·클라우드 전용 사진 다운로드·최신 법정 경계 정확도는 별도 검증이다. 경계는 KOSTAT 2018 단순화 자료이며 도로 타일이 없어서 매우 깊게 확대하면 지역색 중심 화면이 된다. 계정/EXIF에 GPS가 없으면 위치와 기간을 직접 보정한다. 실제 서비스 결과를 고정 대역 테스트 성공과 혼동하지 않는다.

지도 안정성: 지역 선택·내 방문 목록 갱신은 지도 전체 스타일을 다시 로드하지 않고 해당 레이어만 갱신한다. 입력·사진 URL·목록 갱신 시 현재 중심과 확대 수준을 유지한다. TC-MAPLIBRE-006으로 실제 WebGL 스타일 로드 횟수·카메라 불변을 검증하고 Android 마커/선택을 별도로 확인한다.

## MapLibre 전환 계약 (2026-11-06)

이 절은 아래의 과거 Google 지도·검색 구현 설명보다 우선한다. Android는 MapLibre React Native, 웹은 MapLibre GL JS로 대한민국 WGS84 시·도 GeoJSON을 렌더링한다. Google 지도 SDK/로고/지도 키는 신규 화면에서 사용하지 않고 Google OAuth는 유지한다. 원본 팔레트·하단 메뉴·작성 패널을 유지하며 파스텔 면, 선택 지역 강조, 좌표 기반 썸네일/작성자 마커와 확대·축소·전체 보기를 제공한다. 도로·주변 국가·연결선은 그리지 않는다. GeoJSON은 KOSTAT 2018 단순화 자료로 최신 법정 경계나 측량 자료가 아니다.

장소 검색은 인증된 geocode-location Edge Function에서 Geoapify로 처리한다. query 검색 → 이름·주소 결과 선택 → provider=geoapify/place_id 상세 확인 → 실제 좌표 저장 → 마커 표시 순서다. 서버 Secret은 GEOAPIFY_API_KEY이며 클라이언트에 노출하지 않는다. locations.source에 geoapify를 추가하고 address/provider_place_id/attribution을 보존한다. Google 유래 위치는 삭제·자동 재분류하지 않고 소유자 재확인 전 새 지도 표시에서 제외한다. EXIF/device/manual 위치는 그대로 표시한다. 검색 결과 없음·공급자 실패는 입력을 보존하고 지도 직접 선택을 제공한다. 초기 랜드마크 5개는 Geoapify에서 확인된 결과만 표시한다.

사진 선택 기본값은 Android 시스템 Photo Picker이며 Google 포토 클라우드 제공자가 설정된 기기에서 원격 사진을 선택할 수 있다. 전체 갤러리 권한은 기본 선택의 전제조건이 아니다. 별도 원본 파일 선택으로 기존 메타데이터 조회를 유지한다. 클라우드 임시 파일은 캐시에 가져와 기존 JPEG 압축·썸네일·Storage 경로에 연결하며 취소/오류 시 기존 입력을 유지한다. 최대 20장, 메타데이터 미제공 시 기간/장소 수동 보정, 재선택 시 수동값 보존 규칙을 유지한다. 웹 Google Photos API/OAuth 연동은 범위 밖이다.

검증은 백엔드 → HTTP → UI Red/Green/Refactor 순서다. 실제 Geoapify의 전주한옥마을 등 5개 장소 검색과 Android 클라우드 전용 사진 저장은 모의 테스트와 별도 기록한다. API 키·기기 계정이 없으면 완료로 계산하지 않는다. 기존 기록/권한/업로드/초안 회귀 검사를 유지한다.

## 여행가봥 UI·소셜 구현 검증 — 2026-11-06

스토리보드·컬러 기반 UI와 공개 프로필·팔로우·장소 상세 계약을 구현했다. 최신 자동 검사는 **88 Vitest / 50 Playwright / 4 설정 = 142 passed**, 실제 Google OAuth를 CI에서 요구하지 않는 기존 **1 skipped**다. 기존 106개·실 API 4개는 과거 이력으로 보존하며 이번 통과 수에 과거 실 API 실행을 합산하지 않는다. 아래 상태는 구현 여부와 검증한 하위 조건의 범위를 구분하며 모든 플랫폼 조건의 수용 완료를 의미하지 않는다.

진행 게이트: 백엔드 → 프론트엔드 HTTP → 웹 프로토타입 → Android 자체 APK. 각 단계 Red → Green → Refactor 후 기존 단계 회귀를 통과한다. Google만 외부 경계 대역을 허용하며 Auth/PostgREST/Storage/RLS는 실제 Local HTTP로 검증한다. 신규 공개 projection·관계 view도 직접 우회 요청과 FK 임베딩을 포함한다.

| TC ID | 요구사항 | 후속 검증 시나리오·통과 기준 | 상태 |
|---|---|---|---|
| TC-VNEXT-BE-001 | FR-PROFILE-001, FR-UI-005 | 기존 사용자의 공개 기본 false, 닉네임/Google 사진 공개 확인, 본인만 수정, safe projection에 id·닉네임·아바타만, select/관계 우회로 이메일·비공개 profile 미노출 | 자동 통과 (도메인/실제 Local RLS) |
| TC-VNEXT-BE-002 | FR-SOCIAL-001 | 단방향 생성/해제, 중복 쌍·자기 팔로우·follower 위조·UPDATE 거부, anon/타인 관계 비노출, 공개 프로필 아닌 대상 생성 차단 | 자동 통과 (도메인/실제 Local RLS) |
| TC-VNEXT-BE-003 | FR-SOCIAL-001, FR-UI-006 | 친구 view의 complete/public·본인 관계 필터 고정, private/draft/미팔로우 차단, unfollow·비공개 전환 후 신규 조회/URL 차단, 기존 signed URL 회수 한계 유지 | 자동 통과 (도메인/실제 Local RLS) |
| TC-VNEXT-BE-004 | FR-UI-007, FR-LOCATION-002 | query/역지오코딩 호환, place_id 상세·주소/좌표 정규화, 모드 충돌·범위 위반·ID 소멸·key/쿼터 오류, secret 미노출·이전 위치 보존 | 자동 통과 (도메인/실제 Local RLS) |
| TC-VNEXT-BE-005 | FR-STAMP-001 | 본인 complete만 17개 지역 집계, 중복 방문 한 개, 마지막 삭제/위치 변경 재계산, 친구/draft/해외 제외 | 자동 통과 (도메인/실제 Local RLS) |
| TC-VNEXT-HTTP-001 | FR-PROFILE-001, FR-SOCIAL-001 | 실제 본인 PATCH·공개 projection·검색 인코딩/20개 페이지·팔로우 생성/해제·409 같은 쌍 확인·타인 불변, 원본 profile 권한 회귀 | 자동 통과 (Local HTTP; Google만 대역) |
| TC-VNEXT-HTTP-002 | FR-UI-004, FR-UI-006 | 본인+following 합집합·ID 중복 제거, 기존 공개 미리보기, 위치/날짜 필터와 view 관계 조회, 표지·작성자·URL 실제 연결·만료 갱신 | 자동 통과 (Local HTTP; Google만 대역) |
| TC-VNEXT-HTTP-003 | FR-UI-007 | 서버의 실제 위치 요청 코드에서 장소 검색→ID 상세→핀 역지오코딩→기존 위치 저장→기록 완료, Google만 대역, 오류/유실에도 입력·UUID·기존 위치 유지 | 자동 통과 (Local HTTP; Google만 대역) |
| TC-VNEXT-UI-001 | FR-UI-001 | 홈·여행도감·+·친구·My 순서·선택/접근성 상태, 홈 지도 접근 및 비로그인 쓰기의 로그인 안내 | 웹 자동 통과·플랫폼 세부 조건 별도 |
| TC-VNEXT-UI-002 | FR-UI-002 | 여행가봥 표시명·로그인/헤더/스플래시 일치, 패키지·scheme·OAuth callback 회귀 | 웹 자동 통과·플랫폼 세부 조건 별도 |
| TC-VNEXT-UI-003 | FR-UI-003 | 실제 위치에서 pan/zoom·국내/해외 표시·내 위치 권한 거부, Google 실패 GeoJSON 대체 보기/재시도 | 웹 자동 통과·플랫폼 세부 조건 별도 |
| TC-VNEXT-UI-004 | FR-UI-004 | 완료 후 대표사진 하나·대표 교체 갱신·draft 미노출·마커 미리보기·동일 좌표 군집, 개별 좌표 불변 | 웹 자동 통과·플랫폼 세부 조건 별도 |
| TC-VNEXT-UI-005 | FR-UI-005, FR-PROFILE-001 | 사진 아래 아바타/닉네임, 공개 미설정 기본값·공개 확인·Google 사진 실패 대체·이메일 미노출, 미설정도 기록 저장 가능 | 웹 자동 통과·플랫폼 세부 조건 별도 |
| TC-VNEXT-UI-006 | FR-UI-006, FR-SOCIAL-001 | 검색·팔로우·해제, 기본 내 기록+팔로잉 및 내/친구/공개 전환, 친구 public만·내 스탬프 불변 | 웹 자동 통과·플랫폼 세부 조건 별도 |
| TC-VNEXT-UI-007 | FR-UI-007 | + 반응→작성 패널·사진/정보/검색 단계·하단 유지, 탭 최소화/재개·폐기 확인·키보드, 숫자 좌표 입력 없음·장소명/주소, 오류/저장 중 탭 전환과 UUID 재시도 | 웹 자동 통과·플랫폼 세부 조건 별도 |
| TC-VNEXT-UI-008 | FR-UI-008 | 한 줄 필터의 선택/해제·기간 겹침·지역 연동·빈 결과·초안 복구, 큰 글꼴에서는 가로 스크롤 | 웹 자동 통과·플랫폼 세부 조건 별도 |
| TC-VNEXT-UI-009 | FR-UI-009 | 실제 APK cold start 스플래시·로컬 세션 후 로그인/홈, 고정 지연/네트워크 무한 대기 없음 | APK 구현·네이티브 수용 확인 별도 |
| TC-VNEXT-UI-010 | FR-UI-010 | 320/360/412/600/840dp·font scale 1.0/1.3/2.0·안전 영역/키보드·48dp·4.5:1/3:1·키보드/접근성 알림·감소 설정, 효과가 갤러리/저장 실행을 지연시키지 않음 | 웹 320/1024·Android 320/2.0·411/1.3·600/1.0 배치 통과; 음성/IME 세부 별도 |
| TC-VNEXT-UI-011 | FR-UI-011 | 지역 ID 색 고정·선택/방문 비색상 신호·zoom <8/8~10/≥10 레이블·마커/경계 정합·출처 표시·저사양 제스처 관찰 | 지도 자동 검사 통과·실제 Android 지도 확인 |

Android에서 시스템 갤러리·권한 창이 하단을 가리는 것은 명시된 예외이며 앱 내부 패널과 구분한다. 실제 Google 지도/제스처·OS 글꼴·키보드·감소 설정·스플래시는 웹 대역만으로 완료 처리하지 않는다. 기존 20장 압축·공개/비공개·마지막 사진·삭제/정리·만료/재인증·응답 유실·프로세스 종료 후 초안 복구 시나리오를 새 진입 경로에 연결하고 수용 조건을 삭제하지 않는다.

## 이번 구현의 실행 증거

- `backend/tests/vnext.test.ts`: 프로필 기본 비공개·공개 값/호스트 검증·projection 우회·기존 원본 RLS, 관계 소유권/중복/자기 팔로우/UPDATE 금지, complete/public 고정 view·FK 위치 임베딩, 실제 `TravelApi` 요청·날짜/지역 조회를 검증한다.
- `backend/tests/geocode-vnext.test.ts`: 동일 Edge 핸들러를 HTTP로 실행하고 Auth·위치 저장·초안·사진·완료 RPC는 실제 Supabase Local을 사용한다. Google만 대역으로 검색→ID 상세→핀 역지오코딩, 모드 충돌·잘못된 좌표·미인증·키/쿼터/ID 소멸·이전 위치 보존을 검증한다. UI 전용 장소 대역(`e2e/helpers.ts`)과 구분한다.
- `backend/tests/provinces.test.ts`, `maps-native.test.ts`, `frontend/e2e/maps.spec.ts`: Polygon/MultiPolygon hole, 국내/해외·본인 complete 스탬프, 좌표 유지 군집, 모든 군집 기록 선택, 축척 명칭·경계 투명도·명시적 지역 도감 이동, 지도 실패·재시도·작성 폼의 간결한 실패 안내를 검증한다. Google JS 대역의 통과를 실제 네이티브 제스처의 증거로 삼지 않는다.
- 기존 웹 32개는 숫자 좌표 입력 대신 장소 결과 선택→ID 상세 경로에 연결했다. 사진 경계/압축·대표사진·권한·최종 사진 삭제 거부·실패 입력 유지·UUID 응답 유실/미도달 복구·초안·OAuth 취소·SDK 세션 갱신 수용 조건을 보존했다.
- 신규 웹 14개는 하단 순서·작성 패널 최소화/재개/폐기, 저장 중 다른 탭 유지·동일 ID 완료, 320/1024 카드·가로 한 줄 필터, 공개 프로필 명시적 동의·아바타 실패, 실제 팔로우/해제·공개 완료만·타인 제외·본인 스탬프 재계산을 검증한다. 친구 한 명 지도에서도 기간/지역 필터를 공통 조회로 적용하고 해당 회귀를 추가했다.
- 발견한 기능 Red: 완료 안내가 지도 지역 버튼의 터치를 가렸다. 지도 안내는 터치를 가로채지 않고 짧게 표시하며 탐색/새 작업 때 이전 안내를 지운 뒤 해당 지역 선택 회귀가 통과했다. 코드 편집 중 자동 새로고침으로 DOM이 교체된 파일 선택 실패는 기능 Red로 세지 않고 소스 동결 후 최종 전체 50개를 통과했다.
- 원격 적용: additive migration `20261106163000_vnext_social.sql`을 로컬 검증·원격 `--dry-run` 검토 후 적용하고 `geocode-location`을 배포했다. 기존 기록·사진을 변경하지 않았고 공개 프로필 기본 false를 유지한다. 실행기 Auth/필수 테이블·공개 projection 연결 확인도 통과했다.
- Android 합성 사진 검증: 시스템 선택기로 기존 시험 사진 두 장을 선택해 2026-11-01~03 및 제주 EXIF 위치를 제안받고, 친구 탭→+ 재개 후 저장했다. 서버의 complete 한 건·사진 두 장·대표 하나·JPEG/2048px/5MiB 이하·EXIF 기간/좌표를 직접 확인했다. 시험 데이터는 해당 fixture만 삭제하며 사용자 계정·기존 데이터·기기 설정은 보존한다.
- 실제 APK에서 구버전 지도 커스텀 마커가 100px로 잘리는 Red를 확인했다. Fabric 지원 `react-native-maps` 1.26.20과 명시적 API key config plugin으로 교체했다. 최종 네이티브 렌더링 검증과 환경별 한계는 아래 최신 Android 결과에 기록한다.

### 최종 Android·입력 보호 결과

- Fabric 지원 지도 패키지로 교체한 APK를 prebuild·빌드·설치했다. 사진 비동기 로딩 후 마커 스냅샷을 다시 그려 빈 프레임을 방지하고, 합성 썸네일과 같은 색의 실제 화면 픽셀 **13,978개**를 확인했다. Google 지도·사진/작성자 마커와 세계 지도 이동을 확인했으며 대표 좌표가 바뀌지 않음을 서버에서 재확인했다.
- 실제 로그인된 Android 앱에서 `Jeju city hall` 검색 결과의 실주소를 조회하고 선택한 Google 장소 ID의 상세 위치를 받았다. 이 결과는 로컬 Google 대역 검증과 별개의 실제 Places 요청이다. 핀 역지오코딩의 실 API 재실행과 실제 동의/취소 전체 흐름은 기존 이력 및 별도 플랫폼 검증 범위를 따른다.
- OS 화면/글꼴 조합 **320dp·2.0 / 411dp·1.3 / 600dp·1.0**에서 다섯 하단 동작의 최소 터치 영역과 작성 패널의 헤더/하단 비중첩을 검사했다. 320dp·2.0에서 창 전체 높이 기준 제한이 헤더를 덮는 Red를 재현하고 콘텐츠 영역 기준 제한으로 바꾼 뒤 세 조합이 통과했다. 해상도·글꼴·키보드 설정은 원래 값으로 복원했다.
- 작성 A를 접고 서버 초안 B를 복구할 때 확인 없이 덮어쓰는 문제, 저장 중 입력 변경 유실, 사진 재선택의 수동 기간/장소 소실, 첫 검증 오류 포커스 부재, 상세의 비대표사진 URL 갱신 누락을 **6개 웹 Red → 6개 Green**으로 검증했다. 초안 교체 확인·저장 중 편집 잠금·수동 확정값 보존·필드 포커스/오류 상태·상세 URL 권한 재확인/동시 갱신 병합을 적용하고 전체 웹 50개가 통과했다.
- 대표사진/제목 수정·공개 전환·사진 삭제 후에는 같은 조회 상태를 갱신해 도감/지도 캐시를 즉시 반영한다. 수정 응답 대기 중 다른 탭으로 이동해도 상세로 되돌아가지 않으며, 대표사진 변경과 제목 수정의 실제 HTTP 회귀로 확인했다.
- 팔로우 화면의 실제 헬퍼로 `%_` 닉네임 검색과 서버에 먼저 생성된 동일 관계의 409/23505 복구를 검사했다. 테스트 전용 복제 로직만으로 통과 처리하지 않았다.
- 시험용 원격 기록 한 건·사진 네 파일·해당 정리 작업·미참조 시험 위치만 정리했다. 기존 사용자 계정/기록·원본 시험 사진 두 장은 유지했고 시험 데이터가 남지 않았음을 확인했다.
- 설정 실행기는 Android에서 공개 환경값을 사용한 prebuild를 먼저 수행해 앱 표시명·스플래시·현 지도 config plugin/API key를 기존 네이티브 디렉터리에도 동기화한다. 웹 export·TypeScript·설정 검사도 통과했다. APK는 개발용 테스트 서명이며 Play Store 제출 산출물로 판정하지 않는다.

자동 통과만으로 Android 전체 수용을 선언하지 않는다. Google 실제 Places Details/핀 보정·동의/취소의 전체 재실행, 글꼴/IME/감소 설정·실제 음성 스크린리더·저사양 성능·production key/서명/정리 스케줄은 검증한 플랫폼과 실행 증거를 따로 남긴다. 실기기는 사용자 지정으로 이번 범위에서 제외한다.

## 이전 프로토타입 수용 조건 검증 이력 — 2026-11-06

사용자가 실행 범위를 에뮬레이터로 지정한 이전 프로토타입의 판정이다. 재설계 이후 결과는 문서 상단의 최신 실행 절을 따르고 아래는 당시 증거로 보존한다. 자동 통과 개수와 TC 전체 하위 조건 수용률을 혼동하지 않는다.

| 실행 | 결과 | 검증 범위 |
|---|---|---|
| Vitest 전체 | **71 passed / 외부 OAuth 자동 1 skipped** | 기존 회귀 및 실제 Storage 장애 backoff/lease 복구, 실제 만료 토큰·refresh/revoke |
| Playwright 전체 | **32 passed** | 기존 회귀 및 대표사진 교체·타인 공개 조회, 키보드/접근성 트리, 응답 유실·미도달·세션 갱신 |
| 설정 실행기 | **3 passed** | 공개 환경값·서버 key 제외·자체 APK 실행 계약 |
| Google 실 API | **4 passed** | 실제 Places/Geocoding 정상, 실제 잘못된 키 오류 처리 |
| TypeScript / 자체 APK | 통과 | 수정한 복구 코드를 빌드·설치하고 Android에서 확인 |

로컬 자동 검사 **106개 통과**, 별도 실 API 검사 **4개 통과**다. 외부 API 검사는 `node scripts/check-google-live.mjs`로 명시 실행하며 실제 요청 네 번을 사용한다. 키나 외부 응답의 개인정보를 출력하지 않는다. 쿼터 오류는 기존 HTTP 429 장애 주입으로 검증하고 실제 사용 한도를 소진하지 않는다.

### 백엔드 → HTTP → 웹 추가 결과

- **TC-DB-005:** 특정 로컬 fixture 파일에만 실패하는 임시 DELETE trigger로 실제 Storage HTTP 삭제를 실패시켰다. 경로 보존, attempts 증가, 1·5·30·60분 지연, 재시도 시각 전 미처리, 유효 lease 중 재획득 차단, lease 만료 후 실제 파일·작업 삭제를 확인했다. fixture 시각만 조절했고 trigger/function은 finally에서 제거했다. 원격 DB/RLS는 변경하지 않았다.
- **TC-HTTP-001 / UI-001:** 로컬에서 정상 서명·유효 토큰 200을 대조군으로 확인한 뒤 같은 서명의 만료 토큰을 Auth가 403/expired로 거부함을 확인했다. 실제 refresh 후 정상 사용자 조회, refresh 폐기 후 세션 미생성·재로그인을 검증했다. 웹에서도 실제 SDK 저장 세션의 만료 시각을 앞당겨 refresh 성공/폐기 경로·로그인 화면과 재인증을 검사했다. Google 자체 계정의 만료 정책을 재현했다고 해석하지 않는다.
- **TC-HTTP-006 / UI-006:** 기록 생성·본문 파일·썸네일·사진 메타데이터·완료 RPC의 서버 성공 응답만 버리고 재시도했다. 파일·사진 중복 없이 동일 기록이 완료됐다. 생성 요청이 서버에 도달하지 않는 경우도 같은 UUID로 재시도했다.
- 발견한 **Red**: 기록 생성 성공 응답이 유실되면 재시도가 다른 UUID로 두 번째 기록을 생성했다. POST 전에 작성 중 UUID를 보존하고 재시도 시 같은 본인 UUID를 조회·재개하도록 수정한 뒤 **Green**과 전체 회귀를 확인했다. 수용 조건을 낮추지 않았다.
- **TC-UI-004/005/007:** 화면에서 두 번째 사진을 대표로 지정하고 다른 사진 삭제, 별도 비로그인 브라우저의 공개 상세/이미지 조회·편집 버튼 비노출·비공개 전환 후 목록 비노출, Enter 작성 진입·Tab 입력 이동·저장 오류 안내·접근성 트리의 레이블을 확인했다. 실제 스크린리더 음성 청취 검증과 구분한다.

### Android Emulator 추가 결과

- **TC-EXT-004:** 기존 앱 로그인을 지우지 않고 별도 PKCE 인증 요청에 `prompt=consent`를 지정했다. 실제 Google 계정 선택·동의 화면에서 `취소` 클릭 → 실제 Supabase callback → Android 앱의 취소 오류 안내 → 복귀 후 기존 로그인 유지까지 연속 자동 조작으로 확인했다. 딥링크를 직접 주입한 결과와 구분한다. CI에서 실제 계정 동의를 요구하는 자동 skip은 그대로 유지한다.

- 사진 접근 **거부** 후 안내·설정 이동과 선택 취소 후 입력 보존을 확인했다. **제한 허용** 상태에서 선택한 합성 사진의 날짜는 적용되고 마스킹된 GPS는 빈 값/수동 입력 대상으로 남았으며 제목 `Permission-retain`이 유지됐다. 시험 후 기존 전체 사진/촬영 위치 권한과 permission flag를 복원했다.
- 실제 비행기 모드/Wi-Fi 단절 상태에서 저장 요청이 네트워크 오류로 안내되고 제목·선택 사진 20장·기간이 보존됐다. 네트워크를 원래 상태로 복원한 뒤 같은 화면에서 재시도했다. 지도 영역이 스크롤 제스처를 소비한 자동화 관찰 오류는 기능 Red로 세지 않았다.
- 합성 사진 20장 업로드 중 첫 사진 등록 시 앱을 force-stop했다. 서버의 동일 UUID `draft`와 등록된 사진 한 장을 확인했다. 앱 재실행 → 여행도감 → 임시저장 복구 → 같은 초안 재개 → 미등록 사진 19장 재선택 → **같은 UUID로 20장 complete / 대표사진 정확히 하나**를 확인했다. 아직 서버에 등록하지 않은 선택 파일 목록을 프로세스 종료 후 자동 복원하는 기능으로 해석하지 않는다.
- 시험 기록은 앱 RPC로 삭제하고 해당 기록의 파일 41개(등록 파일 40개와 중단된 부분 파일 1개), 알려진 미참조 위치와 해당 fixture 정리 작업만 정리했다. 에뮬레이터의 추가 합성 원본 20개도 제거했다. 기존 재시험용 사진 두 장·사용자 Google 계정·사용자 기록은 유지했다.

전체 수용 전 별도 증거가 필요한 항목: 운영 정리 스케줄의 주기 실행, production 플랫폼 key/API 제한 정책·배포 서명, 실제 스크린리더 음성 청취. 실기기는 사용자 지정으로 이번 실행 범위에서 제외했다. 운영 스케줄이나 Cloud 설정을 테스트를 위해 임의로 변경하지 않는다.

## Android 자체 앱·압축본 저장 검증 — 2026-11-06 19:35 KST

- 사용자 결정: 새 업로드는 원본 대신 압축 사진만 저장한다. 기존 저장 데이터와 서버의 legacy JPEG/PNG·20 MiB 계약은 유지한다.
- `npm test`: **69 passed / 외부 OAuth 자동 검사 1 skipped**. Android callback·PKCE 교환·취소/Expo Go 차단, 압축 크기 재시도/실패·실제 출력 해상도·작은 이미지 비확대, 문서 ID 보존·제한 권한·EXIF 접근 실패·위치 보완, GPS 마스킹·남/서 좌표 중복 반전 방지를 포함한다. native helper의 mock 검사는 기기 검증과 구분한다.
- Playwright: **21 passed**. 기존 CRUD·RLS·초안 복구·전체 지도 흐름을 유지하고 TC-UI-008에서 선택 PNG와 저장 JPEG가 다름, 보관본 2048px·5MiB 이하, 썸네일 512px·512KiB 이하, EXIF 제거, DB 파일 크기/해상도 일치를 검증한다.
- 설정 실행기: **3 passed**. 기본 production JS, 자체 Android release variant, 공개 환경값 whitelist와 서버 key 차단. TypeScript 검사 통과. 자동 검사 합계 **93 passed**. 외부 OAuth 자동 skip과 아래 실제 기기 흐름의 실행 증거를 구분한다.
- 자체 APK build·설치 성공. 에뮬레이터의 Google 계정 화면 진입 → 앱 복귀·로그인 상태 → 앱 재실행 후 세션 유지를 확인했다. 테스트 기록 소유자의 Auth provider가 실제 `google`임을 서버에서 확인했다. 비밀값과 개인정보는 저장소에 추가하지 않았다.
- 검증한 임시 여행 기록은 앱의 삭제 확인/RPC로 삭제하고 해당 기록의 알려진 이미지 파일 네 개만 정리했다. 기존 사용자 기록과 Google 계정은 유지했다. 합성 선택 사진 두 장은 에뮬레이터에 남겨 재시험할 수 있게 했다.
- 사진·촬영 위치 접근 권한 허용 상태에서 에뮬레이터의 합성 JPEG 두 장만 선택했다. 기간 `2026-11-01~03`, 위치 `33.4996 / 126.5312`가 자동 입력되고 실제 원격 기록이 `complete / private`가 되었다. 본문은 각 **2048×1365 / 17,272 bytes**, 썸네일은 각 **512×341 / 1,816 bytes**였다. 다운로드 JPEG 디코딩·EXIF 제거·DB 해상도/크기·사진별 GPS를 검증했다. 선택 원본(2400×1600)은 업로드하지 않았다.
- 발견한 Red: Photo Picker GPS 마스킹을 `0,0`으로 오인했고, Android 이미지 로더의 축소 크기로 인해 본문이 2400px로 저장됐다. 각각 실패 테스트를 작성한 뒤 문서 선택기/원본 ID 조회·빈 GPS 방향값 처리, MediaStore 크기 우선/실제 압축 결과 재검사로 수정했다. 같은 합성 사진으로 Android Green을 확인했다.
- Metro가 네이티브 CMake 임시 파일 삭제를 감시하다 종료되던 환경 오류는 Red로 세지 않았다. CMake/Gradle 산출물을 감시에서 제외한 뒤 네이티브 빌드와 병행한 웹 전체 21개 검사를 통과했다.

Android 별도 수용 절차(실행 결과와 구분):

| 항목 | 조작 | 기대 결과 |
|---|---|---|
| TC-EXT-004 / UI-001 | 자체 APK → Google 로그인 → 계정 동의 | 실제 Google 화면과 앱 복귀·세션 유지. 취소 후 재시도 가능 |
| TC-UI-008 / FR-PHOTO-001 | 로그인 → 하단 + → 사진 선택 → 권한 동의 | 사진 선택·취소, 거부/제한 시 안내·설정 이동·기존 입력 유지 |
| TC-TRAVEL-006/007/012 | 에뮬레이터 합성 사진 MyTravelDex-1.jpg와 MyTravelDex-3.jpg 선택 | 촬영일 2026-11-01~03, 첫 사진 위치 33.4996/126.5312 제안. 수동 수정값 우선 |
| TC-PHOTO-002 / FR-PHOTO-002 | 위 사진 저장 후 Storage/DB 조회 | 압축 JPEG 두 종류만 저장, 선택 원본 미업로드, 촬영 메타데이터는 DB에 유지 |

실제 OAuth 동의 화면의 선택 취소·만료/갱신 전체 조합, 네이티브 권한 거부/제한 전체 조합, 실기기 및 Play Store 배포 서명은 별도 검증 대상이다. `access_denied` 딥링크 주입 시 오류 안내·복귀는 확인했으며 이를 실제 Google 동의 취소 검증으로 대신하지 않는다. 기존 운영 정리 스케줄·외부 API 전체 수용 보류 항목도 유지한다.

## 최신 Supabase 실제 연결 검증 — 2026-11-06 18:43 KST

- 사용자 CLI 로그인 변경 후 `.env` 대상 프로젝트 접근과 link를 확인했다. 기존 migration 8개를 검토하고 `db push --dry-run` 후 적용했다. DB reset·기존 데이터 삭제는 하지 않았다.
- Google Provider는 활성 상태였으나 Android Client ID가 등록되어 있었다. 기존 Web Client ID·Secret을 사용하도록 교정하고 `localhost:8083`, `127.0.0.1:8083`, `mytraveldex://auth/callback` 복귀 주소를 추가했다. 다른 인증 설정은 유지했다.
- 실제 Supabase OAuth authorize의 HTTP 302, Google Web Client ID 일치, Supabase callback 일치, Google `/v3/signin/identifier` 진입과 `redirect_uri_mismatch` 해소를 확인했다. 브라우저 연결 도구에 사용 가능한 세션이 없어 실제 Google 계정 로그인·동의·앱 복귀 완료는 확인하지 않았다. 기존 실제 OAuth skip은 유지한다.
- `node scripts/configured.mjs --check`: Google 활성·Auth 정상·앱 테이블 4개 HTTP 200, 종료 코드 0. 실제 프로젝트용 웹 서버는 8083, 로컬 회귀 서버는 8082로 분리했다.
- `photo-url`, `cleanup-storage`, `geocode-location`을 배포하고 서버용 Maps key만 Supabase Secret으로 등록했다. 원격 OPTIONS가 405/CORS 누락이던 문제를 공통 HTTP 응답과 OPTIONS 처리로 수정했다. 원격 preflight 204·CORS 및 미인증 요청의 400/403/401과 CORS를 검증했다. Local Kong의 preflight 200도 정상으로 구분한다.
- 실제 원격 프로젝트에 이메일 전송 없는 임시 Auth 사용자를 만들어 프로필 trigger → 사용자 JWT로 원본/썸네일 Storage 업로드 → 사진 등록 → 완료 RPC → signed 이미지 바이트 일치 → anon 비공개 기록 차단을 확인했다. 생성한 사용자·프로필·기록·위치·파일 경로만 정리했다. 이 검사는 Google 로그인 완료 증거가 아니다.
- 회귀: `npm test` **61 passed / 실제 OAuth 1 skipped**, Playwright **21 passed**, 설정 보안 검사 **2 passed**. 합계 84개 자동 검사 통과. 실제 프로젝트 smoke는 별도 실행 증거다. 운영 정리 스케줄·실기기·전체 외부 수용 검증은 기존 보류 상태다.

## 최신 전체 지도 검증 — 2026-11-06 18:05 KST

FR-MAP-002에 따라 홈/지도 탭은 전체 시·도 지도로, 추가 진입점은 하단 +로 변경했다. 기존 웹 검사의 추가 버튼 선택자를 새 진입점으로 변경했으며 저장·필터·권한·사진·복구 검증은 유지했다. 일반 목록·필터·초안 복구는 여행도감에서 검증한다.

- `npm test`: **60 passed / 실제 OAuth 1 skipped**. 기존 56개 및 시·도 경계·좌표·hole·island·방문 집계 4개.
- `npx playwright test`: **21 passed**. 기존 19개 및 홈 전체 지도/+ 진입점·실제 제주 기록의 지역 선택/상세 조회 2개.
- `node --test scripts/configured.test.mjs`: **2 passed**. 공개 환경값 whitelist·기존 로컬 환경 보존·서버 key 차단.
- TypeScript 검사·Expo Web export 성공, Android Emulator에서 시·도 전체 지도 표시 확인.

총 **83개 자동 검사 통과**다. Google 타일 요청이 차단된 상태에서도 홈 GeoJSON 지도는 표시된다. 작성·상세 Google 지도와 실제 Local Storage 업로드를 기존 검사로 유지한다.

초기 geoBoundaries/Natural Earth 원천에서 광주 시청 좌표가 전남으로 분류되는 Red를 확인했다. 기대 좌표를 바꾸지 않고 KOSTAT 2018 원천으로 교체·topology 정리·단순화하여 서울·광주·대구·부산·제주 좌표 검사를 통과시켰다. 경계는 2018년 기준으로 최신 법정 경계 검증 완료가 아니다.

`node scripts/configured.mjs --check`는 실제 `.env` 대상에 **Auth HTTP 200 / Google 비활성 / profiles·locations·travel_records·photos HTTP 404**를 확인하고 종료 코드 1을 반환했다. 이는 설정 미완료 진단이며 성공 또는 기능 Red로 처리하지 않는다. 실제 Google 동의·취소·복귀·원격 사진 저장은 아직 보류다. 사용자는 현재 `.env` 프로젝트 사용을 선택했고 해당 프로젝트의 Provider 및 CLI 접근을 확인 중이다. 다른 CLI 프로젝트로 환경을 바꾸거나 원격 DB를 초기화하지 않았다.

## 최신 UI 변경 검증 — 2026-11-06 17:37 KST

디자인 기준은 `DISAN.md`다. 기존 백엔드·HTTP 54개와 웹 15개가 새 여행가방 UI에서 계속 통과했다. 추가된 OAuth 교환 조정 단위 검사 2개와 UI 검사 4개를 포함해 **Vitest 56 passed / 1 skipped, Playwright 19 passed**다. TypeScript와 Expo Web export도 성공했다.

| 추가 검사 | 검증 동작 |
|---|---|
| OAuth 단위 2개 | 브라우저 복귀/callback의 동일 PKCE 코드 중복 교환 방지, 실패 시 세션 미저장·새 로그인 재시도. SDK 경계 mock이며 실제 Google 로그인 증거가 아님 |
| UI-JOURNAL-001 | 로그인 소개·공개 미리보기·미인증 추가 동작의 로그인 이동 |
| UI-JOURNAL-002 | 도감/지도/MY 탐색·웹 선택 상태·지도 실패 후 재연결·수동 입력 안내 |
| UI-JOURNAL-003 | 실제 Local Storage 업로드 후 대표 썸네일의 도감 표시·상세 이동 |
| UI-JOURNAL-004 | OAuth 취소 callback 안내·복귀·여행 미생성 |

새 UI 검사에서 웹 탭의 `aria-selected` 누락을 발견해 플랫폼 공통 접근성 상태와 웹 속성을 함께 제공했다. 화면 전환 시 이전 스크롤 위치가 남지 않도록 수정했다. 지도는 입력 중인 잘못된 좌표를 제외하고 기존 좌표 검증을 공유한다.

Android Emulator에서 백팩 로고·새 로그인과 크림색 Google 네이티브 지도 표시를 확인했다. 실제 연결용 루트 `.env`의 Supabase 호스트는 DNS `ENOTFOUND`이므로 실제 Google 동의·원격 Storage 연결은 완료 판정하지 않았다. 로컬 API·Storage는 실제 HTTP로 검증했으며 운영 DB·RLS·migration을 변경하지 않았다. 기존 실기기·운영 장애 복구·의존성 보안 수용 보류 항목도 유지한다.

## 1. 목적과 실행 원칙

개발 순서는 **백엔드 → 프론트엔드 HTTP 통신 → 프론트엔드 프로토타입**이다. 각 기능을 Red → Green → Refactor로 개발한다. 본문은 테스트 계약이며 실제 실행 범위·결과는 마지막 실행 이력에 별도로 기록한다.

- Red: 기대 행동을 검증하는 테스트를 먼저 작성하고 의도한 기능 부재 때문에 실패하는지 확인한다. 환경 설정 실패를 Red 증거로 삼지 않는다.
- Green: 해당 테스트를 통과시키는 최소 구현을 작성한다.
- Refactor: 동작을 유지하며 중복·소유권을 정리하고 해당 단계 및 앞 단계의 회귀 테스트를 재실행한다.
- 테스트 결과에는 TC ID·요구사항 ID·실행 환경·실패/통과 증거를 기록한다. 앞 단계의 필수 TC가 통과해야 다음 단계로 이동한다.
- 표의 조건/입력은 아래 공통 fixture를 사용한다. 성공은 데이터·상태·파일 결과까지, 차단은 데이터 불변·민감정보 비노출까지 확인한다.

## 2. 공통 환경·fixture

| 항목 | 기준 |
|---|---|
| 백엔드 | Supabase Local Auth·PostgreSQL·PostgREST·Storage, Vitest |
| HTTP 통신 | 화면 없는 프론트엔드 요청 코드 + 실제 Local HTTP, Vitest |
| 프로토타입 | Expo Web + Playwright + 실제 Local HTTP |
| 사용자 | user_a(소유자), user_b(타인), anon(세션 없음) |
| 기록 | A의 draft/private, draft/public, complete/private, complete/public |
| 사진 | 최소 1장·2장·최대 20장; 날짜/GPS 있음·일부/전체 없음·오프셋 없음·손상·미지원 MIME |
| 파일 | 원본 JPEG/PNG, 썸네일 JPEG, 존재/누락·소유 경로 불일치 |
| 외부 경계 | Google OAuth·Maps만 mock 또는 별도 Test 프로젝트; 자체 백엔드 HTTP는 mock만으로 통과 불가 |

테스트 세션 준비는 로컬 테스트 전용 인증 도구로 수행하고 service role은 fixture 준비·정리에만 사용한다. 검증 요청은 반드시 user_a·user_b·anon 권한으로 보낸다. 매 테스트 데이터를 격리하고 공유 환경·운영 DB를 초기화하지 않는다.

제한값 테스트는 최대값과 초과 1단위(파일은 1 byte, 사진은 1장, 문자열은 1자)를 쌍으로 사용한다. 이미지 40메가픽셀 경계·썸네일 512px/513px도 포함한다. 날짜는 동일일·기간 양 끝·자정과 오프셋을 포함한다.

## 3. 1단계: 백엔드

Red에서는 아래 DB·RLS·RPC·Storage 계약을 먼저 실패시킨다. Green에서는 migration·정책·필수 함수만 구현한다. Refactor 후 권한 우회·동시성·복구 테스트까지 통과해야 HTTP 단계로 이동한다.

### 인증·프로필

| TC ID | 요구사항 | 조건/입력 | 기대 결과 |
|---|---|---|---|
| TC-AUTH-001 | FR-AUTH-001, FR-AUTH-002 | 테스트 세션 사용자 및 최초/반복 로그인 | profiles.id 일치, 프로필 중복 없음; 실제 Google 동의는 EXT에서 검증 |
| TC-AUTH-002 | NFR-SECURITY-001 | anon 쓰기·완료 호출 | 차단, 데이터 불변; 공개 읽기까지 차단한다고 해석하지 않음 |
| TC-AUTH-003 | FR-TRAVEL-002 | A 요청에 B owner_id·프로필 ID | 생성·소유권 변경·위조 차단 |
| TC-AUTH-004 | FR-AUTH-002 | B·anon이 A 프로필 조회/수정 | 본인 프로필 외 접근 차단 |

### 사진·Storage

| TC ID | 요구사항 | 조건/입력 | 기대 결과 |
|---|---|---|---|
| TC-PHOTO-001 | FR-PHOTO-001, FR-PHOTO-002 | A의 draft에 사진 UUID·원본·썸네일 연결 | 올바른 파일·DB 연결, 동일 UUID 재시도 시 중복 없음 |
| TC-PHOTO-002 | FR-PHOTO-002 | 사전 생성된 원본·썸네일 fixture 업로드 | 파일 보존·경로·크기·MIME 저장; 실제 이미지 생성 품질은 UI-008에서 검증 |
| TC-PHOTO-003 | FR-PHOTO-003 | EXIF 날짜·좌표 메타데이터 | captured_date·captured_at·좌표 저장, 좌표 범위 검증 |
| TC-PHOTO-004 | FR-PHOTO-004 | EXIF 전체 누락·수동 기간/위치 | nullable 사진 메타데이터 허용, 최종 기록값 보존 |
| TC-PHOTO-005 | NFR-SECURITY-001 | B·anon의 원본/비공개 썸네일·위조 경로 접근 | 차단, 소유자 원본과 공개 완료 썸네일만 허용 |
| TC-PHOTO-006 | FR-PHOTO-002 | MIME 위반·20 MiB 초과·썸네일 512 KiB 초과 | Storage 경계에서 거부; 실제 손상·해상도 디코딩은 클라이언트 테스트로 분리 |
| TC-PHOTO-007 | FR-TRAVEL-008 | 파일 누락·다른 소유 파일·경로 위조·타인 기록 연결 | 메타데이터 등록 또는 완료 거부, draft 유지 |
| TC-PHOTO-008 | FR-PHOTO-001 | 등록 객체 직접 DELETE·UPDATE·upsert | 소유자도 우회 삭제/덮어쓰기 불가 |
| TC-PHOTO-009 | FR-PHOTO-001, NFR-OPERATIONS-001 | 원본만 성공·메타데이터 저장 실패·재시도 | complete 미노출, 재시도 중복 없음, 유예 후 고아 파일 정리 |

### 기록·기간·대표사진

| TC ID | 요구사항 | 조건/입력 | 기대 결과 |
|---|---|---|---|
| TC-TRAVEL-001 | FR-TRAVEL-001, FR-TRAVEL-005 | 기간·위치 확정 → draft 생성 → 업로드 → 사진 저장 → 완료 RPC | 기본 private, 제목·내용 null 허용, 최종 complete |
| TC-TRAVEL-002 | FR-TRAVEL-008 | 사진 없는 draft 완료 | VALIDATION_ERROR, 공개 목록/상세 비노출 |
| TC-TRAVEL-002A | FR-TRAVEL-008 | 성공·실패·반복 완료·B 호출·직접 status PATCH | 성공만 원자 전환, 실패 draft 유지, 재호출 동일 결과, 권한 우회 차단 |
| TC-TRAVEL-003 | FR-TRAVEL-006 | captured_date 01-10·01-15·01-12 | 기간 제안 01-10~01-15; 수동 확정값 우선 |
| TC-TRAVEL-004 | FR-TRAVEL-006 | 일부 날짜 null·유효 날짜 하나 | null 제외, 단일 날짜면 시작=종료 |
| TC-TRAVEL-005 | FR-PHOTO-004 | 날짜 전체 null | 수동 기간 필수, 입력 최종값 저장 |
| TC-TRAVEL-006 | FR-TRAVEL-001 | 역전 기간·제목 100/101자·내용 5000/5001자 | 경계 이내 허용·초과 거부 |
| TC-TRAVEL-007 | FR-TRAVEL-007 | 표시 첫 사진 A·두 번째 B, 업로드 완료 순서 역전 | 최초 대표 위치 A, 수동 보정 우선 |
| TC-TRAVEL-008 | FR-TRAVEL-007 | 표시 첫 사진 GPS 없음·두 번째만 GPS | 두 번째 사진의 유효 GPS 제안, 모든 GPS 누락 시 수동 위치 없으면 완료 차단 |
| TC-TRAVEL-009 | FR-PHOTO-005 | 대표 미지정·교체·대표사진 삭제 | 완료 시 정확히 하나, 기본 첫 사진, 삭제 시 남은 첫 사진 |
| TC-TRAVEL-010 | FR-PHOTO-001 | 마지막 사진 삭제·사진 20/21장 | 마지막 삭제 거부, 최대 20장 강제 |
| TC-TRAVEL-011 | FR-TRAVEL-008 | 동시 완료/사진 삭제·동시 대표 교체·동시 사진 추가 | 동일 부모 잠금, complete 사진≥1·대표=1·사진≤20 유지 |
| TC-TRAVEL-012 | FR-TRAVEL-006 | 자정/오프셋 경계·오프셋 없음·저장 후 사진 변경 | 현지 captured_date 유지, 불명 시 captured_at null, 최종 기간·위치 자동 덮어쓰기 없음 |

날짜 집계의 순수 계산은 같은 입력 fixture로 검증하고 실제 저장·서버 제약과 구분한다. EXIF 원본 파싱 자체를 DB가 수행한다고 가정하지 않는다.

### 관계·삭제·필터

| TC ID | 요구사항 | 조건/입력 | 기대 결과 |
|---|---|---|---|
| TC-DB-001 | FR-TRAVEL-001 | 없는 owner/location/record FK·잘못된 좌표 | 제약 위반, 데이터 불변 |
| TC-DB-002 | FR-TRAVEL-002 | 삭제 RPC·정리 등록 실패·Storage 삭제 실패 | 경로/작업 등록과 DB 삭제 원자성; 실패 파일 재시도; 직접 DELETE 우회 차단 |
| TC-DB-003 | FR-LOCATION-001 | 공유 위치·새 위치 보정·타인 비공개 위치 ID 연결 | 공유 위치 불변, 다른 기록 영향 없음, 비공개 위치 추측 연결 차단 |
| TC-DB-004 | FR-LOCATION-003 | 날짜 양 끝·겹침·국가/지역/도시·null 지역 | 정확한 부모 기록 필터; 결과 정확성을 인덱스 성능 검증과 혼동하지 않음 |
| TC-DB-005 | NFR-OPERATIONS-001 | 정리 중복 실행·파일 없음·실패·24시간 초안/고아 파일 | 중복 안전, 파일 없음 성공, 재시도 추적, 활성 업로드 제외 |
| TC-DB-006 | FR-LOCATION-001 | 연결 전 본인 위치·비공개 타인 위치 직접 조회 | 본인 생성 위치 허용, 타인 비공개 위치 차단 |

### RLS·공개 권한

| TC ID | 요구사항 | 조건/입력 | 기대 결과 |
|---|---|---|---|
| TC-RLS-001 | FR-TRAVEL-002, FR-TRAVEL-003 | A의 일반/복구 조회 및 수정·삭제 함수 | 일반 complete, 복구 draft, 본인만 변경 |
| TC-RLS-002 | FR-TRAVEL-008 | B·anon의 private와 public draft | 목록·상세·사진·위치 우회 노출 차단 |
| TC-RLS-003 | FR-TRAVEL-004 | B·anon의 complete public | 공개 기록·대표 좌표·썸네일만 허용, 원본 경로·EXIF 좌표 없음 |
| TC-RLS-004 | FR-TRAVEL-002 | B의 타인 기록·사진·Storage 변경 | 차단, 소유권·연결 기록 불변 |
| TC-RLS-005 | NFR-SECURITY-001 | 임의 select·기본 photos·관계 조회·공개 view 필터 변경 | 접근 불가능한 데이터 비노출; 타인 공개 기록은 정상 허용 |
| TC-RLS-006 | FR-TRAVEL-005 | public→private·기존 URL·300초 초과 요청·직접 sign 우회 | 신규 공개 발급 차단, 서버 최대 TTL 강제, 기존 URL/캐시 회수 한계 명시 |

### 외부 경계·설정

| TC ID | 요구사항 | 조건/입력 | 기대 결과 |
|---|---|---|---|
| TC-EXT-001 | FR-MAP-001 | 장소 검색 정상/실패 | 장소명·좌표 연결 또는 재시도 안내 |
| TC-EXT-002 | FR-LOCATION-003 | Geocoding 정상/실패 | 지역 보완 또는 null 저장·수동 좌표 허용 |
| TC-EXT-003 | NFR-OPERATIONS-001 | key 오류·쿼터 오류 | EXTERNAL_SERVICE_ERROR, 비밀값 비노출 |
| TC-EXT-004 | FR-AUTH-001, FR-SETUP-003 | 실제 Google 동의·취소·복귀 | Provider callback과 앱 복귀 URL 분리, 취소 시 기록 생성 없음 |
| TC-EXT-005 | FR-SETUP-001, FR-SETUP-002, NFR-SECURITY-001 | 로컬 migration 재현·환경 분리·공개 번들 점검 | 운영 키 혼용 없음, 재현 가능, 서버 secret 비노출 |

## 4. 2단계: 프론트엔드 HTTP 통신

화면을 만들기 전에 프론트엔드가 사용할 실제 요청 코드로 검증한다. Red는 잘못된 요청/응답 처리의 실패, Green은 실제 Local HTTP 연결, Refactor는 요청·오류 처리 중복 정리 후 백엔드 회귀 통과다.

| TC ID | 요구사항 | 조건/입력 | 기대 결과 |
|---|---|---|---|
| TC-HTTP-001 | FR-AUTH-001, FR-AUTH-002 | 유효·만료 세션·anon | 세션 헤더·사용자 식별·재인증 처리, secret 비노출 |
| TC-HTTP-002 | FR-TRAVEL-001 | 위치 생성→draft→원본/썸네일→사진→완료 | 실제 HTTP 전체 흐름, 배열/객체 응답 형식 일치 |
| TC-HTTP-003 | FR-TRAVEL-003, FR-TRAVEL-004, FR-LOCATION-003 | 본인·공개·지역/날짜 조회 | 필터 인코딩·inner 관계·view 임베딩·정렬·빈 결과 정확 |
| TC-HTTP-004 | FR-TRAVEL-002, FR-PHOTO-005 | 수정·대표 교체·삭제 RPC | 일반 CRUD와 RPC 구분, 성공 결과/정리 대기 처리 |
| TC-HTTP-005 | NFR-OPERATIONS-001 | 401·403·제약 오류·상세 0행·목록 0행·PATCH 0행 | API_SPEC의 내부 오류 매핑, 목록 빈 배열은 정상, 변경 0행 성공 오인 금지 |
| TC-HTTP-006 | NFR-OPERATIONS-001 | 응답 유실·연결 중단·동일 UUID 재시도 | 파일·사진 중복 없음, 완료 재호출 안전, 본인 삭제 재시도 NOT_FOUND만 완료 취급 |
| TC-HTTP-007 | FR-TRAVEL-005, NFR-SECURITY-001 | photo-url 요청·과도 TTL·비공개 전환 | 서버 재검증, 원본 소유자 전용, 신규 타인 발급 차단 |
| TC-HTTP-008 | FR-PHOTO-004, FR-TRAVEL-006 | 날짜/GPS 없음·오프셋 없음·수동 수정 | 클라이언트 집계와 서버 최종 저장 일치 |

통과 기준: 자체 백엔드 호출을 mock으로 대체하지 않고 위 요청을 실행한 증거, 모든 1단계 회귀 통과. 외부 OAuth·Maps mock 사용 여부는 결과에 명시한다.

## 5. 3단계: 프론트엔드 프로토타입

Red는 Playwright로 사용자의 실패/성공 행동을 먼저 작성한다. Green은 최소 Expo Web 화면을 2단계 요청 코드에 연결한다. Refactor 후 UI와 이전 단계 테스트가 모두 통과해야 웹 프로토타입 완료다.

| TC ID | 요구사항 | 조건/입력 | 기대 결과 |
|---|---|---|---|
| TC-UI-001 | FR-AUTH-001, FR-AUTH-002 | 로그인 성공·취소·만료 | 올바른 이동·재시도·세션 상태 표시 |
| TC-UI-002 | FR-TRAVEL-001, FR-PHOTO-004 | EXIF 있음/없음 사진 선택→수동 보정→저장 | 완료 상세·지도 표시, 필수 입력 누락 안내 |
| TC-UI-003 | FR-TRAVEL-003, FR-LOCATION-003 | 목록·상세·기간/지역 필터·빈 결과 | complete만 일반 표시, 초안 복구 화면 분리 |
| TC-UI-004 | FR-TRAVEL-002, FR-PHOTO-005 | 대표사진 교체·삭제·마지막 사진 삭제 | 선택 갱신, 마지막 삭제 차단·기록 삭제 안내 |
| TC-UI-005 | FR-TRAVEL-004, FR-TRAVEL-005 | 공개 전환·비로그인 조회·비공개 복귀 | 공개 범위 안내·대표 좌표 표시, 신규 접근 차단 |
| TC-UI-006 | NFR-OPERATIONS-001 | 업로드/Maps/네트워크 실패 | 입력 유지·재시도·중복 제출 방지·수동 좌표 입력 |
| TC-UI-007 | FR-TRAVEL-001 | 키보드·포커스·스크린리더 레이블·좁은 화면 | 필수 입력·오류·작업 버튼 사용 가능 |
| TC-UI-008 | FR-PHOTO-002, FR-PHOTO-003 | 실제 디코딩·EXIF·손상/미지원·40MP 경계 fixture | 원본 미업로드, 보관본 ≤2048px·5MiB·EXIF 제거, 썸네일 ≤512px·512KiB·EXIF 제거, 작은 이미지 확대 없음, 실패 안내 |

추가 Android 수용 기준: Emulator와 실제 기기의 갤러리 권한·EXIF·GPS·OAuth deep link·네이티브 지도·앱 재실행 세션·네트워크 복구를 검증한다. 웹 fixture로 이 항목을 완료 처리하지 않는다. 카메라 기능을 추가할 경우 별도 요구사항과 기기 테스트를 먼저 작성한다.

## 6. 요구사항 추적과 최종 게이트

표의 요구사항 열을 기준으로 기능 FR을 추적한다. 운영·문서 요구사항은 자동 테스트로 위장하지 않고 아래 검토 증거를 남긴다.

| 요구사항 | 검증 증거 |
|---|---|
| FR-SETUP-001~002 | TC-EXT-005, 로컬 migration 재현·대상 프로젝트/dry-run 검토 |
| FR-SETUP-003, FR-SETUP-004, NFR-SECURITY-002 | TC-EXT-004, 플랫폼 key/API 제한·callback 설정 점검 |
| FR-SETUP-005, NFR-OPERATIONS-002 | 사용량 알림·한도·백업 및 복원 절차 점검; 배포 전 공식 조건 재확인 |
| NFR-DOCS-001, NFR-DOCS-002 | 요구사항·PRD·TRD·API·TC 필드/권한/환경변수 일치, git diff --check |
| FR-LOCATION-002 | TC-UI-002·006, 수동 대표 위치 보정과 재조회 |
| NFR-SECURITY-001 | TC-AUTH-002~003·PHOTO-005·RLS-005~006·EXT-005·HTTP-007 |

실행 순서: 로컬 Supabase 준비 → 1단계 Red/Green/Refactor → 2단계 Red/Green/Refactor → 3단계 Red/Green/Refactor → Android 별도 검증. 도구 설치 전에는 npx 명령이 동작한다고 가정하지 않는다. 로컬 DB reset은 테스트 데이터 삭제를 전제로 로컬 대상 확인 후에만 수행한다.

현재 백엔드·프론트엔드 HTTP·웹 프로토타입 자동 검사와 Android 자체 APK의 핵심 흐름이 구현되어 있다. TC ID 59개의 코드 연결과 각 하위 조건의 실제 수용 완료를 구분한다. 최신 통과·보류 판정은 이 문서 최상단 실행 결과를 따른다. 손상 이미지·해상도 검증은 서버 콘텐츠 검증 보장이 아니며, 외부 서비스·실기기·운영 수용에는 별도 증거가 필요하다.

## 7. 실행 이력 — 2026-11-06 15:41 KST

실행 명령: `npm run backend:start` → `npm run test:auth`. Node.js 24.14.1·Supabase CLI 2.122.1·Vitest 4.1.12·Vite 7.3.7, 프로젝트 로컬 DB/Auth/PostgREST/Storage를 사용했다. `.env`의 원격 값은 테스트에서 읽지 않는다. DB reset·도메인 migration·Green 구현은 수행하지 않았다.

| TC | 러너 결과 | 실제 도달 지점 | 원인·다음 해결 방법 |
|---|---|---|---|
| TC-AUTH-001 | FAIL | 본인 profiles 조회 | HTTP 200 기대, 404/PGRST205 수신. profiles migration·Auth 사용자 생성 연결 트리거·본인 조회 권한 필요 |
| TC-AUTH-002 | FAIL | 기존 소유자 프로필 확인에서 중단 | 동일 테이블 부재. 프로필 구현 후 anon 쓰기/완료 차단·데이터 불변 검증 재실행; 연결된 테이블·RPC 계약도 필요 |
| TC-AUTH-003 | FAIL | 본인 프로필 확인에서 중단 | 동일 테이블 부재. 프로필 구현 후 위치/기록 fixture와 소유권 위조·ID 변경 차단 검증 재실행 |
| TC-AUTH-004 | FAIL | 본인 프로필 확인에서 중단 | 동일 테이블 부재. 프로필 구현 후 타인·anon 조회/수정 차단 및 원본 데이터 불변 검증 재실행 |

러너 합계는 4 failed·0 passed, 종료 코드 1이다. 확인된 기능 Red는 TC-AUTH-001의 프로필 연결 부재이며 TC-AUTH-002~004의 권한 검증 본문은 선행 프로필 조건 때문에 아직 검증되지 않았다. 네 개의 독립적인 보안 결함이 발견됐다는 의미가 아니다. 나머지 55개 TC는 미작성·미실행이다.

환경 확인: 로컬 서비스 기동·Auth health·관리자 fixture 사용자 2명 생성·비밀번호 세션 발급이 성공했다. 실행 후 DB에서 `to_regclass('public.profiles') IS NULL = true`, 해당 테스트 사용자 잔여 수 0을 확인했다. 실제 Google OAuth는 실행하지 않았다.

환경 문제는 기능 Red에서 제외했다. 초기 CLI 3.0.0은 Linux 바이너리 패키지 누락, Vitest 5.1.0/Vite 8 조합은 테스트 수집 전 `Bus error`로 실행되지 않았다. 실행 가능한 CLI 2.122.1·Vitest 4.1.12·Vite 7.3.7로 고정했고 `npm audit`는 취약점 0건이다. 서버 준비 전 시도는 suite setup 오류·4 skipped였으며 기능 실패로 집계하지 않는다.

다음 순서: profiles·Auth 연결·RLS 최소 구현(Green) → 같은 인증 묶음 재실행 → 도달하지 못한 권한 계약 해결 → 인증 묶음 통과 유지 리팩터링 → 사진·Storage 묶음 Red. 이번 요청은 인증 묶음 Red까지만 수행했다.

## 8. 실행 이력 — 2026-11-06 15:45 KST

로컬 Supabase 기동 후 `npx supabase migration up --local --workdir backend`로 초기 migration을 적용하고 `npm run test:auth`를 실행했다. DB reset이나 원격 배포는 수행하지 않았다.

| TC | 결과 | 확인 내용 |
|---|---|---|
| TC-AUTH-001 | PASS | 두 Auth 사용자와 프로필 1:1 연결, 반복 로그인 후 유지 |
| TC-AUTH-002 | PASS | 비로그인 쓰기·완료 호출 차단과 프로필 불변 |
| TC-AUTH-003 | PASS | 타인 owner_id 위조, 기록 owner_id·프로필 id 변경 차단 |
| TC-AUTH-004 | PASS | 타인·비로그인 프로필 조회·수정 차단 |

추가 회귀 테스트 두 개에서 소유자의 허용 필드 수정, 사진 없는 기록 완료 및 직접 상태 변경 차단도 통과했다. 합계 6 passed·0 failed. 테스트 사용자·위치·기록은 해당 테스트가 생성한 UUID만 정리한다.

초기 migration은 사진 쓰기를 거부하는 안전한 미완성 상태다. Storage 객체 메타데이터 검증·업로드·공개 사진 view·삭제 및 정리 기능·공유 위치 접근은 미구현이며, 나머지 55개 명세 TC와 실제 Google OAuth는 미실행이다. 사진·Storage Red를 작성하고 해당 계약을 완성하기 전에는 운영 배포하지 않는다.

## 9. 실행 이력 — 2026-11-06 15:50 KST

로컬 Supabase에서 `npx vitest run backend/tests/photo.test.ts`를 실행했다. Vitest 결과는 **9 failed, 1 todo**이며 종료 코드는 1이다. 정상 소유자의 원본 업로드는 HTTP 200을 기대했으나 HTTP 400을 받았다. DB에서 `travel-photos` 버킷이 없는 것을 확인했다.

| TC | 현재 도달 지점 | 이후 확인할 내용 |
|---|---|---|
| TC-PHOTO-001 | 첫 원본 업로드 실패 | 다중 사진·경로 연결·중복 재시도 |
| TC-PHOTO-002 | 첫 원본 업로드 실패 | 원본·썸네일 바이트와 DB 메타데이터 |
| TC-PHOTO-003~004 | 첫 원본 업로드 실패 | EXIF 값 저장·누락 및 수동 기록값 |
| TC-PHOTO-005 | 첫 원본 업로드 실패 | 소유자 signed URL과 타인·비로그인 접근 차단 |
| TC-PHOTO-006 | 첫 정상 원본 업로드 실패 | MIME·20 MiB·512 KiB 경계 제한 |
| TC-PHOTO-007 | 정상 사진 업로드 실패 | 파일 누락·소유권·타인 기록 위조 차단 |
| TC-PHOTO-008 | 첫 원본 업로드 실패 | 등록 파일 직접 삭제·덮어쓰기 차단 |
| TC-PHOTO-009 | 첫 원본 업로드 실패 | 부분 업로드·중복 재시도·초안 유지 |

이는 한 가지 선행 기능 부재로 인한 공통 Red다. 파일 권한·EXIF·제한값·정리 정책 검증은 선행 업로드가 통과한 후에야 도달하므로 현재 성공 또는 실패로 판정하지 않는다. `TC-PHOTO-009`의 24시간 후 고아 파일 정리는 별도 `todo`로 남겼다. 정리 실행 인터페이스와 안전한 시간 제어가 없어 이 시나리오는 아직 테스트 구현·실행하지 않았다.

다음 Green에서는 private `travel-photos` 버킷과 소유자 업로드 정책을 먼저 구현하고 재실행한다. 이후 소유권·객체/메타데이터 검증·파일 제한·URL 발급과 부분 실패 복구를 각 실패 결과에 맞춰 구현한다. Edge Function 로컬 실행 설정과 24시간 경과 검증 방식도 정리 기능 구현 시 확정한다. Storage 객체 메타데이터 검증·정리 기능을 건너뛰고 운영 배포하지 않는다.

회귀 검증: `npm run test:auth` **6 passed**. 테스트용 사용자 잔여 수 0을 확인했으며 DB reset·원격 접속·제품 Green 구현은 수행하지 않았다.

## 10. 실행 이력 — 2026-11-06 16:06 KST

로컬 migration 적용과 Edge Function 실행 후 `npm test`: **16 passed, 0 failed, 0 todo**. 인증 4개+추가 회귀 2개, 사진 9개+24시간 고아 파일 정리 1개가 모두 통과했다. TC-PHOTO-001~009는 현재 구현된 테스트 범위에서 Green이다.

버킷·RLS·사진 객체/소유권/메타데이터 검증, 원본·썸네일 바이트 보존, 중복, EXIF·null·수동값, PNG/JPEG·크기 경계, 비공개 URL, 위조·직접 삭제/덮어쓰기 거부, 부분 실패와 재시도를 실제 로컬 HTTP로 확인했다. 고아 정리는 이 실행에서 생성한 fixture의 DB 생성 시각만 과거로 조정해 실제 Edge 함수를 호출했다. 활성 기록 파일 보존·일반 사용자 호출 거부·재호출도 검증했다. 운영 함수에 시간 우회 인자는 없다.

전체 명세 59개 중 인증 4개와 사진 9개가 통과했으며 나머지 46개는 아직 미작성·미실행이다. 16 passed는 모든 명세와 운영 검증 완료를 의미하지 않는다. 정리 재시도 장애 주입·공개 전환·실제 OAuth·프론트엔드·Android 및 운영 스케줄러 검증은 남아 있다. 후속 테스트에서 해당 계약을 계속 검증한다.

## 11. 실행 이력 — 2026-11-06 16:32 KST

이 절이 현재 상태다. 위 이력은 각 시점의 기록으로 보존한다. 명세 59개 TC ID에 실행 코드가 연결되었지만, ID가 존재하거나 테스트 하나가 통과했다고 해당 행의 모든 하위 조건을 완료 처리하지 않는다.

| 범위 | 실행 파일 | 확인한 동작 |
|---|---|---|
| AUTH 4개 + 회귀 2개 | `backend/tests/auth.test.ts` | 프로필 생성·자기 권한·위조 거부 |
| PHOTO 9개 + 고아 정리 1개 | `backend/tests/photo.test.ts` | 실제 Storage 업로드·파일 검증·소유권·재시도·24시간 정리 |
| TRAVEL 13개 | 위 파일 | 완료·날짜·대표 위치·대표사진·20/21장 서버 제한·동시 대표 변경/삭제 |
| DB 6개, RLS 6개 | 위 파일 | FK·삭제 큐·공개 위치·필터·비공개 차단·공개 사진 필드·URL 발급 |
| HTTP 8개 | 위 파일 + `frontend/src/api.ts` | 실제 프론트엔드 요청 코드 → Local Auth/PostgREST/Storage/RPC/Edge |
| EXT 5개 | `backend/tests/external.test.ts` | Google 응답 파싱/오류는 mock, 로컬 Provider 설정·RLS 확인; 실제 동의는 skip |
| UI 8개 + 회귀 7개 | `frontend/e2e/travel.spec.ts` | 390px 화면 로그인·사진 저장·필터·삭제·공개 전환·연결 실패·레이블·새로고침 후 초안 복구·실제 이미지와 크기 경계 |

검증 명령: `npm test`는 **54 passed, 1 skipped**, `npx playwright test`는 **15 passed**. 합계 **69개 자동 검사 통과, 실제 Google OAuth 수용 검사 1개 보류**다. 자체 백엔드는 실제 로컬 HTTP이며 Google 외부 경계만 mock/차단했다. Playwright의 연결 실패 검사는 실제 자체 요청을 중단하는 장애 주입이다. `frontend/`의 TypeScript 검사와 Expo Web export도 성공했다. 생성된 웹 번들에 로컬 service role이 없고 프론트 소스에 서버 secret 환경변수 참조가 없음을 확인했다.

Android Studio의 `emulator-5554`에 Expo SDK 54용 Expo Go를 설치하고 Metro 8081과 Local API 54321을 연결했다. 실제 홈·Google 네이티브 지도 렌더링을 화면으로 확인했다. 별도 release APK/AAB 빌드·배포는 하지 않았다.

### 남은 수용 증거와 제한

- **TC-EXT-004 / UI-001:** 실제 Google 동의·취소·만료·Android 복귀는 아직 미검증이다. 로컬 Provider는 비활성 상태이며 테스트 계정 로그인만 자동 검증했다. mock이나 설정 확인을 실제 로그인 성공으로 간주하지 않는다.
- **TC-UI-008:** 2×2 JPEG, 512/513px PNG, 8000×5000(40MP) 허용·8001×5000 거부, 손상·미지원 파일 거부, 원본 바이트 보존·썸네일 디코딩/크기/EXIF 제거를 검증했다. EXIF helper는 현지 날짜·양/음 오프셋·남/서 좌표를 검증했다. Android 실제 촬영 파일의 EXIF·권한 거부와 실기기 검증은 남아 있다.
- **TC-DB-002/005:** 정상 삭제 큐·반복 정리·고아/활성 파일 구분을 검증했다. fixture 경로에만 실패하는 constraint를 rollback되는 트랜잭션 안에서 설치해 실제 큐 INSERT 실패와 기록/사진 보존을 확인했다. 실제 Storage 장애 후 backoff/lease 회복의 장애 주입 증거는 남아 있다.
- **TC-TRAVEL-011:** 동시 대표 변경·마지막 사진 동시 삭제·동시 20/21번째 추가·완료와 마지막 삭제 경쟁을 검증했다. 운영 부하 테스트와 모든 스케줄의 포괄적 증명은 수행하지 않았다.
- **TC-UI-003/HTTP-006:** 화면 입력 유지 및 새로고침 후 임시저장 목록에서 같은 UUID로 재개·완료를 검증했다. 추가 사진은 기존 개수 이후 display_order를 사용한다. 응답 유실의 모든 단계별 조합과 Android 프로세스 종료 복구는 추가 검증 대상이다.
- **TC-EXT-001~003/005:** Places·Geocoding 실 API·키 제한·쿼터·운영 번들/도메인/OAuth 정책은 별도 설정 검증이 필요하다. Emulator 지도 표시는 Expo Go 환경의 증거이며 자체 Android release key 설정의 증거가 아니다.
- 운영 정리 스케줄과 Secret 등록은 미설정이다. SDK 54 호환 범위에서 audit fix를 적용했지만 frontend 의존성 audit 항목이 남아 있어 release 전 SDK 업그레이드 검토가 필요하다.

이 항목들이 남아 있으므로 **전체 명세 수용 완료·운영 배포 가능으로 판정하지 않는다**. 테스트를 통과시키려고 수용 기준을 삭제하거나 낮추지 않았다.


## TC-FIGMA-OCEAN-001 계획 (2026-11-09)

FR-FIGMA-010: 실제바다PNG4개 원본hash·기본66/60/70/68슬롯·공통source, min경계거리/외접원 안전판정·기존anchor불변·줌9/보정모드부재·터치/a11y제외를 단위/실제WebGL/Android로 확인한다. 해안/선택/사진군집/출처비가림·실제좌표/카메라보존 회귀를 유지하며 실제본 범위만 기록한다.


### 17B 실행 (2026-11-09 02:36 KST)

- Figma2:46의 바다4개context/slot66/60/70/68을 재사용해 curl로 원본을다운로드(t102), canonical SHA/bytes 일치. runtime manifest는 총11개이며 기본7개원본은불변. 실제PNG없는 WebGL Red(t101)→전체지도10 Green(t104), 이동중/pitch 보강후동일전체10 재통과(t108). types(t105/t109) 통과.
- 단위19(t106: 자산1+바다5+native marker mock4+province9) 통과. 최초단위16pass/2fail(t103)는 바뀐SVG/보정모드기대와 충돌한 이전assert를새계약으로보정했으며제품Red에합산하지않는다. 안전판정은 모든ring까지최단거리/외접원+8px로계산하고 추가grid표본을검사했다. 실제모든카메라/기기전수검증을뜻하지않는다.
- t14 최종diff 코드/웹승인, 독립단위10/대상WebGL1 통과는 t12합계에 더하지않는다. 기존anchor7개/geoJSON원본·사진/군집·지도권한/출처는불변. 완성화면을runtime이미지로사용하지않는다. 새검증PNG는 가상데이터없는 WebGL지도한장만추가했으며기존자동생성증거는원본복원했다.
- 실제.env APK 1차49초(t107) 이후최종moving guard코드로다시32초빌드·설치(t10b). AVD명mytrveldex/5556, 설치바이트/actual target일치·최종SHA256 `2a1563d89743d46d9ff09abb33765e35b23587c13e60969abe143f4090be6df0`. 기존로그인/사용자기록유지, 실제화면의PNG비행기/물결·사진군집/두줄출처, 확대4회·전체보기복귀를관측했다. 확대화면의장식부재만으로전체카메라·연속gesture타이밍수용을주장하지않는다. 원래홈에복귀후Appium세션만종료했으며기존AVD/앱유지·사용자쓰기/원격변경없음. 사용자화면은Git에저장하지않았다.
- 실제기기/큰글꼴/권한/새OAuth/전체앱회귀/Play/24테마는이번범위미검증이다. 바다조각완료이며 전체Figma구현완료는아니다.


## TC-FIGMA-JOURNAL-001/002 계획 (2026-11-09)

서버GET상한을2로강제하는실제LocalHTTP에서마지막행/중복없는순회·동일날짜ID정렬·본인complete/private/초안분리·친구public만/기존필터를검증한다. 실제Home도감에서320/390/768한열/64px/최대640/작성자a11y/상세복귀·삭제후복귀·검색4정렬값유지와변경시위치초기화/목록끝메뉴비가림을확인한다. 페이지오류/사진실패를성공전체로꾸미지않는다. 새샘플12건을실데이터로삽입하지않으며기존CRUD·세션·스탬프회귀를유지한다. Native범위는별도로구분한다.


### 17C 한 열 도감·전체 조회 실행 (2026-11-09 03:07 KST)

- Figma Batch07 `26:188` high-fidelity context/렌더를 기준으로 실제 RN 한열행/64dp사진/제목2줄/날짜·장소/오른쪽작성자/도감book헤더·최대640dp를 적용했다. 오래된 시안 기간입력 대신 기존검색4정렬/범위/지역/초안기능을 유지한다. 양수표시와달리 pending/failed에는미확정숫자·첫여행·목록끝을꾸미지않는다.
- 실제Local HTTP의 GET 반환상한2에서 첫페이지만나오는Red(t10d)→vnext전체5 Green(t10f). 관련 photo44+friends5+vnext5=실제Local HTTP54와 journal정렬단위2를합쳐56(t10g)이며전부HTTP라고합산하지않는다. 시작bearer교체/중간503/초안분리 보강후5통과(t10r), 사진metadata도2행상한으로확인한대상1통과(t111, 나머지4는grep제외). listPages는count=exact/실제반환수offset/ID중복제거·시작token고정, Home metadata는in40·대표URL작업당동시4를사용한다. 서버동시수정 snapshot보장은없다.
- UI그리드와목록복귀top행동Red2(t10k)→한열/상세·삭제복귀Green2(t10p). 앞선t10j의538,779B원본을512KiB제한thumbnail에올린RLS실패는fixture오류이며제품Red가아니다. 실제앱압축thumbnail을재사용하도록보정했다. 해당실패의미등록Local파일1개는정확한실행시각범위·삭제된fixture소유자/기록·원본바이트를검사해별도정리했고, 이후fixture는미등록업로드경로도추적해정리한다.
- t14 P2①긴장소에상태가묻힘: 행label에상태포함/독립Text로분리, 긴장소/private/public/draft/320px Red→Green(t10x→t10y). pending/오류후retry도확인(t110). P2②목록오류의일반오류재게시잔존: 공개503→다른범위성공Red(t112)→목록error/loading의request소유권/ListLoadError throw/cause·effect자동catch분리Green(t113). 저장성공후목록실패의작성화면retry도 Red(t11b)→Green(t11c), 실제DB complete를확인했다. t14 지정코드최종승인 및 마지막표시callsite정적승인, 독립5+추가대상1은 t12합계에더하지않는다.
- 중간전체98(t10v)는95pass/3fail: 행안작성자이미지추가/곰PNGfallback전환의구조기대2개와 작업중소스갱신때DOMdetach1개였다. 두이미지검사를고유대표사진role·실decode/곰PNGsrc·decode로동기화했고관련3대상재통과(t115). 이후중간102실행(t117)은최종작성화면retry1개추가후불필요한중복실행을멈췄다(61pass/1중단/40미실행); Green으로합산하지않는다.
- **고정최종코드 단일전체 웹103 passed(5.9분,t11d)**. 마지막작성화면retry추가로예정102보다1개늘었다. TypeScript(t11g), 실제env web export(t11h, `/tmp/mytraveldex-task17-web`) 통과. backend/domain전체133 passed+기존외부1 skipped(t10t,18파일)와위추가metadata대상1은구분한다. 원격/API서버스키마/환경변수/dependency변경없음.
- **최신actual.env standalone 개발서명APK38초(t11f)**. 앞선34초(t10w)·중간APK와구분하며설치base.apk와최종빌드바이트·actual URL/key target일치: `b6982233688695f8eca1ecd3737c145ebe3f016c539b67fbe20e9925a3fa5658`. AVD명mytrveldex/5556에서기존로그인·기록3개·64dp사진3개(밀도2.625에서각168px)·상태를포함한행접근성이름/한열표시를확인했다.
- Native 가로+font_scale2.0은 cold restart후스크롤로중간기록상세를읽고목록으로복귀했다. 같은3행의보이는bounds가복귀전후정확히같았다: `[360,199][2040,377]`, `[360,377][2040,703]`, `[360,704][2040,849]`. 목록ScrollView `[0,199][2400,849]`는물리650px이며모든행이한번에보인다는뜻은아니다. 실제사용자기록/사진/관계/프로필은쓰기·삭제하지않았고화면/XML은Git에보관하지않았다. font_scale1.0/user_rotation0/accelerometer_rotation1/세로를원복·재시작후함께보기SDK세션복원확인, Appium세션만종료하고기존AVD/앱홈유지. 현재프로세스FATAL EXCEPTION0은장시간/전체시스템보증이아니다.
- font_scale를실행중바꾼직후에는일부글자paint/측정잘림을관측했고cold restart후정상레이아웃을확인했다. 따라서이번Native큰글꼴수용은재시작후의범위이며실시간설정변경전체수용으로확대하지않는다(추후동적재측정검토). TalkBack실조작/실기기/새Google동의·취소·만료/Play/대량실사용자운영수용은미검증. 새QA PNG의사진은 Mobius6 [Jeonju Hanok Village 20230408 008.jpg](https://commons.wikimedia.org/wiki/File:Jeonju_Hanok_Village_20230408_008.jpg), CC BY-SA4.0이며합성Local계정만보인다. 기존verification이미지는원본복원했다.


## TC-FIGMA-FRIENDS-001/002 수용 계획 (2026-11-09)

실제Local서버응답상한2로팔로우/친구요청4관계끝행·ID없는중복키·received/pending/accepted·공개metadata보존을확인한다. Web의기존친구/초대/동명이인ID/전체20페이지/실제사진공유회귀와함께내부탭role/선택/검색·페이지보존·초대찾기진입/지연검색·계정전환·실패재시도/중복액션/320·390·768·타깃50·주요nav식별을검증한다. 실제Native한열/탭/원복범위는별도기록하고실시간글꼴P2는해결전미수용으로유지한다.

### 17D 내부 친구 탭·관계 전체 조회 실행 (2026-11-09)

- Batch08 `31:8`/`31:114`의 실제 context/렌더를 기준으로 FriendsList 내부에 팔로잉/여행자 찾기 탭과48dp아바타·최대640dp행을 적용했다. 기존 pending/accepted·수락/거절/취소/삭제와 일방팔로우, 초대공유·검색만진입·명시요청후소비, mixed6자리/숫자alias/UUID를 유지한다. 오래된시안의 요청없음/축약ID/추천목록을 현재정책으로 대체하지 않는다.
- 관계행에는 id열이없어 기존listPages의id키병합이4행을1행으로줄이는실제Local Red(t11k)를확인했다. 기존helper의identity를 follows=followee_id, friend_requests=requester_id/recipient_id 복합키로확장하고 안정적유일정렬·metadata20묶음페이지순회를재사용했다. 관계/코드/vnext HTTP15 Green(t11m). 전체backend/domain134 passed+외부1 skipped(t11v,18파일)은 순수함수/대역검사를포함하므로 전부실제HTTP로계산하지않는다.
- 탭누락Red(t11n)→친구기존흐름포함12 Green(t11q). 20명공개directory의다음페이지→탭왕복→검색어/현재페이지보존, named 주요탐색/친구메뉴·Enter/선택상태·320/390/768·최소48타깃·PNG아바타48px를확인했다. 추가실제Local UI상한2에서관계4행/중복없음/opt-out기본표시·팔로우해제·받은요청보존1(t11s), 이전검색지연→내부탭왕복→새검색우선1(t11t) 통과. 이각focused는 단일전체실행에합산하지않는다.
- TypeScript(t11w)·actual환경web export(t11y) 통과. 최종전체웹/Android 및 t14지정리뷰 결과는 후속절에기록한다. 원격schema/함수/환경변수/의존성변경없으며 실시간native font변경P2는별도미해결이다.
- t14 회차1은지정코드정적리뷰승인/새필수결함없음이며독립실행은diff check뿐이다. 위HTTP/UI통과수를t14독립결과로중복계산하지않는다.
- 최신actual.env standalone 개발서명APK35초(t11z) 설치. AVD명mytrveldex/5556에서설치base.apk와빌드바이트/actual URL·key target일치, SHA256 `d41f97f3dd9b98f0b83085baa2404affd56612411b4620e335f946c8ac19f258`. 기존SDK로그인유지·팔로잉0/친구요청빈상태·찾기탭/공개목록·검색0건을확인하고검색어를입력한뒤내부탭왕복보존을확인했다. 실제서버관계쓰기/초대공유전송/계정전환을이번Native에서수행하지않았다.
- Native 가로+font_scale2.0은cold restart후내부탭bounds높이156px(밀도2.625), 스크롤후입력높이166px/검색버튼132px와검색0건접근을확인했다. 첫화면에서입력이부분노출되므로스크롤접근범위이며모든내용동시가시를주장하지않는다. 기존실시간글꼴변경P2는이번에해결하지않았다. font_scale1.0/user_rotation0/accelerometer_rotation1/세로를원복·재시작후함께보기SDK세션확인, Appium세션만종료하고AVD/앱홈을유지했다. 현재프로세스fatal0은전체시스템무오류보증이아니다. 실제사용자화면/XML은/tmp에만두고Git보관하지않았다.

- **최종고정코드 단일전체웹106 passed(5.8분,t11x)**. 이전17C103에친구신규3개가추가됐으며focused결과와합산하지않는다. t14최종지정기록/새QA PNG정적검토승인후결과1건을추가했다. 기존자동생성verification PNG는HEAD원본으로복원했고새친구검색PNG1개만보관한다. My/테마/Batch11·실기기/TalkBack/새OAuth/Play는후속이다.

#### 17D t9d 완료검토 보강 — guest 관계 수

bd13192푸시후t9d가경계대역ReactSSR로guest의미조회팔로잉0을재현했다(P2, 개인정보유출아님). 실제Web의초대guest숫자없음Red(t121)후표시조건에owner를추가했다. 기존초대/탭/관계대상3 Green(t122), types(t123)통과. 일반guest/초대guest숫자없음·로그인0/양수4를명시검사하는최종focused4(t125,10.9초)통과·최종types(t126)통과. 앞선t124는일반guest테스트가nav가없는로그인첫화면에서직접친구탭을찾는잘못된진입이라3pass/1중단이며Green이아니다. 공개여행둘러보기→친구탭으로테스트진입을보정했다. t14보강한줄정적승인, 독립추가실행없음. 단일전체106·actualAPK35초는이표시보강전결과이고보강후전체/최신APK로표현하지않는다. 관계API/권한/로그인표시동작변경없음.


## TC-FIGMA-PROFILE-001 / TC-FIGMA-STAMP-001 계획

본인요약→수정→저장성공즉시요약/취소복원·실패입력보존/ID독립retry, 계정전환폐기·같은owner refresh보존을기존회귀와검증한다. owncomplete private/public/중복지역1/draft·해외제외·scope독립과전체17/모은/초기loading·실패·retry의실제0구분을확인한다. 실제Figma부산/서울PNG의hash/디코드/108슬롯·기존17윤곽/2018출처, 320/390/768·큰글꼴·최소48/하단nav비가림을검증하고native수용은별도로기록한다. 방문자/요약내여행행/전역테마는후속이다.

17E t14 회차1 P2 보강은프로필이름/스탬프수·진입button의동적접근성이름이다. 로딩/실패/0/양수·저장후이름을toHaveAccessibleName으로검사하고테스트의안정위치는testID로구분한다. DOM표시값확인만으로TalkBack수용을주장하지않는다.

### 17E My 본인 요약·17지역 카탈로그 실행 (2026-11-09)

- 41:8/41:92/41:468 실제Figma context/렌더를확인했다. 본인요약→기존ProfileForm편집/취소/성공snapshot·ID독립retry/명시사진선택/공개동의와기존내여행보기·친구진입을연결했다. 방문자/요약내여행행/전역폰트·nav테마는미구현후속이며Batch10전체완료가아니다.
- 요약/미확정집계UI Red2(t128)→Green2(t12c). 새상징2PNG는Figma다운로드와canonical원본hash일치(t129), registry미연결단위Red(t12b)→13PNG동일성1+기존정렬2+지리9=단위12 Green(t12f). 기존11PNG고해상도용량후보와신규2PNG의원본보존/적정파생본최적화는별도추적한다.
- 실제Local에버려질QA계정과유효Storage/사진/완료기록을만들어Busanprivate/Seoulpublic·중복private/Jeju초안/해외완료를구분했다. own2/17·공개scope독립/각지역상징PNGdecode108px와새계정2→0·편집초기화/같은owner TOKEN_REFRESHED입력보존/이전2성공→503확인필요→retry2의3개(t12k,18.2초)통과. TOKEN_REFRESHED는SDK BroadcastChannel 이벤트주입이며실제OAuth/서버토큰갱신수용과구분한다. fixture사진은기존2×2합성JPEG이며실제사용자기록/사진을사용하지않았다. hook은미등록Storage경로까지추적해해당QA계정/기록/파일만정리한다.
- 기존연결UI7파일47(t12g,2.8분)통과. 새요약진입에맞춰기존프로필수정테스트는수정버튼을거치고, 스탬프표시는동일집계값과전체/모은지역상태검사로동기화했다. 기존nickname/공개동의·프로필실패/본인private/중복방문/삭제재집계·세션경쟁의검증은유지한다. prototypeharness의새카탈로그경계만대역처리한invite테스트를실PNG/native수용으로합산하지않는다.
- t14 P2는고정accessibilityLabel이실제이름/숫자/상태를가리는경로였다. 실제Web accessibleName Red(t12p)→profileName/visitLabel/countLabel을표시와이름에공유하고부모스탬프button에도값을포함했다. 최종focused5(t12q,21.7초)/types(t12r)통과, t14지정범위정적재리뷰승인. 저장후이름·로딩/실패/0/양수의toHaveAccessibleName과표시값을별도확인했다. portrait116×144/320·390·768가로넘침도확인(t12m2), 이중focused를전체합계에더하지않는다.
- actual환경web export(t12t)통과. 최종전체웹/Android는후속결과를기록한다. API/DB/RLS/schema/환경변수/의존성변경없음. backend/domain전체134+외부1skip은이전17D(t11v)실행이며이번17E새전체재실행으로계산하지않는다. 실기기/TalkBack/실시간native글꼴변경P2/Play는별도미수용이다.
- Native첫APK56초(t12v, `05508bb7...63a62228`)에서요약/수정진입·취소·동적접근성이름은보였으나윤곽의빈표시/잘림을발견했다. nonzero viewBox를0+G이동으로바꾼31초중간APK(t12w, `50639dc4...105abddd`)도일부잘려수용하지않았다. 이두artifact를최종정상으로계산하지않는다.
- 같은GeoJSON/project의모든polygon/ring을같은scale·평행이동으로163×94로컬좌표에직접정규화해Native의큰원점viewBox/그룹변환/vectorEffect의존을제거했다. 원본GeoJSON/다른지도는미변경이다. 모든17출력의점수·ring M/L/Z·정규화점위치·양축비율·뷰포트내포함단위1+지리9+13PNG동일성1=11(t12z)통과, 해당Web1(t131)/types(t132)통과. t14지정geometry정적승인. 중간G방식단위(t12x)/Web(t12y)은이최종Native해결증거로대체하지않는다.
- **최신actual.env 개발서명APK29초(t130)** 설치바이트/actual URL·key target일치, SHA256 `bb9498c3e48c654f740d2368d330938473ed91eae91ece2a8946f766e958e307`. AVD명mytrveldex/5556의기존SDK계정·방문요약2/17·전체/모은탭2행·원본비율윤곽/실상징PNG와그림없는지역의실방문텍스트를확인했다. 기존편집은진입/취소만했고사용자프로필/관계/기록/사진은수정·저장하지않았다. 네이티브동적접근성이름에이름/2/17이포함되는XML확인은TalkBack실조작검증과구분한다.
- 가로+font_scale2는cold restart후My→카탈로그→모은스탬프→스크롤2회로마지막행과출처에접근했다. 모든내용이한번에보인다는뜻은아니며badge의숫자줄바꿈/스크롤영역밖행의부분노출을글자잘림해결전체수용으로확대하지않는다. 실행중글꼴변경P2는미해결이다. font1.0/user_rotation0/accelerometer_rotation1/세로를원복·재시작후함께보기SDK세션복원확인, Appium세션만삭제하고기존AVD/앱홈유지. 현재프로세스fatal0만관측했다. 실제사용자화면/XML은/tmp에만보관하고Git에는합성Local증거PNG2장만추가한다.
- 중간전체112(t12s)는69pass/옛My문구2fail/1중단/40미실행이었다. 두문구는같은1/17수치검사로보정해journal/map대상포함5(t12y)를통과했고Native보강때실행을중단했다. 최종전체성공으로합산하지않는다. 최종고정코드web export(t134)통과, 전체웹(t133)은후속결과를따른다.
- 새요약PNG의0/17은profile.spec의빈Localfixture, 새카탈로그PNG의2/17은profile-stamps.spec의별도Localfixture다. 같은계정의모순된집계가아니다. t14최종지정기록/PNG정적검토승인을받았고최종전체결과만후속추가한다.

- **최종고정코드 단일전체웹112 passed(6.2분,t133)**. 이전전체106은17Dguest보강전이며guest신규1+My신규5를포함한현재112와구분한다. 유형/개별focused결과는이수에더하지않는다. 최종types(t132)/actual web export(t134)/최신APK29초(t130)와일치하는geometry코드다. 기존verification자동변경은HEAD원본으로복원하고신규합성LocalPNG2장만보관했다. t14제품/최종기록승인후전체결과1건을추가했다.

17E t9d 코드추적 P2: 친구지도friendOwner가남은My→내여행진입에서mine보다친구분기가우선하는경로다. 친구공개기록을가진Localpeer를팔로우→친구지도→My→내여행에서본인private/public complete4행/상대·draft제외와기존검색·초안해제/정렬보존을Red→Green검증한다. e9f1f50의전체112/APK는이진입보강전결과로구분한다.

#### 17E t9d 완료검토 후 내여행 진입 보강

e9f1f50후t9d가친구지도friendOwner잔존경로를코드추적했다. 실제Local A own4완료행대신0행으로Red(t136)→My내여행handler의친구/초안/지역/검색어/앨범스크롤초기화·mine진입Green1(t137,10.7초)/types(t138). 상대공개기록/draft제외와기존검색·초안해제/4정렬보존도같은회귀에서확인했다. t14지정handler정적승인, 추가독립실행없음. 이전전체112/최신APK29초는이handler보강전이며이번대상통과를새전체/Android재실행으로합산하지않는다. 지도지역초기화는handler정적확인이고이조합의별도지도지역주입은이번미실행이다.


## TC-FIGMA-MY-TRIPS-001 계획

현재public/following scope에서도ownRows private/public complete만최근3/전체건수로보이고draft·상대는없어야한다. 실제사진decode/94×102·서버상한2metadata/동시4/중복own GET없음·갱신/실패retry/늦은응답계정전환을검사한다. My행→상세→My/삭제후My위치복귀와대표교체·제목·공개전환·새등록후동일ownRows/스탬프동기화, 320/font2/긴제목/마지막행·nav/a11y를검증한다. 기존album복귀/전체탐색과기존HTTP·세션회귀는유지한다.

17F t14 회차1 P2: parent P가있는상태에서local재발급L까지실패하면parent만비교하는missing판정이두번째retry를놓친다. 실제Local서명URL의허용된추가query로P/L/새URL을구분하고P·L이미지만404→두번째명시retry의추가발급/정상decode를검증한다. 서버권한/서명값은위조하지않고원본JWT URL에추가query가HTTP200인것을먼저확인한다.


### 17F My 최근 여행·출처별 복귀 실행 (2026-11-09)

- ownRows complete를 재사용해 최근3/전체건수·전체보기와 기존Collection 행/상세/변경·삭제흐름을 연결했다. 현재친구/public feed와 독립이며 private/public·해외완료를 포함하고 상대/draft는 제외한다. 새CRUD/API/DB/RLS/의존성/환경변수 변경은 없다.
- My3행없음 Red(t13b)→실제Local 사진/행/수동재시도·320/390/768·중복own GET0·metadata서버상한2·상세복귀 Green(t13f/t13j). t13d는Feedback애니메이션안정전94.86px와겹치는제목선택을검사한테스트문제로, 안정치수poll/정확행prefix로보정했으며제품Red가아니다.
- 공통recordCovers는Home의기존photos/public_photos 분리·metadata40/page순회/한작업URL4를 재사용한다. 단위3(t13g)은85행분할·URL동시4·bearer변경시후속중단·metadata오류/일부URL오류의다른사진보존을대역검증하며실HTTP수용과구분한다. 관련웹28(t13h,1.6분)통과.
- Local 새기록등록→My전체5/방문3→제목/내용·대표2/공개변경→My실제사진decode→삭제후My전체4/방문2·출처/scroll복귀(t13n)통과. t13k의첫행삭제후마지막행가시기대는테스트문제로, 실제보던offset의범위내clamp와첫남은행가시를검사했다. Localfixture외사용자데이터는변경하지않았다.
- 지연private cover→다른계정My0에서old사진/이름미노출(t13p), 긴이름profile응답gate→Enter상세복귀→header준비후My원위치(t13s)통과. 같은owner refresh보존/외부계정전환경계는기존28회귀와함께확인했다.
- t14 P2: parent P→재발급local L까지이미지실패한뒤retry2가P만비교해발급을누락했다. 실제Local서명URL추가query의HTTP200을선확인한회귀Red(t13v,발급1≠2)→실제표시resolved URL비교/성공ID broken만해제·정상local보존 Green2(t13w,9.2초)/types(t13x). broken/images를effect dependency에넣지않아자동재발급루프를추가하지않았다. t14지정제품정적재리뷰승인,독립UI/DB재실행결과로합산하지않는다.
- backend/domain전체20파일138 passed+외부1skip(t13y,15.86초), actual web export(t140)통과. 최종types는프로젝트로컬compiler(t144)통과이며root npx의compiler미설치진단(t143)은제품실패가아니다.
- 최신actual.env 개발서명APK36초(t141)는설치바이트/actual target일치·SHA256 `1a491c56ba798eac0f2caa593f10792b3983f8a7c002f47da18b1d70283b97c5`다. mytrveldex/5556의기존SDK세션에서My전체3/최근3·실사진을읽고상세→스크롤후목록으로→My선택/세행bounds동일(`[0,507][1080,861]`, `[0,861][1080,1215]`, `[0,1216][1080,1571]`)을확인했다. 사용자프로필/사진/기록/관계쓰기없음.
- font_scale2 cold restart의세로My에서실사진/상태·긴제목/장소줄바꿈을읽었고,이어서LANDSCAPE 전환한2400×1080에서스크롤3회로마지막행·전체보기접근을확인했다. 가로상태로재시작하면기기가세로로복귀하여가로cold restart수용이라고기록하지않는다. 모든행동시가시/실시간글꼴변경P2/TalkBack실조작/실기기수용으로확대하지않는다. font1.0/user_rotation0/accelerometer1/세로를복원하고재시작후홈선택확인,현재프로세스AndroidRuntime fatal0,소유Appium세션만삭제했다. 실제화면/XML은/tmp에만보관한다.
- 최초전체117(t13z)은115pass/2fail(이미지캐시를타는실패주입검사1,별도Local공개fixture와겹친빈공개목록검사1)로Green이아니다. 발급성공응답의추가query로캐시를분리한대상1(t142)통과후,두대상t145는첫case통과/이전case route.fetch종료경합으로다음case실패였다. finally에서gate release→unrouteAll(wait)→fixture복원으로callback종료를보장한다. 오류무시를추가하지않았다. 최종전체117(t146)은별도DB/UI작업없이단독진행중이며완료후단일결과만추가한다.
- 신규합성LocalPNG `figma-my-trips-20261109.png`만보관하며전체실행이만든기존verification자동변경은완료후HEAD로복원한다. 17E의요약0/카탈로그2와이번My전체5/최근3·방문3은서로다른Localfixture/시점이다. 방문자/전역테마/Batch11·Play/계정삭제P1은후속이며이번완료범위가아니다.

17F 신규PNG 지정확인: t14는최종합성LocalPNG의전체5/최근3·3행/공개2·나만보기1·My선택/전체안내와PII없음을직접시각승인했다. 2×2 합성JPEG는흰색처럼보이며풍경사진품질이나decode를PNG자체로증명하지않는다. 실제decode는테스트별도증거이며방문3은촬영전assert로만확인했고캡처스크롤밖이다. t14최종기록/테스트보정도정적승인,최종전체t146은아직진행중이다.

**17F 최종고정코드 단일전체웹117 passed(6.4분,t146)**. 최초115pass/2fail 및대상검사/fixture·route종료보정과합산하지않는다. 프로젝트로컬types(t144)/actualexport(t140)/backend138+외부1skip(t13y)/최신actualAPK36초(t141)는앞의구분대로다. t14제품·기록/테스트보정·신규PNG지정정적승인후최종단일결과만추가했다. 기존verification자동변경은HEAD로복원했고새LocalMyPNG1장만추가한다. 이전untracked2개는보존했다.

#### 17F 완료검토 후 요구사항 매핑 정리

566fde2후t9d는연결읽기/비DBrecord-covers3(162ms)/diffcheck0에서새제품필수결함없음을답변했다. REQUIREMENT상단의006테마/007목적지/008뱃지예약이본문006스탬프/007My행/008복귀와충돌하는문서P2를발견해기존본문·TC ID를보존하고상단을정정했다. 후속009테마/011목적지/012뱃지/013스타일은미사용ID예약으로만구분한다. 이문서보강에서DB/UI/types/Android는재실행하지않으며기존117/APK결과와구분한다.

ID문서보강 t14검토에서기존010바다PNG사용을추가확인해새010목적지예약을폐기했다. 최종예약은009테마/011목적지/012뱃지/013스타일이며010바다기존본문/TC는그대로다. 전체FR-FIGMA정의검색·중복assert/예약미사용검사·010목적지문장0·diffcheck0으로확인했다. 제품회귀를반복하지않았다.

## 17G 동적 font P2 재현 계획

기존actual개발서명APK에서같은프로세스의font1→2→1을My/도감/친구에서관측하고회전시측정/끝행·nav접근및미저장입력/사진/계정세션보존을확인한다. 실제사용자화면/XML은/tmp만보관하고프로필/기록/관계저장은하지않는다. 측정잘림·인풋손실이재현되면Red를기록한뒤원인최소보강/해당focused를검증한다. cold restart는시작상태만준비하며실시간단계중재시작으로Green을대체하지않는다. 검증후font/회전설정과화면을원복한다.

17G baseline Red: 17F actualAPK의My에서font1→2 foreground설정후PID8291이같지만홈으로돌아가고paint가잘렸다. 이어font1에서My편집미저장문자`Font change unsaved`입력→Android Settings전면→font2설정→기존app task복귀후미저장문자/편집란이없고홈선택임을확인했다. 두경로모두강제중지/재시작/프로필저장없이검사했으며화면/XML은/tmp에만보관한다.

17G 첫보강APK49초(t14d)는컴파일/설치target/hash `fec6c38db03548a237834f3afe1558f8c2d215fa9945e9a6ba85566d6f7f77f3`를확인했다. My미저장입력/선택·Settings복귀는보존되고입력높이126→약170→126물리px로갱신됐다. 하지만My요약행foreground font1→2의paint/bounds불일치가남아최종수용하지않았다. 회전후정상복구와도구측정은실시간문제해결전체증거가아니다. PII없는임시root/자원scale로그·post재측정진단APK를빌드해원인추적중이며최종에서임시로그를제거한다.

17G 중간Artifact 구분: Activity root.post의44초APK(t14g, SHA256 `97aab2da33b722b17a99e0d929102ff33b0247e45e9d83b9c56977c0f2b8edcb`)는My/도감/친구의1→2→1 입력·선택과My실사진/행측정개선을확인했다. 최종해결로판정하지않으며LocationPicker열린Modal에서는header/tab/Text잘림이남았다. Expo의비동기config전달뒤측정하도록anonymous RN delegate안으로hook을옮긴48초APK(t14h, SHA256 `be48bb84eb1ed331352eac4115b5de607219c56aa798ed5438a272f921630705`)도열린Modal잘림이남아미수용이다. 검색어/작성제목은유지되고사진·프로필·위치저장은하지않았다. Activity root의측정실행여부를분리추적하는진단t14j를진행중이며Modal재마운트/직접state변경/서버쓰기는추가하지않는다.

### 17G 최종 공통 Text 구현과 실행 기록

- 기존 FR-UI-010/FR-FIGMA-002에 TC-DESIGN-FONT-001을 연결한다. 신규 backend/API/DB/RLS/환경변수 변경은 없다. 앱 소유16모듈의 RNText import만 FontText로 연결했다. 입력/상위View·Pressable/Modal/지도·camera/후보 key·SvgText·기존 style/글꼴 정책은 보존했다.
- 초기 manifest 누락과 Activity 재생성 경계, RN font flag 경계, 기존 Text 측정 경계를 분리했다. 같은 PID는 Activity/React tree 보존 증거로 사용하지 않는다. t14d/14f/14g/14h/14j는 중간 artifact이며 열린 Modal 미해결을 남겼다. t14p의5모듈 Text 갱신은 Modal 개선/다른 My Text 실패로 전체 수용하지 않았다. t14r/14s 직접 측정 순서와 t14t/14v Application metrics 실험도 폐기했다. t14t의 긍정 관측을 반복 실패 t14v보다 강한 증거로 쓰지 않으며 Java SP cache 불일치를 원인으로 확정하지 않았다. 최종 plugin/generated native에는 Application metrics/직접 measure/EXACTLY/진단 Log가 없다.
- FontText 없음 t14k는 module 환경실패, 단순 passthrough의 key 동일 t14m은 계약 Red다. t14y 순수 단위21(6파일,1.16초)은 font key/props/ref·기존 지도/윤곽/자산 경계 증거다. t14x 웹3(3.2초)은 실제 React 부모 input/후보/버튼 identity·ref/액션·link 접근성이름/같은 scale key/cleanup을 mock RN platform으로 확인한다. 실제 iOS/native paint/TalkBack 수용 증거가 아니다. 관련 지도/위치 웹16(t14q,55.8초)은 별도 targeted 결과이며 전체와 합산하지 않는다.
- 초기 node t14c8은 당시 실행범위다. 최종 재확인 명령 node --test scripts/configured.test.mjs scripts/font-scale.test.mjs는6 passed(167.5ms)이며 plugin 등록/2회 멱등/버전·template 거부/stable 초기화와 단일 delegate hook/flags 범위를 검사한다. 프로젝트 local tsc --noEmit -p frontend/tsconfig.json exit0. 전체 backend138+외부1skip은17F 결과이며17G 새 전체로 합산하지 않는다.
- 최종 actual.env 개발서명 APK t14w46초는 설치 검증시 target/바이트 일치, SHA256 `36e1cc80fe5ff14e373426f23c162606607794688c0b3c8b759891888beb08b4`다. 보관 APK hash를 다시 확인했다. 기존 SDK 세션의 mytrveldex AVD에서 재시작 없이 같은 artifact를 관측했다. Native 사실은 t12 실행기록이며 t14의 독립 재실행으로 합산하지 않는다.
- My font1→2→1→2에서 사진/3행·My 선택이 유지됐고 두번째 행의 물리 높이354↔429가 반복됐다. font2 screenshot의 실제 줄바꿈/사진과 XML bounds를 함께 확인했다. 모든 행이 동시에 완전히 보인다는 주장은 하지 않는다.
- My 미저장 generic 입력을 둔 채 Settings 복귀/1→2·키보드 열림닫힘·가로회전→Settings에서1·세로복귀에 입력/선택이 유지됐다. 관측한 input node identity도 유지됐다. 취소해 실제 profile 저장을 하지 않았다. 도감/친구 query1→2→1도 같은 input identity와 값/탭을 유지했고 높이는 각각126→169→126,126→158→126물리px였다.
- 열린 LocationPicker에서 서울 검색/실제 읽기 전용 장소 상세·후보선택 뒤 font1→2/가로회전/Settings에서1/세로복귀를 관측했다. Modal header/tab의 paint+bounds, 검색어·같은 input/닫기 node·확정 enabled 유지, 관측된 핀/확대 지도영역을 확인했다. font2/가로에서 선택행이 viewport 밖인 경우를 선택 소실로 계산하지 않았고 카메라 수치를 계측했다고 주장하지 않는다. 명시 확정 후 부모 generic 작성제목이 유지됐다. 위치 확정은 클라이언트 입력만 바꾸며 사진/위치/기록 저장을 하지 않았다. 출처 node의 focusable/enabled 관측과 정적 link 정책만 확인했으며 native 링크 실제 활성화/TalkBack 포커스·반복안내/copy 선택은 미검증이다.
- 검증 후 임시 작성은 입력 버리기, profile 편집 취소, 검색어 제거/홈 선택으로 정리했다. font1.0/user_rotation0/accelerometer1/세로를 원복하고 당시 pid17321의 AndroidRuntime fatal0과 소유 Appium session 종료를 확인했다. 실제 사용자 사진/프로필/기록/관계 쓰기나 새 OAuth 없음. 실제 장소 읽기 HTTP는 있었으며 원격 통신 자체가 없었다고 쓰지 않는다. 실제 화면/XML은 /tmp만 보관하고 신규 Git PNG는 없다. 이후 emulator 터미널 holder_lost 알림은 QA 이후 종료이며 추가 Android 수용 증거가 아니다.
- 최초 전체120 예정 t14z 및 export t150은 terminal holder_lost/exit code 없음으로 완료를 입증하지 못했다. .last-run만으로 성공 처리하지 않고 새 전체 t151/actual export t152로 확인한다. t152 export exit0. t151은 현재 진행 중이며 완료 후 단일 결과를 추가한다.

#### 17G와 분리한 후속 후보

사용자 전달 대역/정적 추적은 별도 백로그이며17G 결함/독립 HTTP 재현으로 합산하지 않는다. 우선순위는 신규 사진 누락 P1 후보(중간사진 삭제로 [0,2]인 초안 복구 뒤 count 기반 order2 충돌을 23505 멱등성으로 삼켜 finalize하는 경로)의 실제 Local Red→최소보강이다. 사진수와 다음 order를 분리하고 동일 UUID/owner/record/path 등록 확인시에만 멱등 처리하며 순서경쟁은 오류/선택 보존한다. 다음은 무효 EXIF GPS91/181의 결측 정규화 후보다. API 비JSON/본문 stream 실패의 오류 분류, 생성된 압축 캐시 URI 정리, 문서24h 초안 만료와 실제 복구/정리의 정책 불일치는 별도다. 초안을 검토 없이 삭제하거나 운영 정리를 추가하지 않는다.

추가 후속 대역 후보: 원본 provider의 명백한20MiB 초과 size는 복사 전에 거부하고 복사후 실제 size를 dimensions보다 먼저 검사할 필요가 있다(대역50MiB 관측, 실제 disk-full 미재현). 초대 AsyncStorage 복원의 늦은 응답이 dismiss/성공소비 뒤 재등장하는 후보도 초대 전용 세대 경계로 검증한다. 모두 현재17G/P1사진순서와 분리하며 로그인왕복·선택/원본 보존을 유지한다.

후속 상세갱신 후보도 별도 추적한다. 다른 클라이언트의 사진 삭제 뒤 selected.photos가 낡으면 URL Promise.all의 한404가 유효 사진까지 지우는 대역 경로다. 갱신시 현재 접근 가능한 기록/사진을 재확인하는 회귀가 필요하며 401/403·비공개/기록삭제 전체차단을 단순404무시로 약화하지 않는다. 실HTTP/UI 재현·수정은 아직 하지 않았다.

17G 전체 재실행 t151은119 passed/1 failed(6.5분)로 종료했다. 실패는 travel:123의 전역 empty 기대이며 DOM에는 대상 여행이 없고 다른 공개fixture2건이 남았다. 다른 사용자/fixture를 삭제하거나 reset하지 않고 해당case를 대상 record의 목록부재·anonymous 직접조회[]·새 photo-url404/서명값없음 검사로 보강했다. targeted t153 진행중이며 그 통과를 새 전체120Green으로 합산하지 않는다. 제품 FontText 변경은 없다.

17G 대상 권한회귀 t153은1 passed(8.8초). 전체119/1과분리하며최종단일전체120통과로표현하지않는다. t14제품·최종기록초안승인과테스트보정검토를거쳐작업브랜치에반영한다. 기존verification 자동변경은HEAD복원하고원래untracked2개를보존한다. 후속은사진순서P1의Local Red부터진행한다.

## 17H 사진 순서 P1 검증 계획

TC-PHOTO-ORDER-001은 기존 TC-PHOTO-001/TC-HTTP-006/TC-UI-003·006의 사진 등록/멱등·복구 계약과 연결한다. 실제 Local에서3장 draft→중간사진 삭제로[0,2]→복구/신규사진 추가 후[0,2,3]과 새 UUID 존재,20번째 metadata 응답 유실 후 동일20UUID 재시도,순서경쟁409시 finalize0·draft/선택/제목 유지→명시 재시도 정상등록을 검사한다. 사용자 대역 재현과 실제 Local Red를 구분하고 다른 후보/17G 결과와 합산하지 않는다. fixture만 정리하고 DB reset/운영 변경/실사용자 쓰기를 하지 않는다.

17H 실제 Local 실행: 함수 서버 미기동의503으로 최초 backend/photo t156은37pass/7fail이었고 제품Red로 계산하지 않는다. 로컬 functions serve 복구 후 같은44건 t158이 모두 통과(9.76초)했다. 신규 sparse draft 회귀 t159는 저장성공 뒤 실제[0,2]≠기대[0,2,3]으로 실패해 신규 UUID 누락 Red를 확인했다. 시작 세대 아래 등록목록 전체조회/실수·max순서 분리/같은귀속·경로 UUID 선재사용/23505실재확인으로 보강한 t15b 신규3건은20.2초 통과, localtypes0. 추가 동일UUID 경쟁 등록은 실제201→409/23505 응답 뒤 조회검증·사진1개/finalize성공을 검사한다. 신규4+인접기존저장·세션회귀 t15c는 진행중이며 합산완료라고 기록하지 않는다.

17H 신규4건과 인접기존14건의 단일실행 t15c는18 passed(1.5분). 대상회귀이며 앱전체123건 성공을 의미하지 않는다. 저장전 등록수/최대순서 분리와 등록동일성 확인은 기존선택·세션·응답유실 재시도를 보존했다. 구현전 backend/photo44(t158)는 불변 서버계약 회귀, 최초503(t156)은 환경실패, sparse 실제DB누락(t159)은 제품Red로 구분한다. 17G전체119/1+대상1·이전APK와 합산하지 않는다. 새 이미지·의존성·schema/API/RLS·원본파일 변경없음. 이번 Android/새전체 재실행은 없으며 원본갤러리파일 손실이 아닌 선택신규사진의DB등록 누락을 보강했다.

17H t14지정정적리뷰는필수제품결함없음으로승인했다. 변경파일목록에AGENTS/상태·추적문서를동기화했고diffcheck0/최종types0,신규4를포함한단일18통과를확인했다. 독립리뷰의읽기확인과t12실행수를합산하지않는다. 커밋/푸시후t9d완료전달로이어간다.

## 17I 무효 EXIF/MediaLibrary GPS 검증 계획

TC-PHOTO-GPS-001은 기존 사진metadata/수동대표장소/첫사진·edited/날짜계약을 보강한다. readExif의91/181·NaN/Infinity 및 정상경계0/0/남서부호·날짜offset을 확인하고 photoMetadata의무효Library위치차단/유효보완/정상EXIF보존을 검사한다. 사진수신만native경계로 대체한 실제Home에서 손상GPS사진선택→수동장소확정→실제Local Storage/metadata/finalize·저장행의null EXIF와유효대표좌표를 검증한다. Android실제파일EXIF/실기기수용으로 확대하지 않는다. 17H·17G결과와 합산하지 않는다.

### 17I 중지 시점 실행 상태

EXIF 무효축 -91/-181→null 기대의대역Red(t15f) 후 readExif를보강했다. 이어무효MediaLibrary91/181이정상EXIF를덮는대역Red(t15g)를확인하고validCoordinates guard를추가했다. photos-client7+photos-picker19+실제Local photo44의단일70(t15h,9.19초)과local tsc exit0은통과했다. 이는새사진GPS UI저장수용완료가아니다.

기존photo-autofill harness에실제photos/LocalAPI저장경로를연결한t15j는첫기존case의화면진입실패1건이있었고사용자중지요청으로Ctrl+C종료(signal2)했다. 최종1 failed/1 interrupted/4 did not run이며신규GPS Local UI 저장은미실행이다. 시작문제원인은미확정이며GPS저장제품Red/Green으로계산하지않는다. 추가수정·회귀·리뷰를중지하고17I전체변경은미완료·미커밋으로남긴다. 17H33da430의18통과/서버44와합산하지않는다.

### 웹·에뮬레이터 수동 실행 확인 (2026-11-09 10:21 KST)

사용자 요청으로 실제 설정 웹을 localhost:8083에서 켰고 내장브라우저 연결이 없어 데스크톱 Chromium 창에서 직접 확인했다. 비로그인 공개홈 지도/확대·지역선택→도감, 정렬·검색지우기시정렬보존, 친구공개검색빈상태/guest팔로잉비활성, My로그인보호를확인했다.320/390/768px 가로overflow없음·현재홈이미지10/10decode·관측pageerror0. Google로그인/계정생성/사용자데이터쓰기는하지않았다.

현재worktree(17H커밋+미커밋17I)를 actual.env 개발서명APK로 새빌드/설치했다(t15n exit0,3분42초,411task). SHA256 `6427bc4d377bf1f98625e4cd6debbd0727c64f56abdf8727faca8dcb18e14420`. mytrveldex AVD/emulator-5554의기존SDK세션에서홈지도·실사진/군집/My요약·최근3행·편집generic임시입력→취소/도감3행·검색빈상태→지우기/친구내부탭왕복입력보존을확인했다. 작성generic제목→위치창실제서울검색/후보선택/핀·확정enabled→닫기후제목보존→작성취소/입력버리기를확인하고홈선택으로복귀했다. 새프로필/여행/사진/관계저장·삭제는하지않았다. 공개장소읽기HTTP는있었다. 현재앱process crash버퍼FATAL0이며장기무오류나실기기보증이아니다.

UI자동화가느린중간구간에서프로필locator한번실패후fresh화면을다시확인하고편집/취소를완료했다. 이번수동smoke를기존전체결과나17I GPS사진저장Green으로합산하지않는다. 실제파일GPS·사진업로드/저장·삭제·새OAuth·TalkBack/실기기·Play수용은추가하지않았다. 실제사용자화면/XML은/tmp만,공유가능한웹guest홈/서울위치창캡처도/tmp만보관했다. 소유Appium세션은종료하되사용자가볼수있게웹서버/Chromium·AVD/앱홈을열어두었다. 제품소스/원격schema/서버설정변경없음,중지된무한구현목표는재개하지않는다.

### 17I 미완료 검사 재개 — 저자원 순차 실행

사용자 요청으로 미완료 검사를 재개했다. t15p의process미정의/t15q의global미정의는실제photos·Expo의존성으로확장한테스트번들의환경누락이었다. 설치Expo소스의EXPO_OS/APP_MANIFEST와Metro globalThis를테스트define에명시해기존메타데이터case t15r1pass(8.7초)를확인했다. 제품GPS Red로계산하지않는다.

6건실행t15t는기존5pass/신규GPS Local저장1fail(30.9초)이었고합성문서origin에서Local요청net::ERR_FAILED(t15v)를확인했다. 신규Local case만실제Local HTTP origin을연뒤HTML을설정해주소공간/CORS영향을분리했다. 보안기능을끄거나API응답/사진압축성공을대체하지않았다. 실제GPS사진선택·수동장소·Storage/metadata/finalize/사진decode와DB nullEXIF·유효대표좌표를확인한t15w1pass(12.5초),이후신규GPS·기존metadata/세션·순서·사진저장/대표교체/삭제/비공개전환/응답유실의단일20(t15y,1.6분)이통과했다. 개별통과와20을합산하지않는다.

CPU affinity0,1/nice10/Playwright1worker로실행했고LocalMetro도max-workers1을사용했다. 웹번들준비완료확인후60초이상쉬고검사를시작했으며에뮬레이터/Gradle빌드는동시실행하지않았다. 전체backend t15z와이후전체웹·types는완료후별도기록한다. 실제Google동의/실기기/Android실파일GPS는이Local검사에포함되지않는다.

저자원 전체backend는 taskset0,1/nice10/Vitest maxWorkers1·file-parallelism해제로단독실행해21파일140 passed+외부1skip(t15z,40.32초)을확인했다. 이전17H44/17I70과중복합산하지않는다. 이후같은코드의전체웹125 예정(t160,workers1)은진행중이며완료전성공으로기록하지않는다. 현재연결실기기없음/새Google계정동의는사용자직접조작이필요하므로자동검사와별도다.

### 17I 최종 Local 자동검증 결과 (2026-11-09 10:48 KST)

현재코드의단일전체웹125 passed(t160,9.9분)/전체backend·도메인21파일140 passed+외부1skip(t15z,40.32초)을확인했다. 125는17G기준120에사진순서4/GPS저장1을추가한현재회귀이며이전119pass1fail/보정대상1을합산한결과가아니다. 대상20(t15y)·개별GPS1(t15w)·이전70/44도전체결과에중복합산하지않는다. startup환경실패(t15p/process,t15q/global)와합성origin통신실패(t15t/t15v)는중간이력으로보존한다.

신규GPS 저장은실제Home의수동장소확정→실제compressPhoto/TravelApi→Local Storage·사진등록·완료·decode/DB null EXIF를검증해앞서미완료였던Local UI검사를완료했다. 사진수신/Auth SDK/지도·장소검색선택데이터경계는대역이며전체125/140이모두실기기·실HTTP인것으로표현하지않는다. 실제새Google동의·취소/Android OAuth딥링크는 TC-EXT-004 external acceptance 1skip으로남고실기기는미연결이다. 사용자직접Google로그인가능여부를질문했으며응답없이동의를진행하지않았다. Android실파일GPS·새APK/전체동적TalkBack 수용으로확대하지않는다.

기존verification 자동변경11개는HEAD로복원하고원래미추적2개를보존했다. CPU0,1/nice10·한worker·순차실행/웹번들후60초휴식을유지했다. 프로덕션변경/실제사용자쓰기/원격배포·추가개선리뷰순환은없으며이번테스트보강과17I기존변경은미커밋으로남긴다.

### 실제 웹 Google 로그인 실패 조사 / t14 지정 읽기 리뷰 (2026-11-09 10:56 KST)

사용자 실패 제보와t14리뷰요청에따라정상로그인미검증을정정하고actual웹8083을별도브라우저에서재현했다. 실제설정backend의settings200/googleEnabled=true→authorize302→Google계정입력(/v3/signin/identifier)까지관측했고JS/provider오류는없었다. 요청redirect_to의origin/path는http://localhost:8083/auth/callback이었다. 계정입력/콜백/PKCE token교환/최종Home세션은아직미검증이며authorize정상만으로allowlist/최종복귀성공을주장하지않는다.

별도로Local54321의settings200/googleEnabled=false를확인했다. Local웹8082는테스트환경이고현재서버는종료돼있다. 이전Local검사의자동탭이사용자실패주소와일치하는지는응답대기이므로원인후보로만남긴다. 실제8083주소를기본브라우저에도열었다. 사용자실패주소/오류를질문했으며아직확정증거가없다. 원격설정/다른프로젝트로자동전환하지않았다.

t14는auth/runtime/callback/configured·Home세션/설치auth-js PKCE를읽고같은origin저장소/명시callback교환경계를확인했으며확정P1·로그인정상승인없이실제실패단계확인을요청했다. t14는추가UI/DB/기기검사를실행하지않았다. 이4개인증소스는HEAD대비변경없고추가코드/원격설정수정근거는아직없다. 실제code/token/verifier/전체authorize URL은로그·문서에기록하지않고/tmp의진단JSON도대상분류/경로/상태·코드존재여부만저장했다.


## 2026-11-09 선택형 테마 — FR-FIGMA-009 / TC-FIGMA-THEME-001

사용자 승인: 기존 디자인 1개 + Batch03 자산/Batch04 팔레트의 동일 5개 + Batch06 지도 24개를 단일 테마 버튼의 30개 선택지로 제공한다. 기본은 기존 디자인이며 원본 colors.json/PNG/GeoJSON은 변경하지 않는다. 지도24도 앱 전체 의미 토큰·메뉴·지도색을 함께 적용한다. 시안의 title/sub/tag/가상 사용자·샘플 여행·오래된 목록 구성은 주입하지 않는다.

단일 로컬 선택 ID를 ThemeProvider가 소유하고 불변 팔레트/명시적 Metro 자산맵을 공급한다. 미지원 ID는 기존 테마로 대체하고 초기 읽기와 사용자 선택의 경합·빠른 연속 저장을 보호한다. 계정 DB/API/RLS는 변경하지 않는다. module-level StyleSheet는 테마 의존 factory로 옮기며 전역 colors mutation/Proxy는 금지한다. 원형 외 테마의 표면은 절제하고 실제 사진·지도·기존 자산에 색을 집중한다. 새 폰트/반복 모션/장식은 추가하지 않는다.

테마 전환은 화면/Stack/Modal/지도/입력 key를 바꾸지 않는다. 세션·UUID·미저장 입력·edited·사진·검색/정렬/페이지·후보/핀·상세 출처/스크롤·지역/군집/카메라를 보존한다. 데이터 load/저장 effect에 theme 의존성을 추가하지 않는다. 지도는 동일 지역 ID 순서의 색 매핑을 web/native/SVG에서 공유하며 web은 기존 인스턴스 paint와 marker만 갱신한다. Native는 고정 source와 Layer paint를 갱신하고 카메라 key를 유지한다. fontScale의 기존 Text leaf key 계약은 별개로 유지한다.

수용: 30개 정의와 자산 슬롯/감성 journal-v2, 각 배경·버튼·보조문자·오류·focus 대비, 선택 저장복구/읽기경합/연속쓰기, 전환 중 작성·사진·검색/상세·열린 위치창 상태/지도 identity·카메라 보존, 320px/큰글꼴/48dp/role·선택. 기존 backend/Local HTTP/웹 회귀를 재실행한 수치와 이전125/140+skip을 분리 기록한다. Android/실기기·실제 OAuth·TalkBack은 실제 실행 전까지 미수용이며 빌드/에뮬레이터는 저자원·빌드후60초 정책을 따른다. t14 제품리뷰와 t9d 구조/리팩터링 검토를 반영하되 미완료 실행을 성공으로 합산하지 않는다.


### FR-FIGMA-009 선택형 테마 실행 기록 (2026-11-09)

- 사용자 방향 승인 후 기존1/Figma5/지도24, 합계30개를 단일 선택기에 구현했다. 원본 보존·공통 팔레트/정적 자산/현재 화면 구조·로컬 선택 저장 계약을 따른다. 날짜/친구ID/가상 여행/샘플 프로필 데이터는 주입하지 않았다. 기존 미커밋17I GPS/하네스 변경은 보존했다.
- 초기 themes.test 모듈없음은0test/환경 준비 단계이고 제품 Red로 세지 않는다. 실제 대비 Red는 ink-atlas 버튼4.169...<4.5였고 검증된 문자색 fallback으로 보강했다.
- t168 단일대상7passed(54.3초):30개 전환/로컬복구·작성입력/선택사진/열린검색창·지연초기읽기resolve/reject·직렬쓰기실패복구·dark보조버튼pointer-down/320px끝항목/48dp·실제WebGL카메라/지역/스타일로드수보존. 카메라 최초대상t165/t166은확대완료전snapshot/부동소수비교검사실패로분리하고idle이후/수치허용오차로보정했다.
- t14는secondary pressed대비/초기읽기실패세대/classic지도shadow·stampBorder P2세건을보강후지정정적승인했다. t9d의지연catch세대/불필요hook제거/Native계산공유와후속의존경로읽기확인도반영했다. 독립리뷰는읽기이며실행수에더하지않는다.
- 최초전체backend t169는141passed/1failed/1skipped(34.24초),실패는classic fill표현호환검사였다. classic get-color표현을유지하고기존색토큰을복원해최종t16b단일전체143passed/외부1skip(33.78초),후속default아바타파란배경보존후관련12passed를확인했다. 순수/대역/Local HTTP가섞인전체이며전부실HTTP라고쓰지않는다.
- 첫전체웹t16c는129passed/1failed/2미실행(10.7분). invite-session의새ThemeContext를empty UI모듈로대체한bundler interface실패이며실제초대상태행동Red가아니다. 기존단일소스ThemeContext를실제로해석하도록allowlist만확장하고폐기된색대역을제거했다. t16d단일8passed(42.7초):기존초대/계정3+프로필2+새테마3. 이를새전체132통과로합산하지않고t16f동결전체132를진행중으로둔다.
- 최종소스타입검사exit0/명시node configured+font-scale6pass,관련단위12pass. 기존기능함수save/load/choose/perform/recoverDraft/dismissInvite는HEAD와AST본문동일함을범위확인했고실행증거로합산하지않았다.
- Figma실제5홈+24지도홈의high-fidelity context/렌더와비교판상세를읽었다. 추가PNG30개는theme-manifest에서원본경로/hash/bytes를검사하고감성책v2를쓴다. 약24MiB원본이며임의PNG변환/새이미지생성/글로벌RNpatch/새의존성은없다.
- 시각확인은Local합성fixture의기존/네온홈및네온My/tmp PNG에한정했다. 앱실데이터집계·사진decode·Native전체수용을PNG만으로대체하지않는다. 실제계정화면/secret/서명URL을Git에추가하지않는다. 기존verification자동변경은전체종료후원복할예정이며현재완료선언은아니다.
- 웹export/Android빌드·실기동은아직미완료다. 저자원2CPU/Gradle worker1/에뮬레이터1536MiB·2core/빌드후60초정책을지키며동시에돌리지않는다. 새전체/실기기/TalkBack/실제Google동의완료는관측전까지미수용이다. 원격schema/DB/배포/실제사용자기록쓰기없음.


최종 동결 전체 웹 t16f는 단일132 passed(10.6분)/exit0로 종료했다. 첫 t16c129pass/1fail/2미실행과 대상t16d8을 합산한 수가 아니다. 기존 verification 자동변경을 HEAD로 복원했고 기존 사용자 untracked2개는 보존했다. 현재 웹 export와 Android 별도 검증만 남아 있다.

웹 export t16g exit0: 실제 공개 환경만 주입한 production JS/정적출력을 /tmp/mytraveldex-themes-20261109-web에 생성했다(entry2.85MB·CSS71.3kB). 원격 배포는 하지 않았다. 종료시각12:00:52 KST 이후60초 휴식 후 Android 빌드를 진행한다.

Android t16h는x86_64개발서명release자체APK를5분14초/393task(40실행353up-to-date)로빌드했다(exit0). SHA256 c6e3c3ae4862bb69ea21333df3bbbcf8ea6d9762a5e419c7547c49e3b9ec3403 /75,518,206bytes. Play서명·제출·실기기수용과다르며실기동은별도진행한다. 종료12:07:20KST뒤최소60초휴식한다.


### FR-FIGMA-009 최종 Android/정리 (2026-11-09 12:18 KST)

최종t16h APK(c6e3c3...ec3403/75,518,206bytes/개발서명/x86_64)를low AVD mytrveldex에서설치·기동했다. CPU2/RAM1536MiB/heap192·nice10/affinity0,1·snapshotload/save없음이며콜드부팅114.821초였다. boot완료전설치2회의package서비스미준비는환경대기로분리하고boot_completed=1후installSuccess를확인했다. 웹export종료12:00:52→Android빌드12:02:02,빌드종료12:07:20→AVD기동12:08:30으로각각60초이상휴식했다.

동일artifact에서기존→네온→감성→네온→테라코타→기존을확인했다. Native실제지도water색#101B32가screencap에1,192,182pixel존재하고메뉴/백팩/지도색을직접시각확인했다. 작성임시제목을입력한채테마전환하고열린위치창의generic검색입력도보존했다. 재시작없이font1→2에서위치창header/탭의확대된bounds와paint,새테마메뉴의30번째항목스크롤접근·checked=true를확인한뒤font1로복원하고창닫기/부모제목유지를확인했다. Native노드/React identity·수치camera보존/TalkBack포커스보존을이관측으로보증하지않는다(Web은별도DOM/camera수치검사). 새사진갤러리/실기기/모든30개Native전수조합검사는하지않았다.

My진입에서도테마를바꾸고감성선택후앱COLD재기동→radio checked=true로로컬선택복구를확인했다. 기본기존디자인으로되돌렸다. 기존SDK인증세션/서버읽기를사용했으며실제사용자기록/프로필을저장·삭제하거나새OAuth를수행하지않았다. 임시작성입력을버리고font1.0/자동회전1/user_rotation0을원래값으로확인했다. 현재최종프로세스log의FATAL EXCEPTION0은이관측범위이고장시간무오류보증은아니다.

실제화면/XML은/tmp한정이며GitPNG추가없음,원래verification자동변경HEAD복원,기존untracked agent-prompts/·storyboard.png보존을확인했다. 소유Appium세션만삭제하고SDK홈으로나간뒤AVD종료(exit0),소유Local웹/함수서버만정상종료했다. 기존actual8083/Supabasecore는유지한다.

최종확인: 단일전체web132(t16f,10.6분),backend143+외부1skip(t16b,33.78초),node6/types0/webexport0/APKbuild0와위대표Native관측이다. 단위/대역/실HTTP/Native/독립정적리뷰를합산하지않는다. t14지정P2보강승인·t9d리팩터링확인완료이며새전체실기기/Google동의완료/Play배포/계정삭제정책P1해결을뜻하지않는다. 코드·테마요청범위는완료했고방문자/Batch11/별도API·캐시·초대경합후보는추가착수하지않았다. 커밋·푸시는수행하지않았다.


### 2026-11-09 에뮬레이터 자원/렌더러 관측 정정

사용자 끊김 신고 후 t16k의 실행중 /proc/meminfo와hardware-qemu.ini를 읽어 실제 RAM약4GiB/heap576MiB를 확인했다. 기존1536MiB/heap192는config/CLI요청값이며실제상한을측정한수치가아니다. 이전테마Native관측의RAM표기도요청값으로읽고실제1.5GiB동작보증으로사용하지않는다. t16m은CPU3/affinity0,1,2/nice10·GPUhost(Radeon680M)로재시작했고RAM2048/heap256요청에도실제hardware4096/576을관측했다. RAM을더늘렸다고주장하지않는다. 부팅18.299초·앱기동/지도표시·현재프로세스fatal0을확인했지만상호작용FPS/끊김소멸/장시간안정성을측정한것은아니다. 앱데이터/사용자선택테마를유지하고빌드·APK재설치·DB/제품코드변경없이실행설정만바꿨다. 기존AVD config는저장소밖에백업했다.


## 2026-11-09 설정/여행도구 신규 계약 초안

사용자 신규 요청의 구현 전 기준은 [SETTINGS_DISCOVERY_SPEC](SETTINGS_DISCOVERY_SPEC.md)이다. 지도 그림자는 모든 테마에서 흰색/폭1px로 축소하고 이름 옆3선설정은 원래화면/입력을보존한다. 예약011목적지·012개인뱃지·013스타일은이초안의server/RLS/멱등/소유자/미확정상태계약으로구체화하며 t14 승인 전 제품코드를바꾸지않는다. 원문의여행자/시안의여행지는사용자확인대기이고목적지기반구현은확정전보류한다. 원격DB/배포는Local검증과별도승인대상이다.


### 설정/여행 도구 확정 범위 구현 상태

FR-UI-019 설정/TC-SETTINGS-001, TC-MAP-THEME-SHADOW-001, FR-FIGMA-012/TC-BADGE-001~004는 [설정 계약 7절](SETTINGS_DISCOVERY_SPEC.md#7-구현-및-검증-상태-2026-11-09-1312-kst)의 실행 범위를 따른다. t14 명세·지정 제품 읽기 승인과 t9d 지연 성공 P2 보강 확인을 받았다. 신규 권한·멱등/동시성·대표/지도 검사 및 웹6을 확인했고, 최종 전체 backend t16x는148통과+1skip(37.39초)이다. 전체 웹 t16v는 최종 액션 시작 전 세대 guard 보강으로53통과/1중단/84미실행에서 의도 중단했으며 최종 전체 t16w는137통과/1실패(12.9분)이며 parent-cover 선행 HTTP 응답 대기를 보강한 t16y 대상 반복3은 별도 통과(19.6초)했다. 새 전체138 Green으로 합산하지 않는다. 또한 이전132+대상6을 전체 통과로 합산하지 않는다. 여행자/목적지 확인 전 FR-FIGMA-011/013 결과는 보류 안내만 있다. Local migration 적용과 원격 미적용, 기존 APK 유지와 신규 Native 미검증을 구분한다.


## 2026-11-09 웹 우선 로그인·지도 선 장식 계약

사용자 새 요청의 기준은 [WEB_LOGIN_DESIGN_SPEC](WEB_LOGIN_DESIGN_SPEC.md)이다. 모든 테마의 기존 흰색 지도 그림자를 유지하고 PNG 비행기/배 모형을 렌더링에서 제외하며 구름·물결·비행기는 공통 흰색 SVG 선으로 표시한다. 원본 자산·테마·지도 상태·RLS/실제 사진·SDK 세션은 보존한다. 웹 로그인/콜백 디자인과 PKCE·정적 배포 경계를 t14 승인 후 구현한다. actual localhost:8083/정적 export 검증과 실제 Google 동의 성공/원격 배포를 구분하며 에뮬레이터는 재실행하지 않는다.


## 실행 결과 — 2026-11-09 웹 우선 구현

- t14 명세 승인 후 구현했고 t9d 결과·정적 배포·마지막 idle 경계 답변까지 확인했다. 추가 필수 보완/별도 리팩터링 권고는 없다.
- 지도 그림자는 기존30테마 공통 흰색1px를 재사용했다. PNG 비행기/배 모형의 런타임 require를 제거하고 공통 흰색 SVG 구름·물결·비행기로 교체했다. 원본13PNG/manifest/GeoJSON/팔레트는 보존했다.
- 로그인은 두 열/모바일 한 열, 기존 배낭 원본과600 제목·좁은 동작 영역으로 정리했다. Callback raw provider/SDK message를 노출하지 않고 기존 SDK 세션을 보존하며 복귀 때 query를 제거한다.
- actual localhost:8083에서 settings200→authorize302→Google 계정 입력 화면을 직접 확인했다. 사용자가 '로그인 후 앱 복귀 완료'라고 답변했다. 실제 Google 동의·복귀는 사용자 관측이며 token HTTP를 제가 독립 캡처한 증거로 계산하지 않는다. 자동 PKCE/challenge/verifier·cold reload 검사는 설치 SDK와 대역 Provider/token 응답을 사용한다.
- 관련 Vitest 5파일17통과(1.13초), export Node 계약2통과. SDK/디자인 focused t1713통과, 지도 t17212통과, 근접 t17731통과(2.8분)이며 서로 겹치는 검사를 합산하지 않는다.
- 최종 시각 검사에서 t179는 연속 테마 전환 뒤 classic DOM 선택과 실제 지도 paint 불일치를 재현했다(지도1실패/정적2통과). restyle이 isStyleLoaded=false에서 마지막 테마 적용을 건너뛰는 경계를 기존 지도 idle 재확인으로 보강했다. 같은 styleKey는 즉시 반환하므로 반복 paint 루프가 없고 source/Camera/생성 effect를 유지한다. t14/t9d 지정 승인, 강화 회귀 t17b1통과(7.8초)를 받았다.
- 이 보강 후 최신 production export t17c exit0, 60초 이상 휴식 후 최종 t17d는 지도12/위치창6/테마3/정적2의 단일23통과(2.0분)다. Vercel 설정을 읽는 QA 서버에서 실제 export의 callback HTML·JS/worker/shared/PNG MIME와 바이트·누락asset404·production 로컬 비밀번호 UI 부재를 확인했다. 실제 Vercel 배포 검사는 아니다. SDK54 expo serve의 callback404 관측은 성공으로 계산하지 않는다.
- 중간 TypeScript 실패는 테스트의 NodeList spread를 Array.from으로 보강했다. 최종 타입/diff 검사는 완료 결과를 따로 기록한다. 전체 backend/전체 웹을 이번 작업에서 새로 실행한 것은 아니며 이전148+skip/137+실패 등의 실행과 합산하지 않는다.
- 기록용 캡처는 실제 production 정적 guest 로그인 화면과 공개 경계/합성 빈 기록 지도다. MapLibre 기본 paint 전환300ms 뒤 촬영하며 UI 선택/실제 paint를 먼저 확인한다. 새 PNG에는 계정/email/원격 host/key/code/서명URL/사용자 사진이 없다. 기존 자동 verification PNG는 원복하고 새 web-login desktop/mobile·web-map-white-lines 세 장만 추가한다.
- 실제 배포 URL은 없으며 Vercel 배포·원격 Auth/DB 설정 변경·Android/실기기/새 APK 검증은 하지 않았다. 에뮬레이터 재실행도 없다. 미확정 여행자/스타일·기존 뱃지 정책을 확대하지 않았다.
- 작업 중 출처 미확인의 루트 Expo58 설치 변경(package.json/package-lock.json)을 발견했으나 이번 명령에는 설치가 없었으며 앱의 frontend SDK54 변경과 분리해 보존/커밋 제외한다. 기존 untracked agent-prompts/·storyboard.png도 유지한다.


최종 TypeScript exit0, Node export 계약2통과(64.5ms), git diff --check exit0를 확인했다. 실제 Google 런타임 사용과 원격 설정 변경은 다르며, 원격 Auth/DB 설정·migration·배포 및 실제 사용자 여행/프로필 수동 수정은 수행하지 않았다. 코드·명세·검증 기록은 feature/figma-assets-implementation 브랜치에 커밋/푸시하며 결과 해시는 Git 이력과 최종 전달에서 확인한다.


웹 지도 창 크기 변경 보강 TC-WEB-MAP-LAYOUT-001은 [WEB_LOGIN_DESIGN_SPEC](WEB_LOGIN_DESIGN_SPEC.md) 최신 절을 따른다. 실제 앱의 MapLibre CSS 소유/좌표 anchor와 CSS 표시 크기를 검증하고 원본 좌표·카메라·군집·Native를 보존한다. map CSS를 수동 주입한 기존 단독 회귀와 실제 no-dev/정적 앱 수용을 구분한다.


### TC-WEB-MAP-LAYOUT-001 실행 결과 — 2026-11-09

- t17g는 실제 no-dev 앱에서 CSS 미로딩/static marker와 약935px 투영 오차로2실패했다. 루트 CSS import 이동만 시도한 t17h도2실패해 채택하지 않았다. 최종 방식은 기존 prepare-maplibre/postinstall에 고정 설치본 CSS 복사를 추가하고 public/index.html에서 /vendor/maplibre/maplibre-gl.css를 전역 link로 소비하는 것이다. TravelMap 지역 import만 제거하며 좌표·anchor·offset·카메라·생성 effect·Native는 유지한다.
- CSS 연결 뒤 t17j의2실패는 현재 지도 줌에 따른 기존 라벨 크기 변화와 CSS zoom의 border 반올림을 이전 크기와 엄밀 비교한 전제였다. 실제52px 사진 본문과24px 아바타, 현재 투영 줌의11~15px 라벨 정책으로 검사한다. DOM anchor 오차2px 미만 기준은 완화하지 않았다. t17k no-dev2통과6.5초 뒤 작성자 아바타 검사도 양쪽에 추가했다.
- 최종 production export t17m exit0, 60초 이상 휴식 뒤 t17p는 실제 export 무주입 지도 resize/CSS zoom2+정적 callback/자산2의 단일4통과7.3초다. 실제 HTML link/CSS text/css·바이트와 JS/worker/shared/PNG·누락asset404를 확인했다. Expo serve는 지도 루트만 검사하고 callback은 Vercel 규칙을 읽는 기존 QA 서버에서 검사했다.
- t17q는 실제 localhost:8083을 새 guest context로 열어 합성 공개 기록/사진 응답만 제공한 무주입 지도2+기존 지도12의 단일14통과58.2초다. 창1440/390/320/1024/1440 및 CSS zoom0.8/1.25/1에서 경북과기록 DOM anchor를 별도 Mercator 투영점과 비교하고 사진52/아바타24 본문 크기를 확인했다. 기존 지도12는 CSS를 수동 주입하는 단독 검사이며 실제앱2와 구분한다. 중복 검사/이전 전체 통과를 합산하지 않는다.
- Node configured5통과129ms, frontend TypeScript exit0, diffcheck exit0. t14 제품 정적 승인 후 누락 avatar 검사를 보완했고 t9d의 추가 필수 보강/새 계층 불필요 답변을 확인했다.
- 캡처는 /tmp 합성 guest 화면만 사용하고 자동 변경된 기존 verification PNG2개는 원복했다. 새 Git 이미지·사용자 사진/계정 기록은 없다. 테스트용8082/정적8084 서버는 종료하고 actual8083은 유지한다. 에뮬레이터/Android/전체 backend·웹 회귀/실배포/원격 설정 변경은 하지 않았다. CSS zoom을 브라우저 실제 Ctrl 확대 수용으로 확대하지 않는다. 별도 루트 Expo58 package/lock/tsconfig와 기존 untracked는 보존·이번 커밋 제외한다.


### 2026-11-09 19:25 KST — 최신 actual APK 재빌드

최신 efba7fe 코드의 actual Supabase 환경 내장 APK를 저자원으로 재빌드했다. 첫 t17s는 임시 init-script가 included build의 :app을 찾는 설정 오류로9초 실패했으며 제품 Red로 계산하지 않는다. 임시 script를 app 존재 조건으로 제한하고60초 이상 휴식 후 t17t는 exit0/10분8초,411task(60실행/351재사용)로 성공했다. CPU affinity2/nice10/Gradle worker1·병렬false/Java heap1536MiB/Metro worker1·Node1536MiB를 사용했다. 빌드 뒤60초 이상 휴식하고 서명 검증·이전 APK와 인증서 동일·package com.mytraveldex.app/version1.0.0 code1/minSDK24·scheme mytraveldex·4ABI·내장JS가 build output 및 요청한 공개 서버 환경과 일치함을 확인했다. 설치파일은 저장소 밖 Downloads/MyTravelDex-20261109-efba7fe.apk(154.5MiB), SHA256 a7baca63c6075049f58b2440941dda5a709bffec3caab5dd104191e7b953c21a다. 개발 서명 자체 설치용이며 Play 제출용이 아니다. 에뮬레이터/자동설치/실기기 로그인·저장/원격 설정·migration은 실행하지 않았고 신규 badge 원격 미적용 조건은 유지한다. actual8083과 기존 별도 변경은 유지했다.


웹 홈 지도 전체 맞춤 TC-WEB-MAP-OVERVIEW-001은 [WEB_LOGIN_DESIGN_SPEC](WEB_LOGIN_DESIGN_SPEC.md) 최신 절을 따른다. 상단 앱 이름/설정/테마와 폭·중앙축을 공유하는 지도 viewport 및 기존 국내 전체 경계 맞춤·자동 전체/사용자 탐색 수명을 분리하고 Native/작성·상세·보정/데이터·권한은 유지한다.


### 웹 홈 전체 지도·상단 정렬 실행 결과 — 2026-11-09

- t14 명세 승인 후 t17w에서 실제 앱의 전체 경계가 viewport 밖으로 나가는2건 Red를 재현했다. 웹 홈만 폭min(720,가용높이*.9)/중앙으로 제한하고 KOREA_BOUNDS 전체 맞춤을 적용했다. 홈의 fill강제 maxBounds는 해제하며 minZoom3/maxZoom18은 유지한다. 위72~80/오른쪽72 및 높이별 아래 여백으로 상단 범위·조작 영역을 피한다.
- t14 제품 P2(전체화면 작성 지도를 홈으로 오판)를 보강했다. Home의 명시 homeOverview={mapHome}, false렌더 즉시auto해제/최신ref·mode effect로 홈→작성 resize 유입을 차단하고 비홈PAN_BOUNDS를 복구한다. Native/작성폭/상세·보정/지도 생성effect·key·데이터세대·사진CSS는 유지한다. t14 지정 보강 승인과 t9d 최소 구조/리팩터링 답변을 받았으며 새 계층은 없다.
- 자동overview에서만 resize-fit, 원래 사용자event와 확대/축소 버튼은auto를해제하고 전체 버튼은재개한다. 실행 증거는 확대 버튼→resize→전체복귀이며 직접drag/wheel/pinch 성공까지 확대하지 않는다. 작성 모드 보존은 실제MapLibre 컴포넌트 대역의 fitBounds 호출 검사이며 실제사용자 작성 왕복으로 합산하지 않는다.
- t17x4실패/t17y3통과1실패는 낮은 줌의 라벨 숨김/marker 정수rounding을 계측이 가정하지 못한 검사였다. 서울·제주2점의 회전 없는Mercator 공통축척을 사용해 남은 독립지역과 기록 DOM anchor를 비교하며 기존2px 기준은 유지한다. t17z4통과 뒤 t180은16통과1실패(폭onLayout직후의즉시assert), 폭·높이·bounds를 같은poll로기다린 t181은4통과11.4초다.
- 헤더 보강 전 production export t182 exit0/60초 이상휴식 뒤 t184 단일19통과1.1분(실export무주입지도4/지도대역13/정적2)을 확인했다. 추가 사용자 요청의 상단정렬 수용으로 합산하지 않는다.
- 추가 상단 요청은 t185에서 header/map 좌우200px 차이 Red를 확인했다. Home의 homeMapWidth 계산 한 곳을 web&&mapHome header와map wrapper가 공유하고 기존padding/flex-wrap/compact/48px·다른화면은 유지한다. t14/t9d 지정 읽기 승인, actual8083 t186 단일4통과11.1초다.
- 최종 header 포함 production export t187 exit0. 빌드후60초 이상휴식 뒤 t188은 단일6통과11.6초(실export 지도/크기/전체/헤더/확대복귀4+callback/자산MIME·바이트2)다. 1920x1080/1440x900/390x844/320x568/844x390의 최종폭/높이/bounds/header좌우/설정·테마 버튼 안쪽을 같은poll에서 확인했다. 사진52/아바타24 및 CSSzoom0.8/1.25/1은 유지하며 브라우저 실제Ctrl 확대와 구분한다.
- 최종 frontend TypeScript exit0/diffcheck exit0. 실제 no-dev/production guest의 합성 기록/1px 합성PNG·기존곰 자산만 사용했다. /tmp 캡처를 직접 확인했으며 흰색 합성사진은 실제풍경 품질 증거가 아니다. 새Git이미지/계정화면은 없고 자동 verification PNG2개는 원복했다. 자체8084서버 종료/actual8083 유지, 에뮬레이터·새APK·실기기·실배포·원격설정/DB쓰기·전체 backend/전체웹 재실행은 하지 않았다. 기존 루트Expo58 package/lock/tsconfig 및 untracked는 보존·커밋 제외한다. 이전 실행을 최종 전체Green으로 합산하지 않는다.


## 2026-11-10 사진 자동입력·작성·프로필·여행 도구 개편

사용자13항목의현행확정/답변대기·요구사항/TC·실행범위는 [PRODUCT_UPDATE_20261110_SPEC](PRODUCT_UPDATE_20261110_SPEC.md)을 따른다. 사진선택순서의첫유효GPS/웹실File추출/Android원본보완·수동입력보존을우선한다. 작성시지도폭/드래그접기·공개radio/헤더·온보딩·단일군집작성자·여행지랜덤/선반·스타일디자인을단계별검증한다. ID필수공개는로그인exact검색·친구요청만허용하고이름/avatar동의·목록/추천/anon·private/초안/서명URL보호를유지한다. 새서버항목은Local검증과원격별도승인/앱우선롤백으로분리하고main푸시·실배포수용은동일하지않다.

## 2026-11-10 사용자13항목 통합 개편 — 실행 중

현행 계약은 PRODUCT_UPDATE_20261110_SPEC을 따른다. 사진 대표위치는 이번 사용자 요청으로 표시 순서상 첫 유효 GPS로 변경했다. 원본 날짜/offset과 GPS 후보 완전쌍·실제 크기/순차 추출·실패 파일만 제외하는 계약을 검사한다. Web File/원본 캐시 대역과 실제 Android 수신을 구분한다.

- Photo: t18c의 metadata2건 행동 Red 이후 t18g의 parser/client/picker 단위33 통과. t18f의 1건은 DMS 변환 부동소수의 정확동등 전제로 실패한 검사이며 좌표를 제품에서 반올림하지 않고 허용 오차로 정정했다. 실제 Web File JPEG/PNG 선택→첫 유효 GPS/기간 min-max→Local Storage/metadata/finalize 저장 원좌표 및 수동 edited 보존2 통과. 원본 picker 두 번째 파일의 copy/decode 실패를 파일별로 격리하는 추가 Red2→Green19, metadata 묶음33 통과는 중복 실행으로 합산하지 않는다.
- Composer/header: 공유 지도 폭과 canvas identity, 비공개 기본/공개 radio 실제 저장, 설정→아이콘→앱이름, handle 접기/재개 후 제목·사진 보존을 검사했다. 수평/위/짧은 아래 drag가 click으로 접히던 Red를 보강했고 집중2 통과13초다. Native 실터치 수용은 아니다.
- Profile: Local status/원자 완료 RPC2 및 기존 사진HTTP44=46 통과9.96초. 비공개 탭/개행 이름 허용 Red를 regexp trim으로 보강했다. 완료 대기 Modal 차단·최초 저장/비공개 기본·reload 비반복·signout503 안내/입력 보존2 통과9.5초이며 실제 token refresh/Google 신규계정 완료를 이 검사로 주장하지 않는다. 기존 회귀 계정은 완료 fixture, 최초 설정 검사는 새 Auth 계정을 직접 생성한다.
- ID: 사용자 확정은 인증 exact ID 검색·친구 요청만 항상 허용이다. 새 최소 projection/RPC2와 기존 친구5=7 통과12.42초. private exact에서 공개 metadata503 보완실패에도 요청 가능, 새 RPC404에서도 기존 공개 목록 POST는 정상/비공개 exact는 업데이트 필요인 UI2 통과. 기존 친구 검사 실패2건은 옛 endpoint 대역이 새 exact 요청을 지연/실패시키지 못했던 검사 경계이며 새 exact RPC로 연결 후 대상2 통과11.6초다. 최종 전체 결과와 따로 기록한다.
- 도구/마커: 여행지 실17시도 후보·320px 스타일 UI와 기존 설정/뱃지 늦은 성공/UUID/계정 회귀7 통과26.1초. 방문제외 중 집계 미확정 차단/복구, 30테마 실제 버튼 대비, 스타일 pane 왕복/owner 초기화의 컴포넌트 웹3 통과28.2초다. harness의 Native 경로 선택/누락 SafeAreaProvider 실패는 제품 Red로 세지 않는다. 사진 안쪽 avatar와 군집 길게누르기 작성자 분리·기존 투영/군집3 통과11.2초, Native 렌더/핸들러 경계5 통과는 실제 MapLibre SDK pan/pinch·터치 전달/접근성 수용이 아니다.
- 전체 backend: `taskset -c 0,1 nice -n 10 npx vitest run --maxWorkers=1` exit0, **28파일/161통과+외부1skip(162),47.66초**. 외부skip은 실제 Google 동의/취소/Android 복귀다. 로그 `/tmp/mytraveldex-update13-backend.log`. TypeScript와 diff-check exit0. production export는 최초 공개 환경 미전달 `Invalid URL` 종료를 성공으로 세지 않고, 공개 URL/key만 프로세스로 주입한 재실행 exit0으로 dist를 생성했다. 이후60초 이상 휴식했다.
- 전체 웹은 현재 단일 worker/CPU2코어로 실행 중이며 완료 전 수치를 성공으로 기록하지 않는다. 원격 dry-run만 실행했고 app 환경과 linked target 일치를 확인했다. 적용 후보는 `20261109040000_badge_cabinets.sql`, `20261110100000_profile_setup.sql`, `20261110110000_contact_id.sql`의3개다. 원격 schema/실배포·새 APK/실기기 검증 완료로 확대하지 않는다.

실사진·사용자계정·원격 데이터를 QA fixture로 사용하지 않았다. 합성 JPEG/PNG·Local 전용 계정과 해당 owner의 파일/기록만 정리한다. 새로운 Git 검증 PNG 대신 tmp 캡처를 사용하고 테스트 자동 갱신한 기존 verification 이미지는 최종 커밋 전에 복원한다. 별도 루트 package/lock·untracked 사용자 파일은 작업 범위에서 제외한다.

### 18:38 KST 통합 1차 종료·기대값 보강

전체 웹 1차는 **156통과/4실패/정적artifact2skip(162),14.9분**이다. 실패는 travel의 all-invalid 새공통안내/이전main Welcome heading/기존로그인 OAuth취소 복귀버튼의 옛 기대값3건과, web-oauth SDK fixture가 새 status RPC에도[]를 반환해 정상 Gate에 차단된1건이다. 제품 gate/권한을 완화하지 않고 0/20선택·owner기록0/guest탐색·SDK동일owner 유지까지 보존한 기대값 및 완료fixture bool응답으로 보강했다. t14가 보정 방향을 읽기 확인했고 대상 **4통과17.4초**다. 이 결과를 새전체162 Green으로 합산하지 않는다.

t9d는 추가 구조 재설계가 필요 없다고 읽기 검토했고, Native Pressability 재진입에서 onPressIn이 moved 취소를 풀던 경계만 보강했다. 해당 핸들러의 이동9→재진입→long/release 억제 및 취소 후 비포인터 접근성 활성 회귀는 Red1/4→**Native5통과0.839초**다. 실제 새 touch에서만 초기화하고 비포인터 onPress는 허용한다. 미사용 import2개만 제거했다. 이 Native 좁은 수정은 웹 bundle 경로에 포함되지 않으며 Android SDK 실제 전달 수용과 구분한다. 전체 웹 재실행은 production artifact 환경을 명시해2skip도 별도로 검사할 예정이다.

### Native EXIF 실제 통합 보강 (19:13 KST)

actual Android QA는 Local54321만 연결하는 별도 release APK/새Local QA계정/합성3파일로 진행한다. CPU2/nice10/Gradle worker1·heap1536MiB/Node1536MiB/Metro1, 각 빌드 뒤60초 이상 휴식을 지킨다. AVD mytrveldex는CPU2/메모리3072MiB/host GPU로 실행하며 기존사용자앱데이터를clear하지 않는다.

1. 기본 exifr 배포본의 Node 동적 import가 Hermes에 남아 실제 APK 컴파일 실패(1분6초)했다. legacy UMD 후보는 단독Hermesc compile0이어도 PNG bytes1fail/32pass라 폐기했다.
2. upstream full source+Node import shim은 APK빌드2분14초 exit0이었지만 실제 시작에서 navigator.userAgent 없는 환경의 orientation ua.includes로 크래시했다. sourcemap으로 upstream highlevel/orientation의 시작경계를 확인했다. 이 빌드 성공을 실행 성공으로 합산하지 않는다.
3. 공식 모듈식 core/JPEG/PNG/tiff-exif/ifd0·exif·gps·interop 키사전으로 Native entry를 좁혔다. 잘못된 초기 module 경로의 조립 실패와, pick 시 interop사전 누락의 구현 오류를 검사에서 잡아 보강했다. userAgent/Node/Buffer없는 VM의 실제 bytes/pick 검사와 양parser/client/picker를 포함한34 통과 후 APK1분43초 exit0, 실제 앱시작/Local 새계정 프로필완료/원본선택 날짜minmax를 관측했다. 공식SDK의 Native 런타임과 VM 결과는 따로 판정한다.
4. 합성 PNG의 기존 IDAT CRC가 잘못돼 Android가 해당파일을 제외하고 정상사진1장/부분제외 안내를 유지했다. fixture checksum만 바로잡아 PNG verify/decode 및 실제2장 선택·2026-11-09~10 자동기간을 확인했다. 이는 제품 PNG parser 실패와 구분한다.
5. Downloads의 msf:<MediaStore ID>를 원본 picker가 놓쳐 기존MediaLibrary setRequireOriginal 위치보완이 빠진 실경계를 확인했다. 설치Expo ImagePickerUtils의 authority/msf exact 해석을 재사용하며 legacy숫자/raw/cloud ID는 추측하지 않는다. 추가 Red1/19→포함35 통과1.44초, t14/t9d 지정 정적 승인 후 최신 APK1분45초 exit0이다. 최신 실제 GPS 수신·저장/마커터치는 아직 진행 전이므로 완료로 기록하지 않는다. Native entry는 내용동일 .js로 두어 RN Gradle의 JS 입력 추적에 포함했다.

Appium의 첫 instrumentation 준비 실패는 이후 embedded session(autoLaunch=false/noReset/기존서버)으로 회복했고, 앱의 UA startup크래시와 별개 환경 이력으로 유지한다. 시스템 파일선택기에서는 QA 파일만 선택하고 계정 항목/기존 실사진을 QA로 사용하지 않는다. 원격migration/실Google/실기기/iOS 실행은 하지 않았다.


### Android 기본 사진 선택의 기존 권한 활용 (2026-11-10)

PRODUCT_UPDATE_20261110_SPEC의 추가 게이트를 따른다. Android 기본 선택은 getPermissionsAsync(false,['photo'])만 조회하며 granted && accessPrivileges==='all'인 경우에만 기존 ImagePicker legacy GET_CONTENT를 사용한다. 제한/거부/조회 실패는 modern 선택을 유지한다. 기본 버튼의 새 권한 요청·갤러리 열거는 없고, 원본 버튼만 기존 명시 권한 요청을 유지한다. Web/iOS는 변경하지 않는다. 취소·20장·세션세대·수동 입력 보존과 공급자가 제거한 GPS의 원본/검색 복구 안내를 유지한다. all/limited/denied/reject·권한 요청0회와 실제 Native 수신/저장을 별도로 검증한다.


### Native 원본 성공과 기본 선택 보강 (19:25 KST)

Downloads msf 보강 APK에서 원본 JPEG(no GPS)+PNG(GPS)를 실제 Android 시스템 파일선택기로 선택했다. 날짜11/9~10·GPS35.8151/127.1539 자동입력, 핸들 아래드래그 접기/재개 후 제목·2사진 유지, Local 실제저장1complete/사진2 및 EXIF없음/유효GPS의 각metadata를 확인했다. 신규 프로필 설정도 완료 후 cold 재시작에서 반복되지 않았다. 같은 권한의 modern 기본 선택은 QA GPS파일에서도 날짜만 있고GPS없음을 재현했으므로 이 성공과 분리한다. 실제 파일 위치권한/사진권한은 부여된 상태였다.

기본선택 추가계약을 t14와 검토하고 canonical을 동기화했다. 권한조회5·picker 옵션의 신규행동 Red6/기존29 뒤 관련39 통과1.18초다. granted/all만 legacy, 제한/거부/필드없음/조회실패 modern, 기본request0/미선택갤러리조회0·Web/iOS불변을 검사한다. t14 제품/t9d 구조 정적 승인을 받았고 새 APK 빌드는1분48초 성공했다. Native 기본경로 수신·저장은 아직 검사 전이다. 공급자가 제거한 GPS/클라우드/물리기기 수용을 보장하지 않는다.


### Android 기본 선택 실제 수용 (19:30 KST)

1분48초 새 QA APK를 빌드 뒤60초 이상 쉬고 기존 앱데이터를 보존해 설치했다. 기존전체권한에서 기본 버튼이 실제 ACTION_GET_CONTENT를 호출하는 것을 확인했다. Android37의 시스템이 이를 PhotoPickerGetContentActivity로 처리해 UI가 비슷해도 원래 modern 계약과 같은 Intent로 간주하지 않는다. QA GPS사진 선택→날짜2026-11-10/사진GPS35.81510,127.15390 자동표시→제목 Native GPS 검증2 저장을 수행했고 Local조회에서 complete·source=exif 대표좌표와사진EXIF좌표 일치를 확인했다. 이전원본2장 기록도 complete와11/9~10·각GPS존재/없음 metadata를 유지했다.

같은Native SDK 지도에 두QA기록이 군집2로 표시됐으며 700ms 길게누르기→두제목/작성자별목록이 열렸다. 비공개프로필의 작성자는 Auth이름이 아닌 여행자/기본avatar로 표시됐다. 닫은뒤 마커위240px드래그는 작성자목록을 열지 않았고 pinch조작후앱/지도는 유지됐다. 이는 한AVD의실제터치대표검사이며 모든SDK/기기/스크린리더/클라우드제공자/제한권한조합 수용은 아니다. 제한/거부/조회실패는 단위검사의modern복귀로 구분한다.


### 13항목 최종 검증 정리 (2026-11-10 19:54 KST)

- 제품 source는 main `21cc0ff`→`9849820`→`a216cf3`로 커밋·푸시했다. t14의 단계별 명세/제품 P2 보강 승인과 t9d의 구조/Native 제스처 취소·EXIF/기존권한 경로 지정 검토를 마쳤다. 추가 서비스/새 파서/갤러리 열거는 없다.
- 최종 backend는 **29파일/168통과+외부1skip(50.79초)**이고 frontend TypeScript exit0, CPU2/worker1 production Web export exit0이다. `WEB_EXPORT_DIR=frontend/dist`를 지정한 전체 Web은 **161통과/1실패(18.9분)**다. 실제 export CSS/JS/worker/shared/PNG MIME·bytes/callback 및 지도/30테마·사진 실File·ID/온보딩/작성/소셜 회귀가 포함됐다.
- 유일한 실패 TC-UI-007은 로그인 도중 신규 Gate가 포커스를 소유할 수 있는 성숙 fixture 준비조건을 분리했다. login 전 인증 POST profile_setup_status 성공응답을 등록해 body true/확인중 indicator0을 기다리고 add.focus→toBeFocused→Enter를 검사한다. Tab/실제 입력focus/ariaSnapshot/필수사진 오류·submit재활성 검사는 유지한다. **보정 후 대상 반복3통과(22.7초)**이며 t14 지정 diff 승인이다. 제품 Gate/키보드 코드는 바꾸지 않았다. 새 전체162 Green으로 합산하지 않으며 앞선 전체156/4/2skip·대상4 통과 이력도 보존한다.
- Android는 Local QA release APK에서 원본2장(noGPS JPEG+GPS PNG)의 날짜minmax/첫유효GPS와 기본 GET_CONTENT 선택의 날짜/GPS 자동입력, Local complete 저장의 대표source=exif·사진EXIF좌표 일치를 확인했다. 실제 handle 아래drag 접기/재개에 사진·제목이 유지됐고 군집700ms 길게누르기에 각기록/작성자가 표시됐다. 비동의 이름/사진은 여행자/기본avatar로 유지됐고 marker drag는 목록을 열지 않았다. pinch 후 지도는 유지됐다. 단위/VM/SDK대역을 이 실제관측에 더해 성공수로 세지 않는다.
- QA Local 계정1·여행2·연결사진3/파일6·위치와 기기 합성3파일을 정리하고 Appium 세션을 종료했다. 기존 앱데이터/실제사용자자료는 clear/delete하지 않았고 에뮬레이터는 켜두었다. 테스트가 덮은 기존 검증PNG12개는 원복해 원본자산 변경과 분리했다.
- 원격은 검토된 badge_cabinets/profile_setup/contact_id의3개 migration dry-run까지만 수행했다. 사용자 적용승인 대기이며 production에 첫프로필/인증 exact ID/신규뱃지 서버지원이 적용됐다고 주장하지 않는다. 운영·실Google 신규계정·물리Android/iOS·Google Photos 클라우드·제한권한 실선택·스크린리더는 미검증이다.


### 실제 서버용 APK 산출물 (19:57 KST)

코드 a216cf3의 실제 .env 공개설정만 주입한 release APK가 CPU2/Gradle1/Java·Node1536MiB/Metro1로1분52초에성공했다. APK번들내URL/공개key가요청target과일치하고 apksigner verify exit0이다. 빌드후60초이상휴식후 `Downloads/MyTravelDex-a216cf3.apk`(162,082,264 bytes, SHA256 `3956a55c964ce102dc8cef76d3e61bc4e5a2fa378d44fa6757bc278c3c433056`)로복사하고 adb install -r Success로기존앱데이터를유지해설치했다. 이는기본개발서명자체테스트APK이며Play제출용AAB/서명OAuth수용이아니다. QA저장은Local APK에서만수행했고 실제서버에검증여행을쓰지않았다. 실제서버용APK의새Google동의/신규프로필·원격3migration적용을완료했다고기록하지않는다.


## 2026-11-11 웹 작성·전체공개 프로필·지역 도감 계약

[WEB_PROFILE_JOURNAL_20261111_SPEC](WEB_PROFILE_JOURNAL_20261111_SPEC.md)가 기존프로필opt-in/도감기본정렬을명시대체한다. FR-MY-CREDITS-001/TC-MY-CREDITS-001(My하단전체출처·지도필수표시보존), FR-WEB-KEYBOARD-001/TC-WEB-KEYBOARD-001(Web보이는viewport/키보드·입력보존), FR-PROFILE-002/TC-PROFILE-002(전프로필·ID최소공개/본인기본RLS·여행private별개), FR-JOURNAL-002/TC-JOURNAL-002(본인complete행Switch/PATCH성공과refresh실패분리), FR-CALENDAR-001/TC-CALENDAR-001(Web표준date/Native OS8.4.4·수동입력/순수달력날짜), FR-JOURNAL-003/TC-JOURNAL-003(지역가나다그룹/그룹내start_desc/id·기존4정렬/검색/복귀)로연결한다.

공개정책은 기존3/4필드view·readerRLS/ID를 재사용하고 모든flag true/CHECKtrue·새Auth이름기본여행자/첫설정false를 같은migration에 둔다. 기존flag/이름은 client접근불가backup에보존하며 invalid비어있지않은이름/avatar는preflight전체중단한다. Auth이메일/실명/사진자동공개와타인기본profiles/private/draft/정밀EXIF노출은없다. 구버전false쓰기는원자실패하며앱만롤백해복원된다고주장하지않는다. 명시보정SQL로원flag·안전한신규false를복원하고이후수정이름/사진·ID/sequence를보존한다. Local만적용/원격별도승인과공개후즉시회수불가를명시한다. 구현·테스트수용상태는TEST_CASE최신이력에별도로기록한다.

### 2026-11-11 11:50 KST — 공개정책·도감·달력·키보드 단계 검증(진행 중)

- 공개정책 실제 Local Red 2fail→초기5pass→timestamp 롤백 결함 보강 후6pass(2.43초). 최종 보강은 별도 두 psql TX에서 migration전 시작한 editor의 같은이름 UPDATE가 table lock 뒤에 커밋되는 경합을 재현하며 updated_at<migrated_at에도 edited_after_migration=true/편집이름 보존을 확인한다. t14 SQL/rollback 읽기 승인을 받았고 원격은 적용하지 않았다.
- backend 전체의 최초18fail에는 Edge Functions 미기동에 따른 사진7건 환경실패와 이전 opt-in 정책 fixture가 섞여 있었다. Functions 복구 및 명시 정책변경 fixture를 구분해 수정했다. 최신 전체는31파일 **178pass/외부1skip(48.32초)**다. skip은 실제 외부 제공자 수용을 의미하지 않는다.
- 그룹순수함수3pass, Native OS 달력 대역3pass는 각각 실제 단말달력과 구분한다. frontend TypeScript는 frontend 작업경로에서 exit0이다. 루트의 별도 tsconfig로 실행한 오류는 프로젝트 frontend 타입검사 성공에 합산하지 않는다.
- 새 실제 Web 검사 초기5fail→5pass, switch owner2pass 후 전체해당파일 **8pass(37.8초)**. owncomplete 행switch/PATCH503·성공후refresh503/응답유실동일목표재시도/public행제거/늦은owner응답·guest/타인control없음, 기본시도그룹·수동4정렬, My링크·공개선택제거, HTML date/수동기간/사진후보존 및 합성visualViewport 열기닫기/offset/scale·입력/저장도달을 검사한다. 초기키보드Red는 앱shell높이가 가시영역보다 큰 실패이며, 수정후 중간실패는 잘못된 '내용' selector를 실제 '여행 내용'으로 고친 검증전제 보정이다.
- 별도 Android mytrveldex의 Chrome 실제 OS키보드에서 수정전 visible434/shell810/panelbottom743을 확인했다. 수정후 Appium 실제터치로 키보드를 열어 visible434.7/shell434.7/navbottom434.7을 확인했다. 내용입력·내부스크롤 뒤 저장버튼top288.3/bottom338.3이 visible498.8/navtop431.3 안에 있고 제목/내용이 보존됐다. 이 실행은 합성viewport와 별도이며 iOS Safari/실기기/핀치실제제스처의 수용 증거는 아니다. CDP page screenshot은 캡처과정에서 viewport에 영향을 줄 수 있어 실제키보드 캡처는 adb screencap으로 분리했다.
- 최신 Native OS달력 포함 APK 빌드/단말수용·기존전체Web·최종정적export·제품리뷰는 아직 진행 중이며 완료 전에 성공으로 합산하지 않는다. 이전 13항목의161pass/1fail와 대상3pass 이력은 그대로 유지한다.

### 2026-11-11 11:58 KST — 지정 제품 리뷰 보강과 실행 분리

- t14 UI P2 두건(stored avatar/중복제목 접근성이름)은 old-server false+저장GoogleURL의 취소·이름만PATCH avatar보존/true 및 duplicate-title Switch·retry의 서로다른이름/해당id PATCH를 추가해 **2Red→2pass14.2초**로 보강·정적 재승인받았다. 현재목록순번까지 label에 포함해 날짜/장소가 같은 경우도 구별한다. UUID전체를 사용자 문구에 노출하지 않는다.
- t9d 읽기에서 Android OS달력 연속활성이 generation을 바꿔 설치SDK의 기존fragment 첫 callback을 무시하는 P2를 지적했다. 실제 설치 DatePickerModule의 기존fragment update/return을 확인했고 재진입 focused **1fail/기존3pass→4pass270ms**다. opened ref를 generation 증가 전에 검사하는 한줄 보강이며 새로운 달력상태/서비스를 추가하지 않았다.
- 첫 Native OS모듈 포함 Local QA APK는7분56초/450task 중103실행으로 빌드성공했으나 마지막 P2 UI/달력재진입 보강 전 소스다. 60초 이상 휴식 후 최종 보강을 포함한 incremental 빌드를 별도 실행 중이다. 이것을 최신 Native 동작 수용으로 합산하지 않는다.
- 기존 전체Web 172개 실행은 빌드와 순차검증/휴식을 지키기 위해 **15pass/1interrupted/156미실행(3.0분)**으로 중단했다. 제품실패나 전체Green이 아니다. 종료뒤 신규가입 테스트는 DB기본이름 '여행자'를 실제 확인한 뒤 공백입력을명시해 기존이름검증을 유지하도록 준비조건을 맞췄다. 새 전체는 별도 결과로 기록한다.
- 원격 `db push --dry-run` exit0은 적용대기 badge_cabinets/profile_setup/contact_id/public_profiles 4개 확인이다. 실제push/공개정책전환은 하지 않았고 별도승인대기다.

- t9d가 Android opened 재진입 보강을 읽기 재승인했고 추가 필수 결함/새추상화 필요성 없음으로 이번 검토를 종료했다. 최신 보강 포함 Local QA APK incremental은 **1분15초/450task 중30실행**, 2026-11-11 11:59:05 KST 빌드성공이다. 첫7분56초 빌드와 구분하며 두빌드 각각60초휴식 뒤 후속검사를 진행한다.

### 2026-11-11 12:12 KST — 최신 APK 실제 Native 대표 수용

- 최종 Local QA APK를 adb install -r로 설치해 기존 앱 데이터를 초기화하지 않고 mytrveldex에서 시작·Local 테스트 로그인했다. 자동입력 중 한글 IME 문자변환/Google Password Manager overlay를 테스트준비 문제로 분리하고 계정·비밀번호를 기록하지 않았다.
- 실제 OS달력은 start 수동2024-02-29→헤더2024/Thu Feb29 확인→28선택/CANCEL 뒤29유지→재개/28/OK 뒤2024-02-28 반영을 확인했다. end 수동2024-03-01→OS헤더Fri Mar1→2/OK 뒤2024-03-02 반영도 확인했다. 실제 '잠시 접기'→'기록 만들기'→기간두값 유지가 Native XML에서 확인됐다. 앱이 Native foreground인지 별도로 확인했으며, 키보드가 열리지 않은 setValue 뒤 시스템뒤로로 앱을 떠난 자동화 시도는 성공 수용에 포함하지 않는다.
- 본인complete 검증기록1개/2x2 실제Storage사진으로 Native 도감 Switch를 표시하고 RN Native Switch의 private→public→private를 실제터치했다. 각변경후 Local DB visibility를 별도HTTP로 확인했다. 지역heading/기록식별label은 같은 Native 목록에 유지됐다. 검증계정·기록·파일은 이후 정리하며 실제사용자 자료를 변경하지 않는다.
- Native 달력/기록switch 대표수용이며 실기기/iOS/Safari·Native스크린리더·Native전체회귀·실Google·원격공개정책 적용까지 완료한 것은 아니다. 원본사진/클라우드 GPS 신규검증도 이 작업 결과에 추가하지 않는다.

### 2026-11-11 12:21 KST — 전체 Web 실패5/수정후 대상5

- 첫 완료 전체는 **165pass/5fail/2skip(14.5분)**이다. 중간tail만으로 실패가2개뿐이라고 판단하지 않으며 최종집계를 그대로 보존한다. 작성자이름 기대2개와 실제 Web root 축소창 프레임3개를 구별한다.
- 작성자2건은 제가 기대값을 넓게 치환해 신규 성숙계정 기본이름 '여행자'에 '도감 여행자'를 기다린 오류다. beforeEach/afterEach가 계정을 새로 만들고 정리하며, 같은case card label은 이미 여행자였다. :168 한assert만 복원했고 별도 프로필편집case의 도감 여행자/선택사진/항상공개/기본곰·이메일미노출 및 bounds/48px/overflow/nav/필터/재진입을 유지했다. t14가 이 범위를 읽기 승인했다.
- 실제 root3건은 setViewportSize320 직후 rAF의 새width가 반영되기 전 이전390pixel width가 부모를 넘어서는 문제였다. Web root의 maxWidth100%를 CSS 즉시상한으로 추가해 해결했으며 기존 즉시 bounds/scrollWidth/48px 검사를 poll/느슨한허용으로 바꾸지 않았다. visualViewport/offset/scale/rAF/cleanup·Native root는 유지된다. t14가 제품 한줄을 읽기승인했다.
- 보강후 같은 figma-assets/profile/profile-stamps/두viewport 기대값 대상은 **5pass25.3초**다. 이를 새 전체172Green으로 합산하지 않는다. 새export와 최종전체는 후속실행한다. 앞선 실제Chrome 키보드 수치는 이최종Web상한 보강 전 실행으로 표시하며 최신artifact의재검증으로 자동승격하지 않는다. Native APK 달력/switch 수용 뒤 보강은 Web조건부CSS뿐이므로 Native동작 변경은 없다.

### 2026-11-11 12:27 KST — 최종 소스 고정 게이트

- Web root 즉시상한을 포함한 최신 production export는12:23:23 KST 성공,60초휴식 뒤 해당 artifact를 대상으로 무주입 map-layout4 + static-web2가 **6pass13.5초**다. 실제 HTML/CSS/JS/PNG/worker/shared MIME·바이트/누락asset404·callback 복귀/production비밀번호UI부재 및 지도52/24CSSpx/독립anchor/resize·전체맞춤/헤더/탐색보존을 검사했다. Vercel 실배포·실Google 완료 증거는 아니다.
- 같은 최종 소스 frontend TypeScript exit0. backend는1worker/파일순차로 **31파일179pass/외부1skip(45.69초)**이다. Native달력연속활성의 추가1case를 포함한 새 전체 결과이며 앞선178pass와 구별한다.
- 최종전체Web은 이 소스를 고정해 다시 실행하며 완료전 Green으로 합산하지 않는다. 이전완료165pass/5fail/2skip와 보강대상5pass를 보존한다. 별도 재시작중 초기log경로충돌로 중단된7pass/1interrupted/164미실행도 최종전체 증거에 합산하지 않는다.
- Native QA는 검증완료후로그아웃·Local계정/기록/장소/Storage파일정리·기존APK install-r복원/키보드원언어복구를 수행했고 에뮬레이터는 종료하지 않았다. 변경없는원본자산/별도root package/lock·tsconfig/storyboard를 보존한다.

### 2026-11-11 12:35 KST — 최종 Web root 실제 OS키보드 재검증

최종 maxWidth100%를 포함한 Local no-dev Web 소스를 별도 새 Local 계정으로 Android Chrome에서 다시 열었다. 실제 OS키보드가 열린 상태에서 layout810/visual497.90/root497.90/navbottom497.90, 저장button top287.51/bottom337.51<navtop430.38, document가로overflow0을 독립 계측했다. 제목·내용 입력→키보드닫기→접기/재진입 값유지→UI로그아웃→해당Auth계정삭제/QA탭닫기를 실제 수행했다. OS 화면은 viewport를 바꾸는 CDP 캡처 대신 adb screencap으로 확인했다. 브라우저 계정표시가 포함될 수 있는 임시 캡처는 공유/커밋하지 않고 정리하며 치수·행동 검증 로그만 보존한다. 합성visualViewport와 별개이며 iOS Safari/실기기/실제핀치 수용으로 확대하지 않는다. 해당 실행은 최종 Web 소스의 검사이고 production export 검사6과는 별도 증거다.

### 2026-11-11 12:43 KST — 최종 완료 결과

- 동일 최종 소스의 새 전체Web은 **170pass/2skip, 실패0(14.6분)**으로 완료했다. 2skip은 WEB_EXPORT_DIR이 없는 일반런의 static-web 전용2개이며 같은 최신 production export 별도게이트6pass13.5초에 포함돼 실제 실행했다. 기존165pass/5fail/2skip와 대상5pass를 지우거나 합산하지 않는다.
- 최종backend **31파일179pass/외부1skip45.69초**, frontend타입exit0, productionexport성공/별도artifact6pass, Native달력/공개Switch 대표수용, 최신Web실제Chrome OS키보드/저장도달·접기보존을 위의 증거범위대로 구분한다. 전체172개가 한런에서 모두실행됐다고 쓰지 않는다.
- t14 명세/SQL·rollback/제품P2 및root상한 지정정적승인, t9d 달력재진입 보강정적승인을 받았다. 리뷰어는 독립테스트/원격적용을 수행한 것이 아니다.
- 새DatePicker8.4.4는 Native새빌드가 필요하다. 이번생성APK는 Local QA전용/개발서명이며 실제프로젝트 배포용APK로 제공하지 않는다. 단말검증뒤 기존 실제프로젝트APK를 데이터초기화없이 복원했고 에뮬레이터는 켜두었다. 실기기/iOS/Safari·Native스크린리더·원격Google/실Vercel배포 수용은 이번완료에 포함하지 않는다.
- 현재.env와CLI연결프로젝트가 일치함을 확인했고 dry-run은4개(badge_cabinets/profile_setup/contact_id/public_profiles)를 표시했다. 현재작업의 원격공개정책은 아직 적용하지 않았다. 운영전환은 AGENTS/SPEC의 별도승인 경계와 검토된롤백SQL을 따른다. 기존root package/lock·untracked원본은 커밋에서 제외한다.

## 2026-11-11 18:23 KST — 업로드 보관본 GPS 재등록 진단

사용자가 확인 대상을 휴대폰 갤러리 원본이 아닌 ‘앱에 이미 업로드한 사진’으로 지정했다. 배포 페이지/JS를 읽어 현재 설정된 backend와 일치하고 파일 bytes/EXIF GPS 파싱 코드가 배포본에도 있음을 확인했다. 운영 데이터에는 조회만 수행했고 재등록 저장은 임시 Local 계정에서 검증했다. 제품 코드·스키마·기존 기록은 변경하지 않았다.

- 운영 사진 조회는 전체 count=10/수신10으로 누락이 없었다. original_path의 보관본 10개를 그대로 받아 exifr 및 Pillow GPS IFD를 교차 검사했다. 파일 내부 GPS는 **0/10**, 촬영일 EXIF도 **0/10**이었다. 한 파일에는 ExifOffset/ExifVersion만 있었고 GPS IFD/XMP는 없었다. DB 사진 EXIF GPS는 **3/10**에 따로 존재했다. 보관본은 업로드 전 갤러리 원본과 구분한다.
- 실제 Android Chrome에 보관본 10개를 재선택시켰고, input File의 SHA-256이 내려받은 보관본과 **10/10 일치**했다. GPS 자동입력·자동 역주소 요청은 없었다. 위치 없이 저장은 요청 생성 전에 차단됐으며, 명시적 수동 장소를 선택한 뒤 저장한 Local 기록의 사진 요청·DB EXIF GPS는 모두 **null 10/10**이었다.
- GPSEXIF가 포함된 기존 metadataPhoto 합성 JPEG를 양성 대조로 사용했다. 같은 Chrome에서 GPS 자동입력, locations의 source=exif/좌표, photos의 EXIF 좌표 전달과 DB 저장이 파일 파싱 값과 일치했다. 이 대조 사진도 compressPhoto를 거쳐 저장한 JPEG 파일 자체에는 GPS가 없고 DB에는 GPS가 남았다. 따라서 파싱 미구현/사이트 현재위치 권한 문제로 이 보관본 재등록 결과를 설명하지 않는다.
- Chrome File chooser를 자동화에서 가로채 File을 전달한 검사다. **Android OS 사진 선택기의 GPS 제거/원본 갤러리 선택·실기기 수용을 검증한 것은 아니다.** 새 개인 사진을 촬영하거나 기존 운영 기록을 수정·삭제하지 않았고, 기존 개인 사진/좌표/계정·Storage 경로는 로그·커밋에 넣지 않았다.
- 초기 진단 스크립트는 위치 검증 뒤 자동으로 열린 LocationPicker를 다시 열려다 중단됐고, 다음 실행은 저장소의 일반 jeonju.jpg에 GPS가 있다고 가정한 양성 대조 준비 오류로 중단됐다. 이 둘은 제품 Red가 아니다. 준비조건을 맞춘 최종 실행은 실제 보관본 10개와 EXIF 포함 대조 JPEG의 재등록·요청·Local 저장 확인을 모두 통과했다. 모든 실행의 임시 Local 업로드/기록/계정은 정리했다.
- 진단용 실제 사진 복사본은 검증 후 삭제한다. 제품의 압축 보관본과 DB 메타데이터 분리 구조를 확인한 결과이며, 보관본 파일만 재선택해서 DB GPS를 복원하는 기능은 이번에 추가하지 않았다.

## 2026-11-11 18:36 KST — Pictures_data 원본 폴더 GPS 사전 검사

사용자가 `/home/jh-mac/Pictures/Pictures_data`의 사진에 위치가 있으면 자동입력을 검사하고, 없으면 검사하지 말라고 지정했다. 폴더의 JPEG 6개를 읽기 전용으로 확인했다.

- exifr 전체 메타데이터 검사에서 6개 모두 GPS 태그는 존재하지만 유한한 위·경도 좌표로 변환되지 않았다. 촬영일 정보는 6개 모두 있었다.
- Pillow의 GPS IFD를 독립적으로 확인하니 모든 사진에서 위도/경도의 도·분·초 3성분이 각각 **분자0/분모0**, 방향 N/S/E/W도 없었다. 유효한 0도 좌표가 아니라 계산 불가능한 빈 GPS 필드다.
- 사용자 조건에 따라 **앱 자동입력·재등록·업로드·저장 테스트는 실행하지 않았다.** 파일만으로 GPS가 언제/어디에서 비워졌는지는 확정하지 않는다. 원본 이미지·제품 코드·DB·권한은 변경하지 않았다.

## 2026-11-11 18:50 KST — USB 복사 Pictures_data GPS 확인·자동입력

사용자가 같은 폴더에 USB로 다시 옮긴 사진을 확인해 달라고 했고, 앞선 ‘GPS가 있으면 자동입력 검사’ 조건이 충족되어 후속 검증을 수행했다.

- 현재 JPEG **25개 모두** exifr에서 유효한 위·경도/촬영일을 읽었고, Pillow GPS IFD의 DMS와 N/S/E/W도 모두 유효했다. 이전 공유 경로 사본 6개와 같은 이름의 파일은 bytes가 달라졌으며, 이번 USB 사본에서는 6개 모두 좌표가 정상이다. 이전의 빈 GPS 판정과 이번 정상 원본 판정을 혼동하지 않는다. 공유·Drive 업로드·다운로드 중 정확히 어느 단계가 GPS를 비웠는지는 이 비교만으로 확정하지 않는다.
- 현재 Android 에뮬레이터가 연결되지 않아 새로 기동하지 않았고, 저자원 Chromium의 모바일 viewport390×844에서 앱을 검증했다. 파일25개는 선택제한20장을 지키도록10/10/5로 나눴다. 모든 input File의 SHA-256이 원본25개와 일치했다.
- **3묶음 모두** 첫 사진 GPS의 대표 위치 자동입력과 촬영일min/max 자동입력이 일치했다. **25/25** 사진의 요청 EXIF 좌표와 Local DB 저장 좌표가 파일 GPS와 일치했다. locations는 source=exif와 각 묶음 첫 사진 좌표를 유지했다. 주소 보완은 외부 전송 대신 대역으로 두었으며 실제 주소 변환 품질은 수용하지 않는다.
- 임시 Local 계정/기록3개/업로드와 Storage사진을 정리했다. 원본25개의 사후 SHA-256이 사전 값과 일치하며 제품 코드·운영 DB는 변경하지 않았다. 실제 개인 좌표/사진/계정/Storage 경로는 결과 로그나 커밋에 넣지 않는다.
- 모바일 viewport 브라우저 검사이며 **실제 Android Chrome·OS 사진 선택기의 위치정보 제거 여부·실휴대폰 검증은 아니다.** File chooser를 가로채 동일 File bytes로 파싱·입력·저장을 검사했다. 초기 Android 연결 시도는 adb 대상 없음/CDP 연결 거부로 중단 후 Local 임시계정을 정리했으며, 제품 실패로 계산하지 않는다.


## 2026-11-11 웹 기본 원본 파일 선택

FR-PHOTO-WEB-FILE-001 / TC-PHOTO-WEB-FILE-001은 [명세](WEB_ORIGINAL_PICKER_SPEC.md)를 따른다. Web 사진 선택만 일반 파일 선택으로 전환하며 JPEG/PNG·20장·실제20MiB·파일별 격리/기존 작성·수동입력·계정세대를 보존한다. Native/API/DB/권한·환경은 변경하지 않는다. 실제 파일경로/제공자 GPS 보존/Android OS 선택기 강제는 보장하지 않는다.

- 웹 원본선택 사전 Red: picker unit 20pass/3fail(Web 분기 부재), 실제 no-dev 파일입력 accept=,image/*로 * / * 기대 실패1을 확인했다. 최초 ElementHandle에 Locator matcher를 호출한 검사오류는 제품 Red에서 제외하고 getAttribute 검사로 보정했다.

- 구현 중 RNWeb getSize callback-only를 await하는 호환오류로 Web3fail. Native는 유지하고 Web만 callback Promise로 수정했다. 수정 후 picker/client/parser unit44pass 및 Web photo-metadata3pass(14.3초): 실제 */*·multiple, File JPEG/PNG GPS·기간/Local 저장, manual edited, 혼합실패·전부실패·21장·cancel 기존선택보존. t14 제품 지정 정적 승인. 실제 폰 선택기/Google 포토 GPS 보존은 미검증이다.

- t9d 지정 정적 승인: 추가 구조/필수수정 없음. 실행은 t12 결과로 구분. Native 기존 선택경로를 포함한 관련 unit44pass, frontend tsc exit0, 실제 Local no-dev travel/photo-order36pass(2.7분). 전체 Web 전체Green으로 확대하지 않는다.

- 최종 focused3pass(15.3초)는 실패·취소·21장 뒤 기존 File/object URL을 보존한 채 실제 Local 저장/사진1개 확인까지 포함한다. 전 단계3pass(14.3초)와 별도로 기록한다.

- 최종 production export exit0(2026-11-11T10:16:18Z), 빌드 후60초 이상 대기 뒤 해당 artifact static2pass(5.0초): callback/JS/CSS/worker/shared/PNG 실제bytes·MIME/누락404·production callback UI. 배포사이트/실휴대폰 chooser/Google 포토 GPS 수용은 아니다. 제품 변경은 Web picker와 안내뿐이며 원격/Native/기존 원본사진은 변경하지 않았다.


## 2026-11-12 Android 사진 GPS 선택 보존

FR-PHOTO-GPS-PICKER-001 / TC-PHOTO-GPS-PICKER-001은 [명세](ANDROID_PHOTO_GPS_SPEC.md)를 따른다. 별도 사진전용 브랜치/t14 리뷰만 사용하며 Web 일반파일·Native 기존 SDK 원본/권한 경로를 비교·보강한다. 압축전 실제metadata·수동검색/edited·세대/UUID·JPEG/PNG 검증을 유지한다. 실제 Android Chrome OS picker/앱/Google 포토/파일 및 대역 결과를 분리하고 제거된 GPS 복원을 주장하지 않는다. main/원격/서버·타기능은 변경하지 않는다.

Native 클라우드 실제실패 뒤의 보강은 ANDROID_PHOTO_GPS_SPEC Native 플랫폼 요청 절을 따른다. 지원OS+EXIF 요청일 때만 기존 ImagePicker Intent에 플랫폼 위치metadata 요청을 연결하며 구OS/원본/Web/iOS·사용자동의·수동복구를 유지한다. Expo prebuild의 제한된 멱등patch/소스불일치빌드중단 및 실제Native 수용을 분리한다. SDK업그레이드/새NativeModule/서버변경은 없다.

### 2026-11-12 사진 선택 GPS 비교 — 중간 증거

- `fix/android-photo-gps`에서 사진 위치만 작업하며 t14 명세/최소JS/플랫폼Intent 지정 정적 승인을 받았다. t9d는 사용자 지시로 제외했다. main/원격 자료는 변경하지 않는다.
- 코드 추적: Home.choose의 photoMetadata가 먼저 실행되고 save의 compressPhoto는 이후다. 기존 capture calendar/UTC offset·수동edited·epoch·원본·RLS/UUID를 유지한다.
- 설치 Chrome149/Android37.2의 실제 OS PhotoPicker에서 Google포토 첫째/둘째 사진은 촬영일이 있으나 GPS가 없었다. 둘째는 image/* 수신304500바이트/혼합 아닌 필터없음 파일제공자304322바이트, 첫째는 image/*2319249바이트/필터없음1033532바이트로 수신파일이 다르다. Google 포토 화면의 위치표시를 EXIF가 있다는 증거로 간주하지 않는다. Google포토 최초 legacy선택의 File미수신 시도는 후속 정상File수신/메타데이터판정과 분리한다.
- 사용자 지정 원본 두 장에서 GPS/촬영일을 사전 확인하고 별도Downloads검증폴더에 복사했다. Chrome의 현재*/*와 accept없음으로 같은 첫 원본을 실제 OS선택한 결과 bytes size1476165/MIME image/jpeg·SHA256/날짜/GPS 모두 같았다. 혼합MIME와accept없음/current*/*는DocumentsUI를열었고 image/*는PhotoPicker를열었다. Web type=[]로 바꾸면 개선된다는 근거가 없어 기존*/*를 유지한다. Chrome의 카메라 권한 요청은 거절했으며 사진 카메라 기능을 추가하지 않는다.
- 최초 original 기본 후보 APK에서 원본1장의 GPS/기간 자동입력→실제Local저장→locations.source=exif 및 대표/사진GPS가 원본과 일치했다. 이 DocumentPicker는 ACTION_OPEN_DOCUMENT여서 이번 기기에서 Google포토항목이 없어 후보를 폐기했다. 원본 기능 성공을 최종system 경로 수용으로 합산하지 않는다.
- 최종JS system 기본+기존photo/ACCESS_MEDIA_LOCATION 권한요청(all확인)으로도 GET_CONTENT가PhotoPickerGetContentActivity로intercept돼 클라우드2장GPS가 없었다. 플랫폼 요청extra 보강의 근거이며 앱 클라우드 성공은 아직 아니다.
- 권한요청 예외 Red1/15pass→관련unit45pass. 실제 Home대역은 Android권한 요청true/대기중계정전환뒤picker0회를 포함해 Red1→7pass(3.2분); 이는 Native OS권한UI 수용과 구분한다. 실제Local Web의 File/GPS/기간/저장·edited·실패/취소·비교페이지4pass(58.3초), frontend types exit0.
- ImagePicker Intent 보강 Node검사2Red→2pass, 실제설치원본/패치변조·다른버전거부/멱등을 확인했다. 분리한 임시 프로젝트의 clean prebuild 및 반복clean prebuild 성공, 실제프로젝트보존prebuild 성공. SDK 소스문자열검사를 Kotlin컴파일이나사용자동의 성공으로 확대하지 않으며 최신플랫폼APK는 후속 검증이다.

- 첫플랫폼패치후보 APK는prebuilt Expo publication 때문에SDK compile task와위치요청문자열이없어패치수용증거에서제외했다. 설치공식buildFromSource를expo-image-picker 한모듈만지정하고등록검사Red1→Node3pass, 실제 :expo-image-picker:compileReleaseKotlin 실행을포함한새APK는2분7초/487tasks로빌드성공했다(2026-11-12T04:05:25Z). 후속기기동의/수신검사는별도다.

- source-build최종APK 내부DEX에위치요청필드문자열포함을확인(이전prebuilt후보false→최종true). 실제AndroidPhotoPicker에Include location info? 동의UI가나타나위치포함을허용했다. 동일Google포토첫2사진중첫사진은GPS자동입력/실제Local저장에성공했고둘째사진은GPS없음/두사진촬영일있음으로구분했다. 대표위치는첫유효사진EXIF와일치하며photos2개/complete/source=exif를확인했다.
- 재선택에서Location included 버튼을Location not included로전환한뒤첫사진을고르면GPS는없지만사진1장과두날짜가유지되고수동위치검색창의장소명/주소입력도열렸다. Android사진위치권한을한차례revoke한후정상권한요청에서재허용됐음을확인했으며위치공유거절수용은PhotoPicker의명시UI선택으로검증했다. 단순권한revoke를거절수용으로계산하지않는다.

### 2026-11-12 최종 기기 수용

- Source-build 최종 APK의 별도 원본 버튼으로 지정폴더 두번째사진을 다시 골라 GPS/촬영일자동입력과complete저장을확인했다. 대표/사진EXIF GPS·source=exif·여행시작/끝/촬영일이그원본과일치했다. 최초후보의첫원본성공과최종두번째원본회귀는별도다.
- 실제 Android Chrome149의 localhost:8082 앱에서도 OS 파일선택기로 첫원본을골라 GPS·기간자동입력→Localcomplete저장→대표/사진GPS·날짜일치를확인했다. 일반 PC viewport나File chooser 주입을이실제OS수용으로바꿔계산하지않는다.
- 같은실제Chrome앱의현재*/*→Google포토첫사진선택은사진1장/촬영일은들어오지만대표위치는비어있었다. 사용자가수동장소검색/후보상세/명시확정을거쳐저장하면대표위치는그공개검증좌표/source=geoapify이고사진GPS는null/촬영일은유지됐다. 위치검색제공자는로컬대역이므로외부Geoapify주소품질까지수용하지않는다.
- 첫Chrome수동창열기시도는Target crashed로중단돼완료에합산하지않았다. 검증용Native앱을백그라운드종료하고자신의비교탭을닫은후새검증탭에서재선택/수동창/저장이성공했다. 메모리원인을확정하거나제품파서오류로계산하지않는다. Android NFC서비스의반복종료로그는GPS수신성공증거와무관하다.
- Native·Chrome 운영계정/운영기록·사진원본은변경하지않았으며, Local검증계정과검증복사본만사용했다. 실제Google포토화면의메타데이터동의/거부와실수신/저장까지검사했지만 실휴대폰·구버전OS·iOS의실행수용은아니다. 지원API없는OS는코드상기존경로유지이며실기기증거와구분한다.

- 최종 t14 buildFromSource 구현/명세·제품 정적 승인: 필수수정 없음. reviewer의 독립실행이 아니라 t12의 실행증거로 구분한다. Node plugin3+export2=5pass, frontend types exit0, production export exit0(2026-11-12T04:34:09.762Z) 후60초이상대기, 실제artifact static2pass(5.3초). 전체suite/실Vercel배포/실휴대폰수용으로합산하지않는다. frontend 의존성버전과lock root목록일치도확인했다.
- Local 검증기록5개/사진6개와 검증계정·Storage·기기복사본을정리했고PC원본사진SHA256불변을확인했다. 운영원격은변경하지않았다. Native/Chrome 검증로그인도종료했다.
- 시험 종료 후 기존설치APK를데이터초기화없이재설치했고에뮬레이터는유지했다. 이번Local검증용APK를운영프로젝트용새APK로표현하지않는다. 검증용Web/비교/함수서버만종료하고기존Supabase는유지했다.

### 2026-11-12 실제 서버 연결 APK 전달

- 사용자 재빌드 요청에 따라 사진GPS브랜치 fdbafdb에서 android:configured 실행. 실제.env의 Auth/GoogleProvider 활성·기본테이블HTTP200 확인 후prebuild/assembleRelease 성공(Gradle1분23초/487tasks). 에뮬레이터설치성공, APK162301972bytes, apksigner verify exit0, 실제설정URL/DEX 위치요청필드포함을값노출없이검증했다.
- 전달파일: /home/jh-mac/Downloads/MyTravelDex-photo-gps-fdbafdb.apk. SHA256: 4d9e33d2c8be76599f22f2c1d948792cf0962e1dd07003510fa96ebd82199ae6. 이전LocalQA APK와별개이며개발서명테스트APK다. 운영Google로그인/실휴대폰사진/GPS·Play제출수용은이번빌드성공으로대체하지않는다. main/원격설정/기존외부변경은유지했다.


## 2026-11-12 SVG 지도·단일 디자인 전환

FR-SVG-MAP-001 / TC-SVG-MAP-001은 [승인계획 명세](SVG_MAP_REDESIGN_SPEC.md)를 따른다. Web/Android 전체SVG교체·지역중심지도·기록기반방문·2026-04-01 실제17시도·255시군구경계·전체화이트아쿠아단일UI가 이전MapLibre/30테마/원팔레트보존의 런타임계약을 대체한다. 원본자료/사용자데이터·Geoapify·Auth·사진·상태보호는 유지한다. DB/API 변경없음. 데이터확보·t14리뷰·단계별실행수용 전에는 구현완료로 간주하지 않는다.


### 2026-11-12 SVG 전환 중간 실행 (아직 전체 수용 아님)
- 지정 t14 P1 핀치/시군구 전달, P2 홈 복귀 보강 정적 승인. Chromium 실제 touch 1→2 확대/축소→1 이동은 보정 callback0으로 통과. 지도/실앱 5pass 뒤 중구 기대 code를 11020으로 잘못 쓴 1fail은 실제 원자료11140으로 정정, 복귀·스크롤/owner회귀1pass(8.0초)를 별도 기록한다.
- 자료/투영·Native SSR·단일팔레트 대비·기존 지역집계15pass. 최초 전체 backend는 준비중 네트워크 hook2fail + 폐기된 project를 참조한 stamp검사1fail /165pass/7skip. stamp를 실제SVG 17개/모든 ring/viewport검사로 이관한 단일worker 전체는 **30파일172pass/1skip,51.36초**. 외부 skip은 실행성공에 합산하지 않는다.
- TypeScript exit0, production환경/export설정·Native plugin등록 Node검사 exit0. 새 Android/source build·artifact·실제 터치/저장·전체 UI는 이후 완료 결과로 별도 기록한다. 기존 MapLibre/30테마 Green은 현 SVG 수용으로 합산하지 않는다.

### SVG 후속 실제 수용 (2026-11-12, t12 실행)
- 서버가 종료된 상태에서 시작한 첫 Web run은 연결 실패로 중단했으며 제품 Red로 계산하지 않는다. 서버/Local functions 재기동 뒤 SVG/작성/도구/위치 focused는 17pass/1fail(3.5분): 저장·재조회·실사진은 통과했으나 종료된 미리보기의 장소명/중간 버튼 기대가 남았다. 장소명은 직접 상세에 보존하고 중간 클릭만 제거했다.
- 후속 location-picker/onboarding/photo-metadata/refactor/settings/web-profile-journal: **33pass, 5.2분**. 실제 Local 사진·위치 저장, reload 방문색, 늦은응답/계정전환, EXIF·수동입력, 프로필·뱃지·공개범위·키보드 대역을 포함한다. 전체 Web Green과 구분한다.
- Android 첫 SVG QA x86_64/Local APK: assembleRelease 성공4분41초(430tasks), generated autolinking에 MapLibre 없음. 빌드 후60초 이상 휴식. 기존 실제 APK는 저장소 밖에 복구본 보관. 전국/제주/도서 표시·서울→중구·핀치 확대·스탬프 윤곽을 실제 에뮬레이터에서 확인했다. 탐색 후 PSS261891KiB(약256MiB); activity cold1574ms는 JS 준비시간과 다르다.
- Native 위치보정: 실제 pinch/pan 후 좌표요청0, 단일tap은 역투영 요청 발생. 화면bounds/density와 d3 기대투영의 오차 약7.1e-7dp. 로컬 주소 응답 대역을 사용했고 외부 Geoapify 품질 증거가 아니다. 실제 DocumentPicker 테스트JPEG→수동 날짜→확정한 위치→Local Storage/완료저장: 기록1/사진1/private/complete/원좌표와 날짜일치. 실휴대폰/iOS 수용은 아니다. 이 APK는 잔여 로그인 자동검색 cleanup 전이므로 최종 APK 재빌드와 구분한다.
- Native 자동화의 첫 adb 텍스트 입력은 일부문자 누락으로 로그인 실패했고 Appium 입력으로 보정했다. raw W3C 다중터치 명령은 드라이버가 거절하여 제품실패로 세지 않는다. 표준 pinch와pan은 실행했다. 1→2→1 전환 자체는 Chromium touch 회귀와 코드 리뷰 증거다.
- design/travel 중간 run은 종료한 사진핀/군집/preview selector 및 화면 밖 버튼 mouse-down 전제로 실패/중단했다. 실제 사진·갤러리·지연응답 검사를 지역행→직접상세 흐름으로 옮겼고, pointer-down 전 화면내 준비조건을 추가한다. 기존 .98 scale/48px/키보드/페이지 기준은 유지하며 후속 결과는 별도 기록한다.

- 상세 읽기 보류→홈→같은 지역행 재진입→새 갤러리2/2→옛403 body를 앱이 소비한 뒤 다음task까지 관찰→2/2/오류없음. 별도 mutation 보류 중 navigate/행클릭은 새 상세 GET·중복 mutation을 시작하지 않는다. 초기 교착 Red와 보강후 결과를 분리한다.

- design/travel 수정전 실행 **37pass/1fail(4.1분)**: 실제 상세읽기 busy가 취소되지 않아 홈 재진입이 막히는 제품경계였다. t14 P1/P2 후 상세읽기 소유권만 취소하도록 수정했고 mutation busy는 유지했다. 테스트도403 body 실제소비/다음task 완료 후 결과를 판정한다. 새 focused와 전체38/39 성공으로 합산하지 않는다.

- 상세읽기 보강 후 design/refactor/svg-app focused **15pass(2.3분)**, TypeScript exit0. 실제 body 소비/다음task 뒤 옛403격리, pending PATCH 중 상세GET0/PATCH1·실제DB저장, 계정세대·초안보존·지역복귀를 확인했다. t14 지정 P1/P2 정적재검토 승인과 실행증거를 구분한다.

- 최종 cleanup/상세읽기 보강 포함 Native QA APK: assembleRelease **2분22초/430tasks 성공**, 빌드후60초휴식, 설치성공. 실제 재시작 후 저장된 방문색/전국SVG·핀치확대·지역행상세의실사진/장소/기간·목록으로홈복귀 확인. Local기록1/사진1/private complete/좌표와기간 일치 재확인, 현재앱PID의 AndroidRuntime/ReactNativeJS error0. 상세탐색 PSS280643KiB(약274MiB). activity cold728ms는JS준비시간이아니며실휴대폰성능보장이아니다. 기존5곳자동검색은최종시작요청에없다.

### SVG 최종 산출물·종료 (2026-11-12)
- production export exit0 후60초휴식. 실제export 대상 svg-app2/static-web2 **4pass(8.5초)**: 17시도/선택시군구·320/390/가로844/1440·국내전체경계/키보드버튼·지역도감필터/상세복귀, callback전용fallback·실제JS/PNG MIME/bytes·누락asset404·production비밀번호UI부재. 실Vercel배포/운영OAuth재검증은 아니다.
- 주JS19,579,238bytes/gzip7,362,827bytes. 원본정밀경계를단순화하지않은용량비용을명시하며모바일저속망/저사양성능을보장하지않는다. Native PSS/Activity시작과브라우저focused시간은측정한환경의관측이며JS완전준비/모든기기기준이아니다.
- 최종15pass·artifact4pass와이전backend172pass1skip/보존33pass·travel37pass1fail은각실행증거로남긴다. 전체Websuite를최종전체Green으로합산하지않는다. t14는지정코드정적승인이고실행은t12수행이다.
- LocalQA로그아웃·기록1/사진1/관련Storage·위치/계정/기기fixture만정리했다. 원래설치APK를데이터초기화없이복구하고에뮬레이터는유지한다. 자신이실행한Web/함수/프록시만종료·ADB54321직결복구. 원격DB/배포/실사용데이터변경없음.
- 실휴대폰/iOS, Native손가락1→2→1정확전환·스크린리더, 외부Geoapify검색품질 및production배포는별도미검증이다. Native실제pinch/pan/수동보정/사진저장과Web CDP전환은각각기록한범위로수용한다.


## 2026-11-12 SVG 지역명 표시

FR-SVG-MAP-LABEL-001 / TC-SVG-MAP-LABEL-001은 [지역명 명세](SVG_MAP_LABELS_SPEC.md)를 따른다. 공통 SVG text의 전국17시도는 코드별 명시약칭으로, 선택시도의모든시군구는 실제 GeoJSON 원문으로 표시한다. 내부기준점/작은지역우선충돌조정·긴이름줄바꿈·화면글자크기/투영유지·필요한가는연결선으로가독성을보강한다. 지도클릭/방문색/좌표·API/DB/권한은변경하지않는다.

### SVG 지역명 실행 결과 (2026-11-12, t12)
- 초기Web라벨0개로Red. 실제272개geometry내부anchor·largest island/hole/울릉·전체이름/범위·화면밖비강제배치와Native SSR/기존투영7pass(1.96초), frontend types exit0.
- 공통SVG Web5pass(43.6초): 전국320/390/1440 전체17명, 모든시도의실제시군구전체명/개수·bbox겹침0, 제주글자위좌표클릭/확대, 기존방문색·키보드·보정·핀치1→2→1·복귀. Native SSR은라벨17노드존재검사이며실제Android글자/halo/터치수용은아니다.
- t14 P2의좁은시군구검사를보강:320x568 서울25/경기도전체의각라벨viewport/10px이상/전체명·bbox겹침0 및스크린샷확인. 중간1fail은320→1440직후낡은레이아웃좌표의제주클릭이었다. SVG viewBox/host크기일치후기존좌표클릭을유지한최종라벨1pass(18.6초). 원래5pass와별도실행이다.
- 실제 no-dev localhost8083 앱 svg-app2pass(8.9초): 전국17/서울25실SVG text소비,320/390/844가로/1440반응형·도감필터/상세복귀. 공개데이터는테스트대역으로실계정쓰기없음. actual앱스크린샷도확인했다. 낮은화면에서나라지도면적이작아지므로연결선/여백배치가늘어나며모든크기에서글자전체가자기경계안에있다는보장은하지않는다. 화면상충돌과geometry기준점내부검사는별개다.
- t14명세/제품/검사P2보강정적승인. Native실기기/새APK·production export/실배포는이번라벨작업에서실행하지않았으며이전SVG검증을새라벨수용으로합산하지않는다. DB/API/의존성/원본경계·사용자데이터변경없음. 실행중인8083웹은유지한다.


## 2026-11-12 SVG 바다 배경

FR-SVG-OCEAN-001 / TC-SVG-OCEAN-001은 [바다 배경 명세](SVG_OCEAN_SPEC.md)를 따른다. 기존 GeoJSON 국내육지 윤곽에서 사전 생성한 2048² PNG 한 장을 SVG Image로 배치한다. 전국은 기존17육지가, 상세는 원본전체육지의 불투명host색 벡터차폐가 바다색을 가린다. SVG Mask/실시간색상path는 사용하지 않는다. palette5색/현재투영·카메라/원본육지·방문색/지역명·입력·DB/API는보존한다. 실제수심이아닌디자인이며원본자료를변경하지않는다. Web/Native실행·자산/메모리비용·실배포미검증은별도기록한다.

### 2026-11-12 바다 배경 실행 이력 (FR/TC-SVG-OCEAN-001·002)

- t14 명세 및 제품 지정 정적 승인. 직접 실행 수치는 t12이며 독립 실행 승인과 구분한다.
- 최초 배경 없음 Web Red 1fail. 최초 단위/SSR 6pass/1fail은 path 총개수에 새 마스크/색상층을 포함한 검사 전제이며 실제 map-region path만 17개로 좁힌 후 4files/8pass(2.25초), frontend tsc exit0.
- 초기 큰 buffer 일괄 생성은 약4.6GB에서 종료했다. 순차 생성으로 대체하여128층 자산2,429,451bytes/gzip723,934bytes, 약4.5초/최대RSS102724KiB. 원본17GeoJSON hash 불변. 64층은 Web에서 띠가 보여 미채택했고128층 화면은 훨씬 부드러운 연결을 확인했다. 모든디스플레이에서 띠0을 보증하지 않는다.
- 첫 Web 전체4pass/3fail: 새 픽셀 fixture의 scale-only 변경이 투영중심을 옮김1건, 기존 첫SVG g가 새 배경층이 된 transform selector2건. 투영중심고정/실제map-region 부모검사로 수정했고 기존 오차·scale·복귀 기대를 완화하지 않았다. 중간 testhelper 닫는괄호 누락은 실행전 파싱오류로 구분한다.
- 보강 Web7pass(1.2분): 실제스크린샷 픽셀 본토/제주/울릉land제외·실제자료내부ring바다·해안→먼바다색순서·복수mask, 전국/부산/서울, 기존전체이름/320서울·경기/클릭·방문색·보정/1→2→1핀치/지역상태복귀. 줌 시 마스크 d불변/transform변경 확인.
- actual configured no-dev8083 + 공개REST대역2pass(12.4초):320/390/844/1440 화면·17/25이름·지역도감/상세복귀·콘솔오류없음. background path는viewport밖까지연장되므로 기존육지fit오차<1은 실제map-region만 검사한다. 실제계정/DB쓰기는없다.
- Android/production 산출물 수용은 아래 후속 실행 결과와 구분한다. 실수심/외국해안/국경정확성을 보증하지 않으며, 원격배포·실휴대폰·iOS는 별도 미검증이다.


- 128SVGpath Native 후보: 저자원release APK build2분10초/430tasks 성공, 60초휴식 후 Local guest 실제전국/부산/핀치·라벨/마스크표시 및현재PID AndroidRuntime/ReactNativeJS error없음. PSS307663KiB. 전환포함61frames/jank21.31%/P50 17ms/P90 300ms, 안정전국에서각1초pan2회는11frames/jank100%/P50 450ms/P90 500ms로성능실패. 시각성공을성능수용으로합산하지않고해당후보폐기.
- 후속은같은128색상층만개발도구Pillow10.2.0로2048² PNG에사전래스터화했다. PNG376394bytes/gzip367090bytes, RGBA계산16MiB, 생성3.65초/최대RSS158196KiB. 고정Mercator extent/asset hash는korea-ocean.json에기록한다. 기존원본17개mask/육지/라벨은벡터그대로. t14방향/제품정적승인.
- 래스터 단위 첫실행은PNG를Node require로직접읽는SSR fixture설정오류(3files6pass/1file loadfail). 기존uiAssets소유층에등록하고동일mock을확장해4files8pass(2.16초),frontend tsc exit0. Web7pass(1.2분)와추가decode실패후실제먼바다픽셀검사1pass(9.2초)는별도실행이다.


- PNG+luminance mask 후보 Native APK build3분39초 성공/60초휴식. 전국PNG표시정상이나 같은1초pan2회13frames/100%jank/P50 350ms/P90 400ms, PSS307014KiB로여전히성능실패. 이 후보도최종채택하지않았다.
- 설치react-native-svg의mask합성은luminance/alpha와2회landdraw를사용한다. 최종구현은같은정확한원본17개를host색으로덮는벡터차폐이며Mask/ID를삭제했다. 전국/보정은이미그리는17육지가차폐하므로중복없고,상세만원본전체차폐를추가한다. t14지정제품정적승인. 단위/SSR8pass(2.17초)/types0, actual8083대역앱2pass(10.3초). 최종Native및artifact결과는별도기록한다.

- 최종벡터차폐 Web7pass(1.1분), Native release build2분17초/430tasks 성공, 60초휴식후 실제전국/부산/서울 및핀치·이름/색상·내륙비해안보존확인. 현재PID AndroidRuntime/ReactNativeJS 오류0. 최종QA APK는/tmp/mytraveldex-ocean-native/final-candidate.apk이며Local설정/개발서명으로실배포APK와다르다.
- Native 성능을전면수용하지않는다. 동일최신코드에서OceanBackground만null인대조APK를별도빌드(2분12초)하고원본소스를finally복원했다. 각APK동일에뮬레이터/전국각1초pan2회: 대조16frames/P50 250ms/P90 300ms/PSS264674KiB, 최종15frames/P50 250ms/P90 350ms/PSS272449KiB(약7.6MiB차이). 둘다jank100%. 부산각1초pan2회는대조20frames/P50 150/P90 300ms, 최종19frames/P50 200/P90 250ms; 같은1.5pinch는대조3frames/P50 150ms,최종2frames/P50 200ms. 작은단발표본이므로동등성/무회귀/60fps를보장하지않는다. 기존지도에서도큰지연이재현되며이번배경후에도남는다. 지역명/제스처를바꾸는범위확장은하지않았다.
- 대조APK는미채택. 최종배경APK를재설치해부산/핀치/서울화면을확인했고기존사용자설치APK로복원한다. 앱데이터/DB초기화·실계정쓰기없음. emulator/실제8083웹은유지한다.

- 최종production export exit0: entry19.6MB(기존실경계 포함), 고정PNG376394bytes가원본과일치. 빌드후60초휴식뒤실산출물4pass(10.7초): PNG/JS MIME·바이트/누락404·콜백복귀 및 실제앱320/390/844/1440·2048² PNG decode·17/25지역명/도감·상세복귀. 실제Vercel배포/OAuth동의완료검증으로확대하지않는다.
- 최종상태: 바다배경구현/시각·기능·빌드검증완료, Native연속이동성능은미수용. 실휴대폰/iOS/실배포는미검증. 사용자APK복원/임시대조소스복원/원본GeoJSONhash불변, 앱·DB·사진데이터초기화없음. 현재8083웹과에뮬레이터는유지한다.

## 2026-11-12 전국 지도 약칭

FR-SVG-MAP-LABEL-002 / TC-SVG-MAP-LABEL-002는 [지역명 명세](SVG_MAP_LABELS_SPEC.md)의17개코드매핑을따른다. 전국SVG라벨의표시문자열과그문자열기준배치만변경한다. 시군구·상단/목록·접근성이름·원본GeoJSON·DB/행정코드·클릭/방문/전환·바다배경은유지하며새API/의존성은없다. 단위/SSR·웹반응형회귀와실Android수용은구분한다.

### 전국 약칭 실행 결과 — TC-SVG-MAP-LABEL-002

- t14 명세/제품 지정 정적 승인. 테스트 실행은 t12이며 독립 실행 승인과 구분한다.
- Red: 기존 원문 '인천광역시'가 약칭 '인천' 기대와 달라1fail/2pass. 제품 변경은 mapLabels.ts의 province code17매핑+nameLines 입력1곳이다.
- Green: 관련 단위/Native SSR/경계/바다4files9pass(1.95초),frontend tsc exit0. 17개약칭 정확일치·255시군구 원문·unknown/level guard·원본properties 불변 및Native SVG실제서울/충북·지역목록정식명칭을 확인했다.
- Web 공통SVG7pass(1.1분): 전국320/390/1440의17약칭·bbox겹침0/가시성·10~14px, 전체시도상세원문/320서울25·경기전체·제주라벨위클릭·줌/핀치/방문색/복귀/바다배경픽셀을 유지한다. 320px스크린샷에서육지·바다/약칭배치를직접확인했다.
- 실제 configured no-dev8083 + 공개REST대역2pass(10.1초):320/390/844/1440 및17/25라벨·서울/충북약칭·도감지역필터/상세복귀·바다PNG실decode 확인. 실제계정/DB쓰기없음.
- 원본GeoJSON/DB/행정코드/상단·목록명칭/바다자산·제스처는변경없음. 이번에는새APK/production export·실휴대폰/iOS/실배포를수행하지않았다. 이전바다작업의빌드/Native시각결과를새약칭실기기수용으로합산하지않으며기존Native이동성능제한도유지한다.


## 2026-11-13 사진 중심 연속 지도

FR-PHOTO-MAP-001 / TC-PHOTO-MAP-001은 `docs/PHOTO_MAP_EXPLORATION_SPEC.md`를 따른다. 내여행 기본/선택 친구·팔로우 한 명/공개탐색 UI 제거(서버권한 유지), 등록일 대표사진·기록수·단일카메라 연속확대·사진군집·요약시트·동작줄이기를 기존 SVG/사진/권한 경계에 연결한다. 이전 시도별 화면교체와 사진핀 종료 계약은 이 범위에서 대체한다. jhyun/t14 리뷰, 단위·Web·Android 실제수용을 구분하고 원격배포하지 않는다.

### 사진 지도 실행 이력 — 2026-11-13 (진행/최종 결과 분리)

- t14 명세 및 제품 경계 정적 승인: 같은 대상 재선택, 최신 ID payload, count/own 방문색, 요약 복귀 snapshot, geometry bounds culling, 동일좌표 fit, 동작 줄이기, 해외·미배정 필터, 유효 viewport(각 변32px 제외) 85/65% 임계, press/그림자, wide/narrow 보조 스크롤. 리뷰는 읽기만이며 아래 실행은 t12다.
- 새 단위 파일의 초기 module-not-found는 환경/미구현 오류로 행동 Red로 세지 않는다. 초기에 요약 버튼 role 누락, sheet drag 실패, 조건부 구목록으로 인한 canvas/base 변경, 상세 임계 미진입을 각각 관찰하고 보강했다. 기존 focused2/4/6 실행을 최종 전체 수치로 합산하지 않는다.
- 짧은 지도 회귀 첫 구성(root280)은 실제 canvas258px여서 준비조건 실패(8pass/1fail). root200 구성은 보조 목록 높이가0에 가까워 버튼 접근 timeout(10pass/1fail). host maxHeight180의 독립 임계 검사1pass(12.8초)와 wide 전체 보조 스크롤 제품 보강을 분리했다. 후속 실제 root200 접근 검사를 유지한다.
- press/MotionProvider/짧은 wide 보강 후 공통SVG·scope13pass(2.1분). 설치 SDK 모션 provider, actual photo hit/drag, reduced 변경, CDP1→2→1, 같은 mine/friend 재진입 및 owner 서버조건을 검사했다. 실제 GeoJSON/공통 컴포넌트와 Local Auth·대역 기록을 사용하며 Android 증거가 아니다.
- 최초 새 export는 빌드 성공이지만 static2pass/1fail: 320px 보조 영역 수축으로 지역 버튼에 출처/줌 도구가 겹쳐 실제 클릭이 차단됐다. narrow 외부 세로 ScrollView와 사진56/지역64 자연 높이로 수정했다. 새 artifact 재검증 전 성공으로 합산하지 않는다.
- svg-app 성숙계정 준비에서 잘못 만든 boolean status 대역이 오류 Modal을 띄워2fail. 별도 추적 재실행은 동시에 다른 Playwright가 같은 출력폴더를 사용해 trace 저장 ENOENT도 발생했으므로 독립 증거로 쓰지 않는다. 실제 Local status RPC를 통과시키고 Gate 확인중/재시도 부재를 기다리도록 수정했다. 제품 Gate·강제 클릭·허용오차를 완화하지 않았다.
- 최신 제품 기준 Web **15pass(2.4분)**: photo-map11 + photo-scope2 + 실제앱 svg-app2. 320/390/844/1440, 동일 GeoJSON 카메라/보정좌표, 핀치, count/미방문색, 삭제 payload, 요약 확대·재마운트 복귀, 국내선택 전후 other handoff, 실제<=213 canvas와 짧은 wide 스크롤, press/reduced/Escape, mine/friend 재선택, 시군구 도감필터/상세·홈복귀. 실제앱 fixture는 Local Auth/profile RPC와 대역 기록을 분리한다.
- 최신 관련 단위/Local 관계 HTTP/Native SSR **5files16pass(11.10초)** 및 frontend types exit0, diff check 통과. SSR은 Native 화면 렌더/제스처 수용이 아니다. 전체 E2E를 새 전체Green으로 선언하지 않는다.
- Android 첫후보 build2분28초는 빌드 중 후속변경으로 최종artifact에서 제외. 후속후보 build2분21초/430tasks 성공, 휴식 후 설치하고 Local 임시계정/실제 Storage JPEG3건의 전국 대표사진·등록일 정렬/3건요약·확대·개별상세/갤러리와 홈복귀 시 요약확대를 확인했다. narrow 최종 보강 이전 후보 증거다. 테스트 입력은 ADB 한글 IME 변환 때문에 실패하여 UiAutomator2 실제 입력으로 보정했고 앱 인증 실패와 구분한다.
- Native 비교 기준은 기존 PNG+벡터 SVG APK의 같은 에뮬레이터 전국지도/각1초 pan2회:12frames/jank100%/P50 350ms/P90 1150ms/PSS445577KiB. 이는 단발 환경 관측이며 이전 날짜의 성능 측정과 합산하지 않는다. 최종 APK 성능·실휴대폰/iOS·원격배포는 후속 결과 전 미수용이다.
- 최종 narrow APK build **2분22초/430tasks(15실행)** 성공 후 휴식/설치. 같은 Local 임시3기록/실제Storage사진에서 전국 대표3·요약확대·개별상세→홈 확대요약 복원·안정된 핸들 아래drag닫기·서울fit의1건/동일좌표2건 군집·pinch를 관찰했다. 재시작 후 stale Appium을 새 noReset 세션으로 재연결한 것은 앱데이터 reset이 아니다. 최종 Native에서 선택친구 실제계정 왕복/짧은 가로 화면은 별도 미검증이다.
- Native 성능은 표본을 분리한다. 기존 baseline12frames/jank100%/P50 350ms/P90 1150ms/PSS445577KiB, 최신 cold guest18frames/jank16.67%/P50 16ms/P90 250ms/P95 350ms/PSS312876KiB, 여러 화면을 거친 뒤 로그아웃한 warm37frames/jank56.76%/P50 150ms/P90 250ms/PSS879804KiB. 같은 에뮬레이터/전국/1초pan2회지만 표본의 로그인·온도·사진 이력이 완전히 동일하다고 보장하지 않으므로 일반 개선율/무회귀·메모리누수를 단정하지 않는다. **Native 연속 이동 성능은 계속 미수용**이다.
- 최종 APK 시험 후 QA계정/여행/위치/Storage만 정리하고 사용자 원래APK를 데이터초기화 없이 복원했다. 원격DB/배포/사용자자료 변경은 없다. APK `/tmp/photo-map-native/accepted-candidate.apk`는 Local QA 연결 시험본이며 production 배포본이 아니다.
- 최신 production export exit0(2026-11-13T09:36:53Z). 산출물 수용 검사는 별도다. 기존 svg-map 회귀의 화면교체·구목록·조건부차폐 기대는 t14 방향검토 후 연속지도/실제자녀ID·이름/사진요약/고정도감 연결로 보정하며 제품은 추가변경하지 않는다.
- 최신 실제 export(entry-423cd07f7c83e67108f10fb6b916a8ab.js)의 static3은 HTML/JS/PNG MIME·바이트/누락404·production callback·비로그인320px지도/공개feed요청0으로 통과했다. 실제Vercel/OAuth완료와 구분한다.
- 기존 SVG 회귀+static 실행은 **9pass/1fail(1.6분)**이다. 선택서울25의 정확code/name은 통과했지만 기존 모든라벨 가시성이 화면밖 인접경기41430까지 강제해 실패했다. 선택자녀 가시성으로 보정한 대상1 실행은 **1fail(22.6초)**:320 경기fit에서 실제 화면내bbox7쌍 겹침을 검출했다. 진단 재실행도 같은 실패를 보존하며 해결로 합산하지 않는다.
- 단발 계측은 실제320x250.8 canvas/10px 글자/겹침 위치를 확인했으나 배치 최적성·공간상 불가피성을 증명하지 않는다. t14의 기존 최소화면 예외 승인에 따라 320 서울0/경기7은 bbox attachment로 남기고, 선택자녀별code/name·전체개수/가시성/10~14px·전국3viewport와desktop각시도겹침0·제주 실제클릭/줌은 유지한다. 이전 명세의320겹침0은 사진지도전환전 이력으로 한정했다. 최소화면 예외 검사의 후속 통과를 겹침 해소로 표현하지 않는다.
- 최종 지역명 대상 **1pass(21.2초)**: 최소화면 예외의 실제 충돌 attachment와 나머지 정확이름/가시성/입력 계약 통과. 앞선9pass/1fail을 새전체10Green으로 합산하지 않는다. 이전 Web15/단위HTTP·SSR16 및 이 별도 회귀들만 실행했으며 전체E2E는 실행하지 않았다. 최종 diff check/types exit0. Native 성능·320경기 잔여겹침·실휴대폰/iOS·선택친구 Native 실제계정왕복·원격배포는 제한/미검증으로 남긴다.


## 2026-11-13 지도 중심 홈
FR-MAP-HOME-002 / TC-MAP-HOME-002는 docs/MAP_FIRST_HOME_SPEC.md를 따른다. 홈 도구축소/차분한해안색/방문색제거/기본12×fontScale(배치도동일)/홈전용탐색bounds124~132·32~40/최소전국fit/전국사진우선확대/원형친구선택을 적용한다. 기존 scope권한·집계·작성/보정은 유지하며 DB/API변경없음. jhyun 관련변경만 검증후커밋·푸시한다.


### TC-MAP-HOME-002 실행 이력
- 사전 t14 P2: 12×fontScale/홈 탐색bounds124~132·32~40 명확화 후 승인. 제품 P2: 전역버튼 .975복원·homeMap 전환 layout effect로 fly종료 후 승인.
- Red 홈 도구 제거 전 map-region-options1로 실패. 구현 후 기존 photo-map11pass/홈1fail은 Web SVG font가 HTML attribute 대신 CSS인 전제 차이였으며 실제CSS12px 검사로 보정했다. 홈두단계/모드전환·해외보정 focused2pass(22.5초).
- 관련 단위4파일10pass 및 Native fontScale2/홈 무방문색 SSR 추가3pass. frontend tsc exit0. 잘못된 루트 tsc 실행의 Deno/외부root설정 오류는 frontend 검증과 구분한다.
- 실제 no-dev 앱/친구/기존SVG 회귀는 10개통과 후 process143 종료되어 전체11Green으로 기록하지 않는다. 미완료 snapshot/ownerreset 대상1은 별도pass. 실제 Local 인증·친구/나 동일대상·서버owner조건·지역도감/상세복귀·320/390/844/1440·해안 실픽셀/섬/hole을 확인했다.
- 추가 viewport/wheel/pan은 RNWeb 기본margin0 전제 보정과 역투영40.00000000000001(약1e-14) 비교에1e-9 부동소수 허용을 적용한 후1pass(12.3초). 실제 화면/배율 조건은 유지했다. 한계 없는 카메라를 허용하는 변경이 아니다.
- 최신 PNG351,422bytes/2048²/계산상RGBA16MiB, 원본GeoJSON hash불변. 실제기기 총PSS/이동성능 개선을 의미하지 않는다.
- 최종 Local QA APK build2분27초/430tasks20실행 성공. mytrveldex 에뮬레이터의 임시계정/실제Storage3기록으로 전국사진→서울fit(요약없음)→동일좌표2건요약→실제상세→홈요약복원→핸들drag닫기를 관찰했다. 친구 Modal의 나/빈관계 안내·pan/pinch도 확인했다. 실제 친구계정 Native 왕복은 미검증이다. 초기 ADB 한글IME/화면 전환·stale 좌표 시도는 성공 수에 합산하지 않고 최신 화면/명시session에서 다시 확인했다.
- 최신 warm Native 표본(여러 화면/요약 후)은27frames/jank100%/P50 550ms/P90 650ms/PSS1,073,644KiB/swapPSS19,684KiB다. 이전 baseline/cold와 조건이 같지 않으므로 일반 개선율·회귀율·메모리누수 원인을 단정하지 않는다. **Native 지도 이동 성능은 미수용**이며 기능 확인과 분리한다.
- 실제 서버 연결 x86_64 APK build1분33초/430tasks15실행 성공. `/tmp/map-first-home/mytraveldex-jhyun.apk`를 사용자 데이터 초기화 없이 설치하고 설치본SHA256 일치/프로세스 실행을 확인했다. 휴대폰용 universal/Play 제출본은 아니다. Local QA자료만 정리(cleaned=true), functions 종료, 에뮬레이터는 사용자 확인용으로 유지했다. 실제서버의 로그인/CRUD를 이번 QA 성공으로 계산하지 않는다.
- 최종 production export exit0(2026-11-13T10:53:36Z), entry-8020cd762eae9198eedd3c3a9c1d4005.js. 해당 산출물 static **3pass(7.9초)**: HTML/JS/PNG 실바이트·MIME/누락404, callback취소·비밀번호UI없음,320px guest지역찾기/확대/전국복귀·공개feed요청0·pageerror0. 실제Vercel 배포/OAuth완료는 별도다. 전체E2E·실휴대폰/iOS·Native 성능 수용은 선언하지 않는다.
- 최종 frontend `tsc --noEmit` exit0. 검증 결과는 위 실행별 범위로만 기록한다.


## 2026-11-13 홈 선택 범위와 복귀 도구
FR-MAP-HOME-003 / TC-MAP-HOME-003은 docs/MAP_FIRST_HOME_SPEC.md의 최신 절을 따른다. 홈 선택시도만 정확한파란테두리/18%색으로 강조하고 +/−/홈 한글자표시(48px입력),지역찾기버튼제거·지도키보드/스크린리더목록대안을 연결한다. 홈/대한민국은선택·요약·진행중이동을해제하고현재전국fit으로복귀한다. 비홈·기존데이터·권한/API/DB는유지하며Web/Native실행증거를구분한다.

### TC-MAP-HOME-003 실행 이력
- t14 사전 P2는 지도에 남고 다른Modal없을때만focus복귀로 한정해 보강했다. 제품 P1 Web 접근성 합성click(detail0) 연결을 추가했고 Native activate/실pointer경로를 분리했다. 정적 승인과 실제실행을 구분한다.
- Red1fail: 기존 지역찾기버튼1개가 남아 실패. 최초focused2pass/2fail은 실제pointer 선택실패와 공통Feedback 최소50px를48px정확값으로검사한 전제였다. 버튼은공통50px를유지하고 최소48~50 범위를검사한다. mousedown focus가원인이라는추정과preventDefault후보는 폐기했다.
- 실제계측: Web rolebutton이기존div를button으로교체해 host높이678/viewBox337을남겼다. Web roleapplication/tabIndex로같은div를유지하고Nativebutton을분리했다. 임의offset/강제key변경없음. 보강후홈사진/모드/resize/접근성4pass,새TC1fail은이동된서울label좌표가인천geometry에닿은기대오류였다. 실제부산WGS84좌표를기존fitProjection으로투영한pointer검사로바꾸며제품좌표는그대로유지했다.
- Native공통SSR4pass 및 frontend types exit0. 실제Android글자/파랑/터치·스크린리더의독립수용을뜻하지않는다. 관련19개Web/최신export/Native는각후속완료결과로구분한다.
- 최종관련Web **19pass(3.2분)**: 사진지도17+실제no-dev앱2. 정확province파랑path/district뒤·라벨앞·사진선택보존,홈/대한민국선택해제·전국transform복구,부산실좌표click,합성click/키보드목록·summaryfocus,fly중reset450ms·DOMidentity/host-viewBox오차1px미만 및기존도감/상세·보정/pinch를확인했다. 전체E2E성공은아니다.
- RNWeb의accessibilityHint는DOM전달되지않아Web label의Enter/Space안내와aria-keyshortcuts를명시했다. 해당최종DOM/focus집중검사 **1pass(10.8초)**. 실제스크린리더앱/Native접근성수용과분리한다.
- 최초actual x86_64 APK build1분28초/430tasks15실행 성공. 설치후기존보유사진→부산fit의파란경계/18%영역·지역명/사진과홈복귀를관찰했다. 자료생성/수정/삭제·로그아웃은하지않았다. 이후overlay문자미표시를관측해이전actualAPK로동일부산선택을비교했고기존대한민국/친구문자도사라짐을확인했다. 원인/누수/전체Native수용을단정하지않는다.
- 새버튼helper의alignItems:center 후보는원래stretch로복원하고Text.textAlign:center로표시정렬만한정했다. Web해당선택/reset/접근성 **2pass(19.9초)**. 최종APK재검증과이전후보를구분한다.
- textAlign보강candidate도이동후도구문자미표시가남아해결로계산하지않았다. 홈overlay두wrapper zIndex1/친구zIndex2를명시하는표시순서보강은t14정적승인후적용했으며 해당Web **2pass(19.8초)**. 공통Feedback/좌표/API변경없음. 최종Nativeartifact실행으로효과를별도판정한다.
- 최종zIndex artifact build1분30초/430tasks15실행 성공. 실제서버연결 x86_64 APK에서 보유사진→부산강조,홈→전국/강조제거,직접강원선택→강조,대한민국→전국/강조제거를관찰했다. Native도구글자미표시는선택화면에서여전히관측되어zIndex를해결증거로계산하지않는다(전국복귀후다시표시). 사용자자료/계정/원격DB변경없음,최신APK설치와에뮬레이터유지. 실제스크린리더/실휴대폰/iOS·기존Native성능과이표시제한은미수용이다.
- 최신 production Web export exit0 (2026-11-13T11:34:34.582Z), entry-5631aef5bc07215f9d780c3e1e7331ef.js. 최종 artifact 검사 **3pass(8.9초)**: MIME/실제bytes·OAuth취소callback·320px guest 지도에서 키보드목록→서울파랑강조→홈/대한민국 각각초기화, 공개feed요청0/콘솔pageerror0. 최종frontend types exit0. Native표시제한과전체E2E/실배포미검증은유지한다.


## 2026-11-13 경기도 표시 간소화와 전국 복귀 모션
FR-MAP-HOME-004 / TC-MAP-HOME-004는 docs/MAP_FIRST_HOME_SPEC.md 최신 절을 따른다. 홈 경기도 중간확대8개시 union/31시군 표시·깊은확대 원래구 복원, 회색지도라벨,350ms전국복귀·완료camera=null/reduced즉시·중단보호를 적용한다. 원본행정코드/DB/API/권한/기록·비홈경계를 유지하고Web/Native수용은분리한다.

### TC-MAP-HOME-004 실행 이력
- 수정전 Red2fail: 중간확대 수원시 표시없음·전국복귀가 즉시camera=null이라 중간모션 없음. 환경오류가아닌제품행동실패다.
- Shapely2.2.0으로원본hash고정8city union을생성했다(317240bytes). 원본구47/표시중간31·원본255판정/8city anchor·원문·hash불변 및기존라벨/Native공통SSR **9pass(5.75초)**. 런타임Native수용과구분한다.
- 신규Web **3pass(35.1초)**: 경기시단위→구확대·회색·1440/390화면, 두전국복귀350ms의중간카메라/최종null, 복귀도중zoom후늦은초기화없음·기존canvas유지. 실제스크린샷에서시내부구선제거/라벨집계를확인했다. 전체회귀/Android는후속결과로분리한다.
- 관련사진지도Web **19pass(3.3분)** 및frontend types exit0. 이후t14가country이동중finder사진요약/other선택의취소누락P2를발견했다. 이19pass를해당경계수용으로확대하지않고별도Red/보강회귀로기록한다.
- t14 P2의finder사진/other선택 취소누락은각선택진입에기존stopAnimation을추가했다. 해당Red2fail→보강후 **2pass(21.8초)**: country도중키보드목록선택뒤40RAF camera고정/nonnull과요약·other선택보존. 앞선19pass와후속2pass를새전체21pass로합산하지않는다.
- 추가검사의40RAF가120Hz에서350ms보다짧을수있다는t14검사의견을반영해performance.now기준500ms관찰로보강했다. 앞선2pass는40RAF후보증거로유지하고최종시간기반회귀와분리한다. 제품선택취소2곳은t14정적승인이다.
- 최종Android x86_64 APK build **1분31초/430tasks15실행 exit0** (2026-11-13T12:16:08.613Z). 생성성공은실제표시/모션수용과분리한다.
- 최신APK를기존mytrveldex에뮬레이터에데이터보존설치했다. 실제홈에서경기도선택→고양/수원/성남/용인등시단위경계·회색라벨,실좌표탭→용인시기흥구세부경계/원문,홈·대한민국전국복귀/강조제거를관찰했다. 화면녹화에복귀중간투영이보이며최종전국fit은별도스크린샷으로확인했다. 일정FPS/350ms실측성능을보증하지않는다. 이동후기존버튼문자미표시는잔존하고전국복귀후다시표시됐다. 기존기록/계정/원격DB변경없이최신APK전국화면과에뮬레이터를유지했다. 실휴대폰/iOS/실스크린리더·Native성능은미검증이다.
- 최종시간기준500ms취소회귀 **2pass(22.2초)** 및frontend types exit0. 이전40RAF후보의통과와구분하며프레임레이트에의존하지않고country완료기한이후camera고정/nonnull·요약/other를확인했다.
- 최신Web production export exit0 (2026-11-13T12:21:41.692Z), entry-13259bcbaba7a51ea037fe9c958adcb8.js 19.9MB. 배포전산출물생성증거이며실배포는하지않았다.
- 최신artifact static **3pass(10.8초)**: MIME/bytes·callback 및320px guest의서울강조/두복귀도구·경기수원시union/회색·홈복귀후전국서울라벨복원·공개feed요청0/pageerror0. 전체E2E/실배포성공으로확대하지않는다.


## 2026-11-16 홈 단순 사진지도
FR-MAP-SIMPLE-001 / TC-MAP-SIMPLE-001은 docs/SIMPLE_PHOTO_MAP_SPEC.md의 사용자 승인 계획을 따른다. 홈만 MapLibre/실제Geoapify타일·단색바다·시도선·단계라벨/기록수마커로 대체하고 비홈SVG/원본geometry/DB/API/권한/사진·상태보호는 유지한다. 별도 공개지도키와 서버검색비밀키를 분리하며 t14/실Web/Native수용·무료quota·원격배포를 구분한다. 이전 홈 SVG 전용/바다그라데이션/시군구선 계약은 이 범위에서 대체된다. 제품 구현과 지정 Web·에뮬레이터 기능 확인을 마쳤다. 전체 E2E·실휴대폰·Native 성능 수용은 완료되지 않았으며 실행별 결과와 환경 차단은 TEST_CASE 최신 이력을 따른다.

### TC-MAP-SIMPLE-001 중간 검증 (2026-11-16)
- 환경 Red: 공개지도키 전달/지문/서버검색키 동일값 거부의 실패를 확인한 뒤 관련 Node 검사15통과. map plugin 재등록 이후 부분11통과는 별도 실행. 실제값은 출력/문서화하지 않았다.
- 순수/Native SSR11통과(7.50초): 스타일 단계,512zoom↔scale,중간줌 시union명,라벨상한/사진회피,키없는SVG와Native실패callback. SSR은 실제Android 렌더가 아니다.
- Web23개 실행22통과/1실패(4.6분). 실패는 깊은줌 화면밖 수원구를 찾던 준비조건이며 전국→경기도 복귀 후 실제구목록 선택으로 보정. 후속focused3통과(40.5초)는 새전체23Green으로 합산하지 않는다. 실제PBF200/도로·수계queryRenderedFeatures/tilesLoaded와 renderer.project↔사진SVG resize오차1px미만,403안내/contextloss camera·요약유지를 확인했다.
- 단일기록의 전국anchor↔실좌표 전환에서 ID만 같으면 이동이 생략되는 Red1(8.6초) 후 모드signature 추가, 동일 RAF 중간좌표회귀1통과(11.7초). 새전체/Native모션수용은 별도다.
- APK1m34초 빌드는 Native style문자열memo 이전후보이며 최종Native 수용으로 계산하지 않는다. 최신APK/실기기/성능/export는 아직 후속 검증 대상이다.

- 전국 단일기록 모드전환1pass 후 count 회귀1pass(13.5초):3기록 집계→실좌표2+1·동일좌표2개요약·전국3복귀. 후속 Native에서 큰경남fit이 전국상한이하인 경우 두번째사진이fit만반복함을 발견했고 Web Red1로 재현. 선택시도만 좌표군집 예외 추가 후 단일전환/count/경남요약3통과(31.2초).
- 실제 no-dev Web 배포 export/static3통과(10.0초)는 큰시도 예외 전 artifact다. 최종후속export는 별도로 기록한다.
- Native 중간후보 비교(동일 mytrveldex API37.2/6CPU/8192MiB/hostGPU·같은기존계정8기록, 확대3→좌우pan6→홈): 설치기존 APK30frames/jank66.67%/p50 500ms/p90 950ms/PSS988534KiB, 새중간 APK164frames/jank46.95%/p50 32ms/p90 69ms/PSS352548KiB. 단발표본이며 사진/타일캐시·온도와별도GL프레임 비용은 통제하지 않아 일반개선율·전체성능수용으로 사용하지 않는다.
- 기존앱첫종료는 emulator WebView package update로관측했으며 재진입후 같은계정/기록을유지했다. app data reset/로그아웃/원격데이터변경은하지않았다. Native최초camera의reactTag오류1관측→style준비후명령으로보강. 큰시도후보Gradle1m41성공/상위wrapper143과 준비보강후빌드1m39/exit0을구분한다. 실제최종동작은후속확인한다.


### TC-MAP-SIMPLE-001 최종 지정 검증 (2026-11-16)
- 최종 readiness/큰시도 예외 포함 소스의 frontend types exit0, 순수·Native SSR **11pass(8.40초)**. Native SSR은 기기 동작과 구분한다.
- 최신 production export exit0, `entry-40132171e47a6a8ef77829f75da7410b.js`; 해당 artifact static **3pass(8.7초)**. MIME/실제bytes·OAuth callback·guest 지도와 공개feed 요청0을 확인했다. 앞선 PBF/렌더features 검사 및 focused3과 별도 실행이며 전체 E2E 성공으로 합산하지 않는다.
- 준비 guard 포함 최종 x86_64 APK build **1분39초/exit0**를 mytrveldex(API37.2,6CPU,8192MiB,hostGPU)에 데이터 보존 설치했다. 기존 실제 계정8기록의 전국 집계(4/3/단일), 경남 선택 뒤 좌표군집3+단일, 3개 요약→개별 사진 상세→목록 복귀 시 같은 지역/요약, 핸들 아래drag닫기, 홈 전국복귀를 관찰했다. 확대 뒤 실제 도로·하천·녹지와 pinch 축척변화도 스크린샷으로 확인했다. 개인 사진/이름/원본 파일명은 저장소 기록에 포함하지 않았다.
- 최신 앱 process에서 초기 진입·상세 재마운트 뒤 `reactTag`, `FATAL EXCEPTION`, `TypeError`, `ReferenceError`가 각각0이었다. 이전 후보의 최초camera 오류와 Gradle성공/래퍼143을 이 결과로 덮지 않는다. 실제스크린리더·실휴대폰·iOS·권한거절/새계정·선택친구 실제계정 왕복은 이번 Native 관측에 포함하지 않는다.
- 최종 Native 동일 조작(전국→확대3→좌우pan6→홈) 표본: **165frames, jank49.09%(legacy74.55%), p50 32ms/p90 81ms/p95 101ms/p99 133ms, PSS1008007KiB**. 기존/중간/최종은 서로 다른 표본이며 캐시·온도·앱 사용 누적 및 별도GL 비용을 통제하지 않았다. 일반 개선율/무회귀/메모리누수 원인으로 해석하지 않으며 **Native 성능은 미수용**이다.
- `svg-app.spec.ts`의 폐기된 홈SVG 기대를 현재 타일/선택/라벨상한 계약으로 정리했지만 실제 Local 앱2case 재실행은 환경 차단으로 미실행이다. MyTravelDex Local은 중지 상태였고 시작 시 다른 프로젝트 `dsu-notifier`가54321/54322를 점유했다. 다른 프로젝트를 중지하거나 해당DB에서 fixture를 만들지 않았으며, 이 상태를 제품 Red 또는 통과로 계산하지 않는다. 데이터 reset/원격DB변경/배포/커밋·푸시는 수행하지 않았다.

- Native 깊은확대 뒤 pinch 스크린샷에서는 우하단 흰 도구 배경은 남고 일부 +/−/홈 글자가 보이지 않는 기존 표시 제한도 관측했다. 홈 동작/전국복귀 확인과 구분하며, 도구 글자의 모든 이동 상태 정상표시나 Native 전체 UI 수용을 주장하지 않는다.

2026-11-16 추가: FR-MAP-SIMPLE-001/TC-MAP-SIMPLE-001의 홈 선택은 최소zoom10.1로 지형을 표시한다. 사진은 대표기록 원좌표 중심, 지역은 기존fit 중심이며 비홈/DB/API와 전국복귀는 유지한다. 상세계약은 SIMPLE_PHOTO_MAP_SPEC 마지막 절을 따른다.


### TC-MAP-SIMPLE-001 선택 직후 지형 확대 (2026-11-16)
- 기존큰도 선택의 낮은줌을 지역/사진 두경로 Red2로 확인했다. 홈만 최소zoom10.1+지역fit중심/사진대표원좌표를 적용하고 비홈fit/기존fly/country를 유지했다. t14 명세·제품 지정 정적 승인.
- 최초 관련8개 실행7pass/1fail은 새zoom10.1 경기화면밖의 수원구를 찾던 기대였다. 실제가시 원본고양시덕양구41281 선택으로 보정했으며 시군구선0/각줌라벨상한·색/원본code검사는 유지했다.
- 보강후 지정 **10pass(2.0분)**: 전국기록수/동일좌표/단일모션, 큰도요약, 사진·지역 첫선택최소줌/각중심/홈초기화, 비홈원래fit, 각첫선택의실PBF200·도로/수계렌더·resize투영,403/contextloss카메라·요약유지. 전체E2E가 아니며 Native는 별도이다.

- 최종frontend types exit0, x86_64 APK **BUILD SUCCESSFUL 1분38초/469tasks15실행**. 기존에뮬레이터 데이터보존설치후 전국사진1회선택→대표원좌표쪽 실제도로/녹지/바다·거제시라벨/3기록군집, 홈복귀→강원도 실제영역1회선택→도로·수계·녹지 확대를 관찰했다. 강원중심화면은 지역명후보가없어 별도라벨0이며 상단선택명은유지했다. 최신process reactTag/FATAL EXCEPTION/TypeError/ReferenceError 각각0. 기존Native 일부도구글자미표시는잔존하고이번수정에서해결하지않았다. 성능재측정·실휴대폰/iOS·전체E2E·이후Webexport/실배포는미실행이며 앞선artifact결과와구분한다.


## 2026-11-16 지도 출처 간소화 (FR-MAP-CREDITS-001 / TC-MAP-CREDITS-001)
현재 Geoapify 검색·타일/MapLibre/SVG·DB/API는 유지한다. 지도에는 줄바꿈 가능한 10px 출처 띠로 SGIS·vuski 경계 출처 링크와 필요한 Powered by Geoapify·© OpenStreetMap contributors·© OpenMapTiles 링크를 표시한다. 원본 attribution 추가 문구는 삭제하지 않는다. My 하단에는 기준일2026-04-01/CC BY4.0·원자료·라이선스 링크와 제공자 출처를 유지·보완한다. 자동숨김/시작화면 대체/글자크기 추가축소는 적용하지 않는다. 정적 렌더에서 타일/검색/추가출처와 링크를 검증하며 실기기·법률검토 완료로 확대하지 않는다.

검증: `npx vitest run backend/tests/map-attribution.test.ts` 1pass(타일/검색/로컬 분기·중복 표준문구·추가출처·실제href·My 상세라이선스), `npx tsc --noEmit -p frontend/tsconfig.json` exit0. 브라우저/실기기 시각·터치 및 별도 법률 검토는 미실행.


## 2026-11-17 선택 시도 전체 맞춤 정정
FR-MAP-SIMPLE-001은 사진/시도 선택 시 기존 fitProjection의 전체 시도 경계+16px 여백을 사용한다. 11월16일 최소zoom10.1/사진좌표 중심 강제 계약을 대체한다. 지형의 수계·녹지·주요도로는 minzoom0으로 제공자 데이터가 있는 배율부터 표시하고 세부도로13/건물16은 유지한다. 원좌표/군집/요약/350ms 모션은 유지한다. 로그인 화면에만 출처를 표시하는 요청은 Geoapify 제공자 허용이 확인되지 않아 미적용이며 현재 최소 출처를 유지한다.

실행: simple-map 단위6pass, TypeScript exit0, 실제서울타일 Web2pass(25.9s), 경남전체fit/비홈 중간3pass(30.5s). 최종 라벨0/상한 보강2건은 별도 결과로 기록. Native 재빌드/실기기·부산 실제 선택은 미검증.
최종 라벨0/상한 포함 경남 photo/province 2pass(19.9s).

2026-11-17 실제 configured Web 8083 실행 확인: HTTP200/933 modules 번들. 실제 guest→지역목록→부산 선택에서 부산전체 파란경계와 도로/녹지/수계 렌더를 /tmp/map-busan-current.png로 확인, Geoapify data.json 및 z9 PBF3개 HTTP200. 별도 Chromium 관측이며 실배포(Vercel) 갱신은 미수행.

최신 실제환경 APK: x86_64 assembleRelease BUILD SUCCESSFUL 5m,469 tasks. adb install -r 성공/2026-11-17 13:12:11 업데이트·MainActivity 실행 및 pid 확인. 기존 데이터 reset 없음. 첫 device serial을 Expo 이름으로 전달한 실패와 전체ABI 빌드 중단은 별도 이력. 실휴대폰용 ARM APK/전체Native회귀·성능은 미검증.


## 2026-11-17 홈 타일 실패 표시 보강
FR-MAP-SIMPLE-001: 홈 키없음/렌더러실패 SVG도 단색하늘색/연한시도선/기존육지를 표시하며 과거 OceanBackground는 비홈에만 유지한다. 렌더러 실패는 사용자에게 알리고 수동 재시도로 TileSurface만 재생성한다. camera/선택/요약/기록/owner는 유지한다. 키없음 안내와 실패 안내를 구분하고 비밀값/전체요청URL은 표시하지 않는다. 실제 사용자 브라우저의 실패원인은 별도 확인하며 대역 contextloss를 동일원인 증거로 해석하지 않는다.

홈fallback 보강 검증: contextloss Red(svg-ocean expected0/actual1)→Web1pass19.2s, Native SSR5pass6.16s, types exit0, t14 지정정적승인. 사용자 실제주소localhost8083 확인. 사용자브라우저 원인/수동retry 실제타일 수신은 미확정. 직전APK에는 이번후속fallback보강 미포함.


## 2026-11-17 OpenFreeMap 홈 지도 전환
FR-MAP-OFM-001 / TC-MAP-OFM-001은 docs/OPENFREEMAP_SPEC.md를 따른다. 이전 Geoapify 홈타일/지도키·홈SVG라벨 계약을 대체하고 전국행정지도↔Positron 단계·시도전체fit/타지역사진먼저이동·국내외차폐를 Web→Android 순으로 검증한다. Geoapify 검색/비홈SVG/DB/API/RLS/기록원좌표는 유지한다. 구현·실타일·Native 수용은 실행결과로 구분한다.


### OpenFreeMap 실행 결과 — 2026-11-17 14:07 KST
- 순수/SSR: openfreemap·simple-map·maps-native·map-attribution 4파일15pass(11.70s). 환경/번들 Node10pass. 최종 TypeScript exit0. git diff --check의 유일 경고는 원문을 보존한 POSITRON_LICENSE.md의 Markdown hard-break 공백3곳이며 제품 공백오류는 없다.
- 실제 OpenFreeMap Web: 초기3pass, 확장5pass1fail(렌더러 재마운트 준비조건) 후 해당차폐1pass. 최종7개는 실제타일/카메라/차폐6pass + 고지 aria-expanded1fail(2.3m). Web aria-expanded 연결 후 고지 펼침·전문·접기 대상 통과. PBF200/실제 도로·수계·한글symbol, 부산·경남·경기·제주 전체fit, 타시도사진→이동→같은시도요약, 상세snapshot·오래된ID제거, 저배율확대/축소, 쓰시마/북한 물색과 국내섬 픽셀을 검사했다.
- 기존 photo-map27개: 24pass3fail(6.3m), 이전 폐기된 SVG육지/요약 기대와 입력pixel rounding 확인. 첫 보정focused4fail은 별도 유지. 다음focused5는4pass1fail(2.1m): 해외 실제 mouseup→역투영/두 Modal선택 clock취소/고지펼침 통과, 부산 숨은육지 locator만 잔존. 마지막 부산 포함 선택강조 대상1pass(19.4s). 전체27 재실행 성공으로 합산하지 않는다.
- 실제 configured localhost8083: guest 부산전체 선택에서 OpenFreeMap 타일HTTP200/실제도로·수계153개/zoom9.952959 관측. Web export dist 성공, JS에 고지본문/CartoDB/PaulNorman 및 OpenFreeMap 포함 확인. 외부서비스 캐시/네트워크에 따라 최초표시 지연은 가능하다.
- Android: mytrveldex 기존AVD를 데이터reset 없이 실행, x86_64 assembleRelease 성공(1m18s,469tasks), install-r 및 실제 앱 실행. 전국 무라벨·행정커버, 경남 전체선택 파란경계와 실제 Positron 도로·수계·한글, 홈 복귀 전국커버를 확인했다. APK Hermes 번들에 두 원문 고지의 전문이 UTF-16LE로 포함된다. 빌드 이후 Web전용 aria-expanded 연결은 Native 동작 변경이 아니며 설치 APK에서 Native 고지펼침을 실증한 것은 아니다.
- Native 간헐 도구글자 소실은 남아 있다. Native 실제사진계정 왕복/타지역사진·접근성/성능, 실휴대폰/iOS/전체E2E·Vercel배포는 미수용이다. Web통과를 이 범위에 확대하지 않는다. 기존성능 한계 원인/개선율을 새로 주장하지 않는다. 에뮬레이터/웹8083은 직접확인을 위해 유지한다.


## 2026-11-17 홈 지도 가독성·섬 탐색
FR-MAP-READABILITY-001 / TC-MAP-READABILITY-001은 docs/MAP_READABILITY_SPEC.md를 따른다. 이전 홈 전체시도fit은 본토+30km이내 연안섬fit/먼섬10km그룹 별도선택으로 대체한다. 원본행정경계·DB/좌표/비홈은보존한다. 선택직후무라벨→사용자확대11/13/14/16 이름단계, 파스텔실지형/국외지형차폐와국내글자분리, 사진대상분할/복귀를Web→Android로검증한다. t14검토·관련커밋/푸시와실배포/전체수용을구분한다.

### TC-MAP-READABILITY-001 실행 이력 (2026-11-17)
- 사전 명세/제품 t14 정적 검토와 실제 실행을 구분한다. 명시선택 라벨false·사용자확대/fit초과, 공통섬소속·30km직접/10km연결요소, 250m/100m 표시필터를 명시했다. 원본/DB/RLS/검색·비홈은 변경하지 않았다.
- 초기 스타일 Red1fail→보강 후 관련 단위15pass, SSR 옛색상 기대1fail은 새팔레트로 보정했다. 최종 관련5파일 **19pass(5.85초)**에는 원본경계/hole/동률·섬타깃·250m필터 정상도시포함/외국제외·500KB예산을 포함한다. TypeScript0, generator `--check` 재생성 일치/원본불변·임계/유효성/외부누출0 통과.
- 표시필터 25m/10m 후보1.85MB/style31.8MB는 미채택. 250m/100m asset453402bytes/style15013067문자로 감소했지만 Native 직렬화/평가 비용이 없어지는 것은 아니다. 경계250m·작은섬 이름 생략은 남는 절충이다.
- Web 초기 섬1pass/라벨1fail 뒤 `isStyleLoaded` 토글 차단을 `getLayer` 준비 기준으로 수정했다. 후속 제주0 실패는 전체섬fit 중심 확대에서 도시후보가 화면밖, 다음 pan시작점은 header에 걸린 fixture 문제였다. 최종 canvas중앙 실제pan 후 focused1pass24.5초. 제품 이름을 생성하거나 조건을 약화하지 않았다.
- 관련 Web **10pass(2.6분)**: 실제 PBF/지형, 사진·지역fit, 다른시도/섬 이동·동일대상요약, 섬geometry/목록/재마운트, country, 외국차폐, fallback/contextloss, 고지, 이름단계. 이 실행의 마지막clock은 install-only 후보였으므로 이동중 취소 수용증거로 쓰지 않는다.
- t14 지적 후 고정시각install→pauseAt,48ms camera!=fit을 추가했다. 해당clock 및 이름2대상 **2pass(39.6초)**. pan취소450ms 뒤camera불변/재마운트false/완료false/확대true·축소false 유지. 새 전체10회 실행으로 합산하지 않는다. 이름 fixture만 records=[]로 시각관찰하고 별도 사진회귀는 유지한다. 실제서울특별시/부산광역시/제주시 글자와해안·파스텔은 symbol>0 자동검사와별도로스크린샷관찰했다.
- Web production export 성공. 전체E2E·실휴대폰/iOS·제공자약관 전체 법적 검증은 수행하지 않았다.
- Native 첫 configured 실행은 Expo device명에serial을넘겨설치단계진입전중단; prebuild완료 후 직접동일공개환경/x86_64 Gradle build1분17초성공/install-r성공. 실제실행은 MLRNLayer.filter Java변환의 within Feature→Polygon Null coordinates로 종료되어 **Native 실패**로 기록한다. symbol/filter를고정style JSON으로옮기고동일ID기존SDK Layer는visibility만전달하도록보강했으며 이첫APK를수용증거로사용하지않는다.
- Native 두번째 APK build1분2초/install-r: 기존고정style parser+동일ID visibility Layer로 시작크래시소멸, 전국→부산사진fit 무라벨·타일/파스텔→사용자확대 실제 부산광역시glyph→대한민국초기화를 관찰했다. 여러이동후PSS544104KiB/RSS694868KiB 단발표본이며 baseline동등성/성능해소 증거가 아니다. 기존 도구글자 간헐소실은 계속 관측됐다.
- 작은섬실입력에서 원래울릉도중심tap미선택/63px위tap섬선택을관측했다. RN Fabric `measureInWindow` viewport offset과 touch.pageXY root기준혼용을설치소스로확인, Native `measure` pageXY로측정소유층만보강했다. 임의offset/epsilon/행정·저장좌표는변경하지않았다. 이이전APK의offset tap은정상섬hit 수용증거가아니다.
- 보강후 Web 해외보정/모드취소·resize/wheel/pan·비홈fit **3pass45.8초**, Native공통SSR/표시단위 **8pass6.46초**, types0·최종Webexport성공. Native 최종재빌드1분4초/install-r성공과후속실행결과는별도기록한다.
- 최종 APK(Android17/mytrveldex/emulator-5554/x86_64)는 원래전국울릉도화면중심906,792에서 `울릉군 섬 지역 1`으로진입하고 섬fit/무라벨을관찰했다. 핀치1.5+pan뒤 실제울릉읍glyph·해안/지형표시를확인했다. 홈복귀후원래603,962 본토tap은경상북도(이전대구오선택해소)이며먼섬을포함하지않는본토fit/무라벨을확인했다. 부산사진첫fit→같은실제사진hit 요약(photo-summary-list 존재)→닫기·추가확대부산광역시glyph도최종artifact에서확인했다. 마지막process의AndroidRuntime/ReactNativeJS/MLRN error출력없음. 원격데이터/사진/계정은수정하지않았다.
- Native 접근성섬목록·비홈수동보정실입력/회전후재측정·실휴대폰/iOS·전체E2E·정량frame/jank 무회귀는이번수용에포함하지않는다. 기존Native도구글자간헐소실과성능제한은남아있다. Web 대역/실타일과이Native관찰을각각기록하며전체플랫폼완료로확대하지않는다.


## 2026-11-17 선택 시도 이름 표시 보강
FR-MAP-READABILITY-002 / TC-MAP-READABILITY-002: 홈에서 시도 또는 그 사진을 선택하면 해당 시도의 정식 이름 하나를 연한 회색 SVG로 표시한다. 기존 본토 내부anchor·공통투영/사진충돌배치·12px×fontScale·입력비간섭을 재사용하고 약칭하지 않는다. 전국복귀/대상해제 시 지우며 먼섬전용선택은 기존 상단명칭을 유지한다. 선택직후 다른 타일이름 숨김/추가확대 공개는 유지하고 비홈·DB/API/원본경계는 변경하지 않는다. 이전 무라벨은 선택한 시도 이름 하나의 예외로 대체한다.

### 선택 시도명 실행 결과 (2026-11-17)
약칭→정식명 Red1 확인 후 unit/Native SSR10pass·types0. 실타일Web 지역/사진선택2pass, 섬case는 이름0/snapshot 후 Escape 미닫힘으로1fail; 실제닫기버튼+sheet0 준비조건 보정후 대상1pass(18.0초). 전체E2E 성공으로 합산하지 않는다. Escape 원인/키보드수용은 미확정이다.
Web export 및 x86_64 release APK build 성공. 에뮬레이터 새APK에서 경상북도 영역선택/경상남도 사진선택의 정식회색이름·선택지형을 실제 확인했다. 실폰/iOS/전체접근성·기존 Native 성능/간헐도구글자 제한은 미검증/잔존이다.


## 2026-11-17 사진 일기 SNS 개편
FR-SNS-001~005 / TC-SNS-001~005는 docs/SOCIAL_TRAVEL_SPEC.md를 따른다. 5탭·모바일우선 SNS/개인퍼즐·차단우선/공개관계count와본인명단·512px공개사진 계약을 적용한다. 이전 홈지도는지도탭으로이관하며 원본기록/EXIF/초안/원좌표/기존ID를보존한다. 구현/실행/원격적용을구분하고현재전체수용미완료다.

### TC-SNS-002/003 서버 1단계 Red→Green 수용
실Local 새3계정/guest에서private·draft미노출, 최소projection,20개keyset/중간비공개/동률UUID/서버차단필터,좋아요·저장멱등/동시성·guest거절을검사한다.
댓글최초UUID동일재시도/다른payload·수정후재시도,같은record1단부모·타인수정/작성자및기록주인삭제·부모tombstone/답글유지를검사한다.
양방향차단→읽기/쓰기/exactID/관계/URL거절·차단해제과거반응재표시/관계미복원,차단과쓰기동시완료뒤남은관계/알림0을검사한다. private/삭제후알림/count/deeplink미노출·수신자외읽기/표쓰기거절을검사한다. 서버rate boundary는DB시각기준이며재시도/거절로남의counter를변경하지않는다.
아직실행결과가아니다. 각SQL/HTTP/Web/Native를별도기록한다.

### SNS core 초기 실행 이력 — 2026-11-17
기본Local54321/54322는다른프로젝트가사용중이므로중단/초기화하지않았다. /tmp/mytraveldex-sns-local의mytraveldex-sns-test(55321/55322)에기존migration복사후별도Local을기동했다. 이포트충돌은기능Red가아니다.
social-core 실제HTTP Red3(RPC없음)→첫SQL후RLS재귀/변수모호/PT404매핑실패→보강3pass→피드·알림·동시성6pass→사진URL/서버rate포함8pass(5.34초). 이는서버첫단계부분검증이고신고/avatar/전체서버·Web/Native수용아니다.
첫RLS재귀는location restrictive정책의직접record하위조회가기존record→location검증을다시탐색해서발생했다. 현재viewer location판정을security definer함수로소유시켜해소했다. 신규미존재는실HTTP404의PT404를사용한다. 날짜키/이름/비밀/실제파일은로그에기록하지않는다.

### SNS core photo-url 검사 실패 분류 보강 (2026-11-17)
- 권한 RPC의 network throw / invalid JSON / non-boolean 응답은 503, 유효 false는 404, true만 Storage 서명으로 진행한다. 소유자 original은 해당 공개권한 RPC를 호출하지 않는다.
- `photo-url-gate.test.ts`: 보강 전 3 failed / 4 passed (network·JSON 400, non-boolean 404); 보강 후 7 passed. 각 경로의 서명 호출 0/1 및 소유자 gate 0을 확인했다.
- 격리 `mytraveldex-sns-test`에 전체 migration 새 재생성 성공 후 `social-core.test.ts` 실제 Local HTTP 8 passed (5.62초). 기존 프로젝트/원격 DB에는 적용하지 않았다.
- 단위 대역·격리 HTTP 결과이며 동시성의 실제 대기/commit 증명, 신고·avatar 후속 단계와 Web/Android/원격 수용을 의미하지 않는다.

### SNS 서버 2단계 예정 검증 — 2026-11-18
TC-SNS-003: 신고UUID 동일/상이payload·중복·5일제한이아닌5회/일·service권한·숨김/복구/계정정지→feed/comments/count/URL/쓰기 반영·감사원자성. 실제두TX profile잠금 대기→block commit→쓰기실패와정리상태를검사한다.
TC-SNS-004: public최소profile/count·명단본인전용·검색길이/literal·서버cursor·차단누락; avatar실bytes/MIME/픽셀/용량/동일UUID충돌·소유권·Googleidentity·연결실패이전사진·교체/24h청소·서명권한.
TC-SNS-001/002: capability404가기존로그인/지도/작성/도감차단으로번지지않음, request세대/refresh오류와0분리. 이후mobileWeb→Android는별도gate다. 이절은실행결과가아니다.
SNS 모바일UI검사는실Local신규계정/실Storage사진으로5탭·private/public피드·like/comment/reply/save/follow/block·알림·프로필파일·퍼즐/필터·기존작성/지도복귀를연결한다. 피드URL은기존512px/300초만사용하며실UI데이터실패와미지원서버안내를구분한다. 서버2단계최초HTTP10pass는avatar이전이고추가avatar첫실행Function not found는서버기동누락환경오류로기능Red와구분한다.

### Avatar cleanup P1/P2 보강 — 2026-11-18
`20261118040000_avatar_retirement.sql`은 퇴역 UUID/경로 tombstone을 보존하고 현재 참조 중인 asset을 LIMIT100 전에 제외한다. `avatar-cleanup-race.test.ts`는 실제 격리 Local RPC/Storage와 실제 cleanup handler를 연결하되 Storage DELETE만 두 worker의 gate에서 보류한다. 보류 중 reserve/verify/connect 거절, 첫 worker ack 뒤에도 reserve/connect 거절, 다른 신규 UUID의 연결 성공 및 두 번째 늦은 DELETE 뒤 파일 생존을 확인한다. 별도 rollback fixture의 old active 100개 뒤 unreferenced 1개도 실제 cleanup 후보로 반환된다.
최신 보강 실행 2 passed (2.83초). 후속 worker 시작 순서 비의존 보정은 완료 순서를 Promise.race로 관찰한다. Edge 전체 Deno 네트워크를 두 worker로 직접 실행한 증거와 구분하며, 기존 단일 Deno 실파일 HTTP와 합산해 전체 수용으로 보고하지 않는다. 원격은 변경하지 않았다.

### Avatar 늦은 POST 재수거 — 2026-11-18
24h 이상 미참조 예약 재시도에서 Storage POST만 보류→실제 cleanup/ack→POST 성공→verify/연결 거부를 확인했다. 이전 queued-only에서는 다음 cleanup 뒤에도 Storage GET이200인 기능 Red1이었다. `20261118050000`의 tombstone 순환 재수거 후 같은 검사에서 파일 소멸/별도 활성 UUID 파일200을 확인했다. 세 회귀(중복 DELETE/100 active/늦은 POST) 최신3pass(3.06초), 별도 앞선 서버 묶음24pass(8.69초)는 해당 후속 migration 이전 실행이다. 원격·전체SNS·클라이언트 UI 수용과 구분한다.

### Avatar cleanup 잠금순서 보강 — 2026-11-18
역 owner 순 timestamp 후보 두 개로 관계 TX가 A profile을 보유한 상태에서 cleanup의 실제 pg_blocking_pids 대기를 관찰하고, 관계 TX가 A→B follow를 수행했다. 후보 순서대로 잠근 이전 SQL은 실제 deadlock detected/cleanup exit3으로 실패했다. 후보100개는 timestamp 순으로 고정하되 외부 처리 루프 owner_id,id 정렬 후 두 TX exit0/commit을 확인했다. 최신 avatar 회귀4pass(3.76초). t14 지정 정적 재검토 승인. 자동 정리 스케줄러 배포/운영비용·전체 SNS/Native 수용으로 확대하지 않는다.

### SNS 클라이언트 입력·복귀 수명 보강 — 2026-11-18
같은 owner의 SDK token refresh는 capability 지원 상태와 편집 컴포넌트를 유지한다. 404/PGRST202만 미지원 fallback이며 503은 Notice/재시도다. 지연 profile 응답은 응답 시점 editing ref로 초안 동기화를 판단한다. 병렬 카드 mutation의 서버 성공은 카드 unmount와 분리해 Home sessionEpoch가 같을 때 재조회한다. My snapshot은 본문/cursor 없이 RPC+args identity/count/offset만 보존하며 revision마다 기존 count 또는 서버 끝까지 최신 페이지를 읽은 후 스크롤을 복구한다. owner 교체는 폐기하고 사용자 직접 스크롤은 늦은 복원을 취소한다. t14 지정 정적 보강 승인.
격리 서버 최종 묶음은 `vitest.sns.config.ts` 6 files/28 passed(15.58초). Web 집중10 최초 실행은9passed/1failed(2.6분): My40 검사가 상세의 '여행 관리' pointer click 뒤 입력이 나타나지 않아 복귀 검사 전에 중단됐다. 포인터 원인은 미확정이며 fixture 오류/제품 해결로 판정하지 않는다. 실제 focus→toBeFocused→Enter 관리 진입으로 분리한 My40 수정/2페이지 재조회/복귀·수동스크롤 취소 대상은1passed(31.5초). 이 결과는 포인터 정상 수용이 아니다. 새 전체 집중10 및 최신 Native 빌드는 별도 진행하며 합산하지 않는다.
기본 테스트 config와 격리 SNS config를 분리했다. `vitest.sns.config.ts`/`playwright.sns.config.ts`는 55321/8086 전용이며 기존 Local/원격으로 자동 대체하지 않는다. Android·전체 기존 E2E·원격 migration/배포·정리 스케줄러 운영과 기존 Native 성능/도구 글자 제한은 별도 수용 대상이다.
후속 동일 집중10 재실행은 **10 passed(1.8분)** 이다. 앞선9pass/1fail과 별도 실행이며 My는 키보드 관리 진입 경로다. 타입 검사 오류0, 최종 SNS Local APK assembleRelease **BUILD SUCCESSFUL(1분24초)**. 빌드 성공은 Android 기능 수용과 별개다.

### SNS 최종 artifact와 Android 좁은 실행 — 2026-11-18
Web export(`/tmp/sns-web-export`) 성공. 타입은 `tsc --noEmit -p frontend/tsconfig.json` 오류0으로 확인했다. 앞선 루트 cwd의 npm exec tsc는 별도 루트 tsconfig가 Deno 함수를 일반TS로 포함해 실패한 실행이며 제품 타입0 증거가 아니다.
최신 x86_64 release APK/기존 mytrveldex 에뮬레이터, Local55321 신규2계정/실Storage3기록으로 로그인→5탭 대시보드/최근 실제사진, 공개피드 좋아요 상태변경·댓글 저장/본문, My 소개 저장, 지도 헤더/+/- 제거·작성 아이콘 존재, 도감 퍼즐 서울25경계/획득1조각의 실제 이미지를 관찰했다. 실제 OS 키보드를 열어 댓글 입력/전송 버튼의 노출을 확인했다. 이는 지정 emulator/fixture 실행이며 Native custom-avatar 파일 선택·SDK token refresh/40개 복귀·차단 동시성 UI·실폰/iOS/성능 전체 수용을 뜻하지 않는다. 지도 전환 직후 즉시 locator 조회가 준비 전에 실패한 시도는 후속 source 관찰과 구분한다.
Web 포인터 관리진입 미확정과 기존 Native 성능/도구 글자 제한은 남아 있다. 원격 migration/함수/서비스 scheduler·스토어 배포는 수행하지 않았다.
추가 Native 지도 작성 아이콘→여행 제목 입력→잠시 접기→아이콘 재진입에서 같은 제목 유지도 확인했다. 테스트 후 기존 설치 APK를 데이터 reset 없이 복원하고, 생성한 Local2계정/3기록 및 해당 Storage 객체만 정리한다. 새 SNS QA APK는 build 출력에 보존한다.
정리 결과: 기존 APK 재설치 Success, SNS fixture removed를 확인했다. SNS Local setup 스크립트도 기존 격리 DB에서 reset 없이 재실행 성공했다. 외부 root package/lock 및 공개환경 문서 선행 변경은 SNS 커밋에서 제외한다.

## 사진 중심 소셜 UI

TC-SOCIAL-PHOTO-UI-001. 모바일 홈·피드 첫 사진 위치, 피드 4:5와 실제 Storage 사진, 5탭·데스크톱 탐색, 프로필 사진·편집·상세 복귀를 확인한다.

390×844 모바일 피드의 첫 사진 시작 위치는 변경 전 268px, 변경 후 109px였다. 실제 Local Storage 사진으로 4:5 비율과 320px에서 두 장 넘기기·저장 버튼, 데스크톱 레일, My 그리드와 출처·설정 접근을 확인했다. 최종 SNS Playwright 단독 실행 11/11. 빌드와 겹친 이전 실행은 10통과·공유 링크 갤러리 대기 시간 초과 1건이었다. 타입 검사와 테마·퍼즐·지도 출처 단위 검사 5개, Web export 및 Local Android release 빌드가 통과했다. Android 에뮬레이터의 분리 설치본으로 홈 사진·피드·My·출처 펼침과 계정 메뉴를 확인했다. 마지막 320px 도구 여백 조정은 Web과 빌드에서 검사했다. 실기기·운영 배포는 미검증이다.

## 여행기록 지도 통합

작성 배경의 전국 경계와 이전 범례·바다 장식 제거, 도감 상세의 Positron과 저장 핀, 보정의 후보 선택·해외 좌표 역투영을 확인한다.

- 격리 Local 계정의 모바일 웹에서 작성 → 지도 위치 선택·확정 → 도감 기록 상세 → 저장 핀 확인·전국 복귀가 통과했다. 별도 WebGL 검사에서 OpenFreeMap 도로·수계가 실제로 렌더되고 서울 기록의 SVG 핀과 MapLibre 투영 간 오차가 1px 미만임을 확인했다.
- 지도 조작·복귀 대상 Web 17개 및 시도 강조 Web 1개 통과. 초기 대역의 about:blank에서는 MapLibre worker 상대 경로가 실패한 검사 2개가 있었고, 공통 HTTP fixture에서 실제 번들 worker를 제공해 재검증했다. Android 공통 렌더·지도 계약 단위 11개 및 TypeScript 통과. 실기기 터치·성능은 미측정이다.

## 사진 여행 스튜디오
최신 작성·지도·홈 계약은 `docs/TRAVEL_STUDIO.md`, 검토 전용 기능·BM은 `docs/TRAVEL_ROADMAP.md`를 따른다. 서버 API·RLS·기존 기록 상한을 유지하고 신규 UI 5장, 월말 날짜 확인, 도시 선택, 세계지도와 국내 상세 전환을 검사한다.

- 격리 Local Supabase와 Expo Web에서 SNS Playwright 13개가 통과했다. 사진을 두 번에 나눠 추가하고 5장 초과 안내·삭제, 촬영일 간격 확인, 다른 도시 선택, 공개 게시와 피드 재조회를 확인했다. 위치 검색 주소는 대역, 저장된 좌표·공개 상태·사진 개수는 실제 Local 응답으로 검사했다.
- 별도 WebGL 브라우저 검사 3개가 통과했다. 시도 선택 시 국내 지형 타일 수신·전국 복귀, 기록 상세의 서울 저장 핀과 지형 정렬, 도쿄 기록의 간략 지도·핀과 국내 복귀를 확인했다.
- 사진 선택·날짜·도시·지도·출처 관련 Vitest 7개 파일 45개 검사와 Android 권한 플러그인 Node 검사 3개, TypeScript, Expo Web 정적 export와 Android release 빌드가 통과했다.
- Android 에뮬레이터의 격리 설치본에서 카메라 촬영 후 시스템 사진 선택기로 한 장 추가해 2/5, 여행 정보 진입을 확인했다. 최종 재빌드에서도 시스템 사진 선택 → 1/5 미리보기 → 여행 정보 진입을 재확인했다. 실제 클라우드 제공자의 GPS 보존, 실휴대폰 진동·iOS는 미검증이다.

## 워크숍 출시 후보

앱 준비 및 지도 탭 재진입, 동작 줄이기, 홈 안내의 실제 목적지, 한국 면 채색 제외 및 해외 경계·대표 지명·기록 핀을 확인한다. 상세 범위는 [워크숍 계획](PLAN_MVP.md)을 따른다.

- 격리 Local SNS 웹 14개가 통과했다. 홈 다람쥐에서 작성·피드·지도 진입, 지도 준비 화면 표시 후 실제 캔버스 진입을 포함한다. 배포 형식의 정적 웹에서 JS 수신을 보류해도 가방 이미지가 디코딩되고 동작 줄이기가 적용되며, JS 수신 뒤 앱 화면이 표시됨을 확인했다.
- 지도·작성 단위 검사 5개 파일 19건 및 TypeScript가 통과했다. 세계 육지의 모든 폴리곤 방향, 날짜변경선 부근 러시아 섬 때문에 동해가 육지로 채워지지 않는지 검사한다.
- Expo Web export 및 Android 격리 release 빌드가 성공했다. 에뮬레이터에서 다람쥐 안내 → 가방 스플래시 → 조작 가능한 전국 지도를 확인했다. 보강 전에는 러시아의 뒤집힌 링이 바다를 덮었다. 최종 APK의 전국 화면에서는 바다색이 캡처 픽셀의 약 57%였다. 이는 특정 화면의 표시 확인이며 기기별 프레임 성능 측정은 아니다.
- 전체 simple-map 웹 13개가 최종 소스에서 통과했다. 지리산 수계·도로와 숲 채색 제외, 대마도·북한 육지 및 동해 바다 픽셀, 도쿄 광역선·대표 지명·저장 핀, 광역선의 축소 단계 해제, 제주 지명과 전국 복귀를 포함한다. 중간 실행의 10통과·3실패는 이전 전국 중심 fixture, 닫힌 지역 목록의 지연 스크롤, 제주시 지점까지의 테스트 드래그를 보강하기 전 결과다.

### FR-PLAN-003 홈 마스코트 상호작용

모바일 크기 Chromium에서 비회원 홈에 진입해 인사로 사용 안내를 열고 닫기, 키보드로 카메라를 눈높이로 올리기, 점프하기, 반응 바꾸기를 확인했다. Playwright 2건이 통과했다. 일반 모션에서는 점프 중 여러 프레임의 몸 위치가 달랐고, 동작 줄이기에서는 같은 정지 자세를 유지했다. TypeScript와 Android용 Expo 번들 생성도 통과했다. 이 변경의 Android 기기 렌더링·터치는 미검증이다.

흰 배경과 네 캐릭터 선택을 적용한 뒤 같은 웹 검사 2건과 교체 검사 1건이 통과했다. 교체 검사는 키보드로 네 초상화를 차례로 선택해 실제 얼굴 도형·인사 안내·사진과 점프 반응을 확인하고, 새로고침 후 마지막으로 고른 고양이가 복원되는지 확인한다. TypeScript와 Android 번들 생성도 통과했다.

### FR-PLAN-002·003 동아시아 탐색과 홈 마스코트

이전의 세계 전체 표시와 마스코트 안내 열기 기대를 대체한다. 경계 반복 생성의 SHA256이 같았고, 지도 단위 검사 5건이 통과했다. 세 가지 화면 비율에서 최대 축소·가장자리 이동 후 네 모서리가 지정 범위에 남는지 검사했다. 모바일 웹 마스코트 3건, 동아시아 개요·도쿄 기록 2건, 국내 사진 선택·실타일과 주변국 육지 픽셀 2건, 범위 밖 장소 보정 1건이 통과했다. TypeScript와 Android용 Expo 번들 생성을 확인했다. 이 변경의 Android 기기 터치는 미검증이다.

황해도 서해안 확대에서 기존 0.035도 단순화로 만과 곶 두 지점의 육지·바다 픽셀이 원자료와 반대로 표시되는 것을 재현했다. 주변국 해안·국경과 광역 경계를 0.002도 매개변수로 재생성한 뒤 동일 카메라에서 두 지점의 색을 확인했다. 북한·중국·일본 도형의 유효성을 검사했고, 관련 웹 4건·지도 단위 5건·TypeScript·Android 번들 생성을 통과했다. Android 실기기 표시는 미검증이다.

전국에서 부산 실제 좌표를 클릭한 웹 검사에서 기존 전환은 96ms에 로그 확대량의 약 58%를 진행했다. 520ms 가속·감속 전환으로 보강 후 96ms에는 20% 미만, 384ms에는 65~95%, 576ms에는 목표 배율에 도달했다. 기존 복귀 중단 검사는 화면에서 사라진 확대 버튼 대신 지도 키보드 확대 입력으로 검증했다. 최종 관련 웹 7건·TypeScript·Android 번들 생성 통과. 실기기 프레임 시간은 측정하지 않았다.

## 어디로 가봥? (2026-11-17)

TC-DRAW-001 · 250개 코드의 고유성·균등 구간·권역 분할·좌표 방문 판정·감속 시간을 검증한다. 화면에서 결과·재추첨·미확인 상태·홈 지도 복귀를 확인한다.

2026-11-17 실행 결과

- TypeScript 통과. Vitest 대상 8개 파일 29건 통과. 전국 250개 코드마다 균등 구간과 경계 내부 표시점을 검사했다.
- Playwright 추첨·설정 7건과 지도 회귀 14건 통과. 320px Expo Web에서 홈 진입, 제주권 재추첨, 결과와 홈 지도 표시 일치를 확인했다. 브라우저 컴포넌트 테스트에서 미방문 후보 소진, 시군구 미방문과 시도 스탬프 획득의 공존, 움직임 감소, 이탈·재진입, 최종 강조와 확대를 확인했다.
- 로그인 사용자 방문 기록은 테스트 데이터로 검증했다. Docker CLI가 없어 Supabase Local 실제 HTTP 회귀를 실행하지 못했고 연결된 Android 기기가 없어 네이티브 화면·성능은 미검증이다.

### PR #1 리뷰 보정 (2026-11-18)

- TC-DRAW-002 · 서울 지역 패널을 연 뒤 당첨 목적지 제주로 이동할 때 기존 선택 패널이 남는 실패를 재현했다. Web·Native·SVG 대체 지도에서 목적지 변경 시 이전 지역·군집 선택을 해제한다.
- TC-DRAW-003 · Web 홈에서 당첨 위치 focus를 제거해도 전국 맞춤이 실행되지 않는 실패를 재현했다. focus 해제도 전체 맞춤 효과의 실행 조건에 포함했다.
- TC-DRAW-004 · 완료 후 움직임 감소 설정 변경으로 결과 카드가 사라지는 실패를 재현했다. 완료 결과는 유지하고 진행 중 감소 설정을 켜면 미리 고른 결과로 즉시 완료한다.
- 신규 실패 3건을 먼저 확인한 뒤 수정하여 통과했다. 추가로 진행 중 움직임 감소 전환을 검증한다. Native 화면·성능과 실제 Supabase Local HTTP는 이번 리뷰에서도 미검증이다.
- 최종 검증 결과는 TypeScript 통과, Vitest 8개 파일 29건 통과, Playwright 추첨·설정 8건과 지도 16건(합계 24건) 통과다.

### PR #1 main 충돌 해결 검증 (2026-11-18)

최신 공통 SvgTravelMap·단일 테마·홈 탐색과 통합했다. TypeScript 통과, Vitest 4개 파일 18건, Playwright 추첨 상태·공통 SVG 지도 16건 통과. 320px 실제 Expo Web 진입·권역·재추첨·홈 지도 당첨 이름 확인도 통과했다. 이전 MapLibre 전용 회귀는 SVG 지도 회귀로 옮겼다. 실제 Android 및 Local HTTP는 미검증이다.


## 홈 추첨 아이콘 (2026-11-18)

TC-DRAW-005 홈 아이콘의 접근성 이름, 텍스트 미표시, 전용 화면 진입과 제목, 지도 조작·하단 내비게이션 간 비중첩을 320px 웹에서 확인한다.
- 실행 결과 — TypeScript와 기존 Playwright 진입 회귀 통과. 320px에서 아이콘 내부 텍스트 없음, 48px 터치 영역, 확대·축소·홈 버튼 및 하단 내비게이션 비중첩, 접근성 이름과 전용 화면 제목, 재추첨·지도 복귀를 확인했다. 실제 Android 화면은 미검증이다.

### PR #2 리뷰 (2026-11-18)

- TC-DRAW-006 · 높이 280px의 지도 컨테이너에서 아이콘 상단이 -12px로 벗어나는 실패를 재현했다. 세로 조작 묶음에 추가한 아이콘이 지도 마커 영역을 덮는 구조도 확인했다.
- 아이콘을 지도 캔버스 아래 출처 옆으로 옮겨 48px 전용 공간을 확보했다. 작은 화면에서 버튼이 화면 안에 있고 대한민국·확대·축소·홈 조작과 겹치지 않으며 지도 내용 아래에 놓이는지 검증했다. 클릭 콜백도 통과했다.
- 지도 하단 공간이 늘어난 만큼 캔버스 가용 높이가 줄어들고 기존 투영 맞춤이 새 크기에 반응한다. 실제 Android 화면·터치 검증은 남아 있다.
- 최종 TypeScript 통과, Playwright 10건(실제 웹 진입 1건·SVG 지도 9건) 통과. git diff --check 통과.


## 2026-11-18 여행지 추첨 단위 통합

TC-DRAW-007 · 250개 원본의 누락/중복 없는 소속, 구 독립 후보 금지, 수원·창원·서울·부산 통합, 광역시 군 분리, 세종·제주, 후보별 동일 난수 구간, 권역 분할, 모든 하위 지역 방문 완료와 부분 방문 미완료를 검증한다. TC-DRAW-008 · 통합 path와 bounds, 결과 전체 이름 및 지도 전체 범위 맞춤을 검증하고 기존 추첨 상태·감속·스탬프 표시·지도 회귀를 실행한다.

### 2026-11-18 실행 결과

- 추첨 원본 250개를 167개 후보로 통합했다. 구 독립 후보 0개이며 모든 원본 코드가 정확히 한 후보에 속한다. 단위 테스트의 신규 그룹 계약이 구현 전 실패하고 구현 후 통과했다.
- Vitest 대상 6개 파일(destination-draw, provinces, svg-regions, stamp-catalog, journal, photo-map)의 23개 테스트 통과. TypeScript `tsc --project frontend --noEmit` 및 `git diff --check` 통과.
- Playwright discovery-state·svg-map·discovery-update의 고유 20개 케이스가 통과했다(최초 18개 통과 + 잘못된 테스트 selector를 수정한 bounds 케이스 1개 재실행 통과 + 실제 Expo 진입 1개 통과). 통합 서울·부산·수원·창원 및 기장군 강조 path, 방문 진행도, 기존 스탬프, 감소 모션, 모드 전환/취소, 홈 아이콘, 사진·지도 조작을 포함한다. 전체 bounds 맞춤은 320px/1200px에서 부산·수원·창원·인천을 확인했다.
- 실제 Expo Web은 기존 설정의 8082 서버를 캐시 초기화 후 재시작하여 전체 이름·재추첨·홈 지도 복귀를 검증했다. 초기 서버가 이전 번들을 제공한 이름 불일치는 재시작 후 해소됐다.
- Native maps-native 테스트는 `SyntaxError: Unexpected token 'typeof'`로 수집 단계에서 중단됐다. HEAD 지도 소스로도 같은 오류를 재현했으며 Native/Android 수용 성공으로 집계하지 않는다. 원격 DB 쓰기·migration·배포는 수행하지 않았다.
- 예외: 원본은 KOSTAT 2018이다. 군위군은 경상북도 소속으로 유지하며 이후 행정구역 개편을 적용하지 않는다. 추첨의 2018 세부 방문 판정과 최신 여행도감 경계는 별도 유지한다. 강화군·옹진군·울주군도 기장군·달성군과 같이 독립 후보이며 상위 도시 완료 판정에서 제외된다.

변경 파일:
- 변환/추첨: `frontend/src/destinationUnits.ts`, `frontend/src/destinationDraw.ts`
- 화면/지도 연결: `frontend/src/DestinationScreen.tsx`, `frontend/src/AppSettings.tsx`, `frontend/app/index.tsx`, `frontend/src/provinces.ts`, `frontend/src/SvgTravelMap.tsx`
- 검증: `backend/tests/destination-draw.test.ts`, `frontend/e2e/discovery-state.spec.ts`, `frontend/e2e/discovery-update.spec.ts`, `frontend/e2e/svg-map.spec.ts`
- 계약/기록: `AGENTS.md`, `docs/REQUIREMENT.md`, `docs/PRD.md`, `docs/TRD.md`, `docs/API_SPEC.md`, `docs/TEST_CASE.md`


### 2026-11-18 PR #3 리뷰 보완

TC-DRAW-009: 통합 목적지 이동 후 확대 및 홈 복귀하고 화면 폭을 바꿔도 사용자 camera/detail이 유지되는지 검증한다. TC-DRAW-010: 24/25 방문 도시 결과에 첫 여행 안내 대신 남은 지역 안내가 표시되는지 검증한다.

리뷰 재현: TC-DRAW-009는 부산으로 이동해 확대한 뒤 창 폭을 390→500px로 변경했을 때 camera scale이 70877에서 62449로 덮어써져 실패했다. TC-DRAW-010은 서울 24/25 방문 상태에 부분 방문 안내가 없어 실패했다. 마지막 자동 맞춤 상태를 추적해 사용자 조작 이후 재맞춤을 막고, 기존 방문 개수로 부분 방문 안내를 분리했다. 후보 목록·당첨 확률·미방문 필터·스탬프 조건은 변경하지 않았다.

검증 결과: 신규 회귀 2건의 Red를 확인한 뒤, 대상 Playwright 12개와 Vitest 6개 파일 23개 및 TypeScript 검사가 통과했다. `git diff --check` 통과. Android 실기기와 원격 배포는 이번 리뷰 범위에서 검증하지 않았다. API_SPEC·AGENTS·환경변수 계약은 변경 영향이 없어 유지한다.


## 2026-11-18 행정구역 갱신 검증

FR-ADMIN-2026-001~002 / TC-ADMIN-2026-001~002는 [행정구역 갱신 검증](ADMIN_REGIONS_2026.md)을 따른다. 공식 갱신일과 경계 기준일을 구분하며 전국 완전성·코드·기하 검증 전에는 기존 자산을 교체하지 않는다. 기존 기록/좌표/사진/권한은 보존하며 과거 스탬프와 최신 수집 상태를 분리한다. 2026-10-01 경계(16시도/256시군구)를 최신 법정 코드와 대조해 로컬 앱에 연결했다. 전체 수용·운영 배포 완료와 구분하며 실행 결과는 TEST_CASE 및 상세 명세를 따른다. API/환경변수 변경과 원격 migration은 없다.

### TC-ADMIN-2026-001~002 실행 (2026-11-18)
신규 Red 2건 확인 후 관련 Vitest 13파일45개, Python 변환 방어4개, 지도 Playwright11개(9개 최초 통과+2개 수정 후 재실행), TypeScript, Expo Web export 통과. 파생 본토/섬 재생성 --check 통과. 전체 DB/HTTP suite는 Supabase 실행 경로·Docker 부재로 환경 차단, Android SDK/adb 미확인으로 Native 실기기 미실행. 상세 결과·원자료 한계는 ADMIN_REGIONS_2026.md 참조. 원격 변경 및 배포 없음.
## 2026-11-19 추가 검증 계획

Windows/Unix 공통 Supabase 상태 조회의 Node 실행, 로컬 주소 제한, 실패/잘못된 JSON의 비밀값 비노출을 단위 테스트한다. 실제 Local HTTP는 Docker 실행 가능 여부와 구분한다. 공식 전국 전체본/변동본은 기준일과 게시일을 분리하고 인증 필요 시 미확보로 기록한다. 사용자 DB reset/원격 migration 없이 검증한다.

### 실행 결과

- 로컬 CLI 안전 실행: 기존 동작 Red 10개 → Green 10개. 실제 설치된 Windows CLI 2.122.1 실행 확인. 원본 키/상태 JSON 저장 없이 정제된 환경 오류만 출력했다.
- 전체 Vitest: 29파일 통과/12파일 실패, 129개 통과/3개 실패/86개 보류. 10개 suite 초기화 및 3개 테스트는 Docker/로컬 Supabase 환경 차단이다. 테스트를 skip으로 바꿔 통과 처리하지 않았다.
- TypeScript 통과. Python 변환 방어 4개 및 공식 감사의 겹침/오탈자/CRS/앱 불변 검증 1개 통과.
- 지도 Playwright 11개를 이번 실행에서 전부 통과: 해안·섬·라벨·클릭·줌·보정·목적지 하이라이트·짧은 화면 포함.
- 공식 전국본/변동본 다운로드 완료. SIG 256개 코드 완전성/중복 통과, 공식 코드 명칭 17개 불일치, 원본 도형3개 오류, 감사용 유효화 후 519쌍 겹침을 확인했다. 공식본 전환 수용은 실패하였으며 현재 앱 경계는 유지한다. 상세 근거는 ADMIN_REGIONS_2026 및 비교 JSON 참조.
- Android SDK/adb/WHPX 사용 가능을 추가 확인했다. 연결 기기0개·현 체크아웃 APK 없음으로 Native 수용 미실행이다. 이전의 SDK 미확인과 구분한다. DB/사진/AVD 초기화·운영 변경 없음.

## 2026-11-19 공식 경계 보정·적용 계약

최신 공식 SIG(2026-11-09)를 기본 경계로 사용하며 기준일과 11월18일 변경자료 확인 범위를 구분한다. 명칭은 행안부 KIKcd_B.20261111을 따른다. 도형의 퇴화/자기교차는 make_valid로 보정하고 비면 요소·면적 차이를 로그에 남긴다. 공식 EMD와 국토지리정보원 비교본이 동시에 같은 지역을 뒷받침하는 겹침 부분만 제거하며, 변경자료가 있는 하위 지역과 근거 부족/불일치 부분은 제외한다. 국토지리정보원2025 자료는 독립적인 비교 근거일 뿐 최신 경계 자체로 교체하지 않는다.

보정 전후 전국 육지 union 보존과 신규 겹침 증가 방지, 16/256 코드 완전성·명칭·도형 유효성을 검증한다. 남는 겹침은 공식 원본 그대로 보존하고 GPS 다중 일치는 미확정으로 처리한다. 무근거의 지역 우선순위·buffer 확대·최근접 배정은 금지한다. 남은 불확실성을 숨기거나 전국 무오류/법적 관할 확정이라고 표시하지 않는다. 지도 렌더링/클릭·마커·여행지167개·광주 통합목적지·이전 스탬프 보존·DB 불변을 회귀 검증한 뒤 정적 경계와 파생 자산을 함께 전환한다. 기존 여행/사진/GPS/친구/획득기록을 UPDATE/DELETE하지 않으며 원격 migration은 없다. 배포는 별도 작업이다.

TC-ADMIN-2026-003 ↔ FR-ADMIN-2026-002: 최신 경계에서 지역을 결정할 수 없는 GPS도 전국/홈 지도에서 원래 좌표의 사진 마커와 기록 상세 접근을 유지한다. 지역 미확정은 기록 삭제나 좌표 변경으로 처리하지 않는다. 현재 수집률 자동 배정은 제외하고 이전 스탬프 판정은 보존한다. 지역 미확정 fixture에서 마커가 없던 기존 동작을 브라우저 Red로 확인했다.

### 공식 경계 적용 후 검증 (2026-11-19)

Python9개와 설치 경계16/256·유일 anchor256개·미확정20개·과거 스탬프 해시 검증 통과. 전체 Vitest132통과/3실패/86보류(29파일통과/12파일실패). 실패는 Docker/Local Supabase 환경이며 실제 동작 Red와 구분한다. mixed-winding 도형의 잘못된 세계 영역 렌더링은 각 링 방향 정규화로 수정해 기존 Native SSR/스탬프6검사와 추가 회귀를 통과했다. TypeScript 기본4GB OOM은 8GB 한도로 해결했다. 웹 export 성공(92.8MB JS), Android 실기기 메모리/시작시간은 미검증이다. 공식 경계/보정 수치와 DB 불변 범위는 ADMIN_REGIONS_2026 최신 결과 절을 따른다.

지도 Playwright 결과: 전체 실행11개 통과/1개 실패 후, 실패한 바다 내부 수역 fixture만 최신 공식 union의 최대 내부 ring 대표점(126.59163907821693,35.81657837267625)으로 갱신해 대상 재실행1개 통과. 종합12개 시나리오 통과이며 최종 전체 재실행 성공으로 표기하지 않는다. 이전 fixture는 새 공식 자료에서 육지에 포함되므로 육지 차폐 동작을 실패로 오인했다. 390px 전국 및320px 상세 라벨·클릭, 줌·보정·추첨/리사이즈·미확정 GPS 기록 상세·배경 픽셀 검증 포함. esbuild minify로 브라우저 DevTools100MB pipe 한도를 해결했다. 390px 전국 스크린샷도 확인했다.

파생 자산 재현 검사: scripts/build-map-areas.py --check 통과. home-map-areas 및 label-land가 현재 공식 원본에서 재생성한 내용과 일치하며, 도서 그룹36개·원본 hash 불변을 확인했다. 최종 git diff --check 통과.

## 2026-11-19 경계 번들·모바일 성능 최적화 계약

FR-ADMIN-2026-002의 공식 좌표·미확정 다중 귀속·이전 스탬프 보존은 유지한다. 배포용 경계는 원본 JSON과 별도로 무손실 Float64 압축 자산을 생성하며 모든 숫자/링/코드/속성의 복원 일치를 검증한다. 공식 원본 파일과 hash는 변경하지 않는다. geometry 지연 복원·반복 위치 판정의 보수적 bounds 캐시·추첨 표시 경로 지연 생성을 허용하되 표시/선택/추첨 확률/스탬프 정책을 바꾸지 않는다. 원격 API·DB·Storage 변경 및 사용자 데이터 migration은 없다.

TC-ADMIN-PERF-001: 원본 전체 좌표 및 속성 복원 동일성, 경계/내부/hole/겹침 GPS 판정 동등성, 압축 자산 재생성·원본 해시 불변, 번들 크기 전후 및 모바일 viewport 성능 측정, 지도/추첨/스탬프 회귀를 검증한다. 환경 차단과 Android 실기기 미측정은 구분한다. 기본 TypeScript 메모리 한도와 웹 export를 재검증하며 성능을 위해 정확도를 낮추지 않는다.

표시 성능 보완: 4배 CPU 제한의 첫 검사에서 확대 조작이60초 제한을 넘겼다. 최종 구현은 경계를 단순화하지 않는다. 화면 밖 후보 판정에 공식 원본을 감싸는 사각형을 사용하고, 실제 보이는 시군구만 원래 좌표로 SVG 경로를 생성한다. 사각형은 GPS/스탬프 판정에 사용하지 않는다. 상세·라벨·도서·추첨 하이라이트 회귀 및 CPU 제한을 재검증한다.

### TC-ADMIN-PERF-001 실행 결과

압축6종 전체 값 복원/원본 hash/재생성 통과. collection date/sourceHash 보존 누락을 Red로 확인 후 복원 metadata 유지로 수정했다. 544개 GPS 판정 및 hole 경계가 기존 알고리즘과 일치했다. 최종 전체 Vitest135통과/3환경실패/86보류, 기본 메모리 TypeScript와 웹 export 통과. CPU4배390×844: 준비24,193ms, 확대·홈복귀558ms, 강제GC후JS힙97,980,208bytes. 네트워크/실제Android/최대메모리는 미측정이다. 초기 렌더24초는 성능 한계로 기록한다. 종전60초 조작 실패는 보이는 경로만 생성하는 구현으로 수정했다. 상세 근거는 ADMIN_REGIONS_2026 최신 절 및 artifacts/admin-boundaries/*performance*.json.

최종 캐시 보완 후 전체 실행의 CPU4배 표본은 준비25,266ms/확대·홈복귀1,500ms/GC후JS힙97,982,540bytes였다. 독립 표본과 함께 기록하며 단일 최고값을 대표 성능으로 주장하지 않는다.

Android 정적 export도 성공: Hermes entry.hbc 약37.4MB. APK/AAB 설치·기기 실행·GPS/OAuth/MapLibre Native 실측과 구분한다. 웹390px 전국 지도 스크린샷에서 기존 바다/라벨/사진 마커 디자인을 확인했다.

최종 지도 Playwright 전체 재실행13/13 통과(2.7분). CPU4배·미확정GPS사진·해안/섬/hole픽셀·전국/상세라벨·클릭·키보드·핀치·줌·위치보정·도감연결·추첨하이라이트/복귀·리사이즈를 검증했다. 원본 hash 및 git diff --check도 통과.

## 2026-11-19 최초 지도 표시 사전 계산 계약

TC-ADMIN-PERF-002/FR-ADMIN-2026-002: 공식 좌표·기존 사용자 기록·판정 알고리즘을 유지하고 표시용 Mercator bounds/라벨 anchor/전국 SVG 경로를 빌드 시 계산한다. 원본 hash와 직접 계산한 투영/anchor/링 보존을 대조한다. 표시 캐시는 GPS/스탬프 획득 판정에 쓰지 않는다. 미등록/사용자 지정 도형은 기존 계산으로 fallback한다. 첫 화면에 필요 없는 스탬프 윤곽·지역 도형 복원은 지연하며 지도/도서/클릭/추첨/스탬프 회귀와 동일 CPU4배 조건의 준비시간을 측정한다. 표시 경로는 원본 정점을 유지하며 단순화하지 않는다. DB/Storage/API 계약과 환경변수 변경은 없다.

홈 첫 화면에서는 SVG 전국 지도를 먼저 표시하고 숨겨진 MapLibre 인스턴스/대용량 스타일 직렬화를 시작하지 않는다. 첫 상세 진입에 MapLibre를 만들고 스타일 준비 전에는 기존 SVG를 유지한다. 한 번 열린 지도는 홈 복귀 시 유지하여 반복 초기화를 방지한다. 오류·재시도·사진/선택 표시를 회귀 검증한다. 사전 계산 SVG는 기존 화면 좌표 반올림보다 세밀한 정밀도를 쓰고, 동일 좌표의 연속 L 명령만 제거하며 M/Z·링 순서를 유지한다.

### TC-ADMIN-PERF-002 최종 실행 (2026-11-19)

표시 캐시332개 bounds/anchor·원본 hash·16개SVG d3 경로/링 대조와 첫 표시의 geometry 비복원 검증 통과. 전체 Vitest137통과/3 Docker환경실패/86보류, 이후 추가1개를 포함한 대상6파일18개 통과. 최종 TypeScript·웹/Android Hermes export 통과. 지도/추첨13개, 실제 타일/선택/오류복구3개, 실제 정적 최초화면1개 Playwright 통과. 초기 localhost/타일 접근은 sandbox network denied였고 허용된 실행 환경에서 재검증했다.

동일 CPU4배 harness 준비25,266→15,326ms(스크립트 주입6,177ms 포함), 확대/홈626ms, GC후힙64,091,488bytes. 실제 정적 웹은 첫 화면6,529ms + 지도 버튼부터1,710ms, 타일 초기 요청0건. 두 측정의 범위를 혼합하지 않는다. 테스트용 공개 placeholder 설정만 사용하고 운영 계정/DB/환경은 변경하지 않았다. 실제Android/WAN/대량 로그인 기록 성능은 미검증이다. 상세 tradeoff와 생성 순서는 ADMIN_REGIONS_2026 최신 절 참조.

최종 정적 웹4/4 통과(13.5초). 마지막 CPU4배 표본 첫화면4,813ms·지도선택후1,255ms·타일초기요청0. 지도13+실제타일3+정적웹4=20개 브라우저 시나리오 통과. 표본 간 변동과 WAN/실기기 미측정은 유지한다.


## 2026-11-19 상세 지도 바다 차폐 보정

TC-MAP-EXTERIOR-001: 경상북도 상세 배율(8.3976)에서 바다 차폐의 대형 다중 홀 도형이 타일 렌더링 중 육지를 직선으로 덮는 문제를 수정한다. 표시 전용 차폐를 작은 셀로 분할하고, 분할 전후 합집합의 대칭차 면적 및 육지 교차 면적을 검증한다. 공식 위치 판정 경계·여행 기록·스탬프·API 및 기존 색상은 유지한다. 육지/바다 픽셀과 여러 확대 배율에서 회귀 검증한다.


### 상세 지도 차폐 수정 검증 결과

- Red: zoom 8.3976의 육지 [127.8,36.5]가 기대 #F5F3ED 대신 #A9D7EE로 표시됨. Green: 표시 차폐를 52개 셀로 분할한 후 데스크톱/모바일 7조건 통과.
- Vitest 7파일 23개 통과: 행정구역, 무손실 좌표, 판정 동등성, 여행지 추첨, 스탬프, 지도 스타일/라벨.
- Playwright: SVG/여행지 추첨 13개, 최종 상세 지도 전체 10개, 신규 차폐 픽셀 1개 통과(총 24개).
- 첫 확대 회귀 21통과/2실패. 라벨 테스트 초기 지형 준비 전제와 제주 이동 입력을 보완한 뒤 상세 지도 전체 10개 재실행 통과. 터치 이동은 목표 좌표 도달도 검증한다.
- TypeScript, Expo Web export(37.8MB), packed --check, 기본 git diff --check 통과. configured 브라우저 8085 경상북도 지형 로딩 후 정상 표시 확인.
- 원격 DB/Storage·사용자 기록 변경 없음. Android 실기기와 데스크톱 mouse 드래그의 제주 미도달 원인은 이번 수정의 수용 범위에 포함하지 않는다.


## 2026-11-19 전국 상세 차폐 회귀 확대

TC-MAP-EXTERIOR-002: 공식 16개 시도 상세 fit 카메라를 1100×974, 390×844, 320×640에서 검사한다. fit 및 추가 확대 1·2단계의 실제 픽셀을 원본 sido의 독립 공간 판정과 대조하며, 경계 주변 3px 불안정 샘플은 별도 집계한다. 36개 도서 그룹 fit도 검사한다. 실제 UI 선택·홈 복귀와 사진 마커 접근, 판정/스탬프 원본 해시를 함께 확인한다. 운영 DB를 읽거나 변경하지 않는 합성 기록 fixture만 사용한다.


2026-11-19 전국 상세 추가 검증: TC-MAP-EXTERIOR-002에서 1도 차폐 셀의 일부 해안·도서 누락을 재현했다. 표시 셀을 0.25도로 세분화하여 공식 육지 합집합과 동등성을 재검증한다. 원본 행정구역 판정·스탬프 경계 및 사용자 DB는 보존한다. 전체 252개 화면의 픽셀 대조와 48개 실제 시도 선택 흐름으로 검증한다.


TC-MAP-EXTERIOR-002 보완: 0.25도 기본 셀의 해안 부분은 최대 0.0625도까지 추가 분할하며, 폴리곤 홀 수가 128개를 넘으면 더 분할한다. 차폐의 실제 영역 및 공식 판정/기록 보존 계약은 동일하다.

TC-MAP-EXTERIOR-002의 표시 차폐 GeoJSON 소스는 tolerance=0으로 설정하여 인접 분할 셀의 타일 단순화로 인한 1px 틈을 방지한다. 판정용 원본 및 사용자 데이터는 변경하지 않는다.


## 2026-11-19 전국 상세 지도 최종 검증

[전국 점검 보고서](NATIONWIDE_MAP_QA_20261119.md): 16시도·36도서·252화면, 495,872개 픽셀 샘플 불일치 0. 표시 차폐 2,673개/홀128 상한/tolerance=0 적용. 실제 선택 48조건, Playwright20·Vitest20·타입·웹 export(38.5MB) 통과. 공식 판정/과거 스탬프 원본 해시 및 운영 기록 보존. 모바일 웹만 검증, Android 실기기 미실행.

## 2026년 지도 경량화

TC-MAP-LIGHT-001. 원본 해시·256개 대표점·겹침·국외·기존 스탬프, 위조 필드 무시, 신규/기존 위치와 권한, 지역 변경 후 늦은 표시 자산 도착, 웹 번들과 지역 선택/추첨을 검사한다.

격리 Local PostGIS에서 정밀 경계 309개 모두 유효하며 테이블·인덱스 포함 18,784,256바이트였다. 실제 인증 HTTP로 시군구 대표점 256개 전체의 코드, 입력 코드 무시, 모호한 겹침, 울릉도, 광주의 종전 스탬프, 해외 좌표로 변경, 비소유 익명 읽기 차단을 확인했다. 별도 시험 DB의 기존 위치 2개는 같은 트랜잭션에서 보완됐고 동일 입력 재적재에서 위치 갱신은 0건이었다.

지도 관련 Vitest 14파일 55건과 frontend TypeScript 통과. Chromium에서 상세 해안 차폐 픽셀, 서울 사진 선택 후 실타일/좌표 정렬·전국 복귀, 지연 서울 응답 이후 부산 유지 3건을 확인했다. 최종 Expo Web export를 정적 제공한 320px 제주권 추첨→지도 이동 회귀 1건도 통과했다. 처음 별도 테스트 설정에서 발생한 DOM 준비·초기 viewport 실패 2건은 실제 지도 생성 및 기존 390px 시작 조건을 적용한 재실행과 구분한다.

동일 Expo Web 게스트 진입 JS는 39,216,046→7,675,086바이트, 같은 Python gzip 레벨 6은 27,400,395→3,910,065바이트였다. 시도 경로로 교체한 추첨 전국 SVG 경로 문자열은 종전 시군구 합산 약 1,224만 자에서 약 198만 자로 줄었다. 시도별 상세 스타일 직렬화 결과는 서울 9.42MB·부산 9.35MB·전남광주 13.99MB(이전 전국 스타일 54.35MB)였다. Android release APK에 지역 자산 33개가 포함됐다. 읽기 전용 mytrveldex 에뮬레이터에서 게스트 전국 지도→경상북도 선택→도로·수계와 강조 경계 표시→홈 복귀를 확인했다. 실휴대폰 프레임·PSS와 운영 배포는 이 측정 범위 밖이다.

## 국내 경계 벡터 타일

TC-MAP-TILES-001. 생성된 MVT의 버전·범위·레이어를 검사하고 웹에서 최초 전국 경계 요청 0, 부산 선택의 화면 타일·원격 지형·육지/바다 픽셀과 재선택을 검증한다. Android APK의 자산과 에뮬레이터 표시를 웹과 구분한다.

2026-11-19 국내 표시 타일 전환 후 Chromium 390×844 회귀에서 최초 전국 경계 요청은 0건이었다. 동작 줄이기 환경에서 부산 첫 선택은 2개 파일(100,928바이트)로 선택한 시도의 경계가 보였고, 같은 화면에서 전국 복귀 후 부산 재선택은 추가 요청 0건이었다. 위 바이트는 요청 파일의 합이며 압축 전송량이나 외부 지형 타일 사용량을 포함하지 않는다. 이 실행의 클릭 시도~경계 확인 관찰은 각각 594ms·185ms로, 프레임 벤치마크가 아니다. 이름 공개 전 국내 상세 Native 스타일 문자열은 14,489바이트였다. 이전 부산 9.35MB는 스타일 문자열 측정이다.

타입 검사, 지도 Vitest 8개 파일 34건, 격리 Local HTTP 위치 판정(256개 대표점 포함)이 통과했다. Chromium 집중 7건에서 내륙/바다 픽셀, 서울 실제 지형과 지명, 국외/섬, 부산 타일 재사용, 지연 서울 응답 후 부산 유지, 렌더 실패·재시도를 확인했다. 별도 320px 정적 export 여행지 추첨 회귀가 통과했다. 초기 별도 보조 회귀에서 미마운트 canvas 접근과 카메라 이동 도중 확대 입력으로 2건이 실패해 화면/시도 fit 완료를 기다리도록 고쳤다.

웹 정적 export 및 Android release APK에 같은 타일 2,709개(원시 파일 합계 6,804,173바이트)가 포함됐다. 에뮬레이터에서 게스트 전국 화면, 경남·부산 선택과 해안·도로 배경을 확인했다. 이 변경에 따른 운영 DB 적재·서비스 배포, Android 실기기 프레임 측정은 수행하지 않았다.

현재 실행 중인 localhost:8083 게스트 화면에서도 최초 전국 경계 요청 0건, 부산 경계 타일 HTTP 200 두 건과 상세 표시를 확인했다. 별도 Chromium 4건(섬 사진/선택, 이동 취소 후 이름 공개, 도감 좌표 상세, 산 지역 도로·수계)도 통과했다.

osm-test의 FR-MAP-OSM-001 / TC-MAP-OSM-001은 docs/OSM_TEST.md의 단일 지도·Photon 계약을 따른다.

### osm-test 실행 결과 (2026-11-19 KST)

- OSM 원자료 기준 2026-11-18 21:21:02 UTC. 기존 16개 시도·256개 시군구 코드 전수 대응, 누락 0. 표시 면은 OSM 해안선과 교차한다. Supabase에는 파생 지도 면이나 XYZ를 추가 저장하지 않는다.
- Vitest 지도/출처/Photon 11 통과. 격리 Supabase Local 55321에서 실제 HTTP 2 통과. 전 지역 DB 판정과 소유권, Photon 실검색·역조회·원좌표·로그인·저장 검증. Edge는 같은 Local Auth를 사용하는 Deno 핸들러로 실행했다.
- Chromium 집중 14 통과. 전국·부산 동일 renderer, 선택/홈, 사진·요약, 본인 완료 방문색, 줌/핀, 한글 실제 symbol, 해안 픽셀, 타일 403·소스 503·WebGL context loss·지연 응답을 포함한다. 지명 필터에서 state_capital이 빠진 제주 검사와 TileJSON 503 대체 실패를 각각 수정한 후의 결과다. 전체 E2E 결과와 구분한다.
- TypeScript, Deno check, Expo Web export, Android x86_64 release 조립 성공. APK에 새 버전 XYZ 2711개, 이전 버전 XYZ 0개. 안드로이드 게스트에서 부산 터치·파란선·선택명·지형·전국 복귀 동선을 실행했다. 실계정 여행사진과 방문색은 안드로이드에서 독립 측정하지 않았다.

모바일 Chromium 390×844, 동작 줄이기, 별도 정적 export·새 브라우저 세션, 각 1회. 선택 완료·MapLibre 스타일/타일 준비 및 요청 정지 250ms까지 계측했다. 기준판 전국은 SVG 준비를 사용한다. 용량은 완료 응답의 압축 해제 본문 크기다.

| 동작 | merge d72aa46 시간 / 요청 / 바이트 | osm-test 시간 / 요청 / 바이트 |
|---|---|---|
| 전국 진입 | 739ms / 0 / 0 | 1108ms / 5 / 645247 |
| 부산 첫 선택 | 1648ms / 5 / 521364 | 716ms / 4 / 873409 |
| 부산 pan | 505ms / 0 / 0 | 1022ms / 0 / 0 |
| 전국 복귀 후 부산 재선택 | 256ms / 0 / 0 | 351ms / 2 / 80566 |

동일 read-only AVD의 소프트웨어 GPU, 게스트·부산 터치·두 번 pan·홈 복귀 1회 표본. 기준판 PSS 243648 KiB·jank 24/25, 실험판 178280 KiB·38/38. 첫 선택 시간과 메모리는 낮아졌고 초기 웹 요청량과 Native 프레임 비용은 남는다. 기기 전체 성능이나 서비스 가용성의 수용 근거로 사용하지 않는다.

후속 섬 집중 2건 통과. 대마도 표본은 OSM 해안선에서 충분히 떨어진 남쪽 섬 내부점으로 잡고 울릉도·제주·본토·해상의 실제 픽셀도 함께 확인했다. 먼섬 사진/geometry 동일 선택·요약·복귀를 별도로 실행했다.

FR-MAP-OSM-002 국내 일반지도(고속도로 제외)·수계 도식화와 해외 육지 윤곽 표시는 [OSM 지도 계약](OSM_TEST.md)을 따른다. Photon 서버 권한·요청 계약은 유지한다.

2026-11-19 도식 지도에서 실제 서울숲의 둥근 공원·한강과 도쿄 기록의 해외 배경 타일 요청 0건을 Chromium에서 확인했다. 첫 실행의 서울숲 검사는 공원 표시 배율까지 확대하지 않아 실패했다. 실제 줌 입력으로 14 이상에서 검사해 통과했다. 봉우리 국외 필터 보강 전 지도 회귀 20건과 전국 시도 선택 3개 화면 크기(각 16개 시도) 검사를 별도 실행해 모두 통과했다. 부산 첫 선택은 해당 실행에서 로컬 타일 2개/188,844바이트였다.

연결된 Supabase에서 로그인 사용자로 서울역 검색 결과 5건과 입력 좌표를 보존한 역조회를 확인했다(각 HTTP 200). 비로그인은 HTTP 401, 사용한 시험 계정은 삭제했다. 이번 원격 DB 변경은 locations.source에 photon 허용만 적용했다.

국외 봉우리 52개 제외 후 최종 자산 osm-0710aeff708e에서 북한 람미봉 미포함, 도쿄 핀/무타일, 서울숲 공원·한강, 서울·부산·제주 확대 후 지명을 검사한 Web 4건과 단위/SSR 11건, TypeScript, Web export, Android release 빌드가 통과했다. Web·APK에 같은 버전 XYZ 2,692개가 포함됐다. localhost:8083 실제 export에서 게스트 부산 선택과 해당 타일 HTTP 200을 확인했다. x86_64 에뮬레이터에서 최종 APK의 부산 선택·pan·전국 복귀를 확인했다. 소프트웨어 GPU 단일 표본에서 jank 39/44, PSS 193504 KiB로 실기기 성능은 미검증이다.

2026-11-19 수계 가독성 보강. 경남 중심 128.19/35.19, 줌 9의 기존 Chromium 화면에서 지류와 저수지를 재현했다. 최종 자산 `osm-4e4c48c701f3`에서 같은 화면의 내륙 수계 0건, 줌 11.5 남강 본류, 줌 14 판문천과 수면을 실제 렌더 결과로 확인했다. 해안·사진 선택·외국 기록 등 포함 최종 Web 집중 10건, 관련 도메인/SSR 9건과 타입 검사 통과. 부산 첫 선택의 타일 2개는 80,566바이트였다. 줌 8~9 전체 정적 타일 합계는 1,991,844에서 1,012,045바이트로 줄었다. Web export·Android release APK에 같은 버전 2,692개 타일이 포함되며, 실제 로컬 웹 게스트에서 부산 선택/최신 타일 HTTP 200을 확인했다.
동일 최종 APK로 읽기 전용 x86_64 에뮬레이터에서 게스트 부산 선택·화면 이동·대한민국 복귀를 확인했다. 실휴대폰 프레임 성능은 측정하지 않았다.

2026-11-19 국내 일반지도. 지역·동네 타일을 사용하는 Web 집중 회귀 9건과 경부고속도로 본선·진출입로 별도 회귀 1건이 통과했다. 강남역 줌 16에서 건물·일반도로·역이 동시에 렌더링되고, 축소하면 건물이 사라졌다. 경부고속도로 분당 구간의 실제 본선·연결로 좌표에서 도로선이 없으며 같은 시야의 다른 도로가 남는 것을 검사했다. 도쿄 여행 핀·해외 무타일, 황해도 해안, 부산 선택/복귀, 렌더러 실패 대체 회귀도 포함한다. 도메인·SSR 11건 및 frontend 타입 검사 통과. 실제 게스트 웹 8083에서 부산 선택·확대 후 두 버전의 XYZ HTTP 200 확인. Web export와 x86_64 Android release APK 안에 지역 타일 2,692개와 동네 타일 10,326개가 각각 들어 있다.
읽기 전용 Android 에뮬레이터에 이 APK를 설치했다. 게스트 부산 선택·팬·전국 복귀와 재선택 후 실제 두 손가락 확대에서 파란 선택색 위로 일반도로와 건물 평면이 보이는 것을 확인했다. 소프트웨어 GPU로 지도 선택·복귀를 측정한 단일 표본에서 38프레임 중 36프레임이 지연되어 실휴대폰 성능은 확인이 필요하다.

이후 철회한 시·도 맞춤 여백·일반도로 미리보기 후보의 실행 이력. 변경 전 경남 선택의 실제 도로 미리보기 검사가 실패했다. 변경 후 Web 지도 집중 6건과 시도/사진/비홈 배율 별도 3건, 단위·SSR 12건, TypeScript 검사와 두 플랫폼 빌드가 통과했다. 390px 화면의 경남 본토 최소 여백은 5px이며 줌 10 미만에서 경남의 도로만, 이후 기존 상세 타일의 간선도로를 확인했다. 이전 사진 fixture는 초기 위치 판정이 끝나기 전 새 기록을 렌더하고, 본토와 먼섬을 합친 중심 및 대체 SVG를 기대해 실패했다. 최초 로딩 완료, 본토 기준 배율 및 실제 MapLibre 선택 레이어를 검사하도록 수정 후 재실행했다. localhost:8083 경남 선택과 x86_64 에뮬레이터의 부산 선택·간선도로·전국 복귀를 확인했다. 실휴대폰 성능은 미측정이다.

사용자 요청으로 저배율 도로 미리보기와 5px 맞춤을 철회했다. 복원한 16px 맞춤, 시·도·사진 선택, 비홈 맞춤, 확대 후 실제 건물·도로·역 표시를 Chromium 4건으로 확인했다. OSM/Photon 단위 4건 및 프런트 타입 검사 통과. 실제 localhost:8083 게스트에서 부산 선택 및 상세 타일 HTTP 200을 확인했다.

2026-11-20 TC-MAP-OSM-001 장소 검색 복구 검증. osm-photon.test.ts 7개 통과, Deno 타입 검사 통과. 격리 Local의 로그인 검색·역조회·원좌표 보존 및 장소 저장 통합 검사 1개 통과. 별도 HTTPS 주소의 검색·역조회 경로는 fetch 대역으로 검증했다. 운영 Edge 재배포 뒤 임시 QA 계정의 서울역·부산 검색과 역조회는 모두 502, 공급자 상태는 PHOTON_HTTP_403이었다. QA 계정은 정리했다. 실제 전용 호스트 연결 및 운영 검색 복구는 미확인이다.

2026-11-20 전용 Photon 연결 후 재검증. 서울역·부산역 직접 검색은 각각 후보 3개를 반환했다. 서울역 원좌표의 역조회에서 OSM ID가 없는 합성 우편번호를 재현했고, 우편번호 제외 조건을 적용한 뒤 서울역 주소를 받았다. 단위 7개, Deno 타입 검사, 전용 서버를 호출하는 격리 Local 통합 검사 1개(로그인 검색·역조회·장소 저장)가 통과했다. 운영 PHOTON_BASE_URL 설정 및 photon-location 배포 후 로그인 검색은 두 역 각각 HTTP 200·후보 5개, 같은 좌표의 역조회는 HTTP 200·서울역·원좌표 일치, 미인증 401이었다. 임시 QA 계정을 삭제했다. 웹·Android UI 조작은 이번 검증에 포함하지 않았다.

2026-11-20 paki 운영 배포 확인. profile-avatar의 Storage 요청 본문에서 발생한 Deno TS2769를 수정한 뒤 Deno 타입 검사 및 아바타 검증·방향 테스트 3건이 통과했다. 해당 함수만 배포한 뒤 운영 익명 업로드 401, 임시 계정 JPEG 업로드 200, EXIF 방향 6인 640×320 이미지의 실제 저장본 256×512를 확인하고 시험 파일·계정·정리 작업을 제거했다. 운영 DB의 일반 dry-run은 이전 순번의 20261119010000 누락으로 실패했다. 승인 후 --include-all dry-run에 표시된 location_regions 스키마 1건만 적용했고, 일반 dry-run은 대기 0건이다. locations 열 4개·활성 트리거·유효한 공간 인덱스를 확인했다. 위치 행 수는 적용 전후 25건이며 경계와 활성 버전은 각 0건이다.

TC-SNS-004 프로필 미리보기. 모바일 크기의 Chromium에서 실제 파일 선택 후 초안 사진의 디코딩·편집 이름과 소개 표시, 편집 복귀, 기본 사진으로 변경, 명시 저장까지 확인했다. 서버 응답을 대역으로 사용한 UI 검사에서 미리보기 동안 프로필 저장 요청 0건, 명시 저장 1건이었다. 기존 My 편집 화면의 미리보기·취소 후 기존 이름 유지도 확인했다.

2026-11-20 피드 연결 회귀. 변경 전 실제 설정 웹(8083)에서 로컬 Supabase로 보낸 소셜 기능·피드 요청이 404였다. 공개 환경별 Metro 캐시를 분리한 뒤 Chromium에서 8083 비로그인 피드 두 요청의 운영 HTTP 200과 게시물 표시를 확인했다. 별도 로컬 SNS(55321)에 연결한 웹(8086)에서는 임시 계정으로 로그인해 본인 토큰의 피드와 My 프로필 HTTP 200을 확인했다. 환경별 캐시 키 회귀는 수정 전 실패, 수정 후 통과했다.

TC-LEGAL-001. 로그인 전과 설정 메뉴의 링크, 정적 허브에서 각 문서로의 이동, 개인정보·삭제 안내 직접 접속, 접근 가능한 삭제 요청 메일 링크를 확인한다. 페이지 조회는 로그인이나 동의·삭제 요청을 발생시키지 않는다.

TC-LEGAL-001 실행: 링크 추가 전 Chromium에서 로그인 화면의 약관정보 링크 부재로 실패했다. 변경 후 약관·로그인/OAuth 웹 검사 5건과 frontend TypeScript 검사를 통과했다. 실제 localhost:8083의 설정 메뉴에서 공개 Pages 허브를 연 뒤 모바일 뷰포트에서 문서 4개의 제목과 삭제 메일 수신 링크를 확인했다. 공개 주소는 인증 없이 HTTP 200이었다. 이메일 수신·삭제 처리, Android 실기기, Play Console 제출은 이 검사 범위 밖이다.

전국 시·도 선택은 기존 520ms, 상세 선택과 전국 복귀는 350ms를 적용한다. 홈 통계와 퍼즐은 첫 응답 전에도 진입할 수 있고, 본인 기록 조회 성공 직후 집계한다. 대표사진·작성자 응답을 기다리지 않으며 조회 실패를 0건으로 표시하지 않는다.

홈·지도 전환 시 덮개가 표시된 동안 대시보드와 지도 캔버스가 각각 마운트되고, 최소 표시시간 이후 조작 가능해지는지 확인한다. 빠른 탭 왕복은 새 진입의 표시 시간을 사용한다.

전국 합계·선택 타일 회귀는 다른 시도의 지도 대표사진 두 장→전국에서 지역별 표시→부산 선택→중국·일본까지 사용자 축소→대표사진 위 숫자 2→사진 선택→전국 기본 배율과 지역별 사진 복원 순서를 검사한다. 별도로 시·도·사진 선택에서 줌 10 이상의 실제 도로 타일과 선택 경계, 비홈 및 먼 섬 선택의 기존 범위를 확인한다.

동아시아 사진 묶음 중앙·접경 육지 보정 — Chromium 390px/1280px에서 사진 묶음과 캔버스 중심 일치, 요약 열기 및 전국 복귀를 확인했다. 지역 확대 화면에서 남북 접경 내륙 두 지점의 육지색과 황해도 해안의 육지·바다 픽셀을 확인했다. 대상 Playwright 4개 및 frontend 타입 검사 통과. Android 실기기는 미검증.

사진 묶음 기준점 변경 후 Chromium 390px·1280px에서 대한민국 전국 맞춤 중심의 투영 좌표와 마커 위치 일치, 포인터·키보드 선택 후 기본 카메라 및 지역별 사진 복귀를 확인했다. 대상 2개와 타입 검사 통과.

### 피드 작성일·작성자 순환

같은 날의 작성자 순환, 날짜 우선순위, seed 고정 페이지 완주, 새로고침 재추첨 및 3개월 경계의 작성일 표시를 검증한다.

격리 Supabase에서 두 작성자의 같은 날 공개 글 22건과 과거·비공개 기록을 사용해 날짜 우선순위, 작성자 순환, 여러 페이지의 중복·누락, 같은 seed 재조회 및 새 seed 재정렬을 검증했다. Chromium 모바일 너비에서 실제 마우스 드래그와 터치 당기기가 각각 새 seed로 재조회하고 상단 작성 시각과 여행 기간이 별도로 표시됨을 확인했다. Android 실기기는 미검증이다.

미팔로우 작성자의 공개 글이 발견에 표시되고 카드에서 팔로우한 뒤 팔로잉에 나타나는지, 취소 후 발견에서는 계속 보이는지 확인한다.

피드에서 스크롤만으로 다음 페이지 요청, 로딩 중 위치 보존, 마지막 페이지의 요청 종료를 확인한다.

공유 Supabase에서 social_ranked_feed 부재(PGRST202)를 확인한 뒤 dry-run에 표시된 마이그레이션 한 건을 승인 후 적용했다. 공개 조회에서 같은 seed의 순서 유지와 다른 seed의 순서 변경, 첫 20건·다음 5건 간 중복 없음을 확인했다. 8003 웹에서 실제 스크롤로 두 번째 페이지가 로드되고 마지막 커서가 null임을 확인했다. 격리 Chromium에서 지연 응답 중 스크롤 위치와 마지막 페이지 요청 종료를 확인했다. Android 실기기 검증은 별도다.

발견 피드에서 하단 100px 전까지 다음 요청이 없고, 하단 도달만으로 세 페이지가 차례로 이어지는지 Chromium에서 확인했다. 다음 페이지 응답을 기다리는 동안 스크롤 위치를 보존하고 마지막 페이지에서는 추가 요청을 보내지 않았다. 목록 안에 ‘더 보기’ 버튼이 없고 상단 당겨 새로고침도 동작했다.

좋아요와 4분 정기 조회 응답을 각각 보류한 상태에서 기존 카드와 선택 사진이 계속 보이는지, 응답 뒤 반응 및 공개 상태 변경이 반영되는지 검사한다.

격리 웹에서 좋아요 직후 카드 DOM이 제거되는 실패를 재현했다. 수정 후 좋아요·4분 타이머의 지연 응답 동안 동일 카드와 두 번째 사진 선택 유지, 최신 응답의 비공개 글 제거, 동시 좋아요 반영, 무한 스크롤 및 당겨 새로고침을 검증했다. 대상 Chromium 4개와 frontend 타입 검사 통과.

### 홍보 검색과 웹 화면 주소
공개 홍보 HTML·sitemap은 site/에만 제공하고 웹앱은 noindex를 사용한다. 웹 주소는 홈·피드·지도·도감·My·설정·작성·기록·지역·친구·여행 추첨·로그인을 구분한다. 기존 Auth/RLS와 Native 화면을 유지하고 배포 전 두 Preview에서 주소 왕복, 크롤러 응답, 초기 번들을 검사한다.

2026-11-24 실행. 홍보 사이트 Preview에서 sitemap의 공개 URL 13개, URL별 canonical·공유 메타·JSON-LD·h1, 인증 파일 3개, 6개 봇 User-Agent의 FAQ HTTP 200, 없는 경로 404를 확인했다. Chromium에서 JS를 끈 320·390·1440px 각 5개 페이지와 키보드 접근을 확인했다. GA4는 시험 ID와 대역으로 동의·웹앱 열기·철회를 검사했다. 실제 색인이나 운영 GA4 수집 결과는 각 서비스의 별도 관측 대상이다.

Expo 웹 라우팅 Preview 5건 통과. 직접 접속, 새로고침, 같은 문서에서 탭·뒤로·앞으로, 미등록 경로, 권한 없는 공유 기록, 첫 스크립트 1회 재시도, 서울 지도 카메라 복귀를 검사했다. 격리 Supabase/Chromium 5건에서 작성 중 초안·퍼즐·로그인·로그아웃·공개와 비공개 상세·피드 반응·MY 복귀를 확인했다. 별도 피드 검사에서 탭을 떠난 뒤 도착한 scroll 이벤트가 360px을 0으로 덮는 실패를 재현했다. 목록 ref 해제 뒤 이벤트를 무시한 후 위치 복원·무한 스크롤·좋아요 중 화면 유지 3건 통과. OAuth 콜백 2건은 제공자 응답 대역, Android x86_64 release 에뮬레이터는 설치·지도→도감 경로를 확인했다. 실제 Google 계정 동의와 실휴대폰은 별도다.

성능 비교는 같은 머신의 Chromium 390×844, 동일한 로그인 버튼 표시 및 스플래시 종료 조건으로 기존 공개 빌드 bc262e1과 새 Preview b752fe8을 교대로 5회 열었다. 캐시 없는 초기 JS 전송 중앙값은 4,093,805→3,318,301바이트, 압축 해제 후 8,028,584→5,643,597바이트였다. 첫 이용 가능 시점은 2,527→2,217ms, 캐시가 있는 재방문은 1,929→1,878ms였다. 문서 load 이벤트 중앙값은 콜드 590→898ms였다. 방문자 실사용 통계가 아닌 이 조건의 표본이다. 비로그인 API 요청은 양쪽 1회였다. 동일한 본인 기록 1건의 인증 응답 대역으로 로그인 홈 요청을 집계했을 때 9회에서 4회로 줄었다. 마지막 피드 변경은 이 계측 후 지연 로딩 화면에 적용했다.

### 지도 배경 자동 복구

Chromium에서 일시적인 타일 HTTP 503 뒤 실제 지형이 같은 렌더러에 표시되는지, 컨텍스트 손실 뒤 버튼 없이 로컬 육지에서 WebGL로 복귀하며 카메라·사진을 유지하는지 확인한다.

기존 Chromium 지도는 HTTP 503을 정상 응답으로 돌려도 동일 위치에서 30초간 지형을 복구하지 못했다. 보강 후 Chromium 4건에서 시도/사진 선택, 같은 renderer의 타일 복구, 오프라인·WebGL 손실 뒤 자동 복귀, WebGL 재생성 연속 실패 뒤 복구를 확인했다. 프론트엔드 타입 검사와 Native SSR·콜백 5건 통과. Android 실기기의 네트워크·그래픽 장애는 별도다.

### OSM 상세 타일 부분 복구

경계 타일 1개만 503으로 유지한 상태에서 정상 OSM 도로가 SVG에 가려지지 않는지, 건물 줌에서 실제 건물과 생활도로가 그려지는지, 재수신 후 임시 육지만 사라지는지 검사한다.

운영 이전 버전에서 서울 경계 1개만 막고 동네 타일 6개가 HTTP 200이어도 화면 전체 SVG가 남는 것을 재현했다. 동일 조건의 Chromium 회귀는 수정 전 실패, 수정 후 정상 도로·경계 복구·깊은 줌의 건물/생활도로를 확인했다. 시도·사진 선택 및 WebGL 재시도를 포함해 5건 통과, 타입 검사와 OSM/Native 관련 단위 검사 12건 통과.

## 발견 피드와 관계 관리 (2026-11-24)

발견에서 서로 다른 21명 이상의 첫 게시물이 반복 작성자의 두 번째 게시물보다 먼저 노출되고 커서 전체 순회에 누락·중복이 없는지 확인한다. 팔로우 창에서 과거 목록 미표시 계정의 검색·팔로우, 양방향 차단, 친구 수락과 독립적인 팔로우 해제를 검사한다.

격리 Supabase(55321)의 실제 HTTP 소셜 검사 14건과 프런트엔드 타입 검사를 통과했다. 기존 정렬에서 최근 작성자의 두 번째 글이 먼저 나온 실패를 확인하고, 21명의 오래된 공개 글이 그 글보다 앞서는지 재검사했다. Chromium에서 무한 스크롤·새로고침·복귀 위치, 공개 글이 없는 여행자 팔로우, MY 목록 노출 설정, 친구 요청 수락·삭제·취소·거절을 확인했다.

Android는 별도 패키지명의 debug APK와 격리 Local에서 발급한 테스트 세션으로 발견 카드, 스크롤 제스처, 둘러보기 팔로우·닫기, MY 팔로잉 목록, 설정에서 친구 관리 진입을 확인했다. 테스트 세션을 미리 복원했으며 로그인 버튼과 실기기 검증은 이 결과에 포함하지 않는다. 공유 DB dry-run에는 20261124020000 한 건만 표시됐으며 적용은 보류했다.

운영 DB에 `20261124020000_discovery_and_people`을 적용한 뒤 dry-run에서 남은 마이그레이션 0건을 확인했다. 익명 공개 API로 발견 피드의 커서를 끝까지 순회해 같은 권한의 공개 완료 기록 ID 집합과 일치하는지 비교했다. 점검 당시 작성자 5명, 25건, 2페이지였고 누락·중복은 0건이었다. 격리 Local HTTP에서 작성자 순환, 공개 피드 커서, 팔로우·목록 동의·차단, 본인 관계 목록을 다루는 4개 회귀가 통과했다. 운영 사용자 간 팔로우 쓰기는 수행하지 않았다.

FR-SOCIAL-DIRECTORY-001. 미표시 계정이 빈 목록에서 빠지는 실패를 재현한 뒤 수정했다. 격리 Supabase HTTP 14건 통과. 양쪽 계정의 목록·검색·정확 ID·프로필·기록 상세·팔로우 차단과 비공개 기록 보호를 검사했다. Chromium에서 공개 글 없는 계정의 팔로우, MY 표시 설정 제거와 친구 관리 왕복 1건 및 프런트엔드 타입 검사 통과. 운영에 20261124030000을 적용하고 후속 dry-run으로 미적용 0건을 확인했다.

도감·편집·온보딩의 최신 기준은 docs/JOURNAL_UPDATE.md의 FR-JOURNAL-REFRESH-01~05를 따른다. 이전 퍼즐·단일 테마·별도 미리보기 버튼 정책을 대체한다.

### 도감·편집 개편 검증 (2026-11-24)

- 격리 Supabase 55321에 마이그레이션을 적용하고 실제 HTTP로 소셜 코어 15건을 통과했다. 본인 완료 기록의 수정, 타인 수정 거부, 기간 오류 시 대표 장소까지 롤백, 재시도 시 위치 행 수와 사진 연결 보존을 검사했다.
- Chromium 소셜 통합 24건이 한 실행에서 통과했다. 도감 행에서 수정·삭제 취소·삭제 확정, 사진 편집 결과의 픽셀 비율과 기존 촬영 날짜, 언어·테마 재시작 복구, 도감·스탬프와 공개 피드 회귀를 포함한다. 초기 실행은 20통과·4실패였고 모달 범위, 업로드·저장 완료 시점, Photon 테스트 대역을 보정했다.
- 별도 Chromium 검사에서 마스코트·모션·스플래시 4건, 프로필 미리보기 2건, 초대·계정 경계 3건이 통과했다. 프로필 사진은 업로드 응답 전 로컬 편집본을 표시하고 저장은 응답 완료까지 잠긴다. 지도 SSR·피드 시간 표기 단위 검사 6건이 통과했다.
- 프런트엔드 TypeScript 검사를 통과했다. 최종 Android release APK를 읽기 전용 에뮬레이터에 새로 설치하고 격리 Local 테스트 계정으로 로그인했다. 온보딩 완료, 비버 선택·인사, 다크·영어 전환, 프로필 편집 진입을 확인했다. Android 시스템 문서 선택기로 JPEG를 골라 확대·회전·자르기 후 저장하고 새 프로필 avatar_asset_id 연결을 DB에서 확인했다. 개인 실기기·iOS·운영 배포는 검증 범위 밖이다.

FR-JOURNAL-REFRESH-02는 신규 설정 저장, 동시 저장·재시도, 기존 회원의 빈 브라우저 저장소, 안내 중 새로고침, 설정에서 수동 재실행을 구분해 검사한다.

격리 Supabase에서 최초 설정·동시 저장·재시도 HTTP 검사 2건, Chromium에서 새 가입·새 브라우저 재로그인·설정 다시 보기 검사 2건과 TypeScript 검사가 통과했다. Android 에뮬레이터에서는 신규 계정 설정 직후 안내를 건너뛴 뒤 앱 데이터를 지우고 같은 계정으로 로그인하여 설정에서만 안내를 다시 열었다.

스탬프의 획득·미획득·미확인, 경남 동일 행의 획득/미획득 혼합, 모은 스탬프 탭 필터를 구분해 검사한다.
도감 렌더링 검사 3건과 격리 Local Chromium 검사 1건이 통과했다. 서울 기록이 있는 계정에서 서울 원본과 부산 미획득 미리보기가 실제 디코딩되었고, 모은 스탬프 탭에는 서울만 남았다. 13개 미리보기의 중성 회색 채널과 투명 배경, 프론트엔드 TypeScript 검사도 확인했다.

## 2026-11-26 경기 스탬프 분류

전체 목록은 16개 시·도 행을 표시한다. 경기 행의 고양시 배지는 덕양구·일산동구·일산서구 중 한 곳에서 완료한 내 여행이 있을 때 획득하며, 방문 지역 수에는 경기 한 곳으로 집계한다.

Vitest 7건과 TypeScript 검사를 통과했다. Chromium에서 전체 목록의 미획득 배지와 모은 목록의 획득 배지가 경기 행에 표시되고 두 PNG가 정상 로드되는지 확인했다. 경기의 다른 시 방문 기록으로 바꾸면 모은 목록에서 고양시 배지만 사라졌다. Android API 37 에뮬레이터에서는 홈에서 도감을 열고 경기 행의 고양시 미획득 표시를 확인했다.
홈 카드의 고정 분모 17을 도감과 같은 시·도 목록 길이로 교체한 뒤, 최종 APK 홈에서도 도감과 동일한 2 / 16 표시를 확인했다.


## 장소 검색과 사진 지도 선택 (2026-11-26)

TC-PLACE-MAP-026. Photon 오타 후보, 상세주소 중복/결측, 자동/명시 검색 및 늦은 응답, 여수 사진→시도 전체→군집→기록 요약을 확인한다. 저배율 육지 유지와 본류9/일반도로12/건물14 단계를 검사한다.

2026-11-26 refactor 실행 결과

- 상세 주소 필드와 건물 표시 줌의 신규 기대는 보강 전 2건 실패했고 보강 후 Photon·스타일·Native 공통 SSR 검사 13건이 통과했다.
- 55321 격리 Supabase + 이번 Edge 진입점 + 전용 Photon 실 HTTP 검사 1건 통과. 로그인·검색·역주소·원좌표 보존·장소명/주소 저장·임시 계정 정리를 확인했다. 전용 서버는 ‘여수엑스포엳’의 후보로 ‘여수엑스포역’을 반환했다.
- Chromium 최종 집중 회귀 20건 통과. 실제 마우스·터치 여수 구 코드 기록, 시도 전체 fit, 군집·요약, 750ms/취소, 먼섬, 타일 응답 보류와 복구, 한글 조합/지연 응답을 포함한다. 360px 자동완성 배치·가로 넘침·상세주소 선택 별도 재실행 1건 통과. 기존 중간 실패는 현재 타일 선택을 일시적인 SVG path로 검사한 기대, 요약 닫힘 준비조건과 특정 타일 번호를 가정한 실패 대역에서 발생했다.
- frontend 타입 검사 및 Expo Web/Android 로컬 구성 export 성공. Android 기기 실행, 운영 Edge 배포·운영 웹 반영은 이번 검증에서 수행하지 않았다.

TC-DRAW-009 · 실제 당첨 지역의 하위 시군구 소속, 광역시와 별도 군의 분리, 세 곳 상한과 중복 제거, 빈 결과 및 재추첨 후 교체를 확인한다. 수집 오류나 불완전한 페이지는 기존 목록을 덮지 않는다.

2026-11-26 · TourAPI 실제 12,575건에서 256개 시군구의 후보 768곳을 생성했다. 추첨 단위 167곳 전체에서 추천을 확인했다. destination-draw Vitest 8건, discovery-state Chromium 9건 및 프런트엔드 타입 검사를 통과했다. localhost:8003/explore/random에서 충청남도 청양군 추첨 후 지도 링크 3개를 확인했다. Android 실기기 및 운영 배포는 별도다.

여수의 근접 두 기록을 마우스·터치로 선택할 때 최초 시도 전체 맞춤, 다음 탭에서 실제 두 마커 중심 간격 약 88, 이후 개별 요약을 검증한다.

밀집 사진 네 장에서 시도 선택→군집 확대 두 번→아직 겹친 두 장 요약 순으로 확인한다. 네 번째 탭의 카메라 불변·직접 확대 및 전국 복귀 후 새 탐색을 검증한다.

TC-DRAW-010 · 명소 상세의 사진·소개와 빈 자료, 닫기/뒤로가기 및 같은 추첨 결과 유지, 변경 항목만 수집하는지 확인한다.

명소 상세 실행 결과: TourAPI 768개 소개글·738개 사진, 동일 자료 재동기화 갱신 0개. Chromium은 여수 선소유적 사진 실디코딩·Escape 복귀 및 사진 요청 실패 시 소개글을 확인했다. Android x86_64 디버그 에뮬레이터는 고성군 바다공룡 워케이션 상세·시스템 뒤로가기 후 같은 추첨 결과를 확인했다. Expo Web 및 Android export의 두 관광 API 키 미포함을 검사했다.


## MOAI 시험 계정 로그인

MOAI 시험 로그인은 운영 웹 /login/moai에 두 일반 시험 계정을 각각 새 브라우저 세션으로 입력하여 홈 진입을 확인한다. 기본 로그인 화면에는 Google 로그인이 유지되어야 한다.

### TC-MEDIA-R2-001 · 이중 저장소와 대표사진 일괄 서명

격리 Local 55321에서 실제 Auth·DB·기존 Storage와 R2 객체 응답 대역을 조합해 신규 업로드, 중복 재시도, 다른 바이트 충돌, 중단 복원, 공개 전환, 원본 거부, 두 저장소 혼합 서명·다운로드와 R2 전용 정리를 확인했다. 이 테스트는 Supabase에 새 R2 파일의 사본이 생기지 않는지도 검사한다. 서명 게이트/클라이언트 단위 13건, 기존 소셜 권한 15건, 웹에서 구 JPEG 초안·JPEG 재시도·발견 피드 3건을 별도로 통과했다. 타입 검사와 프로덕션 Expo Web export를 확인했다.

운영 Supabase와 실제 비공개 R2에서 CORS 등록 후 조건부 PUT·서명 GET·DELETE가 성공했다. 일반 시험 회원의 비공개 원본/썸네일 합계 2,746바이트가 R2에 저장됐고 같은 경로의 Supabase 파일은 0개였다. 소유자 다운로드 바이트가 일치했고 게스트 두 요청은 404였다. 기록 삭제와 R2 전용 정리 뒤 기존 URL도 404였으며 시험 계정을 정리했다. 같은 운영 공개 사진 8장의 서명 완료 시간은 최초 1회 제외 5회 중앙값 기준 개별 요청 742ms, 일괄 요청 332ms였다. 이 수치는 사진 다운로드·디코딩 시간을 포함하지 않는다.
