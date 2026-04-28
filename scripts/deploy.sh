#!/bin/bash
set -e

REPO_PATH="${REPO_PATH:-/home/ubuntu/S14P31F201}"
INFRA_PATH="${INFRA_PATH:-/home/ubuntu/infra}"
SERVICE_URL_FILE="${INFRA_PATH}/nginx/service-url.inc"
COMPOSE_FILE="${INFRA_PATH}/docker-compose.prod.yml"
ENV_FILE="${INFRA_PATH}/.env.prod"

# ── 1. 현재 가동 중인 색상 확인 ──────────────────────────────────
if [ "$(docker ps -q -f name=phosom-backend-blue)" ]; then
    CURRENT_COLOR="blue"
    IDLE_COLOR="green"
    IDLE_PORT=8081
else
    CURRENT_COLOR="green"
    IDLE_COLOR="blue"
    IDLE_PORT=8080
fi

echo "현재 가동 중: $CURRENT_COLOR | 새로 배포할 색상: $IDLE_COLOR (Port: $IDLE_PORT)"

# ── 2. 새 버전 컨테이너 빌드 & 실행 ──────────────────────────────
echo "[Deploy] $IDLE_COLOR 컨테이너 빌드 및 시작 중..."

docker compose -f $COMPOSE_FILE --env-file $ENV_FILE \
    up -d --build backend-$IDLE_COLOR web-$IDLE_COLOR

# ── 3. 헬스체크 (Spring Boot Actuator) ───────────────────────────
echo "[Health Check] $IDLE_PORT 포트로 접속 시도 중..."
for i in {1..24}
do
    STATUS=$(curl -s http://localhost:$IDLE_PORT/actuator/health | grep '"status":"UP"' || true)
    if [ -n "$STATUS" ]; then
        echo "✅ 헬스체크 성공!"
        break
    fi
    echo "대기 중... ($i/24)"
    sleep 5
    if [ $i -eq 24 ]; then
        echo "❌ 헬스체크 실패. 배포를 중단합니다."
        docker compose -f $COMPOSE_FILE stop backend-$IDLE_COLOR web-$IDLE_COLOR
        docker compose -f $COMPOSE_FILE rm -f backend-$IDLE_COLOR web-$IDLE_COLOR
        exit 1
    fi
done

# ── 4. Nginx 트래픽 전환 ──────────────────────────────────────────
echo "set \$backend_url http://phosom-backend-${IDLE_COLOR}:8080;" > $SERVICE_URL_FILE
echo "set \$web_url http://phosom-web-${IDLE_COLOR}:3000;" >> $SERVICE_URL_FILE
docker exec phosom-nginx nginx -s reload
echo "🔄 Nginx 트래픽 전환 완료!"

# ── 5. 이전 버전 컨테이너 종료 ────────────────────────────────────
echo "[Cleanup] 이전 버전($CURRENT_COLOR) 종료 중..."
docker compose -f $COMPOSE_FILE stop backend-$CURRENT_COLOR web-$CURRENT_COLOR || true
docker compose -f $COMPOSE_FILE rm -f backend-$CURRENT_COLOR web-$CURRENT_COLOR || true

# ── 6. 이전 이미지 정리 ───────────────────────────────────────────
docker image prune -f --filter "until=24h"

echo "✨ 무중단 배포 완료!"
