# 마이그레이션 작업 준수 규칙

기존 코드 베이스가 ESLint·타입 시스템·관례로 강제하고 있는 구조 원칙. 마이그레이션 작업 시 반드시 따라야 한다.

> 함께 보기:
> - [migration-plan.md](migration-plan.md) — 단계별 일정
> - [migration-translation-layer.md](migration-translation-layer.md) — 번역 계층 설계
> - [migration-api-mapping.md](migration-api-mapping.md) — 엔드포인트 매핑
> - [migration-checklist.md](migration-checklist.md) — 작업 체크리스트

---

## 1. 강제 규칙 (위반 = 빌드/린트 실패)

### 1.1 offline → online 단방향 의존
**정의**: [eslint.config.js](../eslint.config.js)의 `noOnlineImports` 규칙

다음 위치에서는 `@/online` 또는 `@/online/*` import 금지:
- `src/lib/**`
- `src/components/editor/**`
- `src/components/camera/**`
- `src/constants/**`
- `src/hooks/useCameraShutter.ts`

**의도**: 의존 방향을 `online → offline` 한 방향으로만 허용해 에디터/카메라가 네트워크 코드 없이 빌드·동작할 수 있도록 보장.

**유일한 예외**: `src/lib/bookmarkedFrames.ts` — 북마크가 번들/서버/로컬 프레임을 모두 알아야 하는 의도된 브리지.

**위반 시**: `npm run lint` 실패. 오프라인 모드 미지원.

**마이그레이션에서 부딪힐 지점**:
- `src/lib/serverFrames.ts`(신규)에서 download API를 직접 호출하고 싶은 유혹 — **금지**
- 대신 lib는 SQLite 캐시 헬퍼만 노출, online 측이 lib 헬퍼를 사용하는 방향으로 설계

---

### 1.2 AssetSource SOURCE INVARIANT
**정의**: [src/lib/assetSource.ts](../src/lib/assetSource.ts), [src/lib/operations.ts](../src/lib/operations.ts) 상단 주석

모든 `drawImage` / `takeCamera` 작업의 `op.source` 필드는 **항상 `"assets/<hash>.<ext>"` 형식의 branded `AssetSource` 타입**.

URI 스킴(`http://`, `https://`, `file://`, `asset:`) 직접 저장 **절대 금지**.

**위반 시**: 타입 시스템이 컴파일 타임에 거부. ZIP 인코드/디코드 시 경로 해석 실패.

**마이그레이션에서 부딪힐 지점**:
- 번역 계층에서 절대 URL → 로컬 source 변환 시 반드시 `asAssetSource()`로 brand
- ```ts
  // ❌ 컴파일 거부
  op.source = `assets/${hash}.${ext}`;

  // ✅ 올바름
  op.source = asAssetSource(`assets/${hash}.${ext}`);
  ```
- 마이그레이션 진입점은 `decodePresetZip`에 이미 있음 — 새 변환은 `translate.ts`에서만

---

### 1.3 TypeScript strict + `@/*` 경로 별칭
**정의**: [tsconfig.json](../tsconfig.json)의 `strict: true`, `paths: { "@/*": ["src/*"] }`

매 커밋이 `npx tsc --noEmit` 통과해야 함 (워크플로 §3).

**위반 시**: 빌드 거부.

**마이그레이션에서 부딪힐 지점**:
- 프레임 ID 타입 string→number 일괄 교체 시 컴파일러가 누락 지점을 알려줌. 활용할 것
- 새 파일은 항상 `@/` 절대 경로로 import (상대 경로 `../../`보다 가독성 우월)

---

## 2. 구조 관례 (코드 리뷰 reject 사유)

### 2.1 `src/online/index.ts` 파사드
외부에서는 `import { ... } from '@/online'`만 사용.

```ts
// ❌ 금지
import { getAccessToken } from '@/online/auth/tokens';

// ✅ 올바름
import { getAccessToken } from '@/online';
```

ESLint로는 안 잡히므로 코드 리뷰에서 감시.

**의도**: online 모듈의 surface area를 단일 파일에서 통제. 내부 구조 변경이 외부에 파급되지 않도록.

**마이그레이션에서 부딪힐 지점**:
- 신규 모듈 (`files.ts`, `banners.ts`, `download.ts`, `translate.ts`) **export를 `src/online/index.ts`에 추가하는 것을 잊지 말 것**
- 추가 안 하면 외부에서 import 불가

---

### 2.2 API 타입 + 함수 co-location
[src/online/frames/api.ts](../src/online/frames/api.ts) 처럼 **타입 정의와 호출 함수를 한 파일에**. 별도 `types.ts`로 분리하지 않음.

**의도**: 서버 DTO와 1:1 미러링. 한 곳만 보면 양쪽 모두 동기화.

**마이그레이션에서 부딪힐 지점**:
- 새 Frame DTO를 정의할 때 별도 파일로 분리 유혹을 참고 `api.ts`에 둘 것
- BE 코드와 일치하지 않으면 주석으로 표시 (`// Mirrors backend/.../FrameResponse.java`)

---

### 2.3 Operation discriminated union
[src/lib/operations.ts](../src/lib/operations.ts):

```ts
type Operation = CreateCanvasOp | DrawImageOp | DrawTextOp | TakeCameraOp;
```

새 op 타입 추가 시 **렌더 / 직렬화 / undo-redo / history / 카메라 합성** 모두 갱신해야 함.

**마이그레이션에서 부딪힐 지점**:
- 메인 서버의 `recipeJson` 스키마가 클라이언트 Operation 스키마와 동일한지 **검증 필요**
- 추가 필드가 있으면 `decodeRecipeJson()`에서 normalize 후 무시 또는 매핑

---

### 2.4 presetSource 중앙화
[src/lib/presetSource.ts](../src/lib/presetSource.ts)

presetId로 프리셋을 여는 모든 화면은 `loadPresetById(presetId)`를 거침. 직접 `loadPreset()` 호출 + 파일 존재 확인 재구현 금지.

**위반 시**: "FileNotFoundException on /presets/<uuid>.frame.preset" 버그 복귀 (S14P31F201-303 참고).

**마이그레이션에서 부딪힐 지점**:
- server_frames 캐시 추가 시 — `loadPresetById`가 **번들 → 로컬 → 서버 캐시** 순으로 시도하도록 추가
- 이 한 곳만 수정하면 에디터/카메라/상세 모두 자동으로 서버 프레임 로드 지원

---

## 3. 패턴

### 3.1 리스너 기반 싱글톤 상태
`OnlineStatus`, `dialogController`, `toastController` 등은 **module-level 싱글톤 + subscribe 패턴**.

React Context 안 씀. 이유: `src/lib/*` 헬퍼 함수에서도 접근 가능해야 하므로.

**위치**:
- [src/online/status/OnlineStatus.ts](../src/online/status/OnlineStatus.ts)
- [src/lib/dialogController.ts](../src/lib/dialogController.ts)
- [src/lib/toastController.ts](../src/lib/toastController.ts)

**마이그레이션에서 부딪힐 지점**: 신규 전역 상태(예: 진행 중인 업로드 트래킹) 추가 시 같은 패턴으로. Provider mount 시 `setController()` 호출 필수.

---

### 3.2 HTTP 클라이언트 단일 진입
모든 네트워크 호출은 [src/online/http/client.ts](../src/online/http/client.ts)의 `request<T>()` 경유. 직접 `fetch()` 사용 금지.

이유: `OnlineStatus.recordSuccess/recordFailure` 자동 보고, 토큰 자동 첨부, 401 자동 갱신.

**예외**: presigned PUT의 `expo-file-system uploadAsync` 같은 네이티브 업로드는 별도 처리 (기존 코드 패턴 그대로).

**마이그레이션에서 부딪힐 지점**:
- refresh 호출도 `request<T>()`를 거치는 게 일관적이지만 무한 루프 회피를 위해 `auth: false` 옵션 사용
- 응답 언래핑(`data` 추출)은 `request<T>()` 한 곳에 추가하면 모든 호출이 자동 적용

---

### 3.3 다이얼로그/토스트 헬퍼 중앙화
한국어 문구가 들어가는 반복 다이얼로그(`confirmDeleteFrame`, `promptLogin` 등)는 [src/lib/dialogs.ts](../src/lib/dialogs.ts)의 헬퍼 함수로 정의.

화면에서 controller 직접 호출 안 함.

**의도**: 문구 일관성. 번역 변경 시 한 곳만 수정.

**마이그레이션에서 부딪힐 지점**: "북마크 데이터 초기화" 같은 신규 안내도 헬퍼 함수로 분리.

---

### 3.4 에러 분류
HTTP 응답 에러(4xx/5xx)는 `ApiError` throw. transport 에러(DNS / timeout / abort)는 그대로 throw. `isNetworkError(e)`로 분류.

**HTTP 4xx/5xx는 transport 에러 아님** — 서버가 응답한 거니까 online으로 간주.

**위치**: [src/online/http/client.ts](../src/online/http/client.ts)

**마이그레이션에서 부딪힐 지점**:
- 메인 서버 응답이 `{ success: false, code, message }` 형식
- `ApiError`에 `code` 필드(예: `L001`, `O001`) 노출 추가 필요
- `extractErrorMessage()`도 새 포맷 대응

---

## 4. 파일명 컨벤션

| 종류 | 형식 | 예시 |
|------|------|------|
| React 컴포넌트 | `PascalCase.tsx` | `Icon.tsx`, `DialogProvider.tsx` |
| 모듈/유틸 | `camelCase.ts` | `assetResolve.ts`, `dialogController.ts` |
| Expo Router 라우트 | `kebab-case.tsx` | `frame-detail.tsx`, `camera-session.tsx` |
| 상수 (파일) | `camelCase.ts` | `theme.ts` |
| 상수 (export) | `ALL_CAPS` 또는 PascalCase 객체 | `ThemeA`, `Spacing`, `STARTER_SOURCES` |

---

## 5. 스타일

### 5.1 모듈 헤더 주석
모든 lib/online 파일은 상단에 `// 블록 주석`으로 목적 설명.

```ts
// HTTP client for the Phosom backend. All networked data flows through
// the methods exported below — keep this module the single place that
// knows about URLs, auth headers, and response shapes.
//
// Base URL comes from EXPO_PUBLIC_API_BASE_URL...
```

### 5.2 불변식은 대문자 강조
`SOURCE INVARIANT:`, `IMPORTANT:`, `NOTE:` 형태로 명시.

```ts
// SOURCE INVARIANT: drawImage / takeCamera `source` is always an AssetSource.
```

### 5.3 주석은 WHY 위주
- 무엇(WHAT)은 코드가 자명. 설명 안 함.
- 왜(WHY) 이렇게 했는지가 비-자명할 때만 주석.
- TODO/FIXME 거의 없음 (앱 전체 2개) — 부득이할 때만.

---

## 6. 워크플로 함정 (자주 마주침)

### 6.1 `src/lib/` 신규 파일은 `git add -f`
루트 `.gitignore`의 Python `lib/` 규칙(`lib/`)이 신규 파일 추가를 거부. 기존 파일은 grandfathered.

```bash
# ❌ 무시됨
git add app/src/lib/serverFrames.ts

# ✅ 올바름
git add -f app/src/lib/serverFrames.ts
```

신규 SQLite 마이그레이션 파일(`db/migrations/Vxxxx_*.sql`)도 동일.

### 6.2 online 신규 모듈 export 추가
`src/online/index.ts`에 export 추가하지 않으면 외부에서 import 불가. 내부 테스트는 통과해도 화면 통합 시 발견됨.

### 6.3 매 커밋 타입체크
워크플로 §3 — `npx tsc --noEmit` 통과 단위로 커밋 분할. 커밋 후 회귀 확인.

---

## 7. 마이그레이션에서 특히 주의할 5가지

| # | 원칙 | 마이그레이션에서 부딪힐 지점 |
|---|------|---------------------------|
| 1 | offline → online 의존 금지 | `serverFrames.ts`(lib)에서 download API 호출 유혹 — **금지**. online이 lib 캐시 헬퍼를 호출하는 방향으로 |
| 2 | SOURCE INVARIANT | translate.ts에서 절대 URL 변환 시 반드시 `asAssetSource()`로 brand |
| 3 | online 파사드 | 신규 모듈(`files.ts`, `banners.ts`, `download.ts`, `translate.ts`) export를 `src/online/index.ts`에 추가 |
| 4 | presetSource 중앙화 | `loadPresetById`가 server_frames 캐시도 시도하도록 한 곳만 수정 |
| 5 | 커밋 단위 분할 | Phase 2를 5–6개 커밋으로 (스키마 → 유틸 → 다운로드 → 업로드 → DTO → 정리) |

---

## 8. 체크리스트 — PR 작성 전

- [ ] `npm run lint` 통과 (offline→online import 위반 없음)
- [ ] `npx tsc --noEmit` 통과
- [ ] 새 op.source 변환은 `asAssetSource()` 사용
- [ ] 새 online 모듈은 `src/online/index.ts`에 export 추가
- [ ] presetId로 프리셋을 여는 코드는 `loadPresetById()` 사용
- [ ] HTTP 호출은 `request<T>()` 경유
- [ ] 한국어 다이얼로그 문구는 `src/lib/dialogs.ts`에 헬퍼로 정의
- [ ] 새 파일은 모듈 헤더 주석 포함
- [ ] 한 커밋 = 한 가지 변화 (코드 이동과 동작 변경 분리)
- [ ] `src/lib/` 신규 파일은 `git add -f`로 추가 확인
