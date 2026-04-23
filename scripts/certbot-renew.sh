set -e
CERT_DIR="/home/ubuntu/infra/certbot"

docker stop phosom-nginx

docker run --rm \
  -v ${CERT_DIR}/conf:/etc/letsencrypt \
  -v ${CERT_DIR}/www:/var/www/certbot \
  -p 80:80 \
  certbot/certbot renew --quiet

docker start phosom-nginx
echo "✅ 인증서 갱신 ($(date))"