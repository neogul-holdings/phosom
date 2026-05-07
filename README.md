# 🐾 PHOSOM (포솜)

> **"나만의 감성으로 완성하는 커스텀 사진 프레임 공유 플랫폼"**

포솜은 사용자가 직접 스티커와 배경을 배치해 독창적인 프레임을 만들고, 이를 UUID 링크로 즉시 공유하여 소중한 순간을 기록할 수 있게 돕는 서비스입니다.

---

## 🚀 서비스 전략 (Two-Track Strategy)

포솜은 사용자의 접근성과 고도화된 경험을 동시에 잡기 위해 두 가지 채널로 운영됩니다.

1.  **Web App (공유 전초기지)**
    - **핵심:** 무설치, UUID 기반 즉시 진입, 폭발적인 바이럴.
    - **기술:** React/Next.js 기반의 가벼운 웹 뷰어 및 촬영 환경 제공.
2.  **Native App (크리에이터 메인 작업실)**
    - **핵심:** 고해상도 처리, 기기 내장 AI(ONNX) 기반 누끼 따기, 쾌적한 스티커 관리.
    - **기술:** Kotlin/Jetpack Compose 기반의 강력한 커스텀 에디터.

---

## 🛠️ 기술 스택 (Tech Stack)
기획/설계 단계에서 합의된 기술 스택이므로 변동될 수 있습니다.

### Frontend & App
- **Web:** Next.js, React, Canvas API (Fabric.js/Konva)
- **Native:** Kotlin, Jetpack Compose, ONNX Runtime (On-device AI)

### Backend
- **Core:** Java 21, Spring Boot 3.x, Spring Data JPA
- **Database:** PostgreSQL (JSONB 활용), Redis
- **Infra:** AWS S3, Runpod (AI Background Removal Server)

---

## 📊 관련 문서 (Documents)

개발 및 협업을 위한 상세 문서는 아래 링크를 참조하세요.

- [🏗️ 데이터베이스 설계도 (ERD)](docs/erd/ERD.md)
- [📜 개발 및 커밋 컨벤션](docs/conventions/CONVENTION.md)
- [🎨 API 명세서 (Swagger)](링크_예정)

---

## 📌 주요 기능 (Planned)
아래 기능은 버전에 따라 추가/삭제될 수 있습니다.
- **Frame Customizer:** Canvas API를 활용한 자유도 높은 스티커/텍스트 배치.
- **Smart Cut-out:** ONNX 모델을 활용한 모바일 디바이스 내 실시간 누끼 기능.
- **UUID Sharing:** 별도의 가입 없이도 링크 하나로 프레임 적용 및 촬영 가능.
- **Creator Studio:** 나만의 스티커를 관리하고 공유하는 크리에이터 특화 공간.