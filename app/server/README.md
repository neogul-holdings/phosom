# phosom-server

Backend for the Phosom frame-sharing app. Spring Boot 4 + Java 17 + PostgreSQL.

## Stack

- Spring Web MVC + Data JPA + Validation + Actuator
- Spring Security + OAuth2 Resource Server (Google ID token verification, self-issued JWT sessions)
- Flyway for schema migrations
- Cloudflare R2 (S3-compatible) for preset/thumbnail storage

## Run (local dev)

```bash
# 1. Fill in secrets
cp .env.example .env  # then edit

# 2. Start Postgres (creates ./postgres_data on first run)
docker compose --env-file .env up -d

# 3. Boot the server
./gradlew bootRun
```

Stop Postgres with `docker compose down`. Data survives across restarts in `./postgres_data`.

## Configuration

All runtime config is loaded from environment variables — see `.env.example` for the full list. Profiles: `dev` (verbose SQL logging) / `prod` (quiet). Pick via `SPRING_PROFILES_ACTIVE`.

Never commit `.env` or the `postgres_data/` volume. Both are gitignored at the repo root.
