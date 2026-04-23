set -e

DOMAIN="phosom.me"
EMAIL="phosom201@ouor.in"
CERT_DIR="/home/ubuntu/infra/certbot"

mkdir -p ${CERT_DIR}/conf ${CERT_DIR}/www

docker run --rm \
  -v ${CERT_DIR}/conf:/etc/letsencrypt \
  -v ${CERT_DIR}/www:/var/www/certbot \
  -p 80:80 \
  certbot/certbot certonly --standalone \
  -d ${DOMAIN} -d www.${DOMAIN} \
  --email ${EMAIL} \
  --agree-tos --no-eff-email

echo "✅ 인증서 발급 완료: ${CERT_DIR}/conf/live/${DOMAIN}/"