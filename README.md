# 모두의 여행길, 장벽 없는 문화길 — 2026 무장애 문화활동 코스 3D 맵

전남대 내일팀 × 장애인재활협회의 **2026 국제여객선 무장애 문화활동 코스(광주 ↔ 부산 ↔ 시모노세키 · 모지코 · 고쿠라, 3박 4일 / 15개 거점)**를 3D 지도와 배리어프리 체크리스트로 안내하는 GitHub Pages 배포용 웹 프로젝트입니다.

---

## 주요 기능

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
│   ├── build.mjs           # .env 또는 환경변수의 API 키를 dist/index.html에 주입
│   ├── dev.mjs             # 빌드 후 로컬 미리보기 서버(http://localhost:4173) 실행
│   └── check.mjs           # 평문 API 키 유출 여부, 15개 거점, JS 문법 자동 검증
├── src/
│   └── index.html          # 플레이스홀더(__GOOGLE_MAPS_API_KEY__) 기반 프로덕션 소스
├── .env.example            # 로컬 개발용 환경변수 템플릿
├── .gitignore              # .env, dist/ 등 Git 추적 제외 설정
├── package.json
└── README.md
```

> **보안 원칙:** `src/index.html` 및 Git 커밋 히스토리에는 실제 API 키가 절대 들어가지 않으며, 빌드 시점(`npm run build`)에만 `.env` 또는 GitHub Actions Secrets에서 `dist/index.html`로 주입됩니다.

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
