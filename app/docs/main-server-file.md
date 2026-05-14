# 메인 서버 API — FILE 도메인

> 출처: `C:\Users\SSAFY\Documents\SSAFY\API 명세서`
> base path: `/api/v1`

S3 직접 업로드용 Presigned URL 발급. 모든 이미지/파일 업로드의 진입점.

## 엔드포인트

### S3 업로드용 URL 발급 — `GET /api/v1/files/presigned-url`

| 항목 | 내용 |
|------|------|
| METHOD | `GET` |
| URL | `/api/v1/files/presigned-url` |
| ROLE | Authenticated |

**Query**
| 파라미터 | 타입 | 필수 | 설명 |
|---------|------|------|------|
| prefix | Enum | 필수 | `FRAMES` / `STICKERS` / `PHOTOS` / `PROFILES` |

**Response**
```json
{
  "data": {
    "presignedUrl": "https://s3.../xxx?X-Amz-Signature=...",
    "fileUrl": "https://cdn.phosom.example/xxx"
  }
}
```

| 필드 | 설명 |
|------|------|
| presignedUrl | S3에 직접 PUT할 임시 URL (5분 유효) |
| fileUrl | 업로드 완료 후 다른 API에 전달할 CDN URL |

---

## 사용 흐름 (4가지 prefix별 후속 API)

```
1. GET /api/v1/files/presigned-url?prefix=<X>
   → presignedUrl, fileUrl 획득
2. FE가 presignedUrl로 직접 PUT (Body: 파일 바이트)
3. fileUrl을 도메인 API에 전달
```

| prefix | 용도 | 후속 API |
|--------|------|----------|
| FRAMES | 프레임 썸네일 | `POST /api/v1/frames` { imageUrl } |
| STICKERS | 에셋(스티커) 이미지 | `POST /api/v1/assets` { imageUrl } |
| PHOTOS | 촬영본 | `POST /api/v1/photos` { imageUrl } |
| PROFILES | 프로필 사진 | `PATCH /api/v1/users/me` { imageUrl } |

---

## 설계 결정

- **S3 + CloudFront 분리** — `presignedUrl`은 S3 origin(쓰기용), `fileUrl`은 CDN origin(읽기용)
- **5분 TTL** — 짧게 잡아 URL 유출 시 노출 시간 최소화
- **prefix 기반 디렉토리 분리** — S3 객체 키 prefix로 카테고리별 lifecycle 정책 적용 용이
- **서버 트래픽 절감** — 파일 바이트가 백엔드를 통과하지 않음
