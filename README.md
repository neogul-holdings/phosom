# 🐾 PHOSOM (포솜)

> **"나만의 감성으로 완성하는 커스텀 사진 프레임 공유 플랫폼"**

포솜은 **사진 프레임을 쉽게 만들고, 자유롭게 공유하고, 그 프레임으로 사진을 찍을 수 있게** 돕는 서비스입니다.
스티커와 텍스트, 배경을 직접 배치해 나만의 프레임을 만들고, UUID 링크 하나로 즉시 공유하면
받는 사람은 설치 없이도 그 프레임으로 바로 촬영할 수 있습니다.

---

## ✨ 핵심 경험 (Make · Share · Capture)

| | 🎨 만들기 (Make) | 🔗 공유하기 (Share) | 📸 찍기 (Capture) |
|---|---|---|---|
| **무엇을** | 스티커·텍스트·배경을 배치해 프레임 제작 | UUID 링크/QR로 즉시 공유 | 프레임을 씌운 채로 사진 촬영 |
| **특징** | AI 누끼(배경 제거)로 손쉬운 스티커화 | 가입·설치 없이 링크만으로 진입 | 웹캠/모바일 카메라, 다중 슬롯 촬영 |
| **어디서** | 주로 앱(고해상도 에디터) | 웹·앱 공통 | 웹·앱 공통 |

---

## 🚀 서비스 전략 (Two-Track Strategy)

접근성과 고도화된 경험을 동시에 잡기 위해 두 채널로 운영합니다.

1. **Web (공유 전초기지)** — 무설치, UUID 기반 즉시 진입, 가벼운 뷰어 + 웹캠 촬영 환경
2. **App (크리에이터 작업실)** — 고해상도 처리, 기기 내장 AI(ONNX) 누끼, 쾌적한 스티커·프레임 관리

---

## 📌 주요 기능

<table>
  <tr align="center">
    <td><img src="docs/features/frame-editor.jpg" width="160" alt="Frame Editor" /></td>
    <td><img src="docs/features/smart-cutout.jpg" width="160" alt="Smart Cut-out" /></td>
    <td><img src="docs/features/uuid-sharing.jpg" width="160" alt="UUID Sharing" /></td>
    <td><img src="docs/features/frame-capture.jpg" width="160" alt="Frame Capture" /></td>
    <td><img src="docs/features/creator-studio.jpg" width="160" alt="Creator Studio" /></td>
  </tr>
  <tr align="center">
    <td>🎨 <b>Frame Editor</b></td>
    <td>🤖 <b>Smart Cut-out</b></td>
    <td>🔗 <b>UUID Sharing</b></td>
    <td>📸 <b>Frame Capture</b></td>
    <td>🧑‍🎨 <b>Creator Studio</b></td>
  </tr>
</table>

- **🎨 Frame Editor** — 캔버스 위에 스티커·텍스트·배경을 자유롭게 배치 (웹: Fabric.js / 앱: Skia)
- **🤖 Smart Cut-out (AI 누끼)** — 배경 제거로 이미지를 손쉽게 스티커화
  - 앱: 기기 내 **온디바이스 ONNX**(RMBG 1.4) · 서버: **RunPod GPU**(BRIA RMBG-2.0)
- **🔗 UUID Sharing** — 가입 없이 링크/QR 하나로 프레임 적용 및 촬영
- **📸 Frame Capture** — 프레임을 오버레이한 상태로 촬영, 다중 슬롯·연속 촬영
- **🧑‍🎨 Creator Studio** — 내가 만든 프레임/스티커 관리, 좋아요·탐색·검색

---

## 🛠️ 기술 스택 (Tech Stack)

### 🌐 Web — 무설치 공유·촬영
- **Next.js 14 (App Router)** · React 18 · TypeScript
- **Fabric.js** (프레임 에디터 캔버스) · **MediaPipe** (실시간 배경 분리)
- Zustand · TanStack Query · Tailwind CSS · shadcn/ui

### 📱 App — 크리에이터 작업실
- **React Native 0.83 + Expo SDK 55** · TypeScript (Expo Router)
- **@shopify/react-native-skia** (고해상도 합성) · expo-camera · expo-sqlite (오프라인 우선)
- **온디바이스 AI 누끼** — 커스텀 네이티브 모듈(`expo-bg-remover`, ONNX Runtime)

### ⚙️ Backend — 핵심 API
- **Java 21 · Spring Boot 3.5** · Spring Data JPA · Spring Security
- **PostgreSQL 16** (프레임 recipe는 JSONB) · **Redis 7** (토큰 블랙리스트) · **Flyway** 마이그레이션
- **JWT** 인증 + **Kakao / Google OAuth**

### 🤖 AI — 배경 제거 워커
- **Python · RunPod Serverless** · **BRIA RMBG-2.0** (BiRefNet, CUDA + FP16)

### ☁️ Infra & DevOps
- **AWS S3 + CloudFront** (이미지 저장·배포) · **Docker / Docker Compose**
- **Nginx** (TLS, Blue-Green 라우팅) · **Jenkins** CI/CD (무중단 배포)

---

## 🏛️ 아키텍처

![PHOSOM 아키텍처 다이어그램](docs/architecture/architecture.png)

---

## 📂 저장소 구조 (Monorepo)

```
S14P31F201/
├── app/            # 📱 네이티브 앱 (React Native + Expo) — 크리에이터 작업실
├── web/            # 🌐 웹 (Next.js) — 무설치 공유·촬영
├── backend/        # ⚙️ API 서버 (Spring Boot, Java 21)
├── ai/             # 🤖 배경 제거 AI 워커 (RunPod Serverless · RMBG-2.0)
├── notify-server/  # 🔔 GitLab → Mattermost 알림 릴레이 (Node.js)
├── infra/          # 🐳 Docker Compose · Nginx · Jenkins
├── scripts/        # 🚀 배포 · 인증서(certbot) 스크립트
├── docs/           # 📚 ERD · 컨벤션 문서
└── exec/           # 📦 포팅 매뉴얼 (빌드/배포 · 외부서비스 · DB덤프 · 시연)
```

---

## ⚡ 빠른 시작 (로컬)

```bash
# 1) 백엔드 + DB + Redis (루트에 .env 작성 후)
docker compose -f infra/docker-compose.yml --env-file .env up -d --build
curl http://localhost:8080/actuator/health      # {"status":"UP"}

# 2) 웹
set -a; . ./.env; set +a
docker build -t phosom-web:local ./web \
  --build-arg NEXT_PUBLIC_API_BASE_URL="$NEXT_PUBLIC_API_BASE_URL" \
  --build-arg NEXT_PUBLIC_KAKAO_CLIENT_ID="$NEXT_PUBLIC_KAKAO_CLIENT_ID" \
  --build-arg NEXT_PUBLIC_KAKAO_REDIRECT_URI="$NEXT_PUBLIC_KAKAO_REDIRECT_URI"
docker run -d --name phosom-web -p 3000:3000 phosom-web:local
```

> 앱(Android) 빌드, 환경변수 상세, 배포 절차는 [`exec/` 포팅 매뉴얼](exec/README.md)을 참고하세요.

---

## 📊 관련 문서

- [🏗️ 데이터베이스 설계도 (ERD)](docs/erd/ERD.md)
- [📜 개발 및 커밋 컨벤션](docs/conventions/CONVENTION.md)
- [📦 포팅 매뉴얼 (빌드·배포·외부서비스·DB·시연)](exec/README.md)
- 🎨 API 명세서 (Swagger): 백엔드 기동 후 `/swagger-ui.html`

---

## 👥 팀원 소개

<table>
  <tr align="center">
    <td><a href="https://github.com/seonzero"><img src="https://github.com/seonzero.png" width="110" alt="이선영" /></a></td>
    <td><a href="https://github.com/kimjy02"><img src="https://github.com/kimjy02.png" width="110" alt="김주연" /></a></td>
    <td><a href="https://github.com/junni413"><img src="https://github.com/junni413.png" width="110" alt="김준이" /></a></td>
    <td><a href="https://github.com/nayukyung123"><img src="https://github.com/nayukyung123.png" width="110" alt="나유경" /></a></td>
  </tr>
  <tr align="center">
    <td>👑 팀장<br/>Web · Backend</td>
    <td>팀원<br/>Web · Backend</td>
    <td>팀원<br/>Web · Backend</td>
    <td>팀원<br/>Web · Backend</td>
  </tr>
  <tr align="center">
    <td><a href="https://github.com/seonzero"><b>이선영</b></a></td>
    <td><a href="https://github.com/kimjy02"><b>김주연</b></a></td>
    <td><a href="https://github.com/junni413"><b>김준이</b></a></td>
    <td><a href="https://github.com/nayukyung123"><b>나유경</b></a></td>
  </tr>
  <tr align="center">
    <td><a href="https://github.com/psy06004"><img src="https://github.com/psy06004.png" width="110" alt="박서영" /></a></td>
    <td><a href="https://github.com/belavenir21"><img src="https://github.com/belavenir21.png" width="110" alt="손서영" /></a></td>
    <td><a href="https://github.com/ouor"><img src="https://github.com/ouor.png" width="110" alt="허원영" /></a></td>
    <td></td>
  </tr>
  <tr align="center">
    <td>팀원<br/>Web · Backend</td>
    <td>팀원<br/>Web · Backend</td>
    <td>팀원<br/>Android App · AI Server</td>
    <td></td>
  </tr>
  <tr align="center">
    <td><a href="https://github.com/psy06004"><b>박서영</b></a></td>
    <td><a href="https://github.com/belavenir21"><b>손서영</b></a></td>
    <td><a href="https://github.com/ouor"><b>허원영</b></a></td>
    <td></td>
  </tr>
</table>
