/**
 * Seed inicial (idempotente): áreas, puestos base, preguntas base y usuarios demo.
 * Ejecutar con: npm run db:seed
 * En producción (SEED_DEMO=false) solo carga el catálogo: no crea usuarios demo
 * ni contraseñas. Lo corre el job de migraciones en cada despliegue.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { and, eq, isNull } from "drizzle-orm";
import { hashPassword } from "../auth/password";
import * as s from "./schema";

const client = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(client, { schema: s });

const AREAS = [
  {
    slug: "code",
    nombre: "CODE",
    descripcion: "Desarrollo de software y producto digital.",
    puestos: ["Full Stack Developer", "Lead Developer", "Jr. Developer"],
  },
  {
    slug: "influmedia",
    nombre: "INFLUMEDIA",
    descripcion: "Marketing de influencers y gestión de creadores.",
    puestos: ["Influencer Advisor", "Coordinator", "Manager"],
  },
  {
    slug: "smartds",
    nombre: "SMARTDS",
    descripcion: "Planeación de medios y análisis de datos.",
    puestos: ["Planner de medios", "Data Analyst"],
  },
];

const si_no = [
  { valor: "si", etiqueta: "Sí" },
  { valor: "no", etiqueta: "No" },
];

/** Preguntas base del sistema: fijas (sistema = true). RRHH agrega las demás desde el panel. */
const PREGUNTAS_BASE: (typeof s.preguntasBase.$inferInsert)[] = [
  { clave: "dpi", texto: "Número de DPI (CUI)", ayuda: "13 dígitos, tal como aparece en tu DPI.", tipo: "texto_corto", orden: 0 },
  { clave: "posee_vehiculo", texto: "¿Posee vehículo?", tipo: "si_no", opciones: si_no, orden: 1 },
  { clave: "zona_residencial", texto: "¿En qué zona reside?", ayuda: "Zona y municipio.", tipo: "texto_corto", orden: 2 },
  { clave: "cv", texto: "Adjunte su CV", ayuda: "PDF o Word, máximo 10 MB.", tipo: "archivo", orden: 3 },
  { clave: "pretension_salarial", texto: "¿Cuál es su pretensión salarial mensual?", tipo: "moneda", orden: 4 },
  {
    clave: "anios_experiencia_area",
    texto: "¿Cuántos años de experiencia tiene en puestos o áreas similares?",
    ayuda: "Solo experiencia relacionada con el puesto, no tiempo laboral total.",
    tipo: "numero",
    orden: 5,
  },
  { clave: "disponibilidad_inmediata", texto: "¿Tiene disponibilidad inmediata?", tipo: "si_no", opciones: si_no, orden: 6 },
  {
    clave: "horario_contacto",
    texto: "¿En qué horario podemos contactarle?",
    tipo: "opcion_multiple",
    opciones: [
      { valor: "manana", etiqueta: "Mañana (8:00–12:00)" },
      { valor: "tarde", etiqueta: "Tarde (12:00–17:00)" },
      { valor: "noche", etiqueta: "Noche (17:00–20:00)" },
    ],
    orden: 7,
  },
];

async function main() {
  await db.transaction(async (tx) => {
    // Áreas + puestos
    const areaIds: Record<string, string> = {};
    for (const a of AREAS) {
      const [row] = await tx
        .insert(s.areas)
        .values({ slug: a.slug, nombre: a.nombre, descripcion: a.descripcion })
        .onConflictDoUpdate({
          target: s.areas.slug,
          set: { nombre: a.nombre, descripcion: a.descripcion },
        })
        .returning({ id: s.areas.id });
      areaIds[a.slug] = row.id;

      await tx
        .insert(s.puestos)
        .values(a.puestos.map((nombre) => ({ areaId: row.id, nombre })))
        .onConflictDoNothing({ target: [s.puestos.areaId, s.puestos.nombre] });
    }

    // Preguntas base
    for (const p of PREGUNTAS_BASE) {
      await tx
        .insert(s.preguntasBase)
        .values({ ...p, sistema: true })
        .onConflictDoUpdate({
          target: s.preguntasBase.clave,
          set: { texto: p.texto, ayuda: p.ayuda, tipo: p.tipo, opciones: p.opciones, orden: p.orden, sistema: true },
        });
    }

    if (process.env.SEED_DEMO === "false") return;

    // Usuarios demo (el email es único sin distinguir mayúsculas)
    const usuarios: (typeof s.usuarios.$inferInsert)[] = [
      { email: "rrhh@empresa.local", nombre: "Admin RRHH", rol: "admin", cargo: "Recursos Humanos" },
      { email: "coord.dev@empresa.local", nombre: "Coordinador de Desarrollo", rol: "user", cargo: "Coordinador de Desarrollo", areaId: areaIds.code },
      { email: "manager.influ@empresa.local", nombre: "Manager Influmedia", rol: "user", cargo: "Manager", areaId: areaIds.influmedia },
      { email: "lead.smartds@empresa.local", nombre: "Lead SmartDS", rol: "user", cargo: "Lead de Medios", areaId: areaIds.smartds },
    ];
    for (const u of usuarios) {
      await tx
        .insert(s.usuarios)
        .values(u)
        .onConflictDoNothing();
    }

    // Contraseña de desarrollo solo para usuarios que aún no tienen una.
    const passwordDev = process.env.SEED_PASSWORD ?? "Rrhh2026!";
    await tx
      .update(s.usuarios)
      .set({ passwordHash: await hashPassword(passwordDev) })
      .where(and(isNull(s.usuarios.passwordHash), eq(s.usuarios.activo, true)));
  });

  const [conteo] = await db.execute<{ areas: number; puestos: number; preguntas: number; usuarios: number }>(sql`
    select
      (select count(*) from areas)::int as areas,
      (select count(*) from puestos)::int as puestos,
      (select count(*) from preguntas_base)::int as preguntas,
      (select count(*) from usuarios)::int as usuarios
  `);
  console.log("Seed completado:", conteo);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.end());
