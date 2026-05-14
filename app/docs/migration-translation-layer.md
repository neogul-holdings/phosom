# 프레임 저장 모델 — 번역 계층 설계

## 배경

테스트 서버는 `.frame.preset` ZIP을 R2에 통째로 보관했다. 메인 서버는 그런 자리가 없다:

- `recipeJson` 문자열 + `imageUrl` 썸네일 URL만 받음
- presigned URL의 Content-Type 화이트리스트가 `image/png|jpeg|webp` 뿐 → ZIP 업로드 불가
- 자산 파일은 **각각 별도 S3 객체**로 저장돼 절대 CloudFront URL로 참조됨

반면 클라이언트는 다음을 이미 갖추고 있다:
- Content-addressed 자산 저장소 (SHA256 hash 기반, 자동 dedup)
- `assets/<hash>.<ext>` 형식의 SOURCE INVARIANT가 모든 Operation에 강제됨
- 에디터, 카메라, 합성, 드래프트가 이 invariant 위에 빌드됨

→ **양쪽을 모두 깨끗하게 만족시키려면 네트워크 경계에서만 변환**한다.

---

## 핵심 원칙

| | 클라이언트 | 메인 서버 |
|---|-----------|----------|
| recipeJson 안의 자산 참조 | `"assets/<hash>.<ext>"` | `"https://<cdn>/frames/user_<id>/<uuid>.<ext>"` |
| 자산 파일 보관 | 단일 파일 시스템(`AssetStore`) | S3 객체(독립) |
| dedup | hash 기반 자동 | 없음 (같은 이미지 여러 번 업로드 가능) |
| GC | reference counting + Reconciler | 없음 (orphan 누적 — MVP 수용) |

번역 계층은 **두 표현 사이를 양방향 변환**하기만 하면 된다. 에디터, 자산, 드래프트, 카메라는 전혀 손대지 않는다.

---

## 업로드 흐름 (local → server)

입력: `preset` (`Operation[]`, 로컬 source), `thumbnailUri` (로컬 파일 경로)

```
1. 자산 참조 수집
   refs = unique(op.source for op in preset.operations
                  where op.op === 'drawImage' || op.op === 'takeCamera')
   각 ref는 "assets/<hash>.<ext>"

2. 자산 업로드 (병렬)
   for each ref:
     localPath = AssetStore.resolve(ref)
     contentType = ref의 확장자에서 도출 (png/jpeg/webp)
     {presignedUrl, fileUrl} = GET /api/v1/files/presigned-url?prefix=FRAMES&contentType=<ct>
     PUT presignedUrl with bytes (expo-file-system uploadAsync)
     urlMap[ref] = fileUrl

3. 썸네일 업로드 (병렬 가능)
   동일 절차로 thumbnailFileUrl 획득

4. recipeJson 변환
   rewritten = deep-copy of preset
   for each op in rewritten.operations where source 존재:
     op.source = urlMap[op.source]   // assets/<hash> → https://cdn/...

5. 프레임 생성
   POST /api/v1/frames {
     title,
     description,
     imageUrl: thumbnailFileUrl,
     recipeJson: JSON.stringify(rewritten),
     isPublic,
     price?: 0,
     categoryIds?: []
   }
   → { id, shareId, ... }

6. 로컬 캐시
   server_frames 테이블에 INSERT (단계별 캐시 정책은 §5)
```

### 부분 실패 처리

자산 N개 중 일부만 업로드 후 끊기면:
- 서버에는 frame이 생성되지 않음 (`POST /frames` 호출 전이므로)
- S3에 자산 일부가 orphan으로 남음 (수용)

재시도 시:
- 이미 업로드된 자산도 다시 업로드해도 무방 (idempotent, S3 비용만 약간)
- 단순함을 위해 **전체 재시도** 권장 (urlMap 유지 시 일부 재활용 가능하나 복잡도 증가)

---

## 다운로드 흐름 (server → local)

입력: `serverId` (Long) 또는 `shareId` (UUID)

```
1. 프레임 조회
   GET /api/v1/frames/{shareId}        // 또는 /shared/{shareId}
   → { id, shareId, title, imageUrl, recipeJson, creator, isPublic, ... }

2. 썸네일 ingest
   thumbnailBytes = fetch(imageUrl)
   thumbnailSource = AssetStore.ingestBytes(thumbnailBytes, contentType)
                     → "assets/<hash>.<ext>"

3. recipeJson 파싱 + 자산 URL 수집
   recipe = JSON.parse(recipeJson)
   urls = unique(op.source for op in recipe.operations
                 where op.op === 'drawImage' || op.op === 'takeCamera')
   (모두 절대 https URL)

4. 자산 다운로드 + ingest (병렬)
   for each url:
     bytes = fetch(url)
     source = AssetStore.ingestBytes(bytes, inferContentType(url))
              → "assets/<hash>.<ext>"
     sourceMap[url] = source
   // 같은 hash가 이미 있으면 ingestBytes가 dedup 처리

5. recipeJson 역변환
   rewritten = deep-copy of recipe
   for each op in rewritten.operations:
     if op.source: op.source = sourceMap[op.source]

6. 로컬 캐시
   server_frames에 UPSERT
   pinAssets("server-frame:<serverId>", [thumbnailSource, ...sourceMap.values()])
```

### 캐시 정책

- **재진입**: 이미 캐시에 있고 `server_updated_at`이 변경되지 않았으면 다운로드 스킵
- **무효화**: 서버 응답의 `updatedAt`이 캐시된 값보다 크면 자산까지 다시 ingest (hash가 같으면 자동 dedup)
- **만료**: TTL 정책은 두지 않음. 명시적 새로고침 또는 사용자가 다시 들어왔을 때 무효화 검사
- **익명 다운로드**: 인증 없이 동작. 캐시 시점에는 토큰 불필요

---

## SQLite 스키마

```sql
-- 메인 서버에서 가져온 프레임의 로컬 캐시 (lib/db/migrations/Vxxxx__server_frames.sql)
CREATE TABLE server_frames (
  server_id            INTEGER PRIMARY KEY,           -- 메인 서버 Long PK
  share_id             TEXT,                          -- UUID (널 가능)
  title                TEXT    NOT NULL,
  description          TEXT,
  recipe_json          TEXT    NOT NULL,              -- assets/<hash> 참조로 재작성됨
  thumbnail_source     TEXT    NOT NULL,              -- "assets/<hash>.<ext>"
  is_public            TEXT    NOT NULL,              -- 'PUBLIC' | 'LINK_ONLY' | 'PRIVATE'
  width                INTEGER NOT NULL,
  height               INTEGER NOT NULL,
  creator_id           INTEGER,
  creator_nickname     TEXT,
  creator_avatar_url   TEXT,
  server_created_at    TEXT,
  server_updated_at    TEXT,
  cached_at            TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_server_frames_share
  ON server_frames(share_id) WHERE share_id IS NOT NULL;

CREATE INDEX idx_server_frames_creator
  ON server_frames(creator_id);
```

**자산 참조 추적**:
- 기존 `asset_refs` 테이블의 owner 포맷에 `"server-frame:<serverId>"` 추가
- 캐시에서 프레임 제거 시 `unpinOwner("server-frame:<serverId>")` → `gcAssets()` 자동 정리

**북마크 연동**:
- `bookmarks` 테이블의 `kind='server'`인 행은 `preset_id` 컬럼이 `server_frames.server_id` (Long, TEXT 컬럼에 그대로 저장)
- 마이그레이션 시 기존 `kind='server'` 행은 wipe (UUID였으므로 무효)

---

## 모듈 구성

| 모듈 | 책임 | 신규/변경 |
|------|------|----------|
| `src/online/frames/translate.ts` | recipeJson ↔ 로컬 source 양방향 변환. URL/source 추출 유틸 | **신규** |
| `src/online/frames/upload.ts` | 자산 다중 PUT + 변환 + POST. 부분 실패 retry | **재작성** |
| `src/online/frames/download.ts` | GET + 자산 다중 GET + ingest + SQLite 캐시 | **신규** (현 `presetDownload.ts` 대체) |
| `src/online/frames/api.ts` | DTO 재정의, 응답 언래핑(`data` 필드) | **재작성** |
| `src/online/frames/hooks/useInfiniteFrames.ts` | Slice/Page 어댑터 | **변경** |
| `src/lib/db/schema.ts` | `server_frames` 테이블 추가 + 마이그레이션 | **변경** |
| `src/lib/serverFrames.ts` | `server_frames` CRUD, `loadServerFrame()` | **신규** |
| `src/lib/bookmarkedFrames.ts` | `kind='server'` 분기를 `serverFrames`로 위임 | **변경** |
| `src/lib/assets/AssetStore.ts` | `ingestBytes(bytes, contentType)` 메서드 (현재는 URI 기반) | **변경 (확장)** |

기존 모듈 중 **건드리지 않음**:
- 에디터 (`src/components/editor/*`)
- 캔버스 Operation 시스템 (`src/lib/operations.ts`)
- 드래프트 (`src/lib/drafts.ts`)
- 카메라 합성 (`src/lib/skia/composeFrame.ts`)
- 폰트 시스템
- 번들 프리셋

→ SOURCE INVARIANT가 클라이언트 내부에서 유지되므로 가능.

---

## 자산 prefix 매핑

업로드 컨텍스트별 적절한 prefix 선택:

| 컨텍스트 | prefix | 비고 |
|---------|--------|------|
| 프레임 썸네일 | `FRAMES` | |
| 프레임 내부 자산 (배경, 클립아트, 합성된 이미지) | `FRAMES` | 의미적으로 프레임에 종속 |
| 사용자가 명시 발행하는 스티커 | `ASSETS` | 별도 도메인(`POST /assets`) 등록 흐름 |
| 촬영본 백업 | `PHOTOS` | `POST /photos` (선택 기능) |
| 프로필 사진 | `PROFILES` | `PATCH /users/me` |

**Content-Type 결정**:
- 클라이언트 자산은 PNG가 다수 → `image/png` 기본
- AssetStore가 ingest 시 확장자/MIME 기록해두고 업로드 시 그대로 사용

---

## 변환 함수 시그니처 (제안)

```ts
// src/online/frames/translate.ts

/** 업로드 시: 로컬 source 리스트 → 서버 URL 리스트 */
export async function uploadAssetsForFrame(
  preset: Preset,
  thumbnailUri: string,
): Promise<{
  recipeJsonRewritten: string;
  thumbnailFileUrl: string;
}>;

/** 다운로드 시: 서버 URL 리스트 → 로컬 source 리스트 */
export async function downloadAssetsForFrame(
  serverFrame: ServerFrameDto,
): Promise<{
  recipeRewritten: Preset;
  thumbnailSource: string;        // "assets/<hash>.<ext>"
  ingestedSources: string[];      // pinAssets용
}>;

/** Op walker: source 필드를 in-place 매핑 */
export function rewriteOperationSources(
  operations: Operation[],
  map: Map<string, string>,
): Operation[];
```

---

## 엣지 케이스

### 1. 같은 이미지가 여러 번 참조될 때
- recipeJson 안에 같은 source가 여러 op에 등장 → `unique()` 수집으로 중복 업로드 방지
- 다운로드 시 hash dedup으로 두 번째부터는 디스크 쓰기 0

### 2. 다운로드한 프레임을 재편집 후 재업로드
- 편집 후 source는 다시 `assets/<hash>` (로컬)
- 재업로드 시 자산 N개 모두 다시 PUT → 새 fileUrl 생성 → 새 recipeJson
- **서버에서는 새 자산 객체** (이전 자산은 orphan화)

### 3. 익명 다운로드 후 인증 시 동기화
- 익명 캐시는 그대로 사용. 인증 후 좋아요/북마크 토글만 서버에 반영
- 충돌 없음

### 4. 다운로드 중간 실패
- 자산 일부만 ingest된 채 끊김 → SQLite UPSERT 스킵 (캐시 미반영)
- 다음 시도 시 자산은 이미 일부 dedup된 상태 → 부분 진행 자동 활용

### 5. 캐시 무효화와 자산 GC
- `server_updated_at` 변경 감지 시 새 recipeJson 적용
- 이전 자산이 더 이상 참조되지 않으면 `asset_refs` 갱신 → Reconciler 호출 시 정리

---

## 테스트 시나리오 (Phase 2 검증용)

1. **golden path**: 새 프레임 생성 → 업로드 → 다른 기기 로그인 → 검색에서 발견 → 다운로드 → 카메라 세션 → 촬영 완료
2. **익명 공유 링크**: 미로그인 상태에서 shareId URL 진입 → 다운로드 → 카메라 → 로컬 저장
3. **자산 dedup**: 같은 이미지를 두 프레임에 사용 → 다운로드 시 디스크 1개만 차지하는지
4. **부분 실패**: 자산 5개 중 3개 업로드 후 네트워크 끊김 → 재시도 → 일관된 결과
5. **캐시 무효화**: A기기에서 프레임 수정 → B기기에서 재진입 → 변경된 자산까지 재다운로드
6. **북마크 마이그레이션**: 기존 사용자 앱 업데이트 → server kind 북마크 wipe 안내 → 정상 동작
