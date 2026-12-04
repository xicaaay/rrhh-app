# Estado del proyecto RRHH

> Última actualización: 2026-12-04 · Rama de trabajo: `dev` (ya en GitHub)

## Cómo levantarlo

```bash
npm install
npm run db:up        # Postgres 17 en Docker (contenedor rrhh-postgres, puerto 5435)
npm run db:migrate
npm run db:seed
npm run dev          # http://localhost:3002
```

Otros: `npm run db:studio` (ver datos), `npm run db:reset` (borra y reconstruye todo), `npm run db:generate -- --name <nombre>` (nueva migración tras cambiar el esquema).

Variables en `.env.local` (plantilla comentada en `.env.example`): `DATABASE_URL`, `APP_URL`, `EMPRESA_NOMBRE`, `TOKEN_SECRET` (enlaces de candidatos; obligatorio en producción), `RESEND_API_KEY` / `RESEND_FROM` / `RESEND_REPLY_TO` / `RESEND_WEBHOOK_SECRET`, `CRON_SECRET`, `STORAGE_DRIVER` (`local` o `gcs`), `STORAGE_LOCAL_DIR`, `GCS_BUCKET` / `GCS_PREFIX`, `SEED_PASSWORD` (opcional).

### Usuarios de prueba (seed)

Contraseña de desarrollo para todos: `Rrhh2026!`

| Correo | Rol | Área |
|---|---|---|
| rrhh@empresa.local | admin (RRHH) | — |
| coord.dev@empresa.local | user | CODE |
| manager.influ@empresa.local | user | INFLUMEDIA |
| lead.smartds@empresa.local | user | SMARTDS |

## Stack y decisiones

- Next.js 16.4 (App Router, `cacheComponents` activo → todo lo que lee sesión/BD/params va dentro de `<Suspense>`). Leer `node_modules/next/dist/docs/` antes de usar APIs de Next (ver `AGENTS.md`).
- PostgreSQL 17 + Drizzle ORM. Esquema en `src/lib/db/schema.ts`, migraciones en `drizzle/`.
- Auth: usuario y contraseña (scrypt), sesiones en BD (cookie `rrhh_sesion`, solo se guarda el hash). `src/proxy.ts` hace la verificación rápida (cookie); la real está en `src/lib/auth/dal.ts`.
- **Toda regla de negocio y permiso vive en `src/lib/servicios/`**. El panel (server actions en `src/app/actions/`) y el MCP (`src/lib/mcp/servidor.ts`) solo llaman a estos servicios.
- Archivos: `src/lib/storage/` con driver `local` (carpeta `storage/`, ignorada en git). GCS pendiente: implementar la misma interfaz `Storage` y usar `STORAGE_DRIVER=gcs`.
- Moneda por defecto GTQ. Salario fijo (solo mínimo) o rango (mínimo y máximo).

### Reglas acordadas con el usuario

- Roles: **admin** = RRHH, acceso total. **user** = solicitante: solo crea plazas para **su área** y solo ve **sus** plazas.
- RRHH aprueba, rechaza (con motivo) o pide ajustes (con motivo). El solicitante edita solo en `borrador` o `en_revision`.
- El solicitante **sí ve los candidatos** de sus plazas, pero **no** el análisis de IA (puntaje, recomendación, resumen) ni las notas internas.
- Las llamadas con IA del demo quedan para una fase posterior.
- 7 preguntas base para todas las plazas: vehículo, zona, CV, pretensión salarial, años en áreas similares, disponibilidad inmediata, horario de contacto (tabla `preguntas_base`).

Estados de plaza: `borrador → solicitada → (en_revision ↔ solicitada) → aprobada → publicada → en_proceso → cubierta`, más `rechazada` y `cancelada`. La máquina de estados está en `src/lib/servicios/plazas.ts` (`TRANSICIONES`).

## Hecho

| Paso | Estado | Commit |
|---|---|---|
| 1. Base de datos (23 tablas), seed, auth, servicio de plazas, panel conectado a BD | ✅ | `8b46385` |
| 2. Servidor MCP para Claude + pantalla "Conectar Claude" (tokens) | ✅ | `2768aa5` |
| 3. Evaluaciones y postulación pública | ✅ probado | `983cee3` |
| 4. Correos con Resend (+ webhook y recordatorios) | ✅ probado en modo sin clave | `983cee3` |
| 5. Driver de Google Cloud Storage | ✅ implementado, **sin probar** (faltan bucket/credenciales) | `983cee3` |
| 6. Gestión de usuarios + "Mi cuenta" | ✅ | `983cee3` |
| 7. Bloqueo tras entrega, reabrir/ajustar plazo por candidato, recordatorios 24 h y 2 h, avisos de 5 y 1 min, planificador interno | ✅ probado | ver `git log` |
| Limpieza: se eliminaron las pantallas del demo y `src/lib/data.ts` (siguen en la rama `demo`, commit `7efec53`) | ✅ | ver `git log` |

### Servidor MCP

- Endpoint `POST /api/mcp` (Streamable HTTP, sin estado), auth `Authorization: Bearer rrhh_…`. Tokens en `/conectar-claude`.
- `/conectar-claude`: al generar el token se muestran cuatro métodos con el token ya puesto: **conector personalizado de la app de Claude** (paso a paso: URL, nombre, "Clave de API"; requiere URL pública https), comando `claude mcp add`, `.mcp.json` y `claude_desktop_config.json` con `mcp-remote`. Botón **Confirmar** oculta token e instrucciones. El paso 2 muestra lo mismo con `<tu token>`.
- El endpoint acepta el token en `Authorization: Bearer …`, `Authorization: …` o `x-api-key` / `api-key` / `x-api-token` / `x-auth-token`.
- Pendiente: probar el conector personalizado de la app de Claude una vez desplegado (no se puede contra localhost).
- Solicitante: `catalogo`, `crear_plaza`, `listar_plazas`, `ver_plaza`, `editar_plaza`, `duplicar_plaza`, `cambiar_estado_plaza`, `listar_candidatos`, y para sus plazas `ver_configuracion_plaza`, `agregar_pregunta_formulario`, `guardar_evaluacion`.
- RRHH además: `eliminar_plaza`, `agregar_nota_interna`, `buscar_candidatos`, `expediente_candidato`, `guardar_analisis_candidato`, `ver_configuracion_plaza`, `agregar_pregunta_formulario`, `guardar_evaluacion`, `ver_candidato`, `enviar_evaluacion`, `cambiar_etapa_candidato`, `responder_duda_candidato`.
- Para claude.ai (web) haría falta OAuth: pendiente para cuando esté desplegado.

### Evaluaciones y postulación (paso 3)

- Servicios: `configuracion-plaza.ts` (preguntas extra + evaluaciones, solo RRHH), `postulaciones.ts` (portal público, enlace del candidato, ficha para RRHH/solicitante), `archivos.ts`.
- Panel: `/plazas/[id]/configuracion` (preguntas extra, evaluaciones, adjuntos del enunciado), editor en `/plazas/[id]/configuracion/evaluacion/…`. En el editor, las opciones correctas se marcan con `*` al inicio de la línea (autocalificación).
- `/postulaciones` (bandeja de candidatos de RRHH) y `/postulaciones/[id]` (ficha: respuestas, CV, enviar evaluación, calificar, cambiar etapa con aviso por correo, dudas, notas, enlace del candidato). El solicitante dueño ve la ficha sin IA, notas ni respuestas de evaluaciones.
- Público: `/empleos` (plazas `publicada` con fecha límite vigente), `/empleos/PLZ-0001` (formulario: datos + 7 preguntas base + extra + CV; `?fuente=linkedin` registra el origen).
- Enlace privado del candidato: `/portal/<token>` (estado, evaluaciones, dudas) y `/portal/<token>/evaluacion/<id>`. El token se deriva con HMAC (`TOKEN_SECRET`) de la postulación, así cada correo puede incluir el enlace; en BD solo va el hash. **Si cambia `TOKEN_SECRET`, los enlaces ya enviados dejan de funcionar.**
- Quiz cronometrado: lectura y preguntas se muestran solo al iniciar; avisos en pantalla a los 5 min y a 1 min (y cuenta regresiva en el título de la pestaña); al acabarse el tiempo se envía solo (se aceptan respuestas incompletas). Fecha límite = días para entregar desde el envío. Se marcan vencidas solas: por fecha límite o por cronómetro agotado (+2 min de gracia) sin enviar.
- **Una entrega no se puede modificar ni reenviar** salvo que RRHH la reabra desde la ficha del candidato ("Reabrir para el candidato") o con la herramienta MCP `reprogramar_evaluacion`. Al reabrir: nuevos días desde hoy, minutos propios para ese candidato (opcional; si no, los de la evaluación), cronómetro desde cero, calificación borrada, respuestas anteriores precargadas, correo al candidato y registro en auditoría. Si aún no la entregó, el mismo formulario solo ajusta el plazo/tiempo.
- Los días y minutos por defecto se editan en la evaluación (Formulario y evaluaciones → Editar); el ajuste por candidato vive en `evaluacion_asignaciones.tiempo_limite_minutos` (migración `0002`).
- Descargas: `/api/archivos/[id]` (panel, con permisos) y `/api/portal/[token]/archivos/[id]` (candidato).
- Límite de subida: 10 MB por archivo (`next.config.ts`: `serverActions.bodySizeLimit` y `proxyClientMaxBodySize` en 55 MB).

### Correos (paso 4)

- `src/lib/servicios/correos.ts` llama a la API de Resend con `fetch`. **Sin `RESEND_API_KEY` no envía nada**: el correo queda registrado (estado "Registrado") en `/correos` y se imprime en la consola del servidor.
- Se envían: confirmación de postulación, invitación a evaluación, recordatorio (< 24 h para vencer), cambio de etapa (opcional), respuesta a dudas, reenvío de enlace, y avisos internos (nueva solicitud → RRHH; cambio de estado → solicitante).
- Webhook: `POST /api/webhooks/resend` (firma Svix con `RESEND_WEBHOOK_SECRET`) → `correo_eventos` y estado del correo (no retrocede de estado).
- Recordatorios a quien no ha entregado: 24 h antes (si el plazo total es ≥ 36 h) y 2 h antes (si es ≥ 4 h), cada uno una sola vez por envío/reapertura.
- Planificador interno (`src/instrumentation.ts` → `src/lib/planificador.ts`): procesa vencimientos y recordatorios cada 10 min mientras el servidor esté encendido. En hosting serverless: `PLANIFICADOR_INTERNO=false` y llamar al cron externo `GET /api/cron/recordatorios` con `Authorization: Bearer <CRON_SECRET>`.

- Configurado: dominio `code.com.gt` verificado en Resend; remitente `Reclutamiento Code <reclutamiento@code.com.gt>`; respuestas (`RESEND_REPLY_TO`) a un buzón real mientras no exista `reclutamiento@`.
- Logo de Code en panel, login, portal público y correos (en correos solo si `APP_URL` es https). Color de marca `#7301D8`.

### Preguntas base (`/preguntas-base`, solo RRHH)

- Las 8 del sistema (`sistema = true`: DPI, vehículo, zona, CV, pretensión, experiencia, disponibilidad, horario) son fijas: no se editan, desactivan ni borran.
- RRHH agrega las suyas (también por MCP: `listar_preguntas_base`, `agregar_pregunta_base`, `activar_pregunta_base`). Con respuestas no se borran ni cambian tipo/opciones: se desactivan.
- DPI (`clave = "dpi"`): 13 dígitos, departamento 01–22; se guarda como `0000 00000 0000`. Solo lo ve RRHH en el panel; no se muestra al solicitante ni se envía a la IA (MCP / expediente).

### Duplicar y reabrir plazas

- **Duplicar** (botón en el detalle; MCP `duplicar_plaza`): crea una plaza nueva en borrador copiando datos, preguntas propias y evaluaciones activas (preguntas, respuestas correctas y adjuntos compartidos); no copia candidatos. RRHH duplica cualquiera; el solicitante, las suyas de su área. Lleva a editar la copia con aviso; desde ahí "Guardar y enviar a RRHH".
- **Reabrir** (solo RRHH): `cubierta → publicada` ("Reabrir y publicar"). Conserva los candidatos, limpia `cerrada_en` y una fecha límite vencida. Para la contratación que se cayó; para una nueva, duplicar.

### Roles, cierre, etiquetas y etapas (migración 0004)

- **RRHH crea plazas directo** (no "solicita"): "Crear y publicar", "Crear sin publicar" (queda aprobada) o borrador. MCP `crear_plaza`/`duplicar_plaza` con `publicar`.
- **El solicitante configura sus plazas**: preguntas extra y evaluaciones de las plazas que solicitó (panel y MCP), y ve respuestas y puntajes de evaluaciones de sus candidatos. Enviar evaluaciones, calificar y mover etapas sigue siendo de RRHH. Nunca ve IA, notas, correos ni DPI.
- **Cierre de plaza** (cubierta/cancelada): mensaje para postulantes (`plazas.mensaje_cierre`, texto sugerido editable) que se muestra en `/empleos/[codigo]` y en el portal de quien sigue en proceso; casilla (marcada por defecto) para enviarlo por correo (`cierre_plaza`) a quienes no están contratados/descartados/retirados. Reabrir lo borra.
- **Etiquetas internas** (`plazas.etiquetas`): URGENTE, BACKUP, REEMPLAZO, NUEVO PUESTO, TEMPORAL u otras (máx. 6). Se ven en lista y detalle; no las ve el candidato.
- **Filtros en `/plazas`**: estado, área (RRHH) y etiqueta, combinables.
- **Etapa del candidato**: mensaje sugerido por etapa (editable) y corregido el selector que volvía a la etapa anterior tras guardar.

### Despliegue en Google Cloud (preparado, sin aplicar)

- Proyecto propio `code-reclutamiento` (facturación: Cuenta General) con Cloud Run, job de migraciones, Artifact Registry y secretos (`TOKEN_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`). Base `rrhh-app` en la instancia compartida `sites-db` y bucket `rrhh-app-storage`, ambos en `code-crypto-shared`.
- `Dockerfile` (targets `runner` y `migrate`), `deploy/gcp/` (`setup.sh`, `deploy.sh`, `scheduler.sh`, `cloudbuild.yaml`, `config.env.example`) y scripts `npm run gcp:*`.
- El job de migraciones corre `scripts/migrar.mjs` y el seed con `SEED_DEMO=false` (catálogo sin usuarios demo). `/api/health` para la sonda de Cloud Run. Pool `DATABASE_POOL_MAX` (5). `PLANIFICADOR_INTERNO=false` + Cloud Scheduler cada 10 min.
- Probado en local: build de ambas imágenes, migraciones dos veces sobre base vacía (idempotente) y la app respondiendo.
- Solo se despliega `main` (deploy.sh lo exige y verifica que coincida con origin/main).
- Falta: base en shared-resources (PR + plan/apply + isolate), crear el proyecto, `setup`, cargar `RESEND_API_KEY`, `deploy`, `scheduler` y el primer usuario admin.

## Pendiente (en orden sugerido)

1. **Resend**: registrar el webhook cuando haya URL pública (`/api/webhooks/resend` + `RESEND_WEBHOOK_SECRET`). Crear el buzón real para respuestas y cambiar `RESEND_REPLY_TO`.
2. **Cron** (solo si se despliega en serverless): ver planificador arriba.
3. **GCS**: crear un bucket privado y una cuenta de servicio con el rol "Storage Object User", configurar `STORAGE_DRIVER=gcs` y `GCS_BUCKET`, y probarlo.
4. Despliegue + OAuth para conectar claude.ai (web) al MCP.
5. Fase posterior: llamadas con IA.
6. Mejoras posibles: fecha límite de postulación editable desde el panel; limpieza de archivos huérfanos en storage; límite de envíos por IP en el formulario público; usar el DPI para detectar postulaciones duplicadas con otro correo.

## Notas

- La base local tiene datos de prueba: PLZ-0001 (publicada, con una pregunta extra y el quiz "Comprensión de requerimientos"), PLZ-0002 (aprobada, creada vía MCP), la candidata "Ana López" y el candidato "Persona Prueba E2E" (en entrevista, quiz calificado, duda respondida). `npm run db:reset` la deja limpia.
- Si el puerto 3000 está ocupado, `next dev` usa otro (p. ej. 3002); los enlaces de los correos usan `APP_URL`.
- Al cambiar el esquema: editar `schema.ts` → `npm run db:generate -- --name <nombre>` → `npm run db:migrate`. Los nombres de constraints deben tener ≤ 63 caracteres (Postgres los recorta).
- Para probar servicios fuera de Next: `npx tsx --conditions=react-server --tsconfig tsconfig.json <script>` (por el paquete `server-only`).
