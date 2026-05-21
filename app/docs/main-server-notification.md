# 메인 서버 API — NOTIFICATION 도메인

> 출처: `C:\Users\SSAFY\Documents\SSAFY\API 명세서`
> base path: `/api/v1`

> ⚠️ **명세서 미완성 / 미구현**
> - frontmatter `IsMVP: false`
> - 본문이 다른 프로젝트(완독 도서) 템플릿 그대로 잔존
> - BE/FE 모두 시작 전 단계로 보임

## 엔드포인트 요약

| # | METHOD | URL | 상태 |
|---|--------|-----|------|
| 1 | GET   | `/api/v1/notifications`      | 명세 템플릿 잔존, 미구현 |
| 2 | PATCH | `/api/v1/notifications/{id}` | 명세 템플릿 잔존, 미구현 |

---

### 1. 알림 목록 조회 — `GET /api/v1/notifications`

| 항목 | 내용 |
|------|------|
| METHOD | `GET` |
| URL | `/api/v1/notifications` |
| ROLE | Authenticated |
| IsMVP | false |
| BE/FE 구현 | 미시작 |

**상태**: 명세서 본문은 다른 프로젝트("완독 도서") 템플릿이 그대로 남아 있어 실제 스펙은 결정되지 않음.

**예상 스키마 (TODO)**
- 알림 ID
- 타입 (찜/댓글/공지 등)
- 메시지 본문
- 관련 리소스 ID (frameId, assetId 등)
- 읽음 여부 (`isRead`)
- 생성 시각

---

### 2. 특정 알림 읽음 처리 — `PATCH /api/v1/notifications/{id}`

| 항목 | 내용 |
|------|------|
| METHOD | `PATCH` |
| URL | `/api/v1/notifications/{id}` |
| ROLE | Authenticated |
| IsMVP | false |
| BE/FE 구현 | 미시작 |

**상태**: 명세서 본문 미작성 (템플릿 잔존).

---

## 비고

- MVP 범위 외 기능. 실제 알림 전달 채널(푸시/인앱)도 미정.
- 별도의 `notify-server` 디렉토리가 레포 루트에 존재하므로, 알림은 메인 서버가 아닌 전용 서버로 분리 운영될 가능성이 있음.
