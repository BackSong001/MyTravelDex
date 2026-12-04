# 지역 여행 혜택 운영

정부24 공공서비스 목록은 추가 사업의 후보를 찾는 데 사용하며, 단독 발행 근거로 삼지 않는다. 대한민국 구석구석의 회차 현황과 주관기관의 같은 회차 공고·지정 명소를 대조하고, TourAPI로 명소 좌표와 이미지 이용 조건을 확인한 무료 반값여행 회차만 자동 발행한다. 신청 기한과 여행 기간이 다르면 주관기관 공고를 따른다. 위기브와의 제휴·대행 관계는 없다. [정부24 API](https://www.data.go.kr/data/15113968/openapi.do) · [대한민국 반값여행](https://korean.visitkorea.or.kr/dgtourcard/tour50.do)

## 검수와 발행

기본 브랜치의 `regional-benefits.yml`은 정부24 후보를 매일 수집해 검토 아티팩트로 남긴다. `regional-benefits-publish.yml`은 매일 대한민국 구석구석의 차수·접수상태, 운영기관의 같은 차수 기간·지원조건·지정 명소, TourAPI 위치·이미지 이용조건을 확인한다. 모든 근거가 일치하는 무료 회차만 `frontend/public/benefits.json`과 필요한 사진을 한 커밋으로 반영한다. 홈페이지 구조가 바뀌거나 출처가 모호하면 기존 공개본을 유지하고 검토 아티팩트를 남긴다. 공식 마감은 해당 연도·차수에 정확히 연결될 때만 같은 ID에 기록하고, 다음 회차는 별도 ID를 쓴다. 수동 종료와 유료 계약은 자동 작업에서 덮어쓰지 않는다.

자동 검증은 공개된 기계 판독 자료가 완전하고 모호하지 않은 경우에만 진행한다. 데이터 누락이나 HTTP/형식 오류를 종료로 간주하지 않고, 마지막 공개본을 유지한다. 정부24 후보 및 자동 확인 불가 건은 검토용 아티팩트에만 기록한다. checkedAt은 카탈로그 항목이 처음 검증되어 게시된 시각이다. 마감 시각을 제공하지 않는 사전 신청은 여행 시작 전 신청 제한에서 마지막 날짜를 계산하되 공고에 없는 시각을 만들지 않는다. 참여 명소는 주관기관 지정 목록의 실제 관광지를 TourAPI 주소·좌표와 대조한다. 사진은 같은 관광지 ID의 공공누리 제1·3유형만 허용하고, 제1유형은 공개용 크기로 WebP 변환하며 제3유형은 원본 JPEG 바이트를 보존한다.

## 4주 시범

무료 공고는 ‘이벤트 · 지역 홍보’로 표시하고 뒷면에 주관기관을 적는다. 발견 첫 자리에서 명소를 넘길 수 있다. 지도는 전국에서 티켓과 해당 시군구 선을 기본 표시한다. 유료 계약이 있으면 ‘광고’ 옆에 광고주 이름을 표시하고 주관기관도 따로 적어 누가 혜택을 지급하는지 알 수 있게 한다.

종료한 회차의 ID와 지역 정보는 집계 보고를 위해 카탈로그에 보관한다. 다음 회차에 새 ID를 발급하면 지난 회차의 노출·클릭과 구분해 조회할 수 있다.

첫 공개일을 한국 날짜로 기록하고 28일간 무료 소개의 실제 노출과 공식 안내 클릭을 지면·지역별로 비교한다. 마감 지역은 빠지고 새 회차는 재검수한다. 클릭률은 클릭 합계/유효 노출 합계이며, 노출 0이면 산출하지 않는다. 결과는 고유 방문자·혜택 신청·실제 방문 수를 추정하는 데 사용하지 않는다. 이후 지자체나 관광재단에 선정 지역 지도와 발견 피드 4주 노출 및 종료 보고서로 구성된 정액 상품을 제안한다. 가격과 기간을 서면 합의한 뒤 sponsor에 광고주를 기록한다. 첫 유료 시범 계약 한 건을 사업 검증 목표로 삼는다.

## 실행

저장소 루트에서 `node --env-file=.env scripts/benefits/collect.mjs`를 실행한다. 결과는 Git에서 제외한 `artifacts/benefits/candidates.json`이며, 수집 실패는 체크포인트를 교체하지 않는다. `KR_BOON_API_KEY`가 설정된 기본 브랜치의 후보 작업은 매일 한국 시간 06:17에 검토용 아티팩트를 남긴다. 후보를 단독으로 자동 발행하지 않는다.

무료 회차 발행 작업은 `KR_TourAPI_KEY`를 GitHub Actions Secret으로 등록한 뒤 기본 브랜치에서 매일 한국 시간 06:37에 실행한다. 구조가 검증된 변경만 `frontend/public/benefits.json`과 사진을 GitHub Actions bot 커밋으로 갱신하며, 그 기본 브랜치에 연결된 Pages 배포가 변경분을 서비스한다. Secret이 없거나 공식 근거 검증에 실패하면 배포 변경이 없다. 로컬 점검은 `python -m pip install -r scripts/benefits/requirements.txt` 뒤 `python scripts/benefits/publish.py --output /tmp/benefit-release`로 검토 산출물을 만들며, `--install`은 검증된 자료를 로컬 공개 폴더에만 복사한다. 운영 예약은 워크플로를 기본 브랜치에 반영하고 GitHub Actions 권한·Secret·Pages 연결을 확인한 뒤에만 활성 상태가 된다.

로컬 검증에는 Node 24, Wrangler 4, MyTravelDex 전용 Supabase Local(55321)을 사용한다. 아래 명령은 테스트 로그인용 공개 설정으로 앱을 내보낸 뒤 로컬 D1에만 집계한다.

```bash
node scripts/sns-local-web.mjs --export /tmp/traveldex-benefits-web
npx wrangler d1 execute BENEFIT_METRICS --config scripts/benefits/wrangler.jsonc --local --persist-to /tmp/traveldex-benefits-state --file scripts/benefits/metrics.sql
cd scripts/benefits
npx wrangler pages dev /tmp/traveldex-benefits-web --ip 127.0.0.1 --port 8792 --d1 BENEFIT_METRICS=00000000-0000-4000-8000-000000000001 --persist-to /tmp/traveldex-benefits-state --compatibility-date 2026-01-01
```

별도 터미널에서 루트 기준으로 실행한다.

```bash
node --test scripts/benefits/*.test.mjs
npx vitest run backend/tests/regional-benefits.test.ts
FEEDBACK_WEB_URL=http://127.0.0.1:8792 npx playwright test -c playwright.sns.config.ts -g '지역 혜택|TC-BM|공개 목록 오류 재시도'
node scripts/benefits/report.mjs 2026-12-01 > /tmp/traveldex-benefit-report.sql
npx wrangler d1 execute BENEFIT_METRICS --config scripts/benefits/wrangler.jsonc --local --persist-to /tmp/traveldex-benefits-state --file /tmp/traveldex-benefit-report.sql
```

실제 시범을 시작할 때 웹앱의 Cloudflare Pages 프로덕션 프로젝트에 전용 D1을 BENEFIT_METRICS로 바인딩하고 metrics.sql을 적용한다. 미리보기와 운영의 DB를 분리한다. 로컬 설정의 0000… ID는 로컬 실행에만 쓴다. 공개 집계 응답은 카운트나 보고서를 반환하지 않는다. 공식 링크의 클릭은 앱이 공식 페이지를 열도록 요청한 횟수다. 앱의 집계에는 쿠키·계정·IP·좌표를 쓰지 않으므로 사람 수나 자동화된 요청 여부는 판별할 수 없다. 운영 전 플랫폼 측 요청 제한과 비용 알림을 확인한다. 현재 지자체·관광재단과 유료 계약은 체결되지 않았다.

거창의 12월 16일은 종료 시각을 명시하지 않은 접수 기한이고 경남 고성의 12월 13일은 18시 마감이다. 잔여 예산과 지역별 예외 및 인정 영수증은 주관기관이 판단한다. [거창 3차 공고](https://geochangtour.kr/notice/23) · [거창 참여 조건](https://geochangtour.kr/content/participation_info) · [경남 고성 4차 안내](https://www.healinggoseong.kr/apply-info.html)

## 지정 관광지와 사진 출처

거창 수승대(127696)와 거창창포원(2755874)은 거창 지정 관광지, 상족암군립공원(126232)과 당항포관광지(126142)는 경남 고성 지정 관광지다. 좌표·대표 주소와 사진은 한국관광공사 국문 관광정보의 같은 contentid를 대조했다. 개별 사진 원문은 공개 카탈로그의 source에 있다. 상족암 사진은 공공누리 제3유형 원본 JPEG, 나머지는 제1유형 WebP다. [거창 지정 목록](https://www.geochangtour.kr/intro/1) · [고성 지정 목록](https://www.healinggoseong.kr/travel-theme.html) · [제1유형](https://www.kogl.or.kr/info/licenseType1.do) · [제3유형](https://www.kogl.or.kr/info/licenseType3.do)

## 2026년 12월 2일 추가 회차

전국 안내에서 접수 중인 회차를 찾고, 각 운영자의 공고·신청 안내와 방문 인증 명소를 확인했다. 아래 일자는 한국 시간이다. 공고에서 마감일을 정하지 않은 곳은 예산 소진 시 끝난다. 출발 전 신청 규정으로 계산한 마지막 노출일은 별도로 적었다. [한국관광공사 지역별 접수 현황](https://korean.visitkorea.or.kr/dgtourcard/tour50.do)

| 지역과 대표 명소 | 신청 및 여행 기간 | 검수 출처 |
|---|---|---|
| 강진군 · 다산초당 | 11/30 접수 시작. 여행 12/1~2027/1/3, 전날까지 신청하므로 1/2까지 소개 | [12월 공고](https://www.gangjintour.com/board/board_main.html?mode=view&BD_CD=NOTICE&MSEQ=92) · [조건](https://www.gangjintour.com/guide/guide_req.html) · [군 관광명소](https://www.gangjin.go.kr/culture/attractions/twelve_scenery/dasanchodang) |
| 완도군 · 완도타워 | 11/30 접수 시작. 여행 12/1~15, 전날까지 신청하므로 12/14까지 소개 | [7차 사전신청](https://wandotrip.kr/content/participation_info) · [인증 조건](https://wandotrip.kr/intro/1) · [군 관광명소](https://www.wando.go.kr/tour/sub.cs?m=19) |
| 산청군 · 산청 동의보감촌 | 11/16~12/8 18시 접수, 11/18~12/10 여행 | [신청 안내](https://sancheongtour.kr/application/1) · [공고문](https://sancheongtour.kr/notice/14) · [지정 관광지](https://sancheongtour.kr/spot) |
| 영천시 · 보현산댐 출렁다리 | 11/18 접수 시작, 12/1~13 여행. 출발 7일 전 신청 안내를 적용해 12/6까지 소개 | [신청 및 혜택](https://yctour.kr/) · [시행 공고](https://yctour.kr/notice/6) · [지정 관광지](https://yctour.kr/notice/4) |
| 함양군 · 남계서원 | 11/30~12/7 접수, 12/1~10 여행 | [4차 신청 안내](https://hytour.kr/apply/1) · [자격](https://hytour.kr/about/1) · [지정 관광지](https://hytour.kr/spot) |
| 장흥군 · 정남진 편백숲 우드랜드 | 11/26~12/11 18시 접수, 12/1~13 여행. 4차 정산 서류는 12/17 14시까지 | [4차 공고](https://www.jangheung.go.kr/travel/community/notice?mode=view&idx=13) · [지원 조건](https://www.jangheung.go.kr/travel/apply/guide) · [인정 관광지](https://www.jangheung.go.kr/travel/info/tour-list) |
| 화천군 · 화천 산타클로스우체국 대한민국 본점 | 10/29 접수 시작, 11/1~12/31 여행. 11/25 정정 안내가 사전신청을 12/31까지 연장 | [최신 기한](https://www.ihctour.kr/notice/12) · [지원 조건](https://www.ihctour.kr/intro/1) · [주요 관광지](https://www.ihctour.kr/spot) |

일곱 명소의 좌표·주소는 국문 TourAPI 관광지 조회, 사진 라이선스는 같은 contentid의 개별 이미지 조회에서 확인했다. 영천은 제3유형 JPEG 원본을 제공한다. 나머지 여섯 곳은 제1유형 사진을 비율을 유지한 WebP로 제공한다. 각 사진 뒷면에서 한국관광공사 원본으로 이동할 수 있다. [한국관광공사 국문 관광정보](https://www.data.go.kr/data/15101578/openapi.do)
