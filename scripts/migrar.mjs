/**
 * Aplica las migraciones de Drizzle (carpeta ./drizzle) con DATABASE_URL.
 * Lo usa el job de migraciones de Cloud Run antes de cada despliegue.
 * Acepta el socket de Cloud SQL: postgresql://u:p@localhost/db?host=/cloudsql/PROYECTO:REGION:INSTANCIA
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL no está definida");
  process.exit(1);
}
const client = postgres(url, { max: 1, onnotice: () => {} });
try {
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  console.log("Migraciones aplicadas.");
} finally {
  await client.end();
}
