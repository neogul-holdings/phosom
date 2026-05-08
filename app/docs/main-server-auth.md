# 메인 서버 API — AUTH 도메인

> 출처: `C:\Users\SSAFY\Documents\SSAFY\API 명세서`
> base path: `/api/v1`
> 응답 래퍼: `{ success, message, data }`

## 인증 메커니즘

- **JWT Access Token** — 응답 body의 `data.accessToken`, 이후 요청에서 `Authorization: Bearer <token>` 헤더로 전달
- **Refresh Token** — `Set-Cookie: refreshToken=...; Path=/api/v1/auth; HttpOnly; SameSite=Lax` (HttpOnly 쿠키)
- **Refresh Token Rotation** — 재발급 시 access + refresh 모두 새로 교체
- **소셜 OAuth**: KAKAO, GOOGLE 지원

## 엔드포인트

### 1. 소셜 로그인 및 회원가입

| 항목 | 내용 |
|------|------|
| METHOD | `POST` |
| URL | `/api/v1/auth/login` |
| ROLE | Anyone |
| MVP | true / BE/FE 완료 |

**Request Body**
| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| provider | String | 필수 | `KAKAO`, `GOOGLE` (대소문자 무관) |
| code | String | 조건부 | OAuth Authorization Code |
| accessToken | String | 조건부 | OAuth Access Token |

`code`와 `accessToken`은 **정확히 하나만** 포함. 둘 다 있거나 둘 다 없으면 400.

**Response**
```json
{
  "success": true,
  "message": "OK",
  "data": {
    "accessToken": "eyJ...",
    "isNewUser": false,
    "user": {
      "id": 1,
      "email": "user@example.com",
      "nickname": "포솜유저",
      "imageUrl": "https://..."
    }
  }
}
```
+ `Set-Cookie: refreshToken=...`

**Error**
- `400 C001` — 자격증명 조건 위반
- `400 O001` — 지원하지 않는 provider
- `401 O002` — 소셜 인증 실패
- `502 O004` — 소셜 서버 장애

---

### 2. Access Token 재발급

| 항목 | 내용 |
|------|------|
| METHOD | `POST` |
| URL | `/api/v1/auth/reissue` |
| ROLE | Authenticated (HttpOnly 쿠키) |

**Request**
- HttpOnly 쿠키 `refreshToken`만 필요 (요청 body 없음)

**Response**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJ..."
  }
}
```
+ `Set-Cookie: refreshToken=<new>` (Rotation)

---

### 3. 로그아웃

| 항목 | 내용 |
|------|------|
| METHOD | `POST` |
| URL | `/api/v1/auth/logout` |
| ROLE | Authenticated |

**동작**
- refreshToken 쿠키를 `Max-Age=0`으로 삭제
- 토큰 존재 여부와 무관하게 **항상 200** 반환 (idempotent)
