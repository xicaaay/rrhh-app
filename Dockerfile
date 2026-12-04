# syntax=docker/dockerfile:1.7
# RRHH: imagen para Cloud Run (Next.js 16 standalone) + imagen de migraciones (Cloud Run Job).
#   docker build --target runner  -t rrhh-app .          → servicio web
#   docker build --target migrate -t rrhh-app-migrate .  → migraciones de Drizzle + catálogo
# La imagen NO lleva secretos: todo se inyecta en tiempo de ejecución (Secret Manager / variables de Cloud Run).

ARG NODE_VERSION=24
FROM node:${NODE_VERSION}-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update -y \
 && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ── Dependencias (incluye las de desarrollo: tsx para el seed) ──
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# ── Build ──
FROM deps AS build
COPY . .
RUN npm run build

# ── Migraciones: job que corre antes de enrutar tráfico a la nueva revisión ──
# Aplica ./drizzle y carga el catálogo (áreas, puestos, preguntas base) sin usuarios demo.
FROM deps AS migrate
COPY drizzle ./drizzle
COPY scripts ./scripts
COPY src/lib ./src/lib
COPY tsconfig.json ./
ENV NODE_ENV=production \
    SEED_DEMO=false \
    NPM_CONFIG_UPDATE_NOTIFIER=false
USER node
CMD ["sh", "-c", "node scripts/migrar.mjs && npx tsx src/lib/db/seed.ts"]

# ── Runtime: solo la salida standalone ──
FROM base AS runner
ENV NODE_ENV=production \
    PORT=8080 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 8080
CMD ["node", "server.js"]
