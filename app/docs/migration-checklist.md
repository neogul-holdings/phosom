# 마이그레이션 작업 체크리스트

각 항목은 가능한 한 독립적으로 검증 가능하도록 분리했다.
체크박스는 PR 단위로 체결 가능한 단위에 가깝게 묶었다.

---

## Phase 0 — 사전 검증 (작업 시작 전 필수)

### HttpOnly 쿠키 PoC
- [ ] dev 환경에 HTTPS 인증서 준비 (자체 서명 또는 ngrok)
- [ ] RN 빈 프로젝트에서 메인 서버 dev 인스턴스 호출
  - [ ] `POST /api/v1/auth/login` 호출 → `Set-Cookie` 헤더 자동 저장 검증
  - [ ] `POST /api/v1/auth/reissue` 호출 → 쿠키 자동 첨부 검증
  - [ ] 앱 재시작 후 쿠키 persistence 검증
  - [ ] `/api/v1/frames` 호출 시 쿠키가 첨부되지 않는지 (Path 스코프) 검증
  - [ ] `POST /api/v1/auth/logout` 응답으로 쿠키 만료되는지 검증
- [ ] PoC 실패 시 fallback: `@react-native-cookies/cookies` 도입 검토

### 환경 정리
- [ ] 메인 서버 dev / prod 도메인 + 인증서 확보
- [ ] `EXPO_PUBLIC_API_BASE_URL` env 분기 정리 (`.env.development`, `.env.production`)
- [ ] CORS 허용 origin에 모바일 앱 사용 origin 등록 확인 (BE 측)

### BE 합의 메모
- [ ] 자산 orphan 수용 정책 합의 메모 (MVP 단계)
- [ ] 명세서 정정 요청 (에셋 상세 ROLE, 알림 도메인 템플릿, 에셋 찜 ROLE, presigned-url의 contentType, 프레임 상세 path가 UUID)

---

## Phase 1 — HTTP 인프라 + 인증

### HTTP 클라이언트 (`src/online/http/client.ts`)
- [ ] `API_BASE_URL`을 메인 서버용으로 교체 가능하게
- [ ] 응답 언래핑: `{ success, data }` 구조에서 `data` 자동 추출, `success: false`는 ApiError로
- [ ] 에러 메시지 추출: `code` 필드(예: `O001`, `L001`) 우선 노출
- [ ] `credentials: 'include'` 추가 (모든 요청에 쿠키 처리)
- [ ] `extractErrorMessage` 새 포맷 대응 (`message` 필드)

### 토큰 모듈 (`src/online/auth/tokens.ts`)
- [ ] `REFRESH_KEY` SecureStore 사용 제거 (refresh는 쿠키만)
- [ ] `saveTokens(pair)` → `saveAccessToken(token)`만 (refresh 쿠키는 자동)
- [ ] `refreshAccessToken()` 재작성:
  - [ ] body 없는 `POST /api/v1/auth/reissue` 호출
  - [ ] 응답 `data.accessToken`만 저장 (refresh는 쿠키로 자동 갱신)
- [ ] 401 처리에서 single-flight 패턴 유지
- [ ] 로그아웃 시 `POST /api/v1/auth/logout` 호출 후 SecureStore 정리

### 인증 세션 (`src/online/auth/session.ts`)
- [ ] 로그인 흐름: `POST /api/v1/auth/login` `{ provider, code? \| accessToken? }`
- [ ] 응답 파싱: `{ accessToken, isNewUser, user }` (refresh 없음)
- [ ] `isNewUser === true`면 닉네임 설정 화면으로 라우팅 (Phase 3과 연동)
- [ ] 카카오 로그인 SDK 통합 (`react-native-kakao-login` 등) — 기존 Google 옆에 추가
- [ ] User DTO 변환: `nickname → name`, `imageUrl → avatarUrl` (또는 클라 타입을 메인 서버에 맞춤)

### 사용자 조회
- [ ] `GET /api/v1/users/me` 호출 헬퍼 작성 (이전 `/api/me` 대체)
- [ ] `useCurrentUser()` 훅의 응답 모델 업데이트

### 검증
- [ ] 카카오 로그인 → 토큰 저장 → `/users/me` 조회 → 토큰 만료 시뮬레이션 → reissue → 로그아웃 일련의 흐름이 깨끗이 통과

---

## Phase 2 — 번역 계층 + 프레임 CRUD

### SQLite 마이그레이션 (`src/lib/db/`)
- [ ] `Vxxxx__server_frames.sql` 작성 (스키마는 [migration-translation-layer.md](migration-translation-layer.md) §SQLite 스키마)
- [ ] `bookmarks` 테이블의 `kind='server'` 행 wipe 마이그레이션 (`Vxxxx__bookmarks_wipe_server.sql`)
- [ ] `asset_refs` owner 포맷 문서화 업데이트 (`server-frame:<serverId>` 추가)

### 번역 계층 (신규)
- [ ] `src/online/frames/translate.ts` 작성
  - [ ] `collectAssetSources(operations)` — unique source 추출
  - [ ] `rewriteOperationSources(operations, map)` — in-place 매핑
  - [ ] `inferContentType(uriOrSource)` — 확장자 → MIME
- [ ] `src/lib/assets/AssetStore.ts`에 `ingestBytes(bytes, ext)` 메서드 추가

### Frame DTO (`src/online/frames/api.ts`)
- [ ] `Frame` 타입 메인 서버 스키마로 재정의
  - [ ] id: number (Long)
  - [ ] title (was name), creator (was owner), imageUrl (was thumbnailUrl)
  - [ ] recipeJson, isPublic, shareId, price, categories 추가
  - [ ] downloadCount 제거
- [ ] 호출 함수 재작성:
  - [ ] `listFrames` → `GET /api/v1/frames` + Slice 어댑터
  - [ ] `listMyFrames` → `GET /api/v1/users/me/frames`
  - [ ] `getFrame` → `GET /api/v1/frames/{shareId}` (path가 UUID임에 유의)
  - [ ] `getSharedFrame(shareId)` → `GET /api/v1/frames/shared/{shareId}` 신규
  - [ ] `createFrame(input)` → `POST /api/v1/frames`
  - [ ] `updateFrame(id, patch)` → `PATCH /api/v1/frames/{id}`
  - [ ] `deleteFrame(id)` → `DELETE /api/v1/frames/{id}`
  - [ ] `likeFrame(id)` / `unlikeFrame(id)` (toggle 분리)
  - [ ] `recordDownload`, `requestUploadUrls`, `getFeaturedFrame` 제거
- [ ] 페이지네이션 어댑터: Slice → `FramePage`

### Banner (Featured 대체)
- [ ] `src/online/banners.ts` 신규 (`GET /api/v1/banners`)
- [ ] 홈 hero 컴포넌트가 Featured 대신 Banner 리스트 사용하도록 수정

### Presigned URL (`src/online/files.ts` 신규)
- [ ] `getPresignedUrl(prefix, contentType)` → `GET /api/v1/files/presigned-url`
- [ ] prefix enum 정의 (`PROFILES | FRAMES | ASSETS | PHOTOS`)

### 업로드 흐름 (`src/online/frames/upload.ts` 재작성)
- [ ] 자산 수집 → presigned URL 발급 → PUT (병렬)
- [ ] 썸네일도 같은 방식으로 PUT
- [ ] urlMap 구축 → recipeJson 변환
- [ ] `POST /api/v1/frames` 최종 호출
- [ ] 부분 실패 시 단순 전체 재시도 (idempotent 가정)
- [ ] 성공 시 `server_frames` 테이블에 캐시

### 다운로드 흐름 (`src/online/frames/download.ts` 신규)
- [ ] `downloadServerFrame(shareId)` 헬퍼
- [ ] GET → 자산 URL 수집 → fetch + ingest (병렬)
- [ ] sourceMap 구축 → recipeJson 역변환
- [ ] `server_frames` UPSERT + `pinAssets("server-frame:<id>", [...])`
- [ ] 캐시 무효화: `server_updated_at` 비교
- [ ] 익명(미인증) 호출도 동작 확인

### 로컬 캐시 헬퍼 (`src/lib/serverFrames.ts` 신규)
- [ ] `getCachedServerFrame(serverId)`, `upsertServerFrame()`, `removeServerFrame()`
- [ ] `loadServerFrame(serverId)` — 에디터/카메라가 사용할 Preset 객체로 변환
- [ ] `bookmarkedFrames.ts`에서 `kind='server'` 분기를 위임

### 좋아요/북마크 화면 연동
- [ ] toggle 로직: 현재 상태에 따라 POST/DELETE 분기
- [ ] 옵티미스틱 likeCount ±1 + 화면 진입 시 fresh
- [ ] 북마크는 wipe 후 사용자에게 한 번 안내 토스트

### 검증
- [ ] 로컬 → 업로드 → 다른 기기 다운로드 → 카메라 → 촬영 흐름 통과
- [ ] 익명 공유 링크 진입 → 다운로드 → 카메라 → 로컬 저장 통과
- [ ] 자산 dedup이 디스크 사용량에서 확인됨
- [ ] 캐시된 프레임을 재방문해도 자산 재다운로드 안 함
- [ ] `server_updated_at` 변경 시 갱신 동작

---

## Phase 3 — 프로필 / 가시성 UI

### 닉네임 설정
- [ ] `app/src/app/onboarding-nickname.tsx` (또는 모달) 신규
- [ ] 디바운스 + `GET /users/check-nickname` 실시간 검증
- [ ] `isNewUser === true` 때만 강제 진입, 미설정 시 백버튼 차단
- [ ] 이미 닉네임 보유 사용자는 통과

### 프로필 편집
- [ ] mypage에 "프로필 편집" 진입점
- [ ] `app/src/app/profile-edit.tsx` 신규
  - [ ] 닉네임 변경 (재검증)
  - [ ] 프로필 이미지 변경 (`prefix=PROFILES`로 PUT → `imageUrl` PATCH)

### 회원 탈퇴
- [ ] mypage에 진입점
- [ ] 확인 다이얼로그 → `DELETE /users/me` → 토큰/캐시 정리 → 로그인 화면

### 프레임 가시성 토글
- [ ] frame-register / frame-detail에 `PUBLIC | LINK_ONLY | PRIVATE` 라디오/세그먼트
- [ ] 등록 시 `isPublic` 전달
- [ ] 수정 시 PATCH 반영

### 공유 링크
- [ ] frame-detail에 "공유 링크 복사" 버튼
- [ ] `LINK_ONLY` 또는 `PUBLIC`인 경우 `shareId` 기반 URL 생성
- [ ] expo Linking으로 OS 공유 시트
- [ ] 앱 외부에서 shareId URL 진입 시 deep link 처리 → frame-detail로 라우팅

---

## Phase 4 — 신기능 통합 (선택)

### 검색
- [ ] explore에 검색바 추가
- [ ] `GET /frames/search?keyword=...` / `/assets/search` 통합

### 태그/카테고리
- [ ] 카테고리 선택 UI (등록/탐색)
- [ ] `/frames/tags?name=...` / `/assets/tags?name=...`

### AI 누끼 (서버측)
- [ ] 에디터의 누끼 도구가 multipart로 `POST /assets/ai-remove` 호출
- [ ] 콜드스타트 ~30s 로딩 UX
- [ ] 클라이언트 사전 리사이즈 (≤1024px)
- [ ] 성공 시 `imageDataUri` → AssetStore.ingest

### 사진 클라우드 백업
- [ ] 촬영 완료 후 옵션: "서버에 백업"
- [ ] presigned PUT (prefix=PHOTOS) → `POST /photos { frameId, imageUrl }`
- [ ] mypage 사진 탭에 클라우드 사진도 표시 (`GET /users/me/photos`)
- [ ] 삭제 시 `DELETE /photos/{id}` + 로컬도 삭제 옵션

### 에셋(스티커) 도메인
- [ ] 에셋 등록 화면 (자체 제작)
- [ ] 에디터 스티커 패널에서 서버 에셋 검색/사용
- [ ] 찜한 에셋 컬렉션

---

## Phase 5 — 정리

- [ ] `app/server` 디렉토리 제거
- [ ] 테스트 서버 docker-compose / R2 환경변수 정리
- [ ] CI/CD에서 테스트 서버 빌드/배포 스텝 제거
- [ ] (선택) `expo-bg-remover` 모듈 제거 — 서버 누끼로 완전 대체 시
- [ ] 이전 코드 경로 참조 죽은 파일 정리 (`src/online/frames/presetDownload.ts` 등)
- [ ] 마이그레이션 완료 후 사용자 안내 모달 (선택)

---

## 출시 전 최종 점검

- [ ] 모든 사용자 강제 로그아웃 처리 (배포 시 토큰 키 prefix 변경 등)
- [ ] 마이그레이션 안내 메시지 표시 ("기존 업로드한 프레임은 다시 등록 필요" 등)
- [ ] 신/구 서버 동시 운영 종료 시점 결정
- [ ] 프로덕션 도메인 / SSL 검증
- [ ] 카카오 OAuth 콘솔에 프로덕션 redirect URI 등록
- [ ] 구글 OAuth 클라이언트 ID 메인 서버 일치 확인
- [ ] 모니터링 / 에러 트래킹 설정
- [ ] 첫 출시 후 자산 orphan 누적 추이 관찰
