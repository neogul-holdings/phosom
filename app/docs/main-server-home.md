# 메인 서버 API — HOME 도메인

> 출처: `C:\Users\SSAFY\Documents\SSAFY\API 명세서`
> base path: `/api/v1`

홈 화면 큐레이션 콘텐츠. 현재는 상단 배너만 정의됨.

## 엔드포인트

### 상단 배너 조회 — `GET /api/v1/banners`

| 항목 | 내용 |
|------|------|
| METHOD | `GET` |
| URL | `/api/v1/banners` |
| ROLE | Anyone |

**Response**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "imageUrl": "https://cdn.../banner1.png",
      "linkUrl": "https://...",
      "priority": 100
    },
    {
      "id": 2,
      "imageUrl": "https://cdn.../banner2.png",
      "linkUrl": "phosom://frames/42",
      "priority": 90
    }
  ]
}
```

| 필드 | 타입 | 설명 |
|------|------|------|
| id | Long | 배너 PK |
| imageUrl | String | 배너 이미지 CDN URL |
| linkUrl | String | 클릭 시 이동 (외부 URL 또는 deep link) |
| priority | Number | 표시 우선순위 (내림차순 정렬) |

---

## 도메인 모델

| 필드 | 비고 |
|------|------|
| id | PK |
| imageUrl | CDN URL |
| linkUrl | 외부 URL 또는 앱 내 deep link |
| priority | 큰 값이 위로 |
| (active 플래그 등은 명세 불명, 운영 측에서 관리하는 것으로 보임) |

---

## 비고

- 현재 클라이언트(`app`)는 `featured` 엔드포인트(좋아요 1위)를 자체 서버에서 받고 있음. 메인 서버 통합 시 **배너로 대체 또는 병행**될 가능성.
- linkUrl이 deep link를 허용하므로 `phosom://frames/{id}` 같은 형식으로 특정 프레임 상세 화면 진입을 트리거할 수 있다.
