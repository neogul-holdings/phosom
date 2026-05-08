# 메인 서버 API — ASSET 도메인

> 출처: `C:\Users\SSAFY\Documents\SSAFY\API 명세서`
> base path: `/api/v1`

스티커/에셋 CRUD + 검색 + 태그 + AI 누끼 제거.

## 도메인 모델

| 필드 | 타입 | 비고 |
|------|------|------|
| id | Long | PK |
| creatorId | Long | 제작자 |
| title | String | |
| description | String | |
| imageUrl | String | 누끼 처리된 PNG의 CDN URL |
| **isPublic** | Enum | `PUBLIC` / `PRIVATE` 2단계 (LINK_ONLY 없음) |
| categoryIds | List<Long> | |

## 엔드포인트 요약

| # | METHOD | URL | ROLE | 설명 |
|---|--------|-----|------|------|
| 1 | GET    | `/api/v1/assets`              | Anyone | 에셋 목록 조회 |
| 2 | POST   | `/api/v1/assets`              | Authenticated | 자체 제작 에셋 등록 |
| 3 | GET    | `/api/v1/assets/{id}`         | Authenticated | 에셋 상세 조회 |
| 4 | PATCH  | `/api/v1/assets/{id}`         | 소유자 | 에셋 수정 |
| 5 | DELETE | `/api/v1/assets/{id}`         | 소유자 | 에셋 삭제 |
| 6 | GET    | `/api/v1/assets/search`       | Anyone | 에셋 검색 |
| 7 | GET    | `/api/v1/assets/tags`         | Anyone | 해시태그별 조회 |
| 8 | POST   | `/api/v1/assets/ai-remove`    | Authenticated | AI 누끼 제거 |

---

### 1. 에셋 목록 조회 — `GET /api/v1/assets`

**Query**: `page, size, sort`

**Response**: `Page<AssetResponse>` — `id, title, imageUrl, isPublic, createdAt`

---

### 2. 자체 제작 에셋 등록 — `POST /api/v1/assets`

**Request Body**
| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| title | String | 필수(공개 시) | |
| description | String | 선택 | |
| imageUrl | String | 필수 | S3 업로드 후 받은 CDN URL (누끼 처리된 이미지) |
| isPublic | Enum | 선택 | 기본값 `PRIVATE` |
| categoryIds | List<Long> | 선택 | |

**Response (201 Created)**
```json
{
  "data": {
    "id": 1,
    "title": "...",
    "imageUrl": "...",
    "isPublic": "PRIVATE",
    "createdAt": "..."
  }
}
```

---

### 3. 에셋 상세 조회 — `GET /api/v1/assets/{id}`

> ⚠️ **명세서 본문 미작성 (템플릿 잔존). frontmatter `BE 구현: 완료`**
> 실제 구현은 `./backend`(`AssetController#getAsset`)에 존재.

**ROLE**: 인증 필수 (실제 구현은 `authUser.userId()` 사용)
**명세서 표기**: Anyone (frontmatter) / MASTER (본문) — 모두 잔존, 실제와 불일치

**Response (실제 구현 기반)**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "title": "...",
    "description": "...",
    "imageUrl": "...",
    "isPublic": "PUBLIC",
    "createdAt": "...",
    "creator": {
      "id": 10,
      "nickname": "...",
      "profileImageUrl": "..."
    },
    "categories": [
      { "id": 1, "name": "..." }
    ]
  }
}
```

---

### 4. 에셋 수정 — `PATCH /api/v1/assets/{id}`

**Request Body** (모두 선택)
- title, description, isPublic, categoryIds
- ❗ **imageUrl 수정은 없음** (누끼 결과는 불변)

**Response**: 갱신된 Asset

---

### 5. 내 에셋 삭제 — `DELETE /api/v1/assets/{id}`

**Response**: `{ success: true }`

---

### 6. 에셋 검색 — `GET /api/v1/assets/search`

**Query**: `keyword, page, size, sort`

제목 또는 제작자 닉네임 부분 일치.

---

### 7. 해시태그별 에셋 조회 — `GET /api/v1/assets/tags`

**Query**: `name, page, size, sort`

---

### 8. 에셋 누끼 제거 요청 — `POST /api/v1/assets/ai-remove`

| 항목 | 내용 |
|------|------|
| METHOD | `POST` |
| Content-Type | `multipart/form-data` |
| ROLE | Authenticated |

**Request**
| 필드 | 타입 | 제약 |
|------|------|------|
| image | File (multipart) | ≤20MB |

**Response**
```json
{
  "data": {
    "imageDataUri": "data:image/png;base64,..."
  }
}
```

**주의사항**
- AI 모델 콜드스타트 ~30초
- 클라이언트는 업로드 전 **1024px로 리사이즈 권장**
- 응답이 data URI이므로 별도 다운로드 불필요 (큰 base64 문자열)
