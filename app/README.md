# Phosom

카메라 + 프레임 편집 모바일 앱. 프리셋 프레임을 고르고, 프레임 안의 슬롯에 사진을 촬영/편집하고, 내가 만든 프레임을 저장해 공유할 수 있습니다.

- **플랫폼**: Android / iOS / Web (Expo + Expo Router)
- **언어**: TypeScript
- **상태**: 개발 중 (MockAPI로 백엔드 시뮬레이션)

---

## 개요

Phosom은 한 장의 사진에 고정된 프레임이 아니라, "캔버스 위에 여러 카메라 슬롯 + 이미지 + 텍스트"로 이루어진 **편집 가능한 프리셋**을 다룹니다. 각 프레임은 `.frame.preset`이라는 zip 포맷(내부에 `frame.json`, `thumbnail.png`, `assets/*`)으로 저장됩니다.

앱 안에서는 다음 흐름이 가능합니다.

1. **탐색** — 번들된 콘텐츠 프리셋을 둘러보기
2. **상세** — 썸네일과 메타데이터 확인
3. **촬영** — 프리셋의 `takeCamera` 슬롯에 순서대로 사진을 담기
4. **편집** — 이미지/텍스트/카메라 슬롯을 자유롭게 배치, 크기·회전 조절
5. **등록/저장** — `.frame.preset`으로 묶어 로컬에 저장

## 주요 기능

### 홈 / 탐색
- `assets/presets/` 에 번들된 실제 콘텐츠 프리셋 5종을 `MockAPI`로 노출
- 각 프리셋의 썸네일(`assets/presets/thumbnails/<id>.png`)은 zip에서 미리 추출되어 즉시 표시
- 카드 탭 → 프레임 상세(`/frame-detail?presetId=<id>`)로 이동

### 프레임 상세 (`frame-detail.tsx`)
- `presetId` (번들) 또는 `presetPath` (사용자 저장 파일) 두 경로로 로드
- 썸네일, 이름, 설명, 마지막 수정일 표시
- `촬영하기` / `수정하기` 버튼으로 카메라 / 편집기 진입

### 카메라 세션 (`camera-session.tsx`, `CameraFrameView`)
- 프리셋의 `takeCamera` 슬롯을 순서대로 활성화
- 현재 슬롯에는 라이브 카메라 프리뷰, 이미 촬영된 슬롯에는 결과 이미지
- 셔터 누르면 자동으로 다음 슬롯으로 이동
- 모든 슬롯 촬영 후 프레임을 한 장의 이미지로 `view-shot` 캡처

### 편집기 (`editor.tsx`, `EditorCanvas`)
- 캔버스-네이티브 좌표계에서 위치/크기/회전 편집
- 요소: `drawImage` / `drawText` / `takeCamera`
- 멀티 터치 핀치 줌 + 두 손가락 팬 (`CanvasViewport`)
- 선택 팝오버: 순서 변경, 크롭, 삭제
- 회전 핸들 / 4 방향 리사이즈 핸들
- 실행 취소/다시 실행 (`usePresetHistory`)

### 프리셋 패키징 (`src/lib/preset.ts`)
- `packPreset`: 현재 preset과 애셋을 zip으로 묶어 `.frame.preset` 생성
- `loadPreset`: zip 해제 + 캐시 디렉토리로 애셋 풀어놓고 소스 경로 재작성
- 스키마는 `src/lib/operations.ts`에 정의된 `Operation`/`Preset` 타입과 1:1

### 번들 프리셋 (`src/lib/bundledPresets.ts`)
- **Starter** (`type/layout` 기반) — `create-layout` 화면에서 빈 캔버스를 초기화할 때 쓰는 숨겨진 스캐폴딩
- **Content** (flat id) — `mockApi`가 노출하는 사용자 대상 프리셋
- 두 종류 모두 `Asset.downloadAsync` 후 `loadPreset` 파이프라인을 그대로 탑니다

### 웹 에디터 (`tools/web-editor/`)
- Vite + React 19 기반 독립 웹 에디터 (Phosom 앱과 별도 프로세스)
- 브라우저에서 캔버스/인스펙터로 프리셋을 디자인하고 `.frame.preset`을 export/import
- 드래그 이동 / 휠 줌 (커서 중심) / 배경 드래그 팬 / 회전 핸들 / 요소 복제
- 새 프리셋 생성 시 해상도 선택, 저장 시 썸네일 지정 가능

## 프로젝트 구조

```
phosom-react-v2/
├── app.json                  # Expo 설정 (권한, 플러그인, 패키지명)
├── metro.config.js           # .preset 확장자를 애셋으로 등록
├── assets/
│   ├── images/               # 아이콘/스플래시
│   └── presets/
│       ├── *.frame.preset    # 번들 프리셋 (콘텐츠 5종 + starter 5종)
│       └── thumbnails/*.png  # UI 표시용 썸네일
├── src/
│   ├── api/mockApi.ts        # UI가 접근하는 모든 데이터 (시뮬레이션된 REST)
│   ├── app/                  # expo-router 라우트
│   │   ├── (tabs)/           # 홈·탐색·만들기·촬영·내정보
│   │   ├── frame-detail.tsx
│   │   ├── editor.tsx
│   │   ├── camera-session.tsx
│   │   └── ...
│   ├── components/
│   │   ├── camera/CameraFrameView.tsx
│   │   └── editor/           # EditorCanvas, EditableElement, OpRenderer, 등
│   ├── constants/theme.ts    # 팔레트 / 간격 / 라디우스
│   └── lib/
│       ├── operations.ts     # Operation / Preset 스키마 (앱/웹 에디터 공유 원본)
│       ├── preset.ts         # zip pack/load
│       ├── bundledPresets.ts # 번들 프리셋 해결
│       └── usePresetHistory.ts
└── tools/web-editor/         # Vite 기반 웹 에디터 (독립 프로젝트)
```

## 사전 준비

- **Node.js 24.11.1** 권장 (`.nvmrc` / `.tool-versions` 참조). 최소 Node 20.19.4 / 22.13.0 / 24.3.0 이상이면 동작.
- **npm 11.x** (리포는 npm lockfile 사용)
- Android 빌드용
  - Android Studio 또는 Android SDK
  - Build-tools **35.0.0**, compileSdk **35**, minSdk **24** (Expo autolinking 기본값)
  - NDK **27.1.12297006**, CMake 3.22.1
  - `ANDROID_HOME` 환경변수, 또는 `android/local.properties`의 `sdk.dir`
  - **JDK 17** (BellSoft Liberica 권장, Temurin/Microsoft OpenJDK도 OK) — Gradle은 JDK 17을 자동 탐지하므로 시스템에 Java 21이 있어도 무방
- iOS 빌드용 (선택)
  - macOS + Xcode
- 실기기 디버깅 시 `adb devices`로 연결 확인

### 검증된 빌드 환경 (2026-04-22, Android release APK 빌드 성공)

아래 조합으로 Windows 11에서 `./gradlew assembleRelease`가 14분 17초에 성공했습니다. 동일 환경 재현 시 참고하세요.

| 항목 | 버전 / 값 | 출처 |
|------|----------|------|
| OS | Windows 11 Pro (10.0.26200) | `winver` |
| Node.js | **24.11.1** | `node --version` |
| npm | 11.6.2 | `npm --version` |
| Expo CLI | **55.0.24** (SDK 55.0.15) | `npx expo --version` / `package.json` |
| Gradle | **9.0.0** (wrapper) | `android/gradle/wrapper/gradle-wrapper.properties` |
| JDK (Gradle 런타임) | **BellSoft Liberica JDK 17.0.17** (`17.0.17+11-LTS`) | `./gradlew --version` |
| JDK (시스템 PATH) | 21.0.10 (있어도 무관, Gradle은 17을 자동 선택) | `java -version` |
| Android Gradle Plugin | RN 0.83.4 기본값 (prebuild 시 재생성) | `android/build.gradle` (gitignored) |
| Kotlin | **2.0.21** (Expo autolinking 기본값) | `expo-modules-autolinking/.../ExpoRootProjectPlugin.kt` |
| Android compileSdk / targetSdk | **35** (Expo autolinking 기본값) | 동상 |
| Android minSdk | **24** | 동상 |
| Android Build-Tools | **35.0.0** (autolinking 기본값, 로컬 37.0.0/36.x도 설치) | 동상 |
| Android NDK | **27.1.12297006** (Expo autolinking 기본값) | 동상 |
| CMake | 3.22.1 | `$ANDROID_HOME/cmake/` |
| Android SDK 경로 | `%LOCALAPPDATA%\Android\Sdk` | `$ANDROID_HOME` |

**주의사항:**
- Gradle wrapper는 로컬에 JDK 17이 있어야 실행됩니다. Java 21만 있으면 실패할 수 있으므로 **JDK 17을 별도로 설치**하세요 (BellSoft Liberica, Temurin, Microsoft Build of OpenJDK 중 아무거나).
- `ANDROID_HOME` 환경변수가 비어 있으면 빌드 실패합니다. PowerShell/Git Bash 세션마다 export 하거나, 시스템 환경변수로 영구 등록하세요.
  ```bash
  # Git Bash (세션 한정)
  export ANDROID_HOME="/c/Users/<you>/AppData/Local/Android/Sdk"
  export ANDROID_SDK_ROOT="$ANDROID_HOME"
  ```
- 첫 빌드는 Gradle/Maven 의존성 다운로드 때문에 14~15분, 두 번째부터는 캐시 히트로 수십 초~1분대입니다.
- 결과물: `android/app/build/outputs/apk/release/app-release.apk` (약 **117 MB**, 모든 ABI 포함). 실기기 설치만 필요하다면 arm64 단일 빌드로 ~35MB까지 축소 가능.
- 현재 release 빌드는 **debug keystore로 서명**되어 있어 사이드로드 설치는 되지만 Play Store 업로드는 불가합니다.

### CI 빌드 (GitHub Actions)

리포지토리에 `.github/workflows/android-release.yml`이 포함돼 있어 다음 경우에 자동으로 APK를 빌드합니다.
- `v*` 패턴의 git tag push (예: `v1.0.0`)
- Actions 탭에서 수동 "Run workflow"

CI는 Ubuntu 러너에서 동일한 JDK 17 + Android SDK 조합을 사용하며, 빌드된 APK는 워크플로우 Artifacts로 업로드됩니다. 릴리즈 keystore를 Secrets(`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`)로 등록하면 자동으로 프로덕션 서명이 적용됩니다.

## 개발 실행

### 1. 의존성 설치

재현 가능한 빌드를 위해 **`npm ci`** 사용을 권장합니다. 이 명령은 `package-lock.json`을 정확히 따라 설치하며 lockfile을 변경하지 않습니다.

```bash
npm ci          # 권장 — lockfile 기반 정확한 재현
# npm install  # 새 의존성 추가 시에만 (lockfile 갱신됨)
```

> `.nvmrc` / `.tool-versions`가 포함되어 있어 nvm, fnm, asdf, volta 등의 도구를 사용하면 프로젝트에 맞는 Node 버전을 자동 전환할 수 있습니다.

### 2. 개발 서버 시작

```bash
npm run android   # Android 기기/에뮬레이터에 설치된 dev client에 연결
npm run ios       # iOS 시뮬레이터
npm run web       # 웹 브라우저
npm start         # Metro만 띄우고 수동 선택
```

> dev client (커스텀 네이티브 APK)가 기기에 아직 설치돼 있지 않다면 먼저 아래 **네이티브 빌드**를 실행해야 합니다. 이후에는 JS만 바뀌면 Metro 리로드로 즉시 반영됩니다.

### 3. 웹 에디터 실행 (별도 터미널)

```bash
cd tools/web-editor
npm install
npm run dev
```

## 네이티브 빌드 & 기기 설치

처음 한 번, 혹은 **네이티브 의존성 / 권한 / 패키지명 / 플러그인 설정이 바뀐 경우** 에만 네이티브 리빌드가 필요합니다. 순수 JS/TS 변경은 리빌드 없이 Metro 리로드로 충분합니다.

### Android

```bash
# 연결된 기기가 1개라면
npx expo run:android
```

이 명령이 내부적으로 수행하는 일:
1. `android/` 폴더가 없으면 `expo prebuild`로 네이티브 프로젝트 생성
2. `gradle assembleDebug`로 `app-debug.apk` 빌드
3. 연결된 기기에 설치
4. dev client 스킴(`phosom://expo-development-client/?url=...`)으로 앱 오픈 → Metro dev 서버에 자동 연결

**첫 빌드**는 Gradle 플러그인 컴파일 + CMake 네이티브 빌드(arm64-v8a, armeabi-v7a)로 약 **8~10분**. 두 번째부터는 캐시 적중으로 **10~30초**.

### iOS

```bash
npx expo run:ios
```

### 프로덕션 번들

EAS 또는 직접 `assembleRelease`를 사용합니다.

```bash
# Gradle로 직접
cd android && EXPO_USE_COMMUNITY_AUTOLINKING=1 ./gradlew assembleRelease
# 결과: android/app/build/outputs/apk/release/app-release.apk
```

> **`EXPO_USE_COMMUNITY_AUTOLINKING=1` 가 필요한 이유:** `@react-native-seoul/kakao-login` 처럼 `package.json` 의 `react-native` 필드 없이 community autolinking 규약만 따르는 패키지는, expo-modules-autolinking 의 RN config 분기에서 settings 에 include 되지 못합니다. community autolinking(`@react-native-community/cli` devDep)을 사용하면 카카오 모듈이 정상 등록되어 release APK 의 dex 에 native 코드가 포함됩니다. 이 환경변수가 없으면 런타임에 `NativeModules.RNKakaoLogins` 가 `null` 이 되어 카카오 로그인이 즉시 실패합니다.

EAS Build는 `eas.json`이 준비되면 `eas build --platform android`로 클라우드 빌드도 가능합니다.

## 테스트 / 검증

현재 자동화된 단위 테스트는 없고, 다음 3가지를 수동/의사-자동으로 검증합니다.

### 1. 타입 체크

```bash
npx tsc --noEmit
```

web-editor 쪽은 별도 tsconfig 루트이므로 메인 앱만 검사하려면 `tools/web-editor`를 제외한 출력만 보면 됩니다.

```bash
npx tsc --noEmit 2>&1 | grep -v "tools/web-editor"
```

### 2. Lint

```bash
npm run lint   # expo lint
```

### 3. 수동 QA 체크리스트

- [ ] 홈 → 에디터 픽 / 피드 카드 탭 → 프레임 상세로 이동
- [ ] 프레임 상세 → 촬영 → 모든 슬롯 채우기 → 완료 저장
- [ ] 프레임 상세 → 수정 → 텍스트 추가/수정, 이미지 크롭, 회전, 리사이즈, 취소/다시 실행
- [ ] 편집한 프레임 저장 → 내 정보 탭에서 목록 확인 → 다시 편집 (round-trip)
- [ ] 웹 에디터에서 만든 `.frame.preset`을 앱에서 import해 렌더링 일치 확인

### 4. 웹 에디터 타입 체크

```bash
cd tools/web-editor
npx tsc --noEmit
```

## 흔한 문제 해결

- **`ExponentFileSystem.readAsStringAsync ... ENOENT` in dev**
  - Metro dev 서버가 stale 상태. `npx expo start --clear`로 재시작, 또는 기기에서 dev client 앱 데이터 삭제 후 다시 실행.
  - 프로덕션/네이티브 debug 빌드에서는 애셋이 APK에 번들되므로 발생하지 않습니다.
- **`SDK location not found`**
  - `ANDROID_HOME`을 설정하거나 `android/local.properties`에 `sdk.dir=...` 기재.
- **Android 권한 거부**
  - `app.json`의 `android.permissions` 변경은 네이티브 리빌드 필요.
- **텍스트가 너무 크게 보일 때**
  - `OpRenderer`가 `displayScale`을 받도록 되어 있습니다. 부모 캔버스 컴포넌트(`EditorCanvas` / `CameraFrameView`)에서 `scale`을 전달하는지 확인.

## 라이선스

내부 프로젝트 (비공개).
