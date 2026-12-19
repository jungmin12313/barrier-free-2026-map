# 모두의 여행길, 장벽 없는 문화길 — 2026 무장애 문화활동 코스 3D 맵

장애인재활협회 × 모두의 내일(NAEIL)의 **「국제여객선을 활용한 해외 무장애 문화활동 코스 개발」(광주 ↔ 부산 ↔ 시모노세키 · 모지코 · 고쿠라, 2026.12.20~23, 3박 4일 / 15개 거점)**을 3D 지도·한일 시설 비교·코스 개발 방법론 페이지로 안내하는 GitHub Pages 배포용 웹 프로젝트입니다.

---

## v2 현장조사 입력(`/survey/`) & 자동 리플릿(`/guidebook/`)

- **현장조사 입력 PWA (`./survey/`)**
  - 오프라인(비행기 모드) 지원: `manifest.webmanifest`, Service Worker(`sw.js`), IndexedDB(`outbox` + `cache`) 기반. 외부 CDN 의존성 없이 로컬 캐시만으로 재실행됩니다.
  - 18개 장소(`seed/places.json`), 77개 조사 항목(`seed/items.json`), 사전조사(`seed/pre_research.json`), 이동 구간(`seed/segments.json`), 일본어 요청 카드(`seed/ja_cards.json`) 내장.
  - 사진 자동 압축(긴 변 1600px, JPEG 품질 0.75, 400KB 이하, EXIF 회전 보정), 경사각(`°`) → 기울기(`%`) 자동 계산 및 3단계 색상 표시(`<5%` / `5~8.3%` / `>8.3%`), 항목 즉석 추가(`+ 항목 추가`), `오늘 검수` 화면, 다중 작성자 충돌 표시(`⚠ 값 N개`).
  - Google Apps Script 웹 앱 연동: `src/survey/config.js`의 `WEBAPP_URL` 상수에 배포 URL을 입력합니다. (백엔드 코드: `apps-script/Code.gs`)
- **A3 3단 롤 접지 자동 리플릿 (`./guidebook/`)**
  - 420×297mm 양면 1장 (바깥면 `138/141/141mm`, 안쪽면 `141/141/138mm`), 점수 없이 사실·아이콘·실측값(`°` + `%`)·이동 구간 띠·당사자 한마디만 표시.
  - 지원 쿼리: `?mode=print` (인쇄 모드), `?bleed=1` (3mm 재단 여백), `?snapshot=YYYYMMDD` (`guidebook/data/` 고정본), `?view=read` (큰 글씨·음성 안내판, QR 연결 대상).
- **고해상도 PNG·PDF 내보내기**
  ```bash
  npm run export:guidebook
  ```
  Playwright 또는 시스템 Chrome/Edge CDP를 이용해 `dist/guidebook/export/`에 `leaflet_outside.png`(4961×3508), `leaflet_inside.png`(4961×3508), `leaflet_A3_duplex.pdf`(A3 가로 2쪽)를 생성합니다.

### Google Apps Script (`apps-script/Code.gs`) 연결 절차
1. Google Sheets에서 `무장애코스2026_조사DB` 스프레드시트를 생성하고 **확장 프로그램 → Apps Script**에 `apps-script/Code.gs`를 붙여넣습니다.
2. `TEAM_CODE_DEFAULT`를 팀 전용 코드로 변경합니다.
3. GitHub Pages에 `/survey/seed/` JSON이 배포된 상태에서 `setup()`을 1회 실행해 시트·드라이브 폴더·시드를 자동 생성합니다.
4. **배포 → 새 배포 → 웹 앱**(실행 사용자: `나`, 액세스 권한: `모든 사용자`)으로 배포하고, 발급된 URL을 `src/survey/config.js`의 `WEBAPP_URL`에 반영해 push합니다.

---

## 주요 기능

- **한일 비교 모드 (`⚖️ 한일 비교` / `#compare`)**
  - 상단 헤더의 `한일 비교` 토글을 켜면 Google Maps / MapLibre / 3D 캔버스 세 지도 엔진 모두에서 대응되는 한국·일본 거점 짝을 점선 곡선(아크)으로 연결합니다.
  - 6개 비교 짝(`국제여객터미널`, `철도역`, `보행데크`, `선박`, 일본 단독 사례 `문화·관광시설` · `숙박`)과 순수 HTML/CSS **6축 덤벨 차트**(진입·이동·화장실·시각 안내·인적 지원·사전 정보)로 방식의 차이를 비교합니다. 실측 전 항목은 `실측 예정`으로 표시됩니다.
  - 같은 앵글 비교 사진(`KR` vs `JP`)을 나란히 배치하며, 사진 파일이 없으면 `같은 앵글 사진 예정` 플레이스홀더로 표시됩니다.
- **여정 띠 (`🧭 여정 띠`)**
  - 왼쪽 사이드바 상단의 접을 수 있는 타임라인에서 4일간 15개 거점과 **출국(1→5) vs 귀국(13→15)** 장벽(`barriers`) 흐름을 나란히 비교하고 점 클릭 시 해당 거점으로 바로 이동합니다.
- **코스 개발 방법론 페이지 (`📐 개발 방법론` / `#method`)**
  - `사전조사 → 현장 실측 → 데이터 정리 → 웹지도 → 가이드북` 5단계 파이프라인, 데이터 기반 자동 집계 카운터(거점·비교 짝·실측 건수·사진 수), 기관 문의 CTA(`문의하기` · `naeilmap.com 바로가기`), 공동 브랜딩 푸터(`주최: 장애인재활협회 · 실행: 모두의 내일`)를 제공합니다.
- **Google Maps 3D 벡터 지도 기본 연동**
  - `AdvancedMarkerElement` 커스텀 핀, 요일별 경로 Polyline, 일반 3D ↔ 위성 3D 하이브리드 전환, 상세 드로어 내 **360° 스트리트뷰(`StreetViewPanorama`)** 제공 (스트리트뷰 미제공 구역은 Google 지도 임베드로 자동 전환)
  - 프로덕션 배포용으로 API 키 입력 UI·모달을 완전히 제거하여 방문자가 별도 조작 없이 즉시 지도를 이용할 수 있습니다.
- **자동 다중 폴백 엔진 (`MapLibre GL JS` → `3D 캔버스`)**
  - API 로드 실패·인증 오류 또는 WebGL 미지원 환경에서도 지도가 멈추지 않고 MapLibre GL 3D 또는 3D 등각 캔버스 엔진으로 자동 전환됩니다.
  - 3D 캔버스 폴백 시 회전 각도(`bearing`)와 기울기(`pitch`)의 **역변환 보정**이 적용되어 마우스·터치 드래그가 항상 커서 방향으로 자연스럽게 이동합니다.
- **대로변 우선 도로 경로 & 구간 소요시간**
  - 도보·차량 구간은 OpenStreetMap 기반 OSRM 라우팅(차도 프로필)으로 큰길을 따라 경로를 자동 생성하고, 일방통행 등으로 과하게 우회하면 보행 경로로 대체합니다. 결과는 브라우저에 캐시되며, 실패 시 직선으로 표시됩니다.
  - 도보 소요시간은 휠체어·시각장애인 동행 속도(약 3km/h) 기준으로 계산하고, 여객선·연락선·철도 구간은 기획안 시간을 점선 구간으로 표시합니다. 사이드바에 구간별·일자별 이동 소요시간이 표시됩니다.
- **국내 구간 체크리스트 제외**: 광주·부산 육상 거점(1·2·3·15번)은 체크리스트를 표시·집계하지 않습니다. (`DOMESTIC_NO_CHECKLIST_IDS`에서 조정)
- **기존 기능 유지**
  - 15개 무장애 거점 데이터, 요일별 대분류 필터, 접근성 태그 필터(`휠체어 핵심` · `시각·점자` · `사전확인`), 거점별 체크리스트(브라우저 `localStorage` 자동 저장), 코스 자동투어, 기획안 핵심체크 모달

---

## 프로젝트 구조

```text
.
├── .github/
│   └── workflows/
│       └── deploy.yml      # main 브랜치 push 시 GitHub Secrets 주입 후 Pages 자동 배포
├── scripts/
│   ├── build.mjs           # .env/환경변수 API 키 주입 및 src/assets → dist/assets 복사
│   ├── dev.mjs             # 빌드 후 로컬 미리보기 서버(http://localhost:4173) 실행
│   └── check.mjs           # 평문 API 키 유출 여부, 15개 거점, JS 문법 자동 검증
├── src/
│   ├── assets/
│   │   └── photos/         # 한일 비교 사진 ({pairId}/{KR|JP}-{angle}.jpg)
│   └── index.html          # 플레이스홀더(__GOOGLE_MAPS_API_KEY__) 기반 프로덕션 소스
├── .env.example            # 로컬 개발용 환경변수 템플릿
├── .gitignore              # .env, dist/ 등 Git 추적 제외 설정
├── package.json
└── README.md
```

> **보안 원칙:** `src/index.html` 및 Git 커밋 히스토리에는 실제 API 키가 절대 들어가지 않으며, 빌드 시점(`npm run build`)에만 `.env` 또는 GitHub Actions Secrets에서 `dist/index.html`로 주입됩니다.

---

## 데이터 입력 가이드 (`src/index.html`)

출장 실측이 완료되면 [src/index.html](file:///d:/naeil%20japan/src/index.html) 안의 아래 상수만 채우고 `npm run build && npm run check`를 실행하면 덤벨 차트, 비교 패널, 여정 띠, 방법론 카운터에 자동 반영됩니다.

### 1. 6축 실측값 입력 (`MEASUREMENTS` & `SCORE_RUBRIC`)
- `SCORE_RUBRIC`: 팀 논의 후 `0`~`3`점의 `criteria` 문자열을 입력합니다.
- `MEASUREMENTS[pairId]['KR' | 'JP'][axisId]` 구조에 값을 채웁니다.
  - `pairId`: `TERMINAL` | `RAIL` | `DECK` | `SHIP` | `CULTURE` | `STAY` (`CULTURE`, `STAY`는 `KR: null`)
  - `axisId`: `ENTRY` | `MOVE` | `TOILET` | `VISUAL` | `STAFF` | `INFO`
  ```js
  MEASUREMENTS.TERMINAL.KR.ENTRY = {
    score: 2,                  // 0~3 정수 (미실측 시 null)
    measure: '1:12, 단차 0cm', // 핵심 실측 문자열
    note: '보딩브리지 경사 완만',
    isSample: false            // 데모용 예시 값일 때만 true ("예시" 배지 표시)
  };
  ```
- 각 짝의 한 줄 비교 요약은 `COMPARE_PAIRS`의 `summary` 필드에 입력합니다(기본값 `null` → `"정리 예정"` 표시).

### 2. 비교 사진 경로 규칙 (`src/assets/photos/` & `PHOTO_FILES`)
- 파일 경로 규칙: `src/assets/photos/{pairId}/{KR|JP}-{angle}.jpg`
  - 예: `src/assets/photos/TERMINAL/KR-ramp.jpg`, `src/assets/photos/TERMINAL/JP-ramp.jpg`
  - 기본 앵글 키: `entrance`, `ramp`, `toilet`, `braille`
- 빌드 시 `scripts/build.mjs`가 `src/assets/`를 `dist/assets/`로 자동 복사합니다.
- `#method` 페이지의 사진 수 카운터에 반영하려면 `PHOTO_FILES` 배열에도 경로 문자열(예: `'assets/photos/TERMINAL/KR-ramp.jpg'`)을 추가하세요.

### 3. 여정 띠 장벽 기록 (`WAYPOINTS[i].barriers`) & 문의 메일 (`CONTACT_EMAIL`)
- 각 거점의 `barriers` 배열에 막힌 지점·대기시간 등을 추가하면 여정 띠에 빨간 점으로 표시됩니다.
  ```js
  barriers: [
    { type: '대기', label: '역무원 경사로 설치', waitMin: 15, note: '사전 요청 필요' }
  ]
  ```
- `#method` 페이지의 `문의하기` 버튼에 사용할 이메일은 `CONTACT_EMAIL` 상수에 입력합니다. (`METHOD_MANUAL_STATS`로 준비 기간·가이드북 발간 일정 입력 가능)

---

## 로컬 개발 및 테스트

Node.js 18+ 환경에서 별도 패키지 설치(`npm install`) 없이 바로 실행할 수 있습니다.

1. `.env.example`을 복사해 `.env` 파일을 생성합니다. (`.env`는 `.gitignore`에 포함되어 Git에 올라가지 않습니다.)
   ```bash
   cp .env.example .env
   ```
2. `.env` 파일의 `GOOGLE_MAPS_API_KEY=` 뒤에 테스트용 API 키를 입력합니다. (비워두면 자동으로 MapLibre/3D 캔버스 폴백 모드로 동작합니다.)
3. 로컬 서버 실행:
   ```bash
   npm run dev
   ```
   브라우저에서 `http://localhost:4173` 으로 접속합니다.
4. 빌드 및 보안/문법 검증:
   ```bash
   npm run build
   npm run check
   ```

---

## 배포 전후 필수 보안 설정 가이드

### 1단계: Google Cloud Console API 키 보안 잠금
1. **기존 노출 키 폐기 및 재발급**: 과거 채팅·테스트에 노출된 키가 있다면 Google Cloud Console → **API 및 서비스 → 사용자 인증 정보**에서 삭제 후 **새 API 키**를 생성하세요.
2. **애플리케이션 제한사항 (HTTP 리퍼러 제한)**:
   - **웹사이트**를 선택하고 배포될 GitHub Pages 주소와 로컬 테스트 주소를 등록합니다.
   - `https://jungmin12313.github.io/barrier-free-2026-map/*`
   - (선택, 로컬 테스트용) `http://localhost:4173/*`
3. **API 제한사항**:
   - **키 제한**을 선택하고 아래 **2개 API만** 체크하세요.
     - `Maps JavaScript API`
     - `Maps Embed API`
4. (선택) Google Cloud 콘솔에서 **Maps Management → 지도 스타일(Map Management)** 에서 벡터 지도용 **Map ID**를 생성한 경우, GitHub Variables에 `GOOGLE_MAPS_MAP_ID`로 등록할 수 있습니다. (미등록 시 기본값 `DEMO_MAP_ID` 사용)

### 2단계: GitHub Repository Secrets & Pages 설정
1. GitHub 저장소(`https://github.com/jungmin12313/barrier-free-2026-map`) 상단 **Settings → Secrets and variables → Actions** 로 이동합니다.
2. **New repository secret** 클릭 후 아래와 같이 등록합니다.
   - **Name:** `GOOGLE_MAPS_API_KEY`
   - **Secret:** 1단계에서 새로 발급한 Google Maps API 키 붙여넣기
3. **Settings → Pages** 로 이동해 **Build and deployment → Source**를 **`GitHub Actions`** 로 변경합니다.

### 3단계: 원격 저장소 연결 및 배포 푸시
로컬 터미널에서 원격 저장소를 연결하고 `main` 브랜치를 푸시합니다.

```bash
git remote add origin https://github.com/jungmin12313/barrier-free-2026-map.git
git push -u origin main
```

푸시 후 GitHub 저장소의 **Actions** 탭에서 `Deploy to GitHub Pages` 워크플로우가 완료되면 `https://jungmin12313.github.io/barrier-free-2026-map/` 주소에서 바로 3D 지도를 확인할 수 있습니다.
