# 메인 서버 API — FRAME 도메인

> 출처: `C:\Users\SSAFY\Documents\SSAFY\API 명세서`
> base path: `/api/v1`

프레임 CRUD + 검색 + 태그 + 공유 링크.

## 도메인 모델

| 필드 | 타입 | 비고 |
|------|------|------|
| id | Long | PK |
| creatorId | Long | 제작자 |
| title | String | |
| description | String | |
| imageUrl | String | 썸네일 CDN URL |
| **recipeJson** | String/JSON | 캔버스 레이아웃 데이터 |
| **isPublic** | Enum | `PUBLIC` / `LINK_ONLY` / `PRIVATE` 3단계 |
| **shareId** | UUID | 공유 링크용 식별자 (자동 발급) |
| price | Number | 포인트 (마켓 거래용) |
| categoryIds | List<Long> | 카테고리 FK |

## 엔드포인트 요약

| # | METHOD | URL | ROLE | 설명 |
|---|--------|-----|------|------|
| 1 | GET    | `/api/v1/frames`              | Anyone | 프레임 목록 조회 |
| 2 | POST   | `/api/v1/frames`              | Authenticated | 신규 등록 |
| 3 | GET    | `/api/v1/frames/{id}`         | Anyone(공개) | 상세 조회 |
| 4 | PATCH  | `/api/v1/frames/{id}`         | 제작자 | 정보 수정 |
| 5 | DELETE | `/api/v1/frames/{id}`         | 제작자 | 삭제 |
| 6 | GET    | `/api/v1/frames/search`       | Anyone | 키워드 검색 |
| 7 | GET    | `/api/v1/frames/tags`         | Anyone | 해시태그별 조회 |
| 8 | GET    | `/api/v1/frames/shared/{uuid}`| Anyone | 공유 링크 조회 |

---

### 1. 프레임 목록 조회 — `GET /api/v1/frames`

**Query**: `page, size, sort`

**Response**
```json
{
  "data": {
    "content": [
      {
        "id": 1,
        "creatorId": 10,
        "creatorNickname": "...",
        "title": "...",
        "imageUrl": "...",
        "price": 0
      }
    ]
  }
}
```

---

### 2. 프레임 신규 등록 — `POST /api/v1/frames`

**Request Body**
| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| title | String | 필수 | |
| imageUrl | String | 필수 | S3 PUT 후 받은 CDN URL |
| recipeJson | String | 필수 | 캔버스 레이아웃 |
| isPublic | Enum | 필수 | `PUBLIC` / `LINK_ONLY` / `PRIVATE` |
| price | Number | 선택 | |
| categoryIds | List<Long> | 선택 | |

**Response**
```json
{
  "data": {
    "id": 1,
    "shareId": "uuid-...",
    "title": "...",
    "isPublic": "PUBLIC",
    "createdAt": "..."
  }
}
```

`shareId`는 서버가 자동 발급.

---

### 3. 특정 프레임 상세 조회 — `GET /api/v1/frames/{id}`

**Response**: 전체 메타 + creator 정보
```json
{
  "data": {
    "id": 1,
    "title": "...",
    "description": "...",
    "imageUrl": "...",
    "recipeJson": "...",
    "isPublic": "PUBLIC",
    "shareId": "...",
    "price": 0,
    "creator": {
      "id": 10,
      "nickname": "...",
      "profileImageUrl": "..."
    },
    "categories": [...],
    "createdAt": "..."
  }
}
```

**공개범위 분기**
- `PUBLIC` — 누구나 조회
- `LINK_ONLY` — 직접 ID로 조회 가능 (목록엔 안 뜸)
- `PRIVATE` — 본인만 조회 가능 (그 외 404)

---

### 4. 프레임 정보 수정 — `PATCH /api/v1/frames/{id}`

**Request Body** (모두 선택)
- title, description, imageUrl, recipeJson, isPublic, categoryIds

**Response**: `{ data: null }`

---

### 5. 프레임 삭제 — `DELETE /api/v1/frames/{id}`

**Response**: `{ data: null }`

---

### 6. 프레임 검색 — `GET /api/v1/frames/search`

**Query**: `keyword, page, size, sort`

제목 또는 제작자 닉네임 부분 일치 검색.

---

### 7. 해시태그별 프레임 조회 — `GET /api/v1/frames/tags`

**Query**: `name` (태그명), `page, size, sort`

**Response**: `Page<FrameResponse>`

---

### 8. 공유 링크용 프레임 조회 — `GET /api/v1/frames/shared/{uuid}`

**Path**: `shareId` UUID

**동작**
- `PUBLIC`, `LINK_ONLY` 모두 노출
- `PRIVATE`은 404
- 인증 불필요 (Anyone)

**Response**
```json
{
  "data": {
    "id": 1,
    "shareId": "uuid-...",
    "creatorId": 10,
    "creatorNickname": "...",
    "title": "...",
    "recipeJson": "...",
    "isPublic": "LINK_ONLY"
  }
}
```
