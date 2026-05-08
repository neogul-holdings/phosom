# Phosom 백엔드 서버 분석 (`./app/server`)

## 개요

Phosom 모바일 앱의 **프레임 공유/배포 기능**을 담당하는 REST API 서버. 오프라인 편집은 클라이언트 단독으로 처리되므로, 서버는 "공유 / 탐색 / 소셜" 레이어만 관리한다.

## 기술 스택

| 영역 | 기술 |
|------|------|
| 프레임워크 | Spring Boot 4, Spring Web MVC, Spring Data JPA |
| 언어/런타임 | Java 17, Spring Boot Fat JAR |
| 인증 | Spring Security + OAuth2 Resource Server (Google ID token 검증 → 자체 발급 JWT) |
| DB | PostgreSQL 16 + Flyway 마이그레이션 |
| 스토리지 | Cloudflare R2 (S3 호환) — 프리셋/썸네일 파일 |
| 배포 | systemd + nginx(TLS 종단) + Fat JAR, 또는 docker-compose |

## 패키지 구조

```
in.ouor.phosom
├── PhosomServerApplication.java     # 엔트리 포인트
├── api/                             # REST 컨트롤러 + DTO
│   ├── AuthController.java
│   ├── FrameController.java
│   └── dto/{AuthDtos, FrameDtos}.java
├── config/                          # 설정 프로퍼티 + 보안
│   ├── SecurityConfig.java
│   ├── CorsProperties.java
│   ├── GoogleProperties.java
│   ├── JwtProperties.java
│   └── R2Properties.java
├── domain/                          # JPA 엔티티
│   ├── User.java
│   ├── Frame.java
│   ├── FrameLike.java
│   └── FrameDownload.java
├── repository/                      # Spring Data JPA 레포지토리
├── security/                        # 인증 서비스
│   ├── AuthService.java
│   ├── GoogleIdTokenVerifier.java
│   ├── GoogleIdentity.java
│   └── JwtService.java
├── service/                         # 비즈니스 로직
│   ├── FrameQueryService.java
│   ├── FrameWriteService.java
│   ├── FrameInteractionService.java
│   └── FrameStorageKeys.java
├── seeding/
│   └── BundledFrameSeeder.java      # 시스템 계정에 번들 프리셋 시드
└── storage/
    ├── R2Config.java
    └── R2Storage.java
```

## 데이터 모델 (4개 테이블)

### `users`
사용자 계정. Google `sub`(subject) 클레임을 키로 매핑.

| 컬럼 | 타입 | 비고 |
|------|------|------|
| id | uuid PK | `gen_random_uuid()` |
| google_sub | text UNIQUE, **nullable** | 시스템 계정(@phosom bot)을 위해 nullable |
| email | text NOT NULL UNIQUE | |
| name | text NOT NULL | |
| avatar_url | text | |
| created_at, last_login_at | timestamptz | |

### `frames`
공유된 프레임의 메타데이터. **실제 프리셋 바이트는 R2에 저장**되고 DB는 object key만 보유.

| 컬럼 | 비고 |
|------|------|
| id | uuid PK |
| owner_id | users(id) 참조, ON DELETE RESTRICT |
| name, description | |
| preset_object_key, thumbnail_object_key | R2 object key |
| width, height | 캔버스 크기 (피드에서 비율 계산용, preset 파일 다운 없이) |
| like_count, download_count | 트리거로 비정규화 동기화 |
| created_at, updated_at, deleted_at | `deleted_at`이 soft-delete 마커 |

**인덱스:**
- `idx_frames_feed`: `(created_at DESC) WHERE deleted_at IS NULL` — 피드 조회용 부분 인덱스
- `idx_frames_owner`: `(owner_id, created_at DESC) WHERE deleted_at IS NULL`

### `frame_likes`
사용자×프레임 좋아요. 복합 PK로 1인 1좋아요 강제. **셀프 좋아요 허용** (CHECK 없음).

### `frame_downloads`
다운로드 이벤트 로그. 중복 허용(같은 사용자가 재설치 후 또 받으면 또 카운트), 익명 다운로드는 `user_id NULL`.

### 트리거
- `trg_frame_likes_insert/delete` → `frames.like_count` 증감
- `trg_frame_downloads_insert` → `frames.download_count` 증가
- `trg_frames_updated_at` → `updated_at` 자동 갱신

스케줄 배치 대신 트리거 기반 실시간 비정규화로 피드 쿼리 비용을 낮춘다.

## REST API

### 인증 (`/api/auth/**`, `/api/me`)

| 메서드 | 경로 | 설명 |
|-------|------|------|
| POST | `/api/auth/google` | Google ID 토큰 → 자체 access + refresh JWT 쌍 발급 |
| POST | `/api/auth/refresh` | refresh 토큰으로 access 갱신 |
| GET  | `/api/me` | 본인 프로필 |

### 프레임 (`/api/frames/**`)

| 메서드 | 경로 | 설명 |
|-------|------|------|
| GET    | `/api/frames` | 피드. `sort=newest\|popular\|downloaded`, 페이지네이션 (size 최대 50) |
| GET    | `/api/frames/featured` | 홈 Hero용 — 좋아요 1위 1건 |
| GET    | `/api/frames/mine` | 내가 올린 프레임 목록 |
| GET    | `/api/frames/{id}` | 상세 |
| POST   | `/api/frames/upload-urls` | R2 presigned PUT URL 쌍 발급 (preset + thumbnail) |
| POST   | `/api/frames` | 업로드 완료 후 프레임 등록 확정 |
| PATCH  | `/api/frames/{id}` | 소유자 전용 이름/설명 수정 |
| DELETE | `/api/frames/{id}` | 소유자 전용 soft delete (R2 객체는 보존) |
| POST   | `/api/frames/{id}/like` | 좋아요 토글 |
| POST   | `/api/frames/{id}/download` | 다운로드 카운트 + presigned GET URL (익명 허용, 5분 TTL) |

### 정렬 키 일관성
정렬에는 항상 `id`를 마지막 키로 추가해 결정성을 보장한다.
```
popular    → likeCount DESC, createdAt DESC, id DESC
downloaded → downloadCount DESC, createdAt DESC, id DESC
newest     → createdAt DESC, id DESC
```
같은 likeCount=0인 신규 프레임이 페이지 사이를 떠다니지 않게 함.

### 헬스체크
- `GET /actuator/health` (permitAll) — 503이면 Postgres 미접속
- `GET /actuator/info` (public)
- 그 외 `/actuator/**`은 인증 필요

## 주요 설계 결정

1. **프리셋 파일은 서버를 통과하지 않는다.** 클라이언트가 R2로 직접 PUT/GET (presigned URL). 서버는 메타데이터 + object key + 카운터만 관리해 트래픽/저장 비용 절감.
2. **Soft delete.** `deleted_at`만 세팅하고 R2 객체는 유지. 이미 다운로드한 클라이언트의 오프라인 동작과 분석 데이터를 보존.
3. **CDN 우선.** `R2_PUBLIC_BASE_URL`로 썸네일은 직접 CDN 서빙. presigned URL은 프리셋 다운로드 플로우(5분 TTL)에서만 사용해 presigned URL rate limit을 아낌.
4. **번들 프리셋 시딩.** `BundledFrameSeeder`가 시스템 계정 소유로 기본 프리셋을 등록 (이 계정만 `google_sub IS NULL`).
5. **익명 다운로드 허용.** download 엔드포인트는 JWT 없이도 동작. `user_id NULL`로 카운트만 기록.
6. **관리형 DB 권장.** 운영에서는 RDS/Supabase/Neon 같은 매니지드 Postgres + 별도 R2 버킷.
7. **카운터 비정규화.** 피드 쿼리에서 JOIN/COUNT 없이 `frames.like_count`만 읽음.

## 환경 구성

- 모든 런타임 설정은 환경변수 (`.env.example` 참조)
- 프로파일: `dev`(SQL 로깅 ON) / `prod`(OFF), `SPRING_PROFILES_ACTIVE`로 선택
- 운영 환경에서는 nginx가 TLS 종단 후 `127.0.0.1:8080`로 프록시
- Flyway가 부팅 시 `V*__*.sql` 마이그레이션 적용 — 실패 시 마지막 성공 버전에서 멈춤
- 롤백: 코드는 이전 JAR 재배포, 스키마는 pg_dump 복원이 원칙(forward-only)

## 요약

서버는 **편집 로직에 일절 관여하지 않는다.** 사용자가 만든 프레임을 공유·탐색·다운로드할 수 있게 해주는 **메타데이터 + 소셜 카운터 + presigned URL 발급기** 역할만 한다. 실제 프레임 바이트는 모두 R2가 보관하고, DB는 키와 카운터만 들고 있는 가벼운 구조다.
