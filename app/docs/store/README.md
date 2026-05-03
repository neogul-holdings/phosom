# Phosom — Play Store 출시 가이드

이 디렉터리는 Phosom 앱의 Google Play Store 출시 작업을 위한 모든 문서를 담고 있습니다.

## 작업 순서

```
1. Play Console 가입 + 신원 확인 ($25, 1–2일)
       │
       ▼
2. EAS keystore 백업           ← 필수, 분실 시 영원히 업데이트 불가
       │
       ▼
3. 개인정보처리방침 호스팅      ← 출시 전 필수
       │
       ▼
4. Play Console 앱 생성        ← 신원 확인 완료 후
       │
       ▼
5. 스토어 등록정보 입력
   - 앱 이름, 설명
   - 아이콘 (512×512), 그래픽 (1024×500), 스크린샷
   - 외부 링크 (개인정보처리방침 URL)
       │
       ▼
6. 앱 콘텐츠 섹션
   - 앱 액세스 권한 (테스트 Gmail)
   - 광고: 아니요
   - 콘텐츠 등급
   - 타겟층: 13세 이상
   - 데이터 보안 ← 가장 까다로움
       │
       ▼
7. EAS Submit 설정
   - Google Cloud → Service Account 생성
   - Play Console에 service account 초대 + 권한 부여
   - eas credentials로 JSON 키 등록
       │
       ▼
8. AAB 빌드 + 업로드
   - eas build --platform android --profile production
   - eas submit -p android --latest
       │
       ▼
9. 내부 테스트 트랙 출시 (검토 1–3시간)
       │
       ▼
10. 안정화 후 프로덕션 출시
```

## 문서 인덱스

| 문서 | 내용 |
|---|---|
| [play-console-setup.md](./play-console-setup.md) | 1, 4단계 — Play Console 가입과 앱 생성 |
| [privacy-policy.md](./privacy-policy.md) | 3단계 — 개인정보처리방침 본문 (호스팅용) |
| [play-listing.md](./play-listing.md) | 5단계 — 스토어 등록정보 (앱 설명, 그래픽 스펙) |
| [data-safety.md](./data-safety.md) | 6단계 — 데이터 보안 설문 답변 가이드 |
| [eas-submit-setup.md](./eas-submit-setup.md) | 7단계 — EAS Submit 자동화 설정 |

## 사전 준비물 체크리스트

- [ ] 본인 명의 정부 발급 신분증 (개인 계정용)
- [ ] $25 결제 가능한 신용/체크카드
- [ ] 전용 테스트 Gmail 계정 (검토팀에 제공할 자격증명)
- [ ] 개인정보처리방침을 호스팅할 공간 (GitHub Pages, Notion 등)
- [ ] 연락처 이메일 (사용자 문의용)
- [ ] EAS keystore 백업본 + 비밀번호
- [ ] Service Account JSON 키 파일

## 빠른 명령어 모음

```bash
# AAB 빌드
eas build --platform android --profile production

# Play Console 자동 업로드
eas submit -p android --latest

# Keystore 정보 (백업, 다운로드)
eas credentials -p android

# 빌드 상태
eas build:list --platform android --limit 5

# 빌드 상세 (artifact URL 등)
eas build:view <build-id> --json
```

## 주의 사항

- **개인정보처리방침 URL은 영구적이어야 합니다.** 도메인 만료, GitHub repo 삭제 등으로 URL 끊기면 앱이 비공개 처리될 수 있습니다.
- **EAS keystore는 절대 분실하지 마세요.** 분실 시 같은 패키지명으로 업데이트 불가, 신규 패키지로 다시 시작해야 합니다.
- **Service Account JSON 키는 절대 commit 금지.** 노출되면 Play Console에 임의 업로드 가능해 위험.
- **데이터 보안 설문은 정직하게.** 거짓 신고 적발 시 앱 게재 중단.
- **Google OAuth consent screen 상태 확인.** Testing 모드면 등록되지 않은 사용자 로그인 불가.
