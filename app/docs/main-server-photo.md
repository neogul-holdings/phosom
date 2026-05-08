# 메인 서버 API — PHOTO 도메인

> 출처: `C:\Users\SSAFY\Documents\SSAFY\API 명세서`
> base path: `/api/v1`

촬영 완료 사진(프레임으로 합성된 결과물)의 서버 저장/삭제. 모두 **인증 필수**.

## 도메인 모델

| 필드 | 타입 | 비고 |
|------|------|------|
| id | Long | PK |
| userId | Long | 소유자 |
| frameId | Long | 사용한 프레임 (FK) |
| imageUrl | String | S3 PUT 후 받은 CDN URL |
| createdAt | DateTime | |

촬영본은 **어떤 프레임으로 찍었는지(frameId) 추적**된다.

## 엔드포인트 요약

| # | METHOD | URL | 설명 |
|---|--------|-----|------|
| 1 | POST   | `/api/v1/photos`      | 촬영 완료 사진 저장 |
| 2 | DELETE | `/api/v1/photos/{id}` | 촬영 완료 사진 삭제 |

---

### 1. 촬영 완료 사진 저장 — `POST /api/v1/photos`

**Request Body**
| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| frameId | Long | 필수 | 사용한 프레임 ID |
| imageUrl | String | 필수 | S3 업로드 후 받은 CDN URL |

**Response**
```json
{
  "data": {
    "id": 1,
    "frameId": 42,
    "imageUrl": "...",
    "createdAt": "..."
  }
}
```

**업로드 흐름**
```
1. GET /api/v1/files/presigned-url?prefix=PHOTOS
   → presignedUrl, fileUrl
2. FE가 S3에 직접 PUT
3. POST /api/v1/photos { frameId, imageUrl: fileUrl }
```

---

### 2. 촬영 완료 사진 삭제 — `DELETE /api/v1/photos/{id}`

**ROLE**: 소유자만 가능
**Response**: `{ data: null }`

---

## 사진 갤러리 조회

본인 사진 목록은 USER 도메인:
- `GET /api/v1/users/me/photos` — `frameId, frameTitle`까지 함께 반환
