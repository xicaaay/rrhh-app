#!/usr/bin/env bash
# Despliegue de RRHH en Cloud Run:
#   1) Cloud Build construye las imágenes (app + migraciones) con el commit actual
#   2) Cloud Run Job aplica las migraciones y el catálogo, y se espera a que terminen
#   3) Nueva revisión del servicio y prueba de /api/health
# Uso: deploy/gcp/deploy.sh                         (despliega main = origin/main; exige árbol limpio)
#      SKIP_BUILD=1 TAG=abc1234 deploy/gcp/deploy.sh (reutiliza imágenes ya construidas)
source "$(dirname "$0")/lib.sh"
cd "$ROOT"

# Solo se despliega main, y exactamente lo que está publicado en origin/main.
if [[ -z "${TAG:-}" ]]; then
  if [[ "$(git branch --show-current)" != "main" ]]; then
    echo "Solo se despliega desde la rama main (estás en $(git branch --show-current))." >&2
    exit 1
  fi
  if [[ -n "$(git status --porcelain)" ]]; then
    echo "Hay cambios sin commit: despliega siempre un commit conocido." >&2
    exit 1
  fi
  git fetch -q origin main
  if [[ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]]; then
    echo "Tu main local no coincide con origin/main: haz pull/push antes de desplegar." >&2
    exit 1
  fi
  TAG="$(git rev-parse --short HEAD)"
fi
APP_IMAGE="$IMAGE_BASE/app:$TAG"
MIGRATE_IMAGE="$IMAGE_BASE/migrate:$TAG"
URL="$(url_app)"
DB_SECRET_REF="projects/$(numero_proyecto "$SHARED_PROJECT_ID")/secrets/$DB_SECRET:latest"

if [[ "${SKIP_BUILD:-0}" != "1" ]]; then
  log "Cloud Build: imágenes $TAG"
  gc builds submit --region "$REGION" --config deploy/gcp/cloudbuild.yaml \
    --substitutions "_IMAGE_BASE=$IMAGE_BASE,_TAG=$TAG" .
fi

# Variables no secretas en YAML (evita problemas con comas y espacios)
ENV_FILE="$(mktemp)"
trap 'rm -f "$ENV_FILE"' EXIT
cat >"$ENV_FILE" <<YAML
APP_URL: "$URL"
EMPRESA_NOMBRE: "${EMPRESA_NOMBRE:-Code}"
RESEND_FROM: "${RESEND_FROM:-}"
RESEND_REPLY_TO: "${RESEND_REPLY_TO:-}"
STORAGE_DRIVER: "gcs"
GCS_BUCKET: "$BUCKET"
GCS_PREFIX: "${GCS_PREFIX:-rrhh}"
DATABASE_POOL_MAX: "${DATABASE_POOL_MAX:-5}"
PLANIFICADOR_INTERNO: "false"
YAML

SECRET_FLAGS="DATABASE_URL=$DB_SECRET_REF"
for s in "${SECRETS[@]}"; do SECRET_FLAGS+=",${s}=${s}:latest"; done

log "Migraciones (Cloud Run Job $MIGRATE_JOB)"
gc run jobs deploy "$MIGRATE_JOB" --region "$REGION" --image "$MIGRATE_IMAGE" \
  --service-account "$RUN_SA_EMAIL" --set-cloudsql-instances "$SQL_CONNECTION" \
  --set-secrets "DATABASE_URL=$DB_SECRET_REF" --max-retries 0 --task-timeout 600s
gc run jobs execute "$MIGRATE_JOB" --region "$REGION" --wait

log "Servicio $SERVICE ($APP_IMAGE)"
# --allow-unauthenticated: portal público de empleos, candidatos y MCP; el panel tiene su propio login.
gc run deploy "$SERVICE" --region "$REGION" --image "$APP_IMAGE" \
  --service-account "$RUN_SA_EMAIL" --add-cloudsql-instances "$SQL_CONNECTION" \
  --env-vars-file "$ENV_FILE" --set-secrets "$SECRET_FLAGS" \
  --execution-environment gen2 --cpu-boost --cpu 1 --memory 1Gi --concurrency 40 --timeout 300 \
  --min-instances "${MIN_INSTANCES:-0}" --max-instances "${MAX_INSTANCES:-2}" \
  --port 8080 --startup-probe "httpGet.path=/api/health,initialDelaySeconds=0,periodSeconds=5,failureThreshold=24,timeoutSeconds=3" \
  --allow-unauthenticated

REAL="$(gc run services describe "$SERVICE" --region "$REGION" --format 'value(status.url)')"
log "Listo: $REAL (revisión $TAG)"
curl -fsS "$REAL/api/health" && echo
[[ "$REAL" == "$URL" ]] || echo "⚠ APP_URL ($URL) no coincide con la URL del servicio ($REAL): ajusta APP_URL en config.env y redespliega."
