import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Durante `next build` (imagen de Docker) no hay base: postgres no conecta hasta la
// primera consulta, así que basta una URL de relleno para poder importar el módulo.
const enBuild = process.env.NEXT_PHASE === "phase-production-build";
const url = process.env.DATABASE_URL ?? (enBuild ? "postgres://build@localhost:5432/build" : undefined);
if (!url) throw new Error("DATABASE_URL no está definida");

// Reutiliza la conexión entre recargas de `next dev`.
const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };
// Pool pequeño: la instancia compartida sites-db admite ~25 conexiones entre todos los proyectos.
const max = Number(process.env.DATABASE_POOL_MAX ?? 5) || 5;
const client = globalForDb.pgClient ?? postgres(url, { max });
if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle(client, { schema });
export { schema };
