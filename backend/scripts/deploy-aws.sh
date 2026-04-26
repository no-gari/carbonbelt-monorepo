#!/usr/bin/env bash
#
# Deploy carbonbelt backend to AWS App Runner with persistent Postgres on RDS.
#
# What this script provisions / updates (idempotent — safe to re-run):
#
#   1. SSM Parameter Store      — DB password + Django secret (SecureString)
#   2. EC2 Security Group       — RDS access (port 5432, public for testing)
#   3. RDS Postgres             — db.t3.micro, public endpoint, single-AZ
#   4. ECR repository           — image registry
#   5. Docker image build/push  — linux/amd64
#   6. IAM role                 — App Runner ECR pull
#   7. App Runner service       — picks up image + env vars (incl. DB_*)
#
# Subsequent runs just rebuild the image, push, and update env vars +
# trigger redeploy. RDS is NOT recreated and your data persists.
#
# Prereqs:
#   - aws-cli configured (`aws configure`)
#   - Docker Desktop running
#
# Usage:
#   AWS_REGION=us-east-1 ./scripts/deploy-aws.sh

set -euo pipefail

# ── Settings ────────────────────────────────────────────────────────────
AWS_REGION="${AWS_REGION:-us-east-1}"
APP_NAME="${APP_NAME:-carbonbelt-backend}"
ECR_REPO="${ECR_REPO:-carbonbelt-backend}"
ECR_ACCESS_ROLE_NAME="${ECR_ACCESS_ROLE_NAME:-AppRunnerECRAccessRole-carbonbelt}"
INSTANCE_CPU="${INSTANCE_CPU:-1024}"
INSTANCE_MEMORY="${INSTANCE_MEMORY:-2048}"

RDS_INSTANCE_ID="${RDS_INSTANCE_ID:-carbonbelt-db}"
RDS_DB_NAME="${RDS_DB_NAME:-carbonbelt}"
RDS_USERNAME="${RDS_USERNAME:-carbonbelt}"
RDS_SG_NAME="${RDS_SG_NAME:-carbonbelt-rds-sg}"
RDS_ENGINE_VERSION="${RDS_ENGINE_VERSION:-16}"   # major version; AWS picks latest minor

SSM_DB_PASSWORD_PARAM="${SSM_DB_PASSWORD_PARAM:-/carbonbelt/db-password}"
SSM_DJANGO_SECRET_PARAM="${SSM_DJANGO_SECRET_PARAM:-/carbonbelt/django-secret}"

# ── Derived ─────────────────────────────────────────────────────────────
ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
ECR_REGISTRY="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
ECR_URI="${ECR_REGISTRY}/${ECR_REPO}"
ECR_ACCESS_ROLE_ARN="arn:aws:iam::${ACCOUNT_ID}:role/${ECR_ACCESS_ROLE_NAME}"

echo "==> Account ${ACCOUNT_ID}, region ${AWS_REGION}"

# ── 1. SSM secrets (idempotent — generates only if missing) ─────────────
get_or_create_ssm_secret() {
  local param=$1
  local existing
  existing="$(aws ssm get-parameter \
                --name "$param" --with-decryption \
                --region "$AWS_REGION" \
                --query 'Parameter.Value' --output text 2>/dev/null || true)"
  if [ -n "${existing}" ] && [ "${existing}" != "None" ]; then
    printf '%s' "${existing}"
    return
  fi
  local fresh
  fresh="$(openssl rand -hex 32)"
  aws ssm put-parameter \
      --name "$param" --value "$fresh" --type SecureString \
      --region "$AWS_REGION" >/dev/null
  printf '%s' "${fresh}"
}

DB_PASSWORD="$(get_or_create_ssm_secret "${SSM_DB_PASSWORD_PARAM}")"
DJANGO_SECRET="$(get_or_create_ssm_secret "${SSM_DJANGO_SECRET_PARAM}")"
echo "==> SSM secrets ready"

# ── 2. RDS Security Group ───────────────────────────────────────────────
RDS_SG_ID="$(aws ec2 describe-security-groups \
  --group-names "${RDS_SG_NAME}" \
  --region "${AWS_REGION}" \
  --query 'SecurityGroups[0].GroupId' --output text 2>/dev/null || true)"

if [ -z "${RDS_SG_ID}" ] || [ "${RDS_SG_ID}" = "None" ]; then
  echo "==> Creating RDS security group ${RDS_SG_NAME}…"
  RDS_SG_ID="$(aws ec2 create-security-group \
    --group-name "${RDS_SG_NAME}" \
    --description "Carbonbelt RDS public access (testing only)" \
    --region "${AWS_REGION}" \
    --query 'GroupId' --output text)"

  # Public ingress on 5432. App Runner has dynamic egress IPs without a VPC
  # Connector, so we open it to 0.0.0.0/0. The DB password is the only
  # protection — make sure it stays in SSM. Do NOT use this configuration
  # for production. Switch to a VPC Connector + private RDS for prod.
  aws ec2 authorize-security-group-ingress \
      --group-id "${RDS_SG_ID}" \
      --protocol tcp --port 5432 --cidr 0.0.0.0/0 \
      --region "${AWS_REGION}" >/dev/null
fi
echo "==> RDS SG: ${RDS_SG_ID}"

# ── 3. RDS instance ─────────────────────────────────────────────────────
if ! aws rds describe-db-instances \
       --db-instance-identifier "${RDS_INSTANCE_ID}" \
       --region "${AWS_REGION}" >/dev/null 2>&1; then
  echo "==> Creating RDS Postgres ${RDS_INSTANCE_ID} (5–10 min on first run)…"
  aws rds create-db-instance \
    --db-instance-identifier "${RDS_INSTANCE_ID}" \
    --db-instance-class db.t3.micro \
    --engine postgres \
    --engine-version "${RDS_ENGINE_VERSION}" \
    --allocated-storage 20 \
    --storage-type gp3 \
    --master-username "${RDS_USERNAME}" \
    --master-user-password "${DB_PASSWORD}" \
    --db-name "${RDS_DB_NAME}" \
    --vpc-security-group-ids "${RDS_SG_ID}" \
    --publicly-accessible \
    --backup-retention-period 0 \
    --no-multi-az \
    --no-deletion-protection \
    --no-storage-encrypted \
    --region "${AWS_REGION}" >/dev/null

  echo "==> Waiting for RDS to become available…"
  aws rds wait db-instance-available \
      --db-instance-identifier "${RDS_INSTANCE_ID}" \
      --region "${AWS_REGION}"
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

# ── 4. ECR repo ─────────────────────────────────────────────────────────
if ! aws ecr describe-repositories \
       --repository-names "${ECR_REPO}" \
       --region "${AWS_REGION}" >/dev/null 2>&1; then
  echo "==> Creating ECR repo ${ECR_REPO}…"
  aws ecr create-repository \
      --repository-name "${ECR_REPO}" \
      --region "${AWS_REGION}" >/dev/null
fi

# ── 5. Build + push image ───────────────────────────────────────────────
echo "==> Logging in to ECR…"
aws ecr get-login-password --region "${AWS_REGION}" \
  | docker login --username AWS --password-stdin "${ECR_REGISTRY}" >/dev/null

echo "==> Building image (linux/amd64 — slow on Apple Silicon, that's normal)…"
docker build --platform linux/amd64 -t "${ECR_REPO}:latest" .

echo "==> Pushing image…"
docker tag "${ECR_REPO}:latest" "${ECR_URI}:latest"
docker push "${ECR_URI}:latest" >/dev/null
echo "==> Image pushed"

# ── 6. IAM role for App Runner ECR pull ─────────────────────────────────
if ! aws iam get-role --role-name "${ECR_ACCESS_ROLE_NAME}" >/dev/null 2>&1; then
  echo "==> Creating IAM role ${ECR_ACCESS_ROLE_NAME}…"
  aws iam create-role \
      --role-name "${ECR_ACCESS_ROLE_NAME}" \
      --assume-role-policy-document '{
        "Version": "2012-10-17",
        "Statement": [{
          "Effect": "Allow",
          "Principal": {"Service": "build.apprunner.amazonaws.com"},
          "Action": "sts:AssumeRole"
        }]
      }' >/dev/null

  aws iam attach-role-policy \
      --role-name "${ECR_ACCESS_ROLE_NAME}" \
      --policy-arn arn:aws:iam::aws:policy/service-role/AWSAppRunnerServicePolicyForECRAccess >/dev/null

  echo "==> Waiting 15s for IAM role propagation…"
  sleep 15
fi

# ── 7. App Runner ───────────────────────────────────────────────────────
build_source_config() {
  cat <<JSON
{
  "ImageRepository": {
    "ImageIdentifier": "${ECR_URI}:latest",
    "ImageConfiguration": {
      "Port": "8000",
      "RuntimeEnvironmentVariables": {
        "DJANGO_DEBUG": "False",
        "DJANGO_SECRET_KEY": "${DJANGO_SECRET}",
        "DB_NAME": "${RDS_DB_NAME}",
        "DB_USER": "${RDS_USERNAME}",
        "DB_PASSWORD": "${DB_PASSWORD}",
        "DB_HOST": "${DB_HOST}",
        "DB_PORT": "${DB_PORT}"
      }
    },
    "ImageRepositoryType": "ECR"
  },
  "AutoDeploymentsEnabled": false,
  "AuthenticationConfiguration": {
    "AccessRoleArn": "${ECR_ACCESS_ROLE_ARN}"
  }
}
JSON
}

SERVICE_ARN="$(aws apprunner list-services \
  --region "${AWS_REGION}" \
  --query "ServiceSummaryList[?ServiceName=='${APP_NAME}'].ServiceArn | [0]" \
  --output text 2>/dev/null || true)"

if [ -z "${SERVICE_ARN}" ] || [ "${SERVICE_ARN}" = "None" ]; then
  echo "==> Creating App Runner service ${APP_NAME}…"
  aws apprunner create-service \
    --region "${AWS_REGION}" \
    --service-name "${APP_NAME}" \
    --source-configuration "$(build_source_config)" \
    --instance-configuration "Cpu=${INSTANCE_CPU},Memory=${INSTANCE_MEMORY}" \
    --health-check-configuration "Protocol=HTTP,Path=/_health/,Interval=10,Timeout=5,HealthyThreshold=1,UnhealthyThreshold=5" \
    >/dev/null
  echo "==> Service creation kicked off (3–7 min for first deploy)."
else
  echo "==> Updating App Runner service env + image…"
  aws apprunner update-service \
      --region "${AWS_REGION}" \
      --service-arn "${SERVICE_ARN}" \
      --source-configuration "$(build_source_config)" \
      >/dev/null
  echo "==> Update kicked off."
fi

# ── 8. Print URL + status hint ──────────────────────────────────────────
sleep 3
URL="$(aws apprunner list-services \
  --region "${AWS_REGION}" \
  --query "ServiceSummaryList[?ServiceName=='${APP_NAME}'].ServiceUrl | [0]" \
  --output text)"

echo ""
echo "─────────────────────────────────────────────────────────"
if [ -n "${URL}" ] && [ "${URL}" != "None" ]; then
  echo "  Backend URL: https://${URL}"
fi
echo "  RDS endpoint: ${DB_HOST}:${DB_PORT} (db: ${RDS_DB_NAME})"
echo ""
echo "  Watch status:"
echo "    aws apprunner list-services --region ${AWS_REGION} \\"
echo "      --query \"ServiceSummaryList[?ServiceName=='${APP_NAME}'].Status\" --output text"
echo ""
echo "  When status == RUNNING:"
echo "    curl https://\${URL}/_health/   # → ok"
echo "─────────────────────────────────────────────────────────"
