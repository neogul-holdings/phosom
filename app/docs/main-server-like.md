# 메인 서버 API — LIKE 도메인

> 출처: `C:\Users\SSAFY\Documents\SSAFY\API 명세서`
> base path: `/api/v1`

프레임/에셋에 대한 찜(좋아요) 토글. 프레임과 에셋이 별도 엔드포인트.
**모두 인증 필수**, 사용자 1인 1리소스 1찜 강제.

## 엔드포인트 요약

| # | METHOD | URL | 설명 |
|---|--------|-----|------|
| 1 | POST   | `/api/v1/frames/{id}/likes` | 프레임 찜하기 |
| 2 | DELETE | `/api/v1/frames/{id}/likes` | 프레임 찜 취소 |
| 3 | POST   | `/api/v1/assets/{id}/likes` | 에셋 찜하기 |
| 4 | DELETE | `/api/v1/assets/{id}/likes` | 에셋 찜 취소 |

---

### 1. 프레임 찜하기 — `POST /api/v1/frames/{id}/likes`

**Path**: 프레임 `id`
**Response**: `{ success: true }`

**Error**
- `409 L001` — 이미 찜한 프레임 (중복 찜 불가)

---

### 2. 프레임 찜 취소 — `DELETE /api/v1/frames/{id}/likes`

**Response**: `{ success: true }`

---

### 3. 에셋 찜하기 — `POST /api/v1/assets/{id}/likes`

**Path**: 에셋 `id`
**Response**: `{ success: true }`

> 📝 명세서 frontmatter ROLE이 `Anyone`으로 기재돼 있으나 **실제 구현은 인증 필수** (`authUser.userId()` 사용). 명세 오기로 보임.

---

### 4. 에셋 찜 취소 — `DELETE /api/v1/assets/{id}/likes`

**Response**: `{ success: true }`

---

## 찜 결과 조회

찜한 항목은 USER 도메인에서 조회:
- `GET /api/v1/users/me/likes/frames`
- `GET /api/v1/users/me/likes/assets`

(USER 도메인 문서 참조)
