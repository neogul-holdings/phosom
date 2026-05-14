# Phosom 앱 화면 구조 분석

Expo Router 기반 파일 라우팅. 모든 화면 파일은 `app/src/app/` 아래에 위치한다.

## 1. 라우트 트리

```
src/app/
├── _layout.tsx              ← 루트 Stack (전역 Provider, 동의 모달, 자산 GC)
│
├── (tabs)/                  ← 하단 탭 그룹
│   ├── _layout.tsx          ← 4탭 + hidden camera 탭
│   ├── index.tsx            🏠 홈 (피드)
│   ├── explore.tsx          🔍 탐색
│   ├── create.tsx           🎬 제작
│   ├── camera.tsx           📷 (hidden, 리다이렉트 전용)
│   └── mypage.tsx           👤 마이
│
├── create-layout.tsx        제작 2단계 (레이아웃 선택)
├── editor.tsx               캔버스 편집기
├── camera-session.tsx       다중 슬롯 촬영
├── frame-register.tsx       프레임 등록 (이름/설명/썸네일)
├── frame-detail.tsx         프레임 상세
└── login.tsx                로그인 (모달)
```

### 루트 레이아웃 (`_layout.tsx`)

- 전역 Provider 트리: `GestureHandlerRootView` → `SafeAreaProvider` → `ToastProvider` → `DialogProvider`
- 부팅 시 `runStartupAssetSweep()`로 에디터 임시 자산 정리 + `probeOnline()`으로 온라인 상태 시드
- AppState `active`로 복귀할 때마다 온라인 상태 재측정
- `PermissionConsent` 모달 — KCC 사전 안내. 모든 라우트 위에 떠 있고 사용자가 확인할 때까지 OS 권한 다이얼로그 호출 없음

### 화면별 애니메이션

기본은 우→좌 슬라이드(`slide_from_right`)이지만, **작업 화면**은 모달처럼 보이도록 다르게 지정:

| 화면 | 애니메이션 |
|------|-----------|
| `(tabs)` | none |
| `create-layout`, `frame-detail` | slide_from_right |
| `editor`, `camera-session`, `frame-register` | **slide_from_bottom** |
| `login` | slide_from_bottom + `presentation: 'modal'` |

### 탭 레이아웃 (`(tabs)/_layout.tsx`)

커스텀 `PhosomTabBar`로 4개 탭(홈/탐색/제작/마이)을 렌더링. **camera 탭은 `href: null`로 탭바에서 숨김** — 라우트는 살아있어 트램펄린 역할만 한다.

---

## 2. 화면별 역할

### 탭 화면

| 화면 | 역할 | 핵심 데이터 소스 |
|------|------|------------------|
| **홈 (index)** | Featured Hero + 인기 프레임 무한 스크롤 + 북마크 바로가기 | `useInfiniteFrames({sort:'popular'})`, `getFeaturedFrame()`, `listBookmarks()`, `toggleBookmark()` |
| **탐색 (explore)** | 에디터 픽 + 2단 마소리 그리드 (popular 정렬) | `useInfiniteFrames`, `listFrames()`, `useOnlineStatus` |
| **제작 (create)** | 프레임 종류(폴라로이드/멀티컷 등) 선택, 진행 중 드래프트 목록 | `listDrafts()`, `deleteDraft()`, `useDialog` |
| **카메라 (hidden)** | 탭 클릭 시 새 멀티컷 세션으로 즉시 `replace` (트램펄린) | (리다이렉트만) |
| **마이 (mypage)** | 내 프레임 / 촬영 사진 / 북마크 3개 탭, 로그아웃, 프리셋 import | `useCurrentUser`, `useInfiniteMyFrames`, `listCapturedPhotos`, `listBookmarkedFrames`, `importPreset()` |

### 작업 화면 (Stack push)

| 화면 | 역할 | 받는 파라미터 |
|------|------|--------------|
| **create-layout** | 종류 선택 후 방향/해상도/레이아웃 결정 | `type` |
| **editor** | 캔버스 편집기 (이미지·텍스트·스티커·드로잉, Undo/Redo, 드래프트 자동 저장) | `type`, `layout`, `width`, `height`, `presetId`, `draftId` |
| **camera-session** | 프리셋의 `takeCamera` 슬롯을 순서대로 촬영 → view-shot 합성 → 갤러리 저장 | `presetId`, `type`, `layout`, `title` |
| **frame-register** | 썸네일 선택 + 이름/설명 입력 → `packPreset()`로 `.frame.preset` ZIP 저장 | (EditorSession 전역에서 받음) |
| **frame-detail** | 썸네일·메타·작성자 표시, 촬영하기/수정하기/삭제, 업로드 프롬프트 | `presetId`, `promptUpload` |
| **login** | Google 로그인 모달 | (온라인 모듈이 관리) |

---

## 3. 주요 사용자 플로우

### 제작 플로우 (새 프레임 만들기)

```
create → create-layout → editor → frame-register
                                      ├─ replace → mypage(tab=frames)
                                      └─ push    → frame-detail(promptUpload=1)
```

### 촬영 플로우 (기존 프레임으로 사진 찍기)

```
홈 / 탐색 / 마이 카드 탭
  → frame-detail
  → camera-session (멀티 슬롯 촬영)
  → mypage(tab=photos)  [replace]
```

### 카메라 탭 빠른 진입

```
camera 탭 클릭
  → replace('/camera-session?type=multi&layout=mv')
  → 멀티컷 즉시 촬영
```

### 편집 플로우 (기존 프레임 수정)

```
frame-detail [수정하기] → editor(presetId) → frame-register → mypage
```

---

## 4. 설계상의 특징

1. **탭 vs Stack 명확 분리** — 탐색/소비는 탭, 제작/편집/촬영은 모두 Stack 풀스크린. 작업 컨텍스트가 탭바에 끊기지 않음.

2. **Hidden camera 탭** — 탭바에는 "카메라" 항목이 없지만 라우트는 살아 있어, 외부에서 `/(tabs)/camera`로 이동하면 즉시 새 세션으로 redirect되는 트램펄린 역할.

3. **모든 작업 화면은 bottom-up 애니메이션** — editor / camera-session / frame-register는 모달 같은 전환감으로 "작업 모드"임을 시각화.

4. **EditorSession 전역 상태** — editor → frame-register 사이는 라우트 파라미터가 아니라 `EditorSession.get()` 싱글톤으로 큰 preset 객체를 전달 (URL로 직렬화하지 않기 위함).

5. **온라인/오프라인 화면 분기** — 홈·탐색·frame-detail은 `useOnlineStatus`로 네트워크 배너 표시. 편집기·촬영 화면은 완전 오프라인 작동.

6. **드래프트 시스템** — editor가 자동으로 SQLite에 저장 → create 탭에서 "이어 만들기" 가능 → frame-register가 `deleteDraft()`로 정리.

7. **로그인은 모달** — 마이페이지에서 로그인이 필요할 때 `presentation:'modal'`로 띄워 메인 스택을 보존.

8. **권한 사전 안내(PermissionConsent)** — 루트 레이아웃이 동의 모달로 모든 라우트를 가린 상태에서만 OS 권한 호출이 가능. 컨텍스트 없는 권한 팝업 방지.
