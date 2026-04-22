#!/bin/bash
cd "$(dirname "$0")/.."

INFRA_PATH="${INFRA_PATH:-/home/ubuntu/infra}"
SERVICE_URL_FILE="${INFRA_PATH}/nginx/service-url.inc"
COMPOSE_FILE="./infra/docker-compose.prod.yml"
ENV_FILE="${INFRA_PATH}/.env.prod"


# 1. 현재 가동 중인 색상 확인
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

# 2. 새 버전 컨테이너 실행
echo "[Deploy] $IDLE_COLOR 컨테이너 띄우는 중..."

IMAGE_TAG=$IMAGE_TAG \
BACKEND_IMAGE=$BACKEND_IMAGE \
WEB_IMAGE=$WEB_IMAGE \
docker compose -f $COMPOSE_FILE --env-file $ENV_FILE up -d backend-$IDLE_COLOR web-$IDLE_COLOR

# 3. 헬스체크 (Spring Boot Actuator)
echo "[Health Check] $IDLE_PORT 포트로 접속 시도 중..."
for i in {1..12}
do
    STATUS=$(curl -s http://localhost:$IDLE_PORT/actuator/health | grep '"status":"UP"')
    if [ -n "$STATUS" ]; then
        echo "✅ 헬스체크 성공!"
        break
    fi
    echo "대기 중... ($i/12)"
    sleep 5
    if [ $i -eq 12 ]; then
        echo "❌ 헬스체크 실패. 배포를 중단합니다."
        docker compose -f $COMPOSE_FILE stop backend-$IDLE_COLOR web-$IDLE_COLOR
        docker compose -f $COMPOSE_FILE rm -f backend-$IDLE_COLOR web-$IDLE_COLOR
        exit 1
    fi
done

# 4. Nginx 트래픽 전환
WEB_IDLE_PORT=$([ "$IDLE_COLOR" == "blue" ] && echo "3000" || echo "3001")
echo "set \$backend_url http://127.0.0.1:$IDLE_PORT;" > $SERVICE_URL_FILE
echo "set \$web_url http://127.0.0.1:$WEB_IDLE_PORT;" >> $SERVICE_URL_FILE
docker exec phosom-nginx nginx -s reload
echo "🔄 Nginx 트래픽 전환 완료!"

# 5. 이전 버전 컨테이너 종료
echo "[Cleanup] 이전 버전($CURRENT_COLOR) 종료 중..."
docker stop phosom-backend-$CURRENT_COLOR phosom-web-$CURRENT_COLOR || true
docker rm phosom-backend-$CURRENT_COLOR phosom-web-$CURRENT_COLOR || true

echo "✨ 무중단 배포 완료!"
