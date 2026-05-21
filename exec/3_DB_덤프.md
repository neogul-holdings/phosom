# 3. DB 덤프 파일

## 3.1 덤프 파일 위치

```
exec/db/phosom_dump.sql
```

- **DBMS:** PostgreSQL 16
- **생성 방식:** `pg_dump` (플레인 SQL, `--no-owner --no-privileges`)
- **포함 내용:** 전체 스키마(15개 테이블) + Flyway 마이그레이션 이력(`flyway_schema_history`)

> ⚠️ 본 덤프는 로컬 신규 DB(Flyway V1~V5 적용 직후) 기준입니다.
> **시연/제출 직전에는 운영 DB에서 최신 데이터를 포함해 재생성**하는 것을 권장합니다(3.4 참조).

---

## 3.2 스키마 구성 (15개 테이블)

| 분류 | 테이블 |
|------|--------|
| 사용자 | `users`, `reserved_nicknames`, `point_history` |
| 프레임 | `frames`, `frame_categories`, `liked_frames`, `owned_frames` |
| 에셋(스티커) | `assets`, `asset_categories`, `liked_assets` |
| 공통 | `categories`, `banners`, `photos`, `notifications` |
| 마이그레이션 | `flyway_schema_history` |

### Flyway 마이그레이션 이력

| 버전 | 파일 | 내용 |
|------|------|------|
| V1 | `V1__init.sql` | 초기 스키마 |
| V2 | `V2__sticker_title_nullable.sql` | 스티커 title nullable |
| V3 | `V3__rename_stickers_to_assets.sql` | stickers → assets 리네임 |
| V4 | `V4__auth_user_enhancements.sql` | 인증/사용자 컬럼 보강(provider 등) |
| V5 | `V5__add_like_count.sql` | frames/assets like_count 추가 |

> 마이그레이션 원본: `backend/src/main/resources/db/migration/`

---

## 3.3 덤프 생성 방법 (재현)

실행 중인 컨테이너(`phosom-db`)에서:

```bash
# .env 로드 후
docker exec -e PGPASSWORD="$DB_PASSWORD" phosom-db \
  pg_dump -U "$DB_USER" -d "$DB_NAME" --no-owner --no-privileges \
  > exec/db/phosom_dump.sql
```

운영 서버에서 데이터 포함 전체 덤프:

```bash
docker exec -e PGPASSWORD="$DB_PASSWORD" phosom-postgres \
  pg_dump -U "$DB_USER" -d "$DB_NAME" --no-owner --no-privileges \
  > phosom_dump.sql
```

---

## 3.4 복원 방법

### A) 새 컨테이너에 복원

```bash
# 1) DB 컨테이너 기동 (또는 기존 phosom-db 사용)
docker run -d --name phosom-db \
  -e POSTGRES_DB=<DB_NAME> -e POSTGRES_USER=<DB_USER> -e POSTGRES_PASSWORD=<DB_PASSWORD> \
  -p 5432:5432 postgres:16-alpine

# 2) 덤프 주입
docker exec -i -e PGPASSWORD=<DB_PASSWORD> phosom-db \
  psql -U <DB_USER> -d <DB_NAME> < exec/db/phosom_dump.sql
```

### B) 로컬 psql로 복원

```bash
PGPASSWORD=<DB_PASSWORD> psql -h localhost -p 5432 -U <DB_USER> -d <DB_NAME> -f exec/db/phosom_dump.sql
```

> **주의:** 백엔드는 JPA `ddl-auto: validate` + Flyway를 사용합니다.
> 덤프로 스키마를 복원하면 `flyway_schema_history`까지 함께 복원되므로,
> 이후 백엔드 기동 시 Flyway가 추가 마이그레이션 없이 검증만 수행합니다(정상).
