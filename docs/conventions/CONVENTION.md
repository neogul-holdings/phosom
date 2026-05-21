# 📋 PHOSOM 개발 컨벤션

포솜 프로젝트의 일관된 협업을 위한 Git 및 브랜치 전략 가이드입니다.

---

## 1. Type (작업 타입)

| 타입 | 사용 시점 |
| :--- | :--- |
| **feat** | 새로운 기능 추가 등 서비스 결과에 영향을 주는 작업 |
| **fix** | 버그 수정, 분석 코드 오류 복구 등 |
| **set** | 개발/실행 환경 초기 구성 및 구조적 세팅 (GitHook 등) |
| **docs** | README, Wiki, API 명세서 등 문서 수정 |
| **style** | 코드 포맷팅, 주석 수정 (로직 변경 없음) |
| **refactor** | 기능 변경 없는 코드 구조 개선 (변수명 변경, 함수 분리 등) |
| **test** | 테스트 코드 추가 및 검증 코드 수정 |
| **chore** | 빌드 설정, 패키지 관리 등 기타 유지보수 |
| **design** | UI/UX 디자인 변경 작업 |

---

## 2. Branch Strategy (브랜치 구조)

### 🚩 상위 브랜치 (Master)
- **master**: 최종 산출물 및 배포용 (가장 안정적인 상태)
- **develop**: 팀 전체 개발 결과가 통합되는 기본 브랜치

### 🛠️ 파트별 작업 브랜치 (Part)
작업 독립성을 위해 `develop` 하위에서 아래와 같이 구분합니다.
- **FE**: `feat/fe/...`
- **BE**: `feat/be/...`
- **INFRA**: `feat/infra/...`
- **CORE**: `set/core/...` (시스템 공통 설정)
- **Multi-Part**: `feat/fe-be/...` (협업 필요 시 언더바`_`로 연결)

---

## 3. Naming Rule (명명 규칙)

### 🏷️ 브랜치 이름 형식
> **`타입/파트/이슈번호_작업설명`**
- 설명 부분은 **kebab-case**를 권장합니다. (소문자, 단어 사이 `-` 사용)

**예시:**
- `feat/fe/S14P21B207-12_user-login-ui`
- `feat/be/S14P21B207-15_oauth-api-integration`
- `set/core/S14P21B207-1_init-environment`

---

## 4. Commit Message Format (메시지 형식)

### ✉️ 기본 형식
> **`[이슈번호] 타입: 작업 내용`**

**예시:**
- `[S14P21B207-51] feat: 카카오 소셜 로그인 연동`
- `[S14P21B207-69] set: 데이터 폴더 구조 세팅`
- `[S14P21B207-102] design: 메인 페이지 프레임 리스트 UI 수정`

---

> 💡 **Tip:** 설정한 GitHook이 브랜치명에서 이슈번호(`S14...`)를 자동으로 추출해 주니, 커밋 시에는 `타입: 내용`만 신경 써서 작성해도 자동으로 이슈번호가 붙습니다!

터미널에 아래 명령어 실행 시 브랜치명에서 이슈 번호 자동 추출
- `chmod +x .githooks/prepare-commit-msg`
- `git config core.hooksPath .githooks`