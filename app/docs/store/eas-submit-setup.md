# EAS Submit — Play Console 자동 업로드 설정

매번 AAB 파일을 수동으로 다운로드해 Play Console에 업로드하는 대신, `eas submit` 명령으로 자동화합니다.

## 흐름

```
EAS Build (AAB 산출)
   ↓
eas submit --latest -p android
   ↓
Google Play Console (자동 업로드, 내부 테스트 트랙)
```

---

## 1단계 — Service Account 생성 (Google Cloud Console)

### 1.1 프로젝트 선택
- https://console.cloud.google.com/ 접속
- 좌측 상단 프로젝트 선택기 → 기존 프로젝트(Phosom용 OAuth가 있는 프로젝트) 선택

### 1.2 Google Play Android Developer API 활성화
- 좌측 메뉴 → **API 및 서비스 → 라이브러리**
- "Google Play Android Developer API" 검색 → **사용 설정**

### 1.3 Service Account 생성
- 좌측 메뉴 → **IAM 및 관리자 → 서비스 계정**
- **+ 서비스 계정 만들기**

| 필드 | 값 |
|---|---|
| 서비스 계정 이름 | `phosom-eas-submit` |
| 서비스 계정 ID | (자동 입력) |
| 설명 | EAS Submit으로 Play Console 업로드용 |

→ **만들기 및 계속하기**
→ 권한 부여 단계는 **건너뛰기** (Play Console에서 따로 부여)
→ **완료**

### 1.4 JSON 키 발급
- 방금 만든 service account 클릭 → **키** 탭
- **키 추가 → 새 키 만들기 → JSON** → 저장

→ JSON 파일이 다운로드됩니다. **이 파일은 비밀**이며 절대 commit 금지.

---

## 2단계 — Play Console에 Service Account 등록

### 2.1 사용자 초대
- Play Console → 좌측 하단 **사용자 및 권한**
- **새 사용자 초대**

| 필드 | 값 |
|---|---|
| 이메일 주소 | `phosom-eas-submit@<프로젝트ID>.iam.gserviceaccount.com` (위에서 만든 서비스 계정 이메일) |
| 액세스 만료 | 만료 없음 |
| 앱 권한 | Phosom 앱만 선택 |

### 2.2 권한 설정 (Phosom 앱 클릭 후)

다음 권한 부여:
- [x] **앱 액세스 권한** → **출시 관리** (앱별 권한)

상세 권한:
- [x] 출시본 만들기, 수정, 출시하기
- [x] 프로덕션 외 트랙으로 출시하기
- [x] 앱 정보 보기

> 더 높은 권한(예: 전체 관리자)을 줘도 되지만 최소 권한 원칙상 위로 충분.

→ **사용자 초대** 클릭

---

## 3단계 — JSON 키를 EAS에 등록

### 옵션 A — 인터랙티브 (권장)

```bash
cd C:/Users/hurwy/Codes/phosom-react-v2
eas credentials -p android
```

메뉴 흐름:
```
? Which build profile do you want to configure?
  → production

? What do you want to do?
  → Google Service Account

? What do you want to do?
  → Set up a Google Service Account Key for Play Store submissions

? Path to JSON key file
  → <다운로드한 JSON 파일 절대 경로>
```

EAS가 키를 검증하고 서버에 안전하게 저장합니다.

### 옵션 B — eas.json에 경로 명시

`eas.json`의 `submit.production`에 추가:

```json
{
  "submit": {
    "production": {
      "android": {
        "serviceAccountKeyPath": "./google-service-account.json",
        "track": "internal"
      }
    }
  }
}
```

> JSON 파일은 `.gitignore`에 추가. 로컬 머신에만 두기.

---

## 4단계 — 첫 업로드 실행

### 4.1 빌드 완료 확인
production 빌드(AAB)가 완료된 상태여야 함.

### 4.2 Submit 명령
```bash
eas submit -p android --latest
```

`--latest`는 최신 production 빌드를 자동 선택. 명시적으로 ID로 지정하려면:
```bash
eas submit -p android --id 9f87f6ab-13da-4193-9e68-17370e71d216
```

### 4.3 진행 흐름
```
- Picking up latest finished Android build
- Resolving credentials
- Uploading to Play Console
- Track: internal (eas.json의 track 설정에 따라)
✓ Submitted to Google Play Console
```

소요 시간: ~2–5분 (AAB 크기에 따라).

### 4.4 Play Console에서 확인
Play Console → **테스트 → 내부 테스트 → 출시본** 탭에서 새 AAB가 "초안" 상태로 보입니다.
필요하면 출시 노트 입력 후 **출시 검토 → 시작** 클릭.

---

## 흔한 문제 해결

### "Service account does not have permission"
→ Play Console에서 권한 부여 누락. 2단계 다시 확인.

### "Package name does not match"
→ `app.json`의 `android.package`와 Play Console 앱의 패키지명이 다름. 첫 업로드 시에는 Play Console 앱 생성 단계에서 패키지명이 자동으로 등록되니 첫 업로드 후에는 발생하지 않음.

### 첫 업로드 시 "App must be uploaded manually first"
→ 일부 케이스에서 첫 AAB는 수동 업로드 필요. 이후부터 eas submit 자동화 가능.

---

## 보안 체크리스트

- [ ] Service account JSON 파일이 git에 commit되지 않았는가?
- [ ] `.gitignore`에 JSON 파일 또는 패턴 추가했는가? (`*.json` 너무 광범위 — 구체적으로 `google-service-account.json` 등)
- [ ] Service account 권한이 최소 필요량인가? (출시 관리만 충분)
- [ ] EAS에 JSON 등록한 후 로컬 파일을 안전한 백업처로 옮기거나 삭제했는가?
