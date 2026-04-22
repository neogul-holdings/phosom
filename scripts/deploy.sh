#!/bin/bash
cd "$(dirname "$0")/.."

# 1. 현재 가동 중인 색상 확인
if [ "$(docker ps -q -f name=backend-blue)" ]; then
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
docker compose -f ./infra/docker-compose.prod.yml --env-file /home/ubuntu/infra/.env.prod up -d backend-$IDLE_COLOR web-$IDLE_COLOR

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
        docker stop backend-$IDLE_COLOR web-$IDLE_COLOR
        docker rm backend-$IDLE_COLOR web-$IDLE_COLOR
        exit 1
    fi
done

# 4. Nginx 트래픽 전환
SERVICE_URL_FILE="/home/ubuntu/infra/nginx/service-url.inc"
echo "set \$service_url http://127.0.0.1:$IDLE_PORT;" > $SERVICE_URL_FILE

docker exec nginx nginx -s reload
echo "🔄 Nginx 트래픽 전환 완료!"

# 5. 이전 버전 컨테이너 종료
echo "[Cleanup] 이전 버전($CURRENT_COLOR) 종료 중..."
docker stop backend-$CURRENT_COLOR web-$CURRENT_COLOR || true
docker rm backend-$CURRENT_COLOR web-$CURRENT_COLOR || true

echo "무중단 배포 완료!"
