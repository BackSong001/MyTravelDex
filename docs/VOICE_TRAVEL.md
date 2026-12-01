# 사진을 찍고 말로 여행 남기기

작성 화면에서 **찍고 말로 기록**을 선택하면 사진 한 장을 찍고 바로 여행평을 말할 수 있다. 최대 30초 동안 녹음하며, 발화 뒤 2초간 조용해지거나 **말하기 끝내기**를 누르면 접수한다. 사진의 촬영일과 GPS를 사용하고 GPS가 없으면 대표 장소를 한 번 묻는다. 녹음 권한이 없거나 음성이 들리지 않으면 같은 사진으로 직접 작성할 수 있다.

접수 후에는 앱을 닫아도 워커가 처리한다. 홈이나 내 도감에서 진행 상태, 취소, 완료 기록을 확인할 수 있다. 사진과 필수 정보가 갖춰진 본인 초안 한 건만 비공개로 완료된다. 직접 수정한 초안에는 늦게 도착한 전사 결과를 쓰지 않는다. 공개 공유는 소유자가 기존 공개 설정으로 선택한다.

## 데이터와 워커

- 사진은 기존 R2 또는 Supabase 사진 업로드 계약을 사용한다. 음성만 본인 전용 경로의 비공개 Supabase 버킷 `travel-voice`에 최대 2 MiB로 임시 보관한다. 같은 녹음은 같은 UUID로 재접수한다. 위치 선택 전에 앱을 닫아도 기기별·계정별 임시 기록을 복구하며, 24시간이 지난 로컬 기록은 다시 열 때 지운다.
- Supabase가 기존 인증·초안 소유권·사진을 확인하고 작업을 접수한다. 계정당 동시에 최대 3건, 시간당 최대 12건이다. 워커는 한 번에 한 건, 8분 임대와 최대 5분짜리 음성 읽기 URL을 받는다. 일시 오류는 총 3회까지 시도한다. 성공·취소·최종 실패 후 임시 음성을 삭제하고 미처리 작업은 24시간 후 만료한다. 파일 정리는 워커의 주기적인 sweep이나 별도로 예약한 같은 sweep 호출이 실행될 때 이루어진다.
- 워커가 HTTPS로 Supabase Edge에 접속한다. Oracle에서 ffmpeg로 입력을 정규화하고 Whisper small 다국어 모델이 한국어를 받아쓴다. 로컬 Ollama의 `qwen3-vl:2b-instruct`에는 전사한 텍스트만 보낸다. 원문과 동일한 단어를 사용한 정리 결과만 허용하며 모델이 실패하면 전사문을 보존한다. 음성·사진·서명 URL·전사문을 워커 운영 로그에 기록하지 않는다.
- 서버 쪽 구성은 `VOICE_WORKER_TOKEN`(Edge와 워커에 설정하는 32자 이상의 무작위 비밀), `VOICE_SUPABASE_URL`(워커에서 접근할 프로젝트 HTTPS 주소)이다. Oracle에는 서비스 역할 키가 필요하지 않다. 기본 Whisper 경로는 `/opt/travelgabwang-ai/whisper.cpp-1.9.6`이며 다른 설치는 `WHISPER_HOME`으로 지정한다. Ollama는 같은 호스트의 loopback을 사용한다.

## 운영 전환 절차

1. 대상 프로젝트와 migration dry-run을 확인한 뒤 음성·꾸미기 migration을 적용한다. Edge Secret을 등록하고 `voice-worker`를 배포한다. 이 함수는 자체 Bearer 검사로 보호되고 DB의 서비스 전용 RPC만 호출한다.
2. Oracle에 `backend/voice/infer.py`와 `worker.py`를 함께 설치한다. 전용 비특권 계정으로 `python3 /설치경로/worker.py`를 실행하고 프로세스 관리자로 재시작을 설정한다. 워커 환경파일은 해당 서비스 계정만 읽게 한다. 1회 처리·진단에는 `--once`를 사용한다. SSH 연결 옵션은 격리 개발 DB로 기존 Oracle 모델을 시험할 때 사용한다.
3. 워커 중단 중에도 음성 보관기간을 지키려면 별도 스케줄에서 같은 함수로 `{"action":"sweep"}`를 주기적으로 보낸다. 토큰은 예약 실행기의 비밀 저장소에서 읽는다. 녹음이 담긴 테스트 기록으로 비공개 완료·취소·Storage 삭제를 확인한 뒤 앱을 배포한다. 공개 전에는 음성 처리 목적·처리 위치·보관 기간을 서비스 개인정보 고지에도 반영한다.
4. 비상 중지할 때는 신규 음성 접수를 멈추고 기존 비공개 여행과 사진을 보존한다. 남은 임시 음성을 정리하는 sweep은 유지한다. 2코어 워커 한 대는 직렬로 처리하므로 대기열이 늘면 완료까지 기다리는 시간도 늘어난다.

## 운영 설정 · 2026-12-01

춘천 Oracle VM에서 저장소의 `backend/voice/traveldex-voice-worker.service`가 전용 비특권 사용자로 `/opt/traveldex-voice/worker.py`를 실행한다. 같은 디렉터리에 `infer.py`를 설치하고 서버 URL과 전용 토큰은 root만 읽는 `/etc/traveldex-voice/worker.env`에 둔다. 설치한 unit에 `systemctl daemon-reload`와 `systemctl enable --now traveldex-voice-worker`를 적용한다. 유휴 조회 간격은 15초다. Supabase의 `travel-voice-sweep` 예약도 5분마다 만료·퇴역한 녹음을 정리한다. 예약은 Vault의 `travel_voice_worker_token`을 실행 시 읽으며 비밀값을 명령문에 넣지 않는다.

## 검증 재현

격리 Supabase는 `/tmp/mytraveldex-sns-local`의 HTTP 55321을 사용한다. 일반 테스트 프로젝트의 54321이나 운영 프로젝트에서 실행하지 않는다. 격리 DB에 migration과 Edge를 적용하고 동일 DB의 공개 설정으로 Expo Web을 실행한다. 저장소 명령은 `node scripts/sns-local-web.mjs`이며 기본 주소는 `http://localhost:8086`이다. `FEEDBACK_WEB_URL`로 이 웹의 주소를 선택할 수 있다.

```bash
npx vitest run -c vitest.sns.config.ts backend/tests/feedback.test.ts
FEEDBACK_WEB_URL=http://localhost:8086 npx playwright test -c playwright.sns.config.ts feedback.spec.ts
```

일반 웹 시험은 처리 결과를 격리 DB에 주입한다. 실제 모델까지 검사하려면 지정한 공개 소스의 한국어 시험 아카이브에서 정확한 파일명 `10449970185079774245.wav`를 추출한다. 같은 이름의 TSV 행 세 번째 열이 표시용 정답 전사다. WAV는 한국어 화자의 실제 녹음이며 16 kHz 모노 179,520샘플, 11.22초다. 확인한 원본 WAV의 SHA-256은 `15e1f29935b24e29739bfcebdf927ddfc7ec5fd2a48c022a0696f0086f4d4973`이다. 음원은 저장소에 넣지 않는다. [Google FLEURS 데이터 카드](https://huggingface.co/datasets/google/fleurs) · [한국어 시험 음성](https://huggingface.co/datasets/google/fleurs/resolve/main/data/ko_kr/audio/test.tar.gz) · [정답 TSV](https://huggingface.co/datasets/google/fleurs/resolve/main/data/ko_kr/test.tsv)

```bash
ffmpeg -v error -i 10449970185079774245.wav -af 'adelay=500,apad=pad_dur=3' -ar 48000 -ac 1 -c:a pcm_s16le test-mic.wav
```

`VOICE_TEST_WAV`에는 이 파일의 절대 경로, `VOICE_TEST_REFERENCE`에는 표시용 정답 한 줄만 든 UTF-8 파일 경로를 넣는다. `VOICE_SMOKE_SSH_TARGET`, `VOICE_TEST_IDENTITY`에는 승인된 시험 호스트·키 경로를 환경으로 전달한다. `VOICE_SUPABASE_URL=http://127.0.0.1:55321`과 같은 격리 Edge의 `VOICE_WORKER_TOKEN`을 사용하여 위 Playwright 명령을 실행한다. 오차는 공백과 문장부호를 제외한 문자 편집 거리로 측정한다. 한 문장의 결과는 다양한 환경에서의 인식률을 대표하지 않는다.
