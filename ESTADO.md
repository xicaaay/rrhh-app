# Estado del proyecto RRHH

> Última actualización: 2026-12-03 · Rama de trabajo: `dev`

## Cómo levantarlo

```bash
npm install
npm run db:up        # Postgres 17 en Docker (contenedor rrhh-postgres, puerto 5435)
npm run db:migrate
npm run db:seed
npm run dev          # http://localhost:3000
```

Otros: `npm run db:studio` (ver datos), `npm run db:reset` (borra y reconstruye todo), `npm run db:generate -- --name <nombre>` (nueva migración tras cambiar el esquema).

Variables en `.env.local` (plantilla en `.env.example`): `DATABASE_URL`, `APP_URL`, `STORAGE_DRIVER=local`, `STORAGE_LOCAL_DIR`, `RESEND_API_KEY` (vacía aún), `SEED_PASSWORD` (opcional).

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
| Base de datos (23 tablas), seed, auth, servicio de plazas, panel conectado a BD (resumen, listado, solicitud, detalle, edición, aprobaciones, notas internas) | ✅ | `8b46385` |
| Servidor MCP para Claude + pantalla "Conectar Claude" (tokens) | ✅ probado | **sin commit** |

### Servidor MCP (paso 2)

- Endpoint `POST /api/mcp` (Streamable HTTP, sin estado), auth `Authorization: Bearer rrhh_…`.
- Tokens: se crean en `/conectar-claude` (se muestran una vez, vencen a los 90 días, revocables, máximo 5 activos).
- Herramientas del solicitante: `catalogo`, `crear_plaza`, `listar_plazas`, `ver_plaza`, `editar_plaza`, `cambiar_estado_plaza`, `listar_candidatos`.
- Herramientas extra para RRHH: `eliminar_plaza`, `agregar_nota_interna`, `buscar_candidatos`, `expediente_candidato`, `guardar_analisis_candidato`.
- Conectar desde Claude Code: `claude mcp add --transport http rrhh http://localhost:3000/api/mcp --header "Authorization: Bearer <token>"`.
- Para claude.ai (web) haría falta OAuth: pendiente para cuando esté desplegado.

## Pendiente (en orden sugerido)

1. **Hacer commit del paso 2** en `dev`. `dev` aún no está en GitHub (`git push -u origin dev`).
2. **Paso 3 – Evaluaciones y postulación pública**
   - UI para RRHH: configurar por plaza las preguntas extra (`plaza_preguntas`) y las evaluaciones (`evaluaciones`: `cuestionario`, `quiz_lectura` con instrucciones + lectura + preguntas, `prueba_tecnica` con archivos adjuntos, días para entregar y tiempo límite).
   - Página pública `/empleos` real (hoy usa datos del demo) + formulario de postulación: preguntas base + extra + CV (usar `src/lib/storage`).
   - Enlace privado del candidato (`postulaciones.token_acceso_hash`) para ver estado, responder evaluaciones y enviar dudas (`consultas`).
   - Herramientas MCP para configurar evaluaciones.
3. **Paso 4 – Correos con Resend**: confirmación de postulación, invitación a evaluación, recordatorios, cambios de estado y avisos al solicitante. Webhook de Resend → tablas `correos` y `correo_eventos`.
4. Driver de Google Cloud Storage para archivos.
5. Gestión de usuarios desde el panel (hoy solo por seed): crear usuarios, asignar área y rol, cambiar contraseña.
6. Fase posterior: llamadas con IA.

## Pendiente de decisión del usuario

- Las pantallas del demo (`/areas`, `/candidatos`, `/llamadas`, `/automatizaciones`, `/nueva-plaza`, `/publicar`, y `src/lib/data.ts`) siguen en el código con datos de ejemplo, pero fuera del menú. ¿Borrarlas de `dev`? (Quedan guardadas en la rama `demo`, commit `7efec53`.)

## Notas

- La base local tiene datos de prueba: PLZ-0001 (publicada), PLZ-0002 (aprobada, creada vía MCP) y la candidata "Ana López" con un quiz de lectura respondido y un análisis de IA guardado. `npm run db:reset` la deja limpia.
- Al cambiar el esquema: editar `schema.ts` → `npm run db:generate -- --name <nombre>` → `npm run db:migrate`. Los nombres de constraints deben tener ≤ 63 caracteres (Postgres los recorta).
- Para probar servicios fuera de Next: `npx tsx --conditions=react-server --tsconfig tsconfig.json <script>` (por el paquete `server-only`).
