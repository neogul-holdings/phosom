# phosom-server

Backend for the Phosom frame-sharing app. Spring Boot 4 + Java 17 + PostgreSQL.

## Stack

- Spring Web MVC + Data JPA + Validation + Actuator
- Spring Security + OAuth2 Resource Server (Google ID token verification, self-issued JWT sessions)
- Flyway for schema migrations
- Cloudflare R2 (S3-compatible) for preset/thumbnail storage

## Run (local)

```bash
./gradlew bootRun
```

Expects a running Postgres — see the docker-compose at the repo root once it lands.

## Configuration

Runtime config is loaded from environment variables (see `.env.example` once added). Never commit `.env`.
