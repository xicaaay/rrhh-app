#!/usr/bin/env bash
# Utilidades comunes de los scripts de despliegue de RRHH.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"

if [[ ! -f "$HERE/config.env" ]]; then
  echo "Falta deploy/gcp/config.env. Copia config.env.example y ajústalo." >&2
  exit 1
fi
# shellcheck disable=SC1091
source "$HERE/config.env"

: "${PROJECT_ID:?}" "${REGION:?}" "${SERVICE:?}" "${MIGRATE_JOB:?}" "${REPO:?}" "${RUN_SA:?}"
: "${SHARED_PROJECT_ID:?}" "${SQL_INSTANCE:?}" "${DB_NAME:?}" "${BUCKET:?}"

RUN_SA_EMAIL="${RUN_SA}@${PROJECT_ID}.iam.gserviceaccount.com"
SQL_CONNECTION="${SHARED_PROJECT_ID}:${REGION}:${SQL_INSTANCE}"
IMAGE_BASE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}"
# Secreto creado por shared-resources con la URL por socket de Cloud SQL
DB_SECRET="${SQL_INSTANCE}-${DB_NAME}-database-url"

# Secretos propios de la app (en PROJECT_ID). DATABASE_URL vive en el proyecto compartido.
SECRETS=(TOKEN_SECRET CRON_SECRET RESEND_API_KEY)
# Se generan al azar en setup.sh si aún no tienen valor
SECRETS_ALEATORIOS=(TOKEN_SECRET CRON_SECRET)

gc() { gcloud --project "$PROJECT_ID" "$@"; }
log() { printf '\n▶ %s\n' "$*"; }

numero_proyecto() { gcloud projects describe "$1" --format 'value(projectNumber)'; }

# URL pública: APP_URL si está definida; si no, la URL por defecto de Cloud Run.
url_app() {
  if [[ -n "${APP_URL:-}" ]]; then echo "${APP_URL%/}"; return; fi
  echo "https://${SERVICE}-$(numero_proyecto "$PROJECT_ID").${REGION}.run.app"
}
