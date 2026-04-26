#!/usr/bin/env bash
#
# Deploy carbonbelt backend to a single EC2 instance with Caddy as a
# reverse-proxy doing automatic Let's Encrypt HTTPS via *.sslip.io.
#
# Reuses everything deploy-aws.sh provisioned:
#   - SSM secrets (/carbonbelt/db-password, /carbonbelt/django-secret)
#   - RDS Postgres (carbonbelt-db, public)
#   - ECR repo + image (carbonbelt-backend:latest)
#
# What this script provisions:
#   1. IAM role for EC2  → ECR pull + SSM read + Session Manager
#   2. EC2 security group → 80 + 443 + 22 inbound
#   3. EC2 instance (t3.small, Amazon Linux 2023) with user-data that
#      installs Docker + docker-compose, pulls our image, and runs both
#      backend + Caddy with auto-HTTPS for <ip>.sslip.io
#
# Idempotent: re-run to roll a new instance with the latest image.
# (Old instance is terminated; data lives in RDS so nothing is lost.)
#
# Usage:
#   AWS_PROFILE=carbonbelt AWS_REGION=ap-northeast-1 ./scripts/deploy-ec2.sh

set -euo pipefail

# ── Settings ────────────────────────────────────────────────────────────
AWS_REGION="${AWS_REGION:-ap-northeast-1}"
INSTANCE_NAME="${INSTANCE_NAME:-carbonbelt-backend}"
INSTANCE_TYPE="${INSTANCE_TYPE:-t3.small}"
EC2_SG_NAME="${EC2_SG_NAME:-carbonbelt-ec2-sg}"
EC2_ROLE_NAME="${EC2_ROLE_NAME:-carbonbelt-ec2-role}"
EC2_PROFILE_NAME="${EC2_PROFILE_NAME:-carbonbelt-ec2-profile}"
ECR_REPO="${ECR_REPO:-carbonbelt-backend}"
RDS_INSTANCE_ID="${RDS_INSTANCE_ID:-carbonbelt-db}"
RDS_DB_NAME="${RDS_DB_NAME:-carbonbelt}"
RDS_USERNAME="${RDS_USERNAME:-carbonbelt}"
SSM_DB_PASSWORD_PARAM="${SSM_DB_PASSWORD_PARAM:-/carbonbelt/db-password}"
SSM_DJANGO_SECRET_PARAM="${SSM_DJANGO_SECRET_PARAM:-/carbonbelt/django-secret}"

# ── Derived ─────────────────────────────────────────────────────────────
ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
ECR_URI="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/${ECR_REPO}"

echo "==> Account ${ACCOUNT_ID}, region ${AWS_REGION}"

# ── Sanity: prerequisites must exist (created by deploy-aws.sh) ─────────
if ! aws ecr describe-repositories --repository-names "${ECR_REPO}" --region "${AWS_REGION}" >/dev/null 2>&1; then
  echo "❌ ECR repo ${ECR_REPO} missing. Run deploy-aws.sh first to build/push the image."
  exit 1
fi
if ! aws rds describe-db-instances --db-instance-identifier "${RDS_INSTANCE_ID}" --region "${AWS_REGION}" >/dev/null 2>&1; then
  echo "❌ RDS ${RDS_INSTANCE_ID} missing. Run deploy-aws.sh first."
  exit 1
fi

DB_HOST="$(aws rds describe-db-instances \
  --db-instance-identifier "${RDS_INSTANCE_ID}" \
  --region "${AWS_REGION}" \
  --query 'DBInstances[0].Endpoint.Address' --output text)"
DB_PORT="$(aws rds describe-db-instances \
  --db-instance-identifier "${RDS_INSTANCE_ID}" \
  --region "${AWS_REGION}" \
  --query 'DBInstances[0].Endpoint.Port' --output text)"
echo "==> RDS endpoint: ${DB_HOST}:${DB_PORT}"

# ── 1. IAM role for EC2 ─────────────────────────────────────────────────
if ! aws iam get-role --role-name "${EC2_ROLE_NAME}" >/dev/null 2>&1; then
  echo "==> Creating IAM role ${EC2_ROLE_NAME}…"
  aws iam create-role \
      --role-name "${EC2_ROLE_NAME}" \
      --assume-role-policy-document '{
        "Version": "2012-10-17",
        "Statement": [{
          "Effect": "Allow",
          "Principal": {"Service": "ec2.amazonaws.com"},
          "Action": "sts:AssumeRole"
        }]
      }' >/dev/null

  for policy in \
      arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly \
      arn:aws:iam::aws:policy/AmazonSSMReadOnlyAccess \
      arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore; do
    aws iam attach-role-policy --role-name "${EC2_ROLE_NAME}" --policy-arn "${policy}" >/dev/null
  done
fi

if ! aws iam get-instance-profile --instance-profile-name "${EC2_PROFILE_NAME}" >/dev/null 2>&1; then
  echo "==> Creating instance profile ${EC2_PROFILE_NAME}…"
  aws iam create-instance-profile --instance-profile-name "${EC2_PROFILE_NAME}" >/dev/null
  aws iam add-role-to-instance-profile \
      --instance-profile-name "${EC2_PROFILE_NAME}" \
      --role-name "${EC2_ROLE_NAME}" >/dev/null
  echo "==> Waiting 15s for instance profile propagation…"
  sleep 15
fi

# ── 2. Security Group ───────────────────────────────────────────────────
EC2_SG_ID="$(aws ec2 describe-security-groups \
  --group-names "${EC2_SG_NAME}" \
  --region "${AWS_REGION}" \
  --query 'SecurityGroups[0].GroupId' --output text 2>/dev/null || true)"

if [ -z "${EC2_SG_ID}" ] || [ "${EC2_SG_ID}" = "None" ]; then
  echo "==> Creating EC2 security group ${EC2_SG_NAME}…"
  EC2_SG_ID="$(aws ec2 create-security-group \
    --group-name "${EC2_SG_NAME}" \
    --description "Carbonbelt EC2 backend" \
    --region "${AWS_REGION}" \
    --query 'GroupId' --output text)"

  for port in 22 80 443; do
    aws ec2 authorize-security-group-ingress \
        --group-id "${EC2_SG_ID}" \
        --protocol tcp --port "${port}" --cidr 0.0.0.0/0 \
        --region "${AWS_REGION}" >/dev/null
  done
fi
echo "==> EC2 SG: ${EC2_SG_ID}"

# ── 3. Latest Amazon Linux 2023 AMI ─────────────────────────────────────
AMI_ID="$(aws ssm get-parameter \
  --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 \
  --region "${AWS_REGION}" \
  --query 'Parameter.Value' --output text)"
echo "==> AMI: ${AMI_ID}"

# ── 4. user-data script (templated with our config) ─────────────────────
USER_DATA_FILE="$(mktemp)"
cat >"${USER_DATA_FILE}" <<EOF
#!/bin/bash
set -euxo pipefail
exec > >(tee /var/log/carbonbelt-bootstrap.log) 2>&1

# IMDSv2 token
TOKEN=\$(curl -s -X PUT "http://169.254.169.254/latest/api/token" \
  -H "X-aws-ec2-metadata-token-ttl-seconds: 21600")
PUBLIC_IP=\$(curl -s -H "X-aws-ec2-metadata-token: \$TOKEN" \
  http://169.254.169.254/latest/meta-data/public-ipv4)
HOSTNAME="\${PUBLIC_IP//./-}.sslip.io"

# Docker
dnf install -y docker
systemctl enable --now docker
usermod -aG docker ec2-user

# docker compose plugin
mkdir -p /usr/local/lib/docker/cli-plugins
curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 \
  -o /usr/local/lib/docker/cli-plugins/docker-compose
chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

# AWS CLI v2
dnf install -y awscli || true

# ECR login
aws ecr get-login-password --region ${AWS_REGION} \
  | docker login --username AWS --password-stdin ${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com

# Pull our image
docker pull ${ECR_URI}:latest

# Read secrets from SSM
DB_PASSWORD=\$(aws ssm get-parameter --name ${SSM_DB_PASSWORD_PARAM} \
  --with-decryption --region ${AWS_REGION} --query 'Parameter.Value' --output text)
DJANGO_SECRET=\$(aws ssm get-parameter --name ${SSM_DJANGO_SECRET_PARAM} \
  --with-decryption --region ${AWS_REGION} --query 'Parameter.Value' --output text)

# Compose stack
mkdir -p /opt/carbonbelt
cat > /opt/carbonbelt/docker-compose.yml <<COMPOSE_EOF
services:
  backend:
    image: ${ECR_URI}:latest
    restart: always
    expose:
      - "8000"
    environment:
      DJANGO_DEBUG: "False"
      DJANGO_SECRET_KEY: "\${DJANGO_SECRET}"
      DB_NAME: ${RDS_DB_NAME}
      DB_USER: ${RDS_USERNAME}
      DB_PASSWORD: "\${DB_PASSWORD}"
      DB_HOST: ${DB_HOST}
      DB_PORT: "${DB_PORT}"
  caddy:
    image: caddy:2-alpine
    restart: always
    depends_on:
      - backend
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - caddy_data:/data
      - caddy_config:/config
      - /opt/carbonbelt/Caddyfile:/etc/caddy/Caddyfile:ro

volumes:
  caddy_data:
  caddy_config:
COMPOSE_EOF

cat > /opt/carbonbelt/Caddyfile <<CADDY_EOF
\${HOSTNAME} {
  reverse_proxy backend:8000
}
CADDY_EOF

# Render the env values into compose (envsubst-style)
sed -i "s#\\\${DJANGO_SECRET}#\${DJANGO_SECRET}#g" /opt/carbonbelt/docker-compose.yml
sed -i "s#\\\${DB_PASSWORD}#\${DB_PASSWORD}#g"     /opt/carbonbelt/docker-compose.yml
sed -i "s#\\\${HOSTNAME}#\${HOSTNAME}#g"             /opt/carbonbelt/Caddyfile

cd /opt/carbonbelt
docker compose up -d

echo "==> Bootstrap complete. Hostname: \${HOSTNAME}"
EOF

# ── 5. Terminate any old instance with the same Name tag ────────────────
OLD_IDS="$(aws ec2 describe-instances \
  --region "${AWS_REGION}" \
  --filters "Name=tag:Name,Values=${INSTANCE_NAME}" \
            "Name=instance-state-name,Values=pending,running,stopping,stopped" \
  --query 'Reservations[].Instances[].InstanceId' --output text)"

if [ -n "${OLD_IDS}" ]; then
  echo "==> Terminating existing instance(s): ${OLD_IDS}"
  aws ec2 terminate-instances --instance-ids ${OLD_IDS} --region "${AWS_REGION}" >/dev/null
  aws ec2 wait instance-terminated --instance-ids ${OLD_IDS} --region "${AWS_REGION}"
fi

# ── 6. Launch new instance ──────────────────────────────────────────────
echo "==> Launching ${INSTANCE_TYPE} ${INSTANCE_NAME}…"
INSTANCE_ID="$(aws ec2 run-instances \
  --region "${AWS_REGION}" \
  --image-id "${AMI_ID}" \
  --instance-type "${INSTANCE_TYPE}" \
  --security-group-ids "${EC2_SG_ID}" \
  --iam-instance-profile "Name=${EC2_PROFILE_NAME}" \
  --metadata-options "HttpTokens=required,HttpEndpoint=enabled" \
  --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=${INSTANCE_NAME}}]" \
  --user-data "file://${USER_DATA_FILE}" \
  --query 'Instances[0].InstanceId' --output text)"
rm -f "${USER_DATA_FILE}"

echo "==> Instance: ${INSTANCE_ID}. Waiting for running state…"
aws ec2 wait instance-running --instance-ids "${INSTANCE_ID}" --region "${AWS_REGION}"

PUBLIC_IP="$(aws ec2 describe-instances \
  --instance-ids "${INSTANCE_ID}" \
  --region "${AWS_REGION}" \
  --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)"
HOSTNAME_DASH="${PUBLIC_IP//./-}.sslip.io"

echo ""
echo "─────────────────────────────────────────────────────────"
echo "  Instance:     ${INSTANCE_ID}"
echo "  Public IP:    ${PUBLIC_IP}"
echo "  Hostname:     ${HOSTNAME_DASH}"
echo "  Backend URL:  https://${HOSTNAME_DASH}"
echo ""
echo "  user-data is still installing Docker + Caddy + pulling image."
echo "  Caddy needs ~30–60s to provision the Let's Encrypt cert."
echo ""
echo "  Watch boot log via Session Manager (no SSH key needed):"
echo "    aws --profile \$AWS_PROFILE ssm start-session \\"
echo "      --target ${INSTANCE_ID} --region ${AWS_REGION}"
echo "    sudo tail -f /var/log/carbonbelt-bootstrap.log"
echo ""
echo "  When ready:"
echo "    curl https://${HOSTNAME_DASH}/_health/   # → ok"
echo "─────────────────────────────────────────────────────────"
