# 메인 서버 마이그레이션 계획

테스트 서버(`app/server`, Phosom 자체 서버) → 메인 서버(`./backend`, `/api/v1`) 전환 종합 계획.

> 분할 문서:
> - 본 문서 — 개요·결정사항·단계별 일정·리스크
> - [migration-translation-layer.md](migration-translation-layer.md) — 프레임 저장 모델 번역 계층 상세 설계
> - [migration-api-mapping.md](migration-api-mapping.md) — 엔드포인트/DTO 1:1 매핑 표
> - [migration-checklist.md](migration-checklist.md) — 단계별 작업 체크리스트

---

## 1. 마이그레이션 범위와 목표

### 목표
- 테스트 서버를 폐기하고 메인 서버 단일 백엔드 체제로 운영
- 기존 사용자 경험을 최소한으로 깨뜨리며 전환
- 메인 서버의 신규 기능(검색, 태그, 공유 링크, 에셋, AI 누끼)을 점진적으로 흡수

### 비목표
- 테스트 서버 데이터 이관 (사용자 합의로 미실시)
- 다운로드 카운트 메트릭 보존 (폐기)
- 기존 사용자 토큰 보존 (강제 재로그인)

---

## 2. 확정된 결정사항

### 사용자 결정
1. **다운로드 카운트** — 폐기. 클라이언트에서 관련 코드 제거.
2. **익명 다운로드** — 유지. 메인 서버의 공개 GET 엔드포인트(`/frames/{shareId}`, `/frames/shared/{shareId}`)와 CloudFront 공개 URL로 자연스럽게 작동.
3. **테스트 서버 데이터 이관** — 안 함. 기존 업로드물은 사용자에게 손실 안내.
4. **기존 사용자 토큰** — 무효화. 마이그레이션 배포 시 모든 기기 강제 재로그인.
5. **프레임 저장 모델** — **클라이언트 측 번역 계층** 방식.
   - 서버: `recipeJson`(JSON 문자열) + 자산 파일들을 S3에 분리 저장
   - 클라이언트: 기존의 `assets/<hash>.<ext>` content-addressed 자산 시스템 그대로 유지
   - 네트워크 경계에서만 절대 URL ↔ 로컬 hash 경로 변환
   - 상세는 [migration-translation-layer.md](migration-translation-layer.md) 참조

### 백엔드 코드로 검증된 사실
1. **자산 prefix** — `PROFILES / FRAMES / ASSETS / PHOTOS` (`STICKERS` 아님). 비즈니스 검증 없음.
2. **Content-Type 화이트리스트** — `image/png|jpeg|webp`만 허용. ZIP 업로드 불가.
3. **`fileUrl`은 CloudFront 공개 URL** — 인증 없이 GET 가능. 익명 다운로드 자연스럽게 작동.
4. **자산 GC 없음** — 프레임 삭제는 soft delete뿐, 참조 자산은 S3에 영구 잔존(orphan).
5. **쿠키 설정** — `HttpOnly + Secure + SameSite=Lax(prod)/None(local) + Path=/api/v1/auth`. CORS `allowCredentials: true`.
6. **프레임 상세 경로** — `GET /api/v1/frames/{shareId}` (Long id가 아니라 **UUID**). 명세서와 실구현이 다른 부분.
7. **presigned URL 요청 시 `contentType` 필수** — 명세서 누락 사항.
8. **프레임 삭제는 soft delete** — 명세서엔 명시 안 됨, 실구현 확인.

### 미합의 (BE 팀 알림 필요)
- MVP에서 자산 orphan 수용 정책을 명시적으로 합의해두기 (정책 메모만 남기면 됨)
- 명세서 정정 (에셋 상세 ROLE, 알림 도메인 템플릿, 에셋 찜하기 ROLE, presigned-url의 contentType 파라미터)

---

## 3. 단계별 일정

### Phase 0 — 사전 검증 (작업 전 필수)
- HttpOnly 쿠키 PoC: RN 디바이스에서 login → reissue → logout 흐름이 자동 쿠키 처리로 동작하는지
- dev 환경 HTTPS 인증서 준비 (`Secure=true`라 plain HTTP는 쿠키 미저장)
- 메인 서버 dev/prod URL 환경변수 정리

### Phase 1 — HTTP 인프라 교체 (인증 동작까지)
**목표**: 로그인/프로필 흐름이 메인 서버에서 동작
- `EXPO_PUBLIC_API_BASE_URL` 변경
- `request<T>()`에 응답 언래핑(`data`) + 에러코드 추출
- `credentials: 'include'` (쿠키 자동 처리)
- 토큰 저장 재설계 — access만 SecureStore, refresh는 쿠키
- refresh 함수를 `POST /auth/reissue` (body 없음) 호출로 변경
- 로그인 흐름: provider 필드 추가, isNewUser 플래그 처리
- `/users/me` 경로로 프로필 조회 변경
- 로그아웃: `POST /auth/logout` 호출 후 SecureStore 정리

**검증 기준**: 카카오/구글 로그인 → 프로필 조회 → 토큰 만료 → 자동 reissue → 로그아웃 일련의 흐름이 깨끗이 동작.

### Phase 2 — 번역 계층 + 프레임 CRUD
**목표**: 프레임 업로드/다운로드/탐색이 메인 서버에서 동작
- `src/online/frames/translate.ts` 신규 — recipeJson ↔ 로컬 source 양방향 변환
- `Frame` DTO 메인 서버 스키마로 재정의 (필드 rename, ID Long 타입)
- 프레임 ID 타입 string→number 일괄 마이그레이션
- 페이지네이션 어댑터 (Spring Slice/Page → 기존 FramePage)
- 업로드 흐름 재구현: 자산 다중 PUT(prefix=FRAMES) → 변환 → POST /frames
- 다운로드 흐름 재구현: GET → 자산 다중 GET → ingest → SQLite 캐시
- `server_frames` SQLite 테이블 신설 (스키마는 translation layer 문서 참조)
- 좋아요 toggle → POST/DELETE 분리 (옵티미스틱 카운트)
- 북마크 SQLite 마이그레이션 (server kind wipe + 재로그인 안내)
- featured → banners 교체 (홈 hero)

**검증 기준**: 프레임 작성→업로드→타 기기에서 검색→다운로드→촬영→공유 링크 발급/접근 일련의 흐름 통과.

### Phase 3 — 프로필/공개범위 화면 보강
**목표**: 메인 서버의 사용자 모델과 가시성 모델을 UI에 반영
- 신규 가입 시 닉네임 설정 화면 (`/users/check-nickname` 검증)
- 프로필 편집 (`PATCH /users/me`)
- 회원 탈퇴 (`DELETE /users/me`)
- 프레임 공개범위 토글 UI (`PUBLIC` / `LINK_ONLY` / `PRIVATE`)
- 공유 링크 발급 UI (`shareId` 기반)

### Phase 4 — 신기능 통합 (선택)
- 키워드 검색 화면 (frame/asset)
- 태그/카테고리 탐색
- AI 누끼 제거 (서버측, `/assets/ai-remove`) — `expo-bg-remover` 대체 검토
- 사진 갤러리 클라우드 백업 (`POST /photos`)
- 에셋(스티커) 등록/탐색 화면

### Phase 5 — 정리
- `app/server` 디렉토리 제거
- 테스트 서버 docker-compose / R2 환경변수 제거
- (선택) `expo-bg-remover` 모듈 제거 — 서버 누끼로 완전 대체 시
- 명세서 정정 사항을 BE 팀에 전달

---

## 4. 잃는 것 / 얻는 것

### 잃는 것
- 다운로드 카운트 메트릭 (의도된 폐기)
- `.frame.preset` ZIP 단일 파일을 서버 경유로 공유하는 흐름 (단, 카톡/AirDrop 등 로컬 export는 그대로 가능)
- 테스트 서버에 업로드된 기존 데이터 (사용자 합의)

### 얻는 것
- 키워드 검색 / 태그 / 카테고리
- 공유 링크 (PUBLIC/LINK_ONLY/PRIVATE + shareId UUID)
- AI 누끼 제거 (서버측)
- 카카오 로그인
- 닉네임 정책 (2~12자, 금지어, 30일 예약)
- 사진 클라우드 백업
- 운영자 큐레이션 배너
- 에셋(스티커) 도메인

---

## 5. 리스크 매트릭스

| # | 리스크 | 영향 | 완화책 | 시점 |
|---|--------|------|--------|------|
| 1 | RN cookie jar가 Path 스코프 또는 persistence를 다르게 처리 | 로그인 끊김 / refresh 실패 | Phase 0 PoC. 실패 시 `@react-native-cookies/cookies`로 수동 처리 | Phase 0 |
| 2 | dev에서 Secure=true로 인해 plain HTTP 동작 안함 | 개발 자체 불가 | 자체 서명 인증서 또는 ngrok | Phase 0 |
| 3 | 자산 N개 중간 실패로 S3 orphan 누적 | 비용 누적 | retry-from-step + BE 정책 합의 | Phase 2 |
| 4 | 로컬 북마크 SQLite의 UUID→Long 마이그레이션 데이터 손실 | 사용자 경험 | wipe + 강제 재로그인 시 안내 | Phase 2 |
| 5 | `recipeJson` 스키마가 메인 서버 스펙과 다른 경우 | 다운로드 실패 | translate.ts에서 양방향 normalize | Phase 2 |
| 6 | 명세서와 실구현 불일치 추가 발견 | 통합 늦어짐 | BE 코드를 신뢰원으로 둠 (명세서 ≠ 진실) | 전 단계 |
| 7 | 공유 링크 LINK_ONLY 의미를 사용자에게 어떻게 전달할지 UX 문제 | 사용자 혼란 | UX 디자인 협의 필요 | Phase 3 |

---

## 6. 의존 관계

```
Phase 0 (검증) ──┬─→ Phase 1 (HTTP/Auth)
                 │        ↓
                 └─→ Phase 2 (Frame + 번역 계층)
                          ↓
                    Phase 3 (프로필/가시성 UI)
                          ↓
                    Phase 4 (신기능, 선택)
                          ↓
                    Phase 5 (정리)
```

Phase 1과 Phase 2는 직렬. Phase 3은 Phase 2 종료 후 가능 (gate 필요한 화면이 프레임 흐름에 의존).

---

## 7. 참고

- 프레임 저장 모델 상세 → [migration-translation-layer.md](migration-translation-layer.md)
- API 1:1 매핑 → [migration-api-mapping.md](migration-api-mapping.md)
- 작업 체크리스트 → [migration-checklist.md](migration-checklist.md)
- 메인 서버 도메인별 명세 → `app/docs/main-server-*.md`
- 기존 앱 분석 → `app/docs/app-screen.md`, `app/docs/app-features.md`
