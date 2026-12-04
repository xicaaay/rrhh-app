#!/usr/bin/env bash
# Cloud Scheduler → /api/cron/recordatorios cada 10 min (evaluaciones vencidas y recordatorios),
# con "Authorization: Bearer CRON_SECRET". Crea o actualiza el job; se puede repetir.
source "$(dirname "$0")/lib.sh"

CRON_SECRET="$(gc secrets versions access latest --secret CRON_SECRET)"
[[ -n "$CRON_SECRET" ]] || { echo "CRON_SECRET vacío en Secret Manager" >&2; exit 1; }
NOMBRE=rrhh-recordatorios
URI="$(url_app)/api/cron/recordatorios"

if gc scheduler jobs describe "$NOMBRE" --location "$REGION" >/dev/null 2>&1; then
  accion=update; headers=(--update-headers "Authorization=Bearer $CRON_SECRET")
else
  accion=create; headers=(--headers "Authorization=Bearer $CRON_SECRET")
fi
log "$accion $NOMBRE → $URI"
gc scheduler jobs "$accion" http "$NOMBRE" --location "$REGION" \
  --schedule "*/10 * * * *" --time-zone "${SCHEDULER_TZ:-America/Guatemala}" \
  --uri "$URI" --http-method POST "${headers[@]}" \
  --attempt-deadline 120s --max-retry-attempts 0
unset CRON_SECRET
echo "✔ Job listo. Si rotas CRON_SECRET, vuelve a correr este script."
