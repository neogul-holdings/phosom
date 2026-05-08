# API 매핑 — 테스트 서버 → 메인 서버

기존 클라이언트가 호출하는 모든 엔드포인트의 1:1 매핑.

응답 포맷 변경 (전 영역 공통):
```
이전:  { ...payload }
이후:  { success: true, message: "OK", data: { ...payload } }
```
→ HTTP 클라이언트의 `request<T>()`가 `data`를 자동으로 언래핑하도록 수정.

---

## 1. 인증 / 사용자

| 기능 | 테스트 서버 | 메인 서버 | 변경 요점 |
|------|------------|----------|----------|
| 로그인 | `POST /api/auth/google` `{ idToken }` | `POST /api/v1/auth/login` `{ provider: "GOOGLE"\|"KAKAO", code\|accessToken }` | provider 필드 + KAKAO 지원, body 구조 변경 |
| 로그인 응답 | `{ access, refresh, user }` | `{ accessToken, isNewUser, user{...} }` + `Set-Cookie: refreshToken` | refresh가 body→쿠키 |
| Refresh | `POST /api/auth/refresh` `{ refreshToken }` | `POST /api/v1/auth/reissue` (body 없음, 쿠키만) | body 제거 |
| 로그아웃 | (없음) | `POST /api/v1/auth/logout` | 신규 호출 추가 |
| 프로필 | `GET /api/me` | `GET /api/v1/users/me` | 경로 |
| 프로필 수정 | (없음) | `PATCH /api/v1/users/me` `{ nickname?, imageUrl? }` | 신규 |
| 회원 탈퇴 | (없음) | `DELETE /api/v1/users/me` | 신규 |
| 닉네임 검사 | (없음) | `GET /api/v1/users/check-nickname?nickname=...` | 신규 |

### User DTO 변환

| 테스트 | 메인 |
|--------|------|
| `{ id: UUID, email, name, avatarUrl }` | `{ id: Long, email, nickname, imageUrl }` |
| `name` | `nickname` |
| `avatarUrl` | `imageUrl` |
| `id: UUID(string)` | `id: Long(number)` |

---

## 2. 프레임

| 기능 | 테스트 서버 | 메인 서버 | 변경 요점 |
|------|------------|----------|----------|
| 목록 (피드) | `GET /api/frames?sort=...&page&size` | `GET /api/v1/frames?sort=...&page&size` | 응답이 Spring `Slice<T>` |
| 정렬 키 | `newest\|popular\|downloaded` | (서버측 정렬 로직 확인 필요 — `createdAt,id desc` 기본) | `downloaded` 폐기, `popular`은 클라가 별도 매핑 필요 가능성 |
| 내 프레임 | `GET /api/frames/mine` | `GET /api/v1/users/me/frames` | 경로 |
| Featured | `GET /api/frames/featured` | (없음) | **삭제 → `/api/v1/banners`로 hero 대체** |
| 상세 | `GET /api/frames/{id}` (UUID) | `GET /api/v1/frames/{shareId}` (UUID) | path 의미 동일하지만 PK는 별도(Long) |
| 공유 링크 | (없음) | `GET /api/v1/frames/shared/{shareId}` | 신규 (익명 가능) |
| 검색 | (없음) | `GET /api/v1/frames/search?keyword=...` | 신규 |
| 태그 조회 | (없음) | `GET /api/v1/frames/tags?name=...` | 신규 |
| 업로드 1단계 | `POST /api/frames/upload-urls` | `GET /api/v1/files/presigned-url?prefix=FRAMES&contentType=image/png` (자산마다 1회) | **흐름 자체 다름** (translation layer 참조) |
| PUT (R2/S3) | presetPutUrl + thumbnailPutUrl 한쌍 | 자산마다 1번 PUT | N+1번 호출 |
| 업로드 확정 | `POST /api/frames` `{ pendingId, name, width, height }` | `POST /api/v1/frames` `{ title, imageUrl, recipeJson, isPublic, price?, categoryIds? }` | 필드 거의 다름 |
| 수정 | `PATCH /api/frames/{id}` `{ name, description }` | `PATCH /api/v1/frames/{id}` `{ title?, description?, imageUrl?, recipeJson?, isPublic?, categoryIds? }` | id가 Long, 필드 확대 |
| 삭제 | `DELETE /api/frames/{id}` (soft delete) | `DELETE /api/v1/frames/{id}` (soft delete) | 동일 |
| 좋아요 | `POST /api/frames/{id}/like` (toggle, returns `{liked, likeCount}`) | `POST /api/v1/frames/{id}/likes` (add) / `DELETE` (remove), 응답은 `success` | toggle 분리, 카운트는 클라 옵티미스틱 |
| 다운로드 카운트 | `POST /api/frames/{id}/download` | (없음) | **폐기** |
| 다운로드 자체 | 단일 ZIP (presigned GET) | `GET /api/v1/frames/{shareId}` 응답의 recipeJson + 자산 N개 fetch | **흐름 자체 다름** (translation layer 참조) |

### Frame DTO 변환

| 테스트 (`Frame`) | 메인 (`FrameResponse`/`FrameDetailResponse`) |
|------------------|---------------------------------------------|
| `id: UUID` | `id: Long`, 별도 `shareId: UUID` |
| `name` | `title` |
| `description` | 동일 |
| `width, height` | 동일 (또는 recipeJson 안에서 추출) |
| `thumbnailUrl` | `imageUrl` |
| `likeCount, downloadCount` | `likeCount` (downloadCount 없음) |
| `owner { id, name, avatarUrl }` | `creator { id, nickname, profileImageUrl }` |
| `createdAt` | 동일 |
| `likedByMe: boolean \| null` | `likedByMe: boolean` (비로그인 시 false) |
| (없음) | `recipeJson: string` |
| (없음) | `isPublic: 'PUBLIC'\|'LINK_ONLY'\|'PRIVATE'` |
| (없음) | `shareId: UUID` |
| (없음) | `price: number` |
| (없음) | `categories: [{id, name}]` |

---

## 3. 페이지네이션

| 항목 | 테스트 | 메인 |
|------|--------|------|
| 응답 형식 | `{ items: T[], page, size, hasMore }` | `{ content: T[], pageable, hasNext, last, ... }` (Slice) 또는 Page (totalPages) |
| 클라 어댑터 | (없음) | `useInfiniteFrames`에서 `content` → `items`, `hasNext` → `hasMore` 매핑 |
| 정렬 파라미터 | `sort=newest\|popular\|downloaded` | `sort=createdAt,desc` (Spring 기본) — 서버 supported sort 키 확인 필요 |

---

## 4. 파일 업로드 (Presigned URL)

| 항목 | 테스트 | 메인 |
|------|--------|------|
| 경로 | `POST /api/frames/upload-urls` | `GET /api/v1/files/presigned-url` |
| Method | POST | **GET** |
| 한 번에 발급 | 2개 (preset + thumbnail) | **1개씩** |
| 쿼리 | (없음) | `prefix=FRAMES\|ASSETS\|PHOTOS\|PROFILES` + `contentType=image/png\|jpeg\|webp` |
| 응답 | `{ pendingId, presetPutUrl, thumbnailPutUrl, expiresInSeconds }` | `{ presignedUrl, fileUrl }` |
| pendingId 개념 | 있음 | **없음** (서버가 사전 예약하지 않음) |
| TTL | 60초 (기본) | 5분 |
| 후속 finalize | `POST /api/frames` 시 pendingId 전달 | `POST /api/v1/frames` 시 `imageUrl, recipeJson` 그대로 전달 |

---

## 5. 신규 도메인 (테스트 서버에 없던 영역)

다음은 테스트 서버에 대응 엔드포인트가 없으므로 **신규 통합** 영역이다. Phase 4(선택)에 해당.

### 에셋 (스티커)
- `GET /api/v1/assets` — 전체 공개 에셋
- `POST /api/v1/assets` — 신규 등록 (인증 필요, imageUrl + 메타)
- `GET /api/v1/assets/{id}` — 상세
- `PATCH /api/v1/assets/{id}` — 수정
- `DELETE /api/v1/assets/{id}` — 삭제
- `GET /api/v1/assets/search?keyword=...` — 검색
- `GET /api/v1/assets/tags?name=...` — 태그 조회
- `POST /api/v1/assets/{id}/likes` / `DELETE` — 찜
- `POST /api/v1/assets/ai-remove` (multipart, image≤20MB) — AI 누끼

### 사진
- `POST /api/v1/photos` `{ frameId, imageUrl }` — 촬영본 등록
- `DELETE /api/v1/photos/{id}` — 삭제
- `GET /api/v1/users/me/photos` — 본인 사진 목록 (frameId/frameTitle 함께 반환)

### 배너
- `GET /api/v1/banners` — 홈 hero 큐레이션 (`{id, imageUrl, linkUrl, priority}[]`)

### 닉네임
- `GET /api/v1/users/check-nickname?nickname=...` — 사용 가능 여부

### 알림 (미구현)
- `GET /api/v1/notifications` — 명세 미완성, BE/FE 모두 미시작

---

## 6. 매핑 시 발견된 이슈

| # | 이슈 | 영향 | 해결 |
|---|------|------|------|
| 1 | `Featured` 엔드포인트 부재 | 홈 hero가 깨짐 | `/banners`로 대체 + UI 디자인 조정 |
| 2 | 다운로드 카운트 부재 | 통계 손실 | 폐기(결정됨) |
| 3 | 좋아요 응답이 success뿐 (count 없음) | 카운트 동기화 부담 | 옵티미스틱 ±1 후 다음 진입 시 fresh |
| 4 | 정렬 파라미터 의미가 다를 수 있음 | popular/downloaded 매핑 모호 | BE에 supported sort 키 확인 필요 |
| 5 | 프레임 ID 타입이 UUID→Long | 클라 코드 전반 변경 | TypeScript 컴파일러 활용해 일괄 교체 |
| 6 | recipeJson 스키마 합의 부재 | 다운로드 후 렌더 실패 위험 | translate.ts에서 normalize, 누락 필드는 default |
| 7 | presigned PUT N+1번 RTT | 업로드 지연 | 병렬 호출(Promise.all)로 완화 |
| 8 | 응답 래퍼(`data`) 언래핑 | 모든 호출에 영향 | `request<T>()` 한 곳에서 처리 |
| 9 | refresh body→쿠키 | 토큰 모듈 재작성 | tokens.ts 재구성 |
| 10 | dev 환경 Secure cookie 요구 | dev에서 plain HTTP 동작 안함 | HTTPS dev 환경 구축 |
