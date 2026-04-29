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

# 2. Start Postgres and the Spring Boot server
docker compose --env-file .env up -d
```

The API is exposed on `SERVER_PORT` (default `8080`). Stop services with
`docker compose down`. Postgres data survives across restarts in
`./postgres_data`.

## Configuration

All runtime config is loaded from environment variables — see `.env.example` for the full list. Profiles: `dev` (verbose SQL logging) / `prod` (quiet). Pick via `SPRING_PROFILES_ACTIVE`.

Never commit `.env` or the `postgres_data/` volume. Both are gitignored at the repo root.

## Deployment

The server ships as a single executable Spring Boot fat JAR. The recommended production layout is:

```
                      ┌────────────────────┐
  client (Expo) ────► │  nginx (TLS, CORS) │ ──► phosom-server (JVM, port 8080)
                      └────────────────────┘            │
                                                        ├─► Postgres 16 (local or managed)
                                                        └─► Cloudflare R2 (presets + thumbnails)
```

### 1. Build the fat JAR

```bash
./gradlew clean bootJar
# → build/libs/phosom-0.0.1-SNAPSHOT.jar
```

Copy the JAR to the server host, e.g. `/opt/phosom/phosom.jar`.

### 2. Provision secrets on the host

Place a production `.env` at `/opt/phosom/.env`. Do **not** reuse dev values:

- `JWT_SECRET` — regenerate with `openssl rand -base64 48`.
- `POSTGRES_PASSWORD` — long random string; rotated separately from JWT.
- `DATABASE_URL` — point at the production database (`jdbc:postgresql://<host>:5432/phosom`). If you use a managed DB (RDS / Supabase / Neon), take the JDBC URL from the provider.
- `SPRING_PROFILES_ACTIVE=prod` — turns off SQL logging.
- `GOOGLE_CLIENT_ID_WEB` — **must equal** the client ID the mobile app sends in its Google ID token. If the mobile app was built against a different GCP project, logins fail with `Invalid audience`.
- `R2_*` — production R2 bucket + API token (scope: Object Read & Write for that bucket only).
- `R2_PUBLIC_BASE_URL` — set to the CDN custom domain (e.g. `https://cdn.phosom.example`) so thumbnail URLs are cacheable and don't burn through presigned-URL rate limits.
- `CORS_ALLOWED_ORIGINS` — comma-separated list of origins that may call the API from a browser. Leave empty if the app is mobile-only.

Lock down the file: `chown root:phosom /opt/phosom/.env && chmod 640 /opt/phosom/.env`.

### 3. Postgres

**Option A — co-located docker-compose** (fine for small deployments):

```bash
# On the server host
mkdir -p /opt/phosom && cd /opt/phosom
# copy docker-compose.yml and .env here
docker compose --env-file .env up -d postgres
```

The compose file bind-mounts `./postgres_data` — **back it up**. `pg_dump` nightly to off-host storage is the minimum.

**Option B — managed Postgres** (recommended): create a DB on your provider, grant the app user `CREATE` (Flyway needs it to apply migrations), and set `DATABASE_URL` accordingly. Flyway runs automatically at boot.

### 4. Systemd unit

`/etc/systemd/system/phosom.service`:

```ini
[Unit]
Description=Phosom API
After=network.target

[Service]
User=phosom
WorkingDirectory=/opt/phosom
EnvironmentFile=/opt/phosom/.env
ExecStart=/usr/bin/java -jar /opt/phosom/phosom.jar
Restart=on-failure
RestartSec=5
# Tune heap to the VM size; the default JVM ergonomics picks a reasonable max.
# Environment=JAVA_TOOL_OPTIONS=-Xmx512m

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now phosom
sudo journalctl -u phosom -f   # tail logs
```

### 5. Reverse proxy + TLS (nginx)

Issue a cert (Let's Encrypt via `certbot`), then terminate TLS upstream of Spring Boot so the app only listens on localhost:

```nginx
server {
    listen 443 ssl http2;
    server_name api.phosom.example;

    ssl_certificate     /etc/letsencrypt/live/api.phosom.example/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.phosom.example/privkey.pem;

    # Presigned uploads can be large — Spring's default Tomcat is fine,
    # but nginx defaults to 1M. Bump it.
    client_max_body_size 25m;

    location / {
        proxy_pass         http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
    }
}
```

In `application.yml` (or as env) set `SERVER_PORT=8080` and make sure the app binds to `127.0.0.1` in production:

```yaml
server:
  address: 127.0.0.1
```

### 6. Google OAuth in prod

Add `https://api.phosom.example` (or whatever your domain is) to the **Authorized JavaScript origins** of the Web OAuth client. The mobile app doesn't need a redirect URI change — it uses the native ID-token flow — but if you later add a web build, add `https://app.phosom.example` too.

### 7. Cloudflare R2

- Create one bucket for prod (separate from dev).
- Create an **API token** scoped to that bucket with `Object Read & Write`; the account-wide Access Key pair also works but is blast-radius-heavier.
- Connect the custom CDN domain in R2 → Settings → Public access, then set `R2_PUBLIC_BASE_URL` to it. The server then hands out direct CDN URLs for thumbnails and falls back to presigned GETs only for the preset download flow (5-minute TTL).

### 8. Health + monitoring

Actuator health is exposed at `GET /actuator/health` (permitAll'd in `SecurityConfig`). Point your uptime check there — `503` means Postgres is unreachable. `/actuator/info` is also public; everything else under `/actuator/**` requires auth by default.

### 9. Updating

```bash
# On laptop
./gradlew clean bootJar
scp build/libs/phosom-0.0.1-SNAPSHOT.jar host:/opt/phosom/phosom.jar.new

# On host
sudo mv /opt/phosom/phosom.jar.new /opt/phosom/phosom.jar
sudo systemctl restart phosom
```

Flyway applies any new `V*__*.sql` migration on boot. If a migration needs a backfill that can't run inside a transaction, split it into its own migration file — migrations that fail leave the schema at the last good version.

### Rollback

- **Code:** redeploy the previous JAR and `systemctl restart phosom`.
- **Schema:** Flyway migrations are forward-only by default. For emergency rollback, restore the Postgres dump taken before the upgrade. Don't hand-edit the `flyway_schema_history` table unless you know exactly what you're doing.
