# Phosom 앱 기능 단위 분석

크게 **편집 도메인 (오프라인)**, **공유 도메인 (온라인)**, **인프라/UX** 세 축으로 나뉜다.

---

## A. 편집 도메인 (오프라인)

### A1. 프레임 편집기 — Operation 시스템
캔버스를 4가지 Operation(`createCanvas`, `drawImage`, `drawText`, `takeCamera`)의 z-정렬된 리스트로 표현하는 레이아웃 엔진.

- **핵심**: `src/lib/operations.ts`, `src/lib/usePresetHistory.ts`, `src/components/editor/`
- **흐름**: 첫 op는 항상 `createCanvas`(크기·배경색). 드래그/리사이즈는 *세션 모드*로 묶여 완료 시 한 번만 history에 push.
- **불변식**: 모든 이미지 참조는 `assets/<filename>` 형식. `http://`, `file://` 절대 금지 → 어디서든 렌더 가능.

### A2. 카메라 & 다중 슬롯 촬영
프리셋의 `takeCamera` 슬롯 수만큼 순차 촬영 후 Skia 오프스크린 합성으로 고해상도 PNG 출력.

- **핵심**: `src/app/camera-session.tsx`, `src/lib/skia/composeFrame.ts`, `src/lib/capturedPhotos.ts`
- **흐름**: `activeSlot` 인덱스 진행 → `captured: Record<opId,uri>` 채움 → 모든 슬롯 완료 시 `composeFrame()` 호출.
- **결정**: view-shot 대신 Skia 직접 렌더 — 캔버스 네이티브 해상도(원본 카메라 픽셀) 보존.

### A3. 프레임 저장 포맷 `.frame.preset`
`frame.json` + `assets/*` + `thumbnail.png`을 묶은 ZIP. 자체 포함적이라 단일 파일로 배포 가능.

- **핵심**: `src/lib/presetCodec.ts`, `src/lib/preset.ts`, `src/lib/exportPreset.ts`
- **흐름**: `packPreset` → 모든 source 수집 → AssetStore에서 바이트 읽기 → JSZip 생성. 로드 시 `decodePresetZip` → `normalizePresetSources()`로 레거시 `asset:` 스킴 마이그레이션.
- **버전**: 스키마 v1.0.0. 향후 변경 시 마이그레이션 루틴이 들어갈 자리.

### A4. 드래프트 & 자동 저장
편집 중 작업물을 SQLite + 파일시스템에 자동 저장(최근 20개).

- **핵심**: `src/lib/drafts.ts`, `drafts` SQLite 테이블
- **흐름**: history `onCommit` → coalesce 큐 → `flushDraft()` → `packPreset(outDir=DRAFTS_DIR)` → DB INSERT.
- **결정**: **Coalesce 패턴** — burst 편집(드래그 도중 100번 commit)에도 in-flight 1개만 유지해 디스크 쓰기 최소화.

### A5. 자산 관리 (Content-Addressed Store)
SHA256 해시 기반 단일 저장소로 중복 제거 + 참조 카운팅 + GC.

- **핵심**: `src/lib/assets/AssetStore.ts`, `src/lib/assets/Reconciler.ts`, `assets`/`asset_refs` SQLite 테이블
- **흐름**: `ingestAsset(uri)` → SHA256 → `assets/<hash>.<ext>` 저장(중복 시 재사용) → preset 저장 시 `pinAssets("preset:<id>", [...])`. 삭제 시 `unpinOwner` → `gcAssets()`로 고아 회수.
- **결정**: 파일 이름이 콘텐츠로 결정되므로 **불변**. 아카이브 import 시 재해싱 스킵 가능.

### A6. 번들 프리셋 & 시드 콘텐츠
APK에 내장된 5개 콘텐츠(`comic-3cut`, `pepe-sweat`, `polaroid-portrait` 등) + 5개 레이아웃 템플릿(폴라로이드/멀티컷).

- **핵심**: `src/lib/bundledPresets.ts`, `assets/presets/`
- **흐름**: `loadBundledPreset(type, layout)` → `Asset.downloadAsync()`(캐시) → `loadPreset()` → `freshPresetId()`로 ID 재발급.
- **결정**: 매번 새 ID를 발급해 동일 템플릿을 여러 번 만들어도 충돌 없음.

### A7. 폰트 시스템
한글 5종(NotoSansKR, NotoSerifKR, BlackHanSans, Dongle, Jua) 동적 로딩.

- **핵심**: `src/lib/fonts/catalog.ts`, `src/lib/fonts/fontLoader.ts`, `src/lib/fonts/skiaFontProvider.ts`
- **흐름**: 폰트 칩 선택 → `idle → loading → loaded` 상태 구독 → CDN 다운로드 → `documentDirectory/fonts/`에 캐시 → `Font.loadAsync()` + Skia typeface 등록.
- **결정**: 사전 로드 안 함(전체 ~19MB). 미로드 폰트는 렌더 시 폴백.

---

## B. 공유 도메인 (온라인)

### B1. 인증 & 세션
Google ID 토큰을 서버에서 자체 JWT로 교환하고 access/refresh 자동 갱신.

- **핵심**: `src/online/auth/session.ts`, `src/online/auth/tokens.ts`
- **흐름**: Google Sign-In → `/api/auth/google` → access+refresh JWT → SecureStore 저장. 401 시 `refreshAccessToken()`(single-flight) → 재시도.
- **결정**: 메모리 + SecureStore 이원 저장(빠른 접근 + 재시작 보존), 리스너 브로드캐스트로 탭 간 깜박임 방지.

### B2. 프레임 업로드/다운로드
서버를 거치지 않고 R2에 직접 PUT/GET하는 3단계 흐름.

- **핵심**: `src/online/frames/upload.ts`, `src/online/frames/presetDownload.ts`, `src/online/frames/api.ts`
- **업로드**: `POST /upload-urls` → presigned PUT 2개 → `expo-file-system uploadAsync()` → `POST /frames`로 등록 확정.
- **다운로드**: `POST /{id}/download` → presigned GET URL(5분) → ZIP 다운 → `loadPreset()`.

### B3. 피드 & 무한 스크롤
홈/탐색에서 popular/newest/downloaded 정렬 + 페이지네이션.

- **핵심**: `src/online/frames/hooks/useInfiniteFrames.ts`
- **흐름**: page 0부터 size 20씩 누적, `id`까지 키로 포함된 결정성 정렬에 의존.
- **결정**: 클라이언트에서 ID 기반 중복 제거 — 정렬 키가 같은 행이 페이지 사이를 떠돌아도 안전.

### B4. 좋아요 (서버) vs 북마크 (로컬)
**다른 개념**으로 분리. 좋아요는 공개 카운터, 북마크는 사적 모음.

- **북마크 핵심**: `src/lib/bookmarks.ts`, `bookmarks` 테이블 — `kind: 'bundled'|'server'|'local'`로 원본 종류 구분.
- **좋아요**: `POST /frames/{id}/like` 토글, 서버 트리거가 `like_count` 갱신.
- **혼합 뷰**: `src/lib/bookmarkedFrames.ts` — 북마크된 항목을 종류별로 올바른 소스에서 로드 (online/offline 경계를 넘나드는 *유일한* lib 모듈).

---

## C. 인프라 & UX 횡단 기능

### C1. 온라인/오프라인 상태
HTTP 요청 결과로 네트워크 상태를 자동 추적 + 배너 표시.

- **핵심**: `src/online/status/OnlineStatus.ts`, `src/online/http/client.ts`
- **흐름**: `request()` 헬퍼가 성공/실패를 컨트롤러에 보고. **네트워크 에러만** 카운트(4xx/5xx는 서버 응답이므로 온라인). 2회 연속 실패 시 오프라인 전환.
- **AppState 통합**: 앱 포그라운드 복귀 시 `probeOnline()` 자동 재측정.

### C2. 권한 동의 (KCC)
한국 방송통신위원회 가이드라인에 따른 사전 고지 모달.

- **핵심**: `src/components/PermissionConsent.tsx`, SecureStore key `phosom.permissionConsent.v1`
- **흐름**: 미동의 시 모달이 모든 라우트 위에 떠서 차단 → 동의 시 SecureStore 저장. 실제 OS 권한 다이얼로그는 *기능 사용 시점*에서 별도로 호출.
- **결정**: 키에 `v1` 버전 포함 — 권한 목록 변경 시 재고지 트리거.

### C3. 다이얼로그 & 토스트 (전역 컨트롤러)
어디서든 호출 가능한 모달/토스트 인터페이스.

- **핵심**: `src/lib/dialogController.ts`, `src/lib/toastController.ts`, Provider는 `src/components/dialog/`, `src/components/toast/`
- **결정**: 모듈 레벨 싱글톤 핸들 → prop drilling 없이 lib 함수에서 직접 `showDialog()` 호출 가능.

### C4. 시동 정리 (Reconciler)
앱 부팅 시 에디터 임시 자산 정리 + 고아 자산 GC.

- **핵심**: `src/lib/assets/Reconciler.ts`, `runStartupAssetSweep()`
- **흐름**: 루트 레이아웃 마운트 시 백그라운드 실행. 이전 실행에서 남은 `EditorScratch` 정리 + asset_refs 없는 파일 회수.
- **결정**: 실패는 silent — 사용자 가시성보다 다음 부팅에서 재시도가 낫다는 판단.

---

## 기능별 상호작용 매트릭스

```
편집기      → AssetStore       (이미지 ingest)
편집기      → Drafts           (자동 저장)
편집기      → Fonts            (폰트 동적 로드)
카메라      → composeFrame     (Skia 합성)
카메라      → CapturedPhotos   (저장)
프리셋 저장 → AssetStore       (pinAssets)
업로드      → 프리셋 ZIP        (R2 PUT)
다운로드    → 프리셋 ZIP        (loadPreset)
북마크 뷰   → 번들/서버/로컬    (혼합 로드)
HTTP 클라   → OnlineStatus     (피드백 루프)
부팅       → Reconciler        (GC)
부팅       → PermissionConsent (모달)
```

---

## 핵심 설계 원칙

1. **편집 ≠ 공유** — 편집 전체가 오프라인에서 동작하고, 공유는 별도 모듈(`src/online`)로 분리. ESLint가 강제.
2. **Content-Addressed 자산** — SHA256 기반으로 중복 제거 + 불변 파일명 → 아카이브 호환성.
3. **단일 파일 배포** — `.frame.preset` ZIP이 자체 포함적 → 서버 없이도 카톡/AirDrop 등으로 공유 가능.
4. **서버는 메타+포인터만** — 실제 바이트는 R2가 보관. 서버는 가벼운 카탈로그 + presigned URL 발급기.
5. **상태는 리스너 패턴** — 사용자/온라인/폰트 모두 구독 기반 → React 외부에서도 상태 동기화 가능.
