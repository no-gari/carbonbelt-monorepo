#!/usr/bin/env bash
#
# Tear down everything deploy-aws.sh created:
#   - App Runner service
#   - RDS instance (data lost!)
#   - RDS Security Group
#   - ECR repo + images
#   - IAM role
#   - SSM Parameter Store entries (DB password, Django secret)
#
# Usage:
#   AWS_REGION=us-east-1 ./scripts/destroy-aws.sh

set -euo pipefail

AWS_REGION="${AWS_REGION:-us-east-1}"
APP_NAME="${APP_NAME:-carbonbelt-backend}"
ECR_REPO="${ECR_REPO:-carbonbelt-backend}"
ECR_ACCESS_ROLE_NAME="${ECR_ACCESS_ROLE_NAME:-AppRunnerECRAccessRole-carbonbelt}"
RDS_INSTANCE_ID="${RDS_INSTANCE_ID:-carbonbelt-db}"
RDS_SG_NAME="${RDS_SG_NAME:-carbonbelt-rds-sg}"
SSM_DB_PASSWORD_PARAM="${SSM_DB_PASSWORD_PARAM:-/carbonbelt/db-password}"
SSM_DJANGO_SECRET_PARAM="${SSM_DJANGO_SECRET_PARAM:-/carbonbelt/django-secret}"

echo "This will delete (in ${AWS_REGION}):"
echo "  - App Runner service: ${APP_NAME}"
echo "  - RDS instance:       ${RDS_INSTANCE_ID}  ⚠️  data lost!"
echo "  - RDS SG:             ${RDS_SG_NAME}"
echo "  - ECR repo + images:  ${ECR_REPO}"
echo "  - IAM role:           ${ECR_ACCESS_ROLE_NAME}"
echo "  - SSM params:         ${SSM_DB_PASSWORD_PARAM}, ${SSM_DJANGO_SECRET_PARAM}"
echo ""
read -r -p "Type 'yes' to proceed: " confirm
[ "${confirm}" = "yes" ] || { echo "Aborted."; exit 1; }

# ── 1. App Runner first (releases its hold on the image) ────────────────
SERVICE_ARN="$(aws apprunner list-services \
  --region "${AWS_REGION}" \
  --query "ServiceSummaryList[?ServiceName=='${APP_NAME}'].ServiceArn | [0]" \
  --output text 2>/dev/null || true)"

if [ -n "${SERVICE_ARN}" ] && [ "${SERVICE_ARN}" != "None" ]; then
  echo "==> Deleting App Runner service…"
  aws apprunner delete-service \
      --service-arn "${SERVICE_ARN}" \
      --region "${AWS_REGION}" >/dev/null
  echo "==> Waiting for App Runner to disappear…"
  while aws apprunner describe-service \
          --service-arn "${SERVICE_ARN}" \
          --region "${AWS_REGION}" >/dev/null 2>&1; do
    sleep 10
  done
fi

# ── 2. RDS (slow — 5–10 min) ────────────────────────────────────────────
if aws rds describe-db-instances \
     --db-instance-identifier "${RDS_INSTANCE_ID}" \
     --region "${AWS_REGION}" >/dev/null 2>&1; then
  echo "==> Deleting RDS instance (skipping final snapshot)…"
  aws rds delete-db-instance \
      --db-instance-identifier "${RDS_INSTANCE_ID}" \
      --skip-final-snapshot \
      --delete-automated-backups \
      --region "${AWS_REGION}" >/dev/null
  echo "==> Waiting for RDS deletion (5–10 min)…"
  aws rds wait db-instance-deleted \
      --db-instance-identifier "${RDS_INSTANCE_ID}" \
      --region "${AWS_REGION}"
fi

# ── 3. RDS Security Group (must come AFTER RDS is gone) ─────────────────
RDS_SG_ID="$(aws ec2 describe-security-groups \
  --group-names "${RDS_SG_NAME}" \
  --region "${AWS_REGION}" \
  --query 'SecurityGroups[0].GroupId' --output text 2>/dev/null || true)"

if [ -n "${RDS_SG_ID}" ] && [ "${RDS_SG_ID}" != "None" ]; then
  echo "==> Deleting RDS SG ${RDS_SG_NAME}…"
  aws ec2 delete-security-group \
      --group-id "${RDS_SG_ID}" \
      --region "${AWS_REGION}" >/dev/null
fi

# ── 4. ECR ──────────────────────────────────────────────────────────────
if aws ecr describe-repositories \
     --repository-names "${ECR_REPO}" \
     --region "${AWS_REGION}" >/dev/null 2>&1; then
  echo "==> Deleting ECR repo (and all images)…"
  aws ecr delete-repository \
      --repository-name "${ECR_REPO}" \
      --region "${AWS_REGION}" \
      --force >/dev/null
fi

# ── 5. IAM role ─────────────────────────────────────────────────────────
if aws iam get-role --role-name "${ECR_ACCESS_ROLE_NAME}" >/dev/null 2>&1; then
  echo "==> Detaching policy + deleting IAM role…"
  aws iam detach-role-policy \
      --role-name "${ECR_ACCESS_ROLE_NAME}" \
      --policy-arn arn:aws:iam::aws:policy/service-role/AWSAppRunnerServicePolicyForECRAccess \
      >/dev/null 2>&1 || true
  aws iam delete-role --role-name "${ECR_ACCESS_ROLE_NAME}" >/dev/null
fi

# ── 6. SSM parameters ───────────────────────────────────────────────────
aws ssm delete-parameter --name "${SSM_DB_PASSWORD_PARAM}"     --region "${AWS_REGION}" >/dev/null 2>&1 || true
aws ssm delete-parameter --name "${SSM_DJANGO_SECRET_PARAM}"   --region "${AWS_REGION}" >/dev/null 2>&1 || true

echo "==> Done."
