# 메인 서버 API — USER 도메인

> 출처: `C:\Users\SSAFY\Documents\SSAFY\API 명세서`
> base path: `/api/v1`

본인 프로필 + 본인 소유 리소스 조회. 모두 **인증 필수**.

## 엔드포인트 요약

| # | METHOD | URL | 설명 |
|---|--------|-----|------|
| 1 | GET    | `/api/v1/users/me`               | 본인 프로필 조회 |
| 2 | PATCH  | `/api/v1/users/me`               | 프로필 수정 |
| 3 | DELETE | `/api/v1/users/me`               | 회원 탈퇴 |
| 4 | GET    | `/api/v1/users/check-nickname`   | 닉네임 중복/유효성 검사 |
| 5 | GET    | `/api/v1/users/me/frames`        | 내 프레임 조회 |
| 6 | GET    | `/api/v1/users/me/assets`        | 내 에셋 조회 |
| 7 | GET    | `/api/v1/users/me/photos`        | 내 사진 조회 |
| 8 | GET    | `/api/v1/users/me/likes/frames`  | 내가 찜한 프레임 |
| 9 | GET    | `/api/v1/users/me/likes/assets`  | 내가 찜한 에셋 |

---

### 1. 프로필 조회 — `GET /api/v1/users/me`

**Response**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "email": "user@example.com",
    "nickname": "포솜유저",
    "imageUrl": "https://..."
  }
}
```

---

### 2. 프로필 수정 — `PATCH /api/v1/users/me`

**Request Body**
| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| nickname | String | 선택 | 2~12자, 금지어/30일 예약 검사 |
| imageUrl | String | 선택 | CDN URL |

**Response**: 갱신된 프로필 (조회와 동일 스키마)

---

### 3. 회원 탈퇴 — `DELETE /api/v1/users/me`

- 응답: `{ success: true, data: null }`
- refreshToken 쿠키도 함께 만료 처리

---

### 4. 닉네임 중복 및 유효성 검사 — `GET /api/v1/users/check-nickname`

**Query**
| 파라미터 | 타입 | 설명 |
|---------|------|------|
| nickname | String | 검사할 닉네임 |

**Response (항상 200)**
```json
{
  "success": true,
  "data": {
    "available": false,
    "reason": "DUPLICATED" // FORMAT | FORBIDDEN | RESERVED | DUPLICATED 등
  }
}
```

**닉네임 정책**
- 길이 2~12자
- 금지어 차단
- 탈퇴 후 30일간 닉네임 예약 (재사용 불가)

---

### 5. 내 프레임 조회 — `GET /api/v1/users/me/frames`

**Query**: `page, size, sort` (페이지네이션)
**Response**: `Page<FrameResponse>` (FRAME 도메인 참조)

---

### 6. 내 에셋 조회 — `GET /api/v1/users/me/assets`

**Query**: `page, size, sort`
**Response**: `Page<AssetResponse>` — 본인 소유 에셋은 `PUBLIC`/`PRIVATE` 모두 포함

---

### 7. 내 사진 조회 — `GET /api/v1/users/me/photos`

**Query**: `page, size, sort`

**Response**
```json
{
  "data": {
    "content": [
      {
        "id": 1,
        "imageUrl": "...",
        "frameId": 42,
        "frameTitle": "폴라로이드",
        "createdAt": "..."
      }
    ]
  }
}
```

촬영본은 사용한 **frameId / frameTitle을 함께 반환** — 어떤 프레임으로 찍었는지 추적 가능.

---

### 8. 내가 찜한 프레임 — `GET /api/v1/users/me/likes/frames`

**Response**: `Page<FrameResponse>`

---

### 9. 내가 찜한 에셋 — `GET /api/v1/users/me/likes/assets`

**Response**: `Page<AssetResponse>`
