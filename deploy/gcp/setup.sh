#!/usr/bin/env bash
# Infraestructura de RRHH en Google Cloud (una vez; se puede repetir sin romper nada).
#   En PROJECT_ID: APIs, Artifact Registry, cuenta de servicio y secretos.
#   En SHARED_PROJECT_ID: acceso de la cuenta de servicio al bucket.
# La base de datos y su acceso (cloudsql.client + secreto DATABASE_URL) los crea
# shared-resources (Terragrunt) al listar esta cuenta en consumer_service_accounts.
# No crea el servicio de Cloud Run (deploy.sh) ni el job de Scheduler (scheduler.sh).
source "$(dirname "$0")/lib.sh"

log "APIs en $PROJECT_ID"
gc services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com \
  cloudscheduler.googleapis.com secretmanager.googleapis.com sqladmin.googleapis.com \
  iam.googleapis.com logging.googleapis.com

log "Artifact Registry: $REPO"
gc artifacts repositories describe "$REPO" --location "$REGION" >/dev/null 2>&1 \
  || gc artifacts repositories create "$REPO" --location "$REGION" --repository-format docker --description "RRHH"

log "Cuenta de servicio: $RUN_SA_EMAIL"
gc iam service-accounts describe "$RUN_SA_EMAIL" >/dev/null 2>&1 \
  || gc iam service-accounts create "$RUN_SA" --display-name "RRHH (Cloud Run)"
gc projects add-iam-policy-binding "$PROJECT_ID" --member "serviceAccount:$RUN_SA_EMAIL" \
  --role roles/logging.logWriter --condition None >/dev/null

log "Bucket compartido gs://$BUCKET: Storage Object User para la cuenta de servicio"
gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" --project "$SHARED_PROJECT_ID" \
  --member "serviceAccount:$RUN_SA_EMAIL" --role roles/storage.objectUser >/dev/null

log "Secretos (Secret Manager en $PROJECT_ID)"
for s in "${SECRETS[@]}"; do
  gc secrets describe "$s" >/dev/null 2>&1 || gc secrets create "$s" --replication-policy automatic
  gc secrets add-iam-policy-binding "$s" --member "serviceAccount:$RUN_SA_EMAIL" \
    --role roles/secretmanager.secretAccessor >/dev/null
done
for s in "${SECRETS_ALEATORIOS[@]}"; do
  if [[ -z "$(gc secrets versions list "$s" --filter 'state=ENABLED' --format 'value(name)' --limit 1)" ]]; then
    openssl rand -base64 48 | tr -d '\n/+=' | head -c 48 | gc secrets versions add "$s" --data-file=- >/dev/null
    echo "  $s generado al azar (no se muestra)."
  fi
done

cat <<MSG

✔ Infraestructura lista.
  Falta cargar RESEND_API_KEY (una vez):
    read -rs CLAVE && printf '%s' "\$CLAVE" | gcloud --project $PROJECT_ID secrets versions add RESEND_API_KEY --data-file=- && unset CLAVE
  La base ($DB_NAME en $SQL_INSTANCE) debe existir en shared-resources con $RUN_SA_EMAIL
  en consumer_service_accounts (da cloudsql.client y acceso al secreto $DB_SECRET).

Siguiente: deploy/gcp/deploy.sh
MSG
