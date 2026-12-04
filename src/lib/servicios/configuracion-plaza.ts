/**
 * Configuración de una plaza por RRHH: preguntas extra del formulario de
 * postulación y evaluaciones (cuestionario, quiz de lectura, prueba técnica).
 * RRHH o el solicitante dueño de la plaza. Las respuestas esperadas y criterios nunca salen hacia el candidato.
 */
import "server-only";
import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/lib/db";
import { guardarArchivo } from "./archivos";
import { ErrorDominio, validar, type Actor, type Canal, type Tx } from "./plazas";

const SI_NO = [
  { valor: "si", etiqueta: "Sí" },
  { valor: "no", etiqueta: "No" },
];
const CERRADAS = ["cubierta", "cancelada", "rechazada"];

export type TipoPregunta = (typeof s.tipoPregunta.enumValues)[number];
export type TipoEvaluacion = (typeof s.tipoEvaluacion.enumValues)[number];


async function auditar(tx: Tx, actor: Actor, canal: Canal, accion: string, entidad: string, entidadId: string, detalle?: unknown) {
  await tx.insert(s.auditoria).values({ usuarioId: actor.id, canal, accion, entidad, entidadId, detalle: detalle ?? null });
}

/**
 * RRHH configura cualquier plaza; el solicitante, solo las suyas (son sus
 * puestos y sabe qué evaluar). Con `lectura` se permite ver aunque esté cerrada.
 */
async function plazaConfigurable(tx: Tx | typeof db, plazaId: string, actor: Actor, opts: { lectura?: boolean } = {}) {
  const [p] = await tx
    .select({ id: s.plazas.id, estado: s.plazas.estado, eliminadaEn: s.plazas.eliminadaEn, solicitanteId: s.plazas.solicitanteId })
    .from(s.plazas)
    .where(eq(s.plazas.id, plazaId))
    .limit(1);
  // Mismo error para "no existe" y "no es tuya".
  if (!p || p.eliminadaEn || (actor.rol !== "admin" && p.solicitanteId !== actor.id)) {
    throw new ErrorDominio("no_encontrado", "Plaza no encontrada");
  }
  if (!opts.lectura && CERRADAS.includes(p.estado)) throw new ErrorDominio("prohibido", "La plaza está cerrada; ya no se puede configurar");
  return p;
}

// ─── Validación ────────────────────────────────────────────────────────────

const Opcion = z.object({ valor: z.string().trim().min(1).max(80), etiqueta: z.string().trim().min(1).max(200) });

export { slugOpcion } from "@/lib/slug";

const conOpciones = (t: TipoPregunta) => t === "opcion_unica" || t === "opcion_multiple";

export function normalizarOpciones(tipo: TipoPregunta, opciones: { valor: string; etiqueta: string }[] | undefined) {
  if (tipo === "si_no") return SI_NO;
  if (!conOpciones(tipo)) return null;
  if (!opciones || opciones.length < 2) throw new ErrorDominio("invalido", "Las preguntas de opción necesitan al menos 2 opciones");
  const valores = new Set(opciones.map((o) => o.valor));
  if (valores.size !== opciones.length) throw new ErrorDominio("invalido", "Hay opciones repetidas");
  return opciones;
}

export const PreguntaExtraSchema = z.object({
  texto: z.string().trim().min(3).max(500),
  ayuda: z.string().trim().max(500).optional(),
  tipo: z.enum(s.tipoPregunta.enumValues),
  opciones: z.array(Opcion).max(20).optional(),
  obligatoria: z.boolean().default(false),
});
export type PreguntaExtraInput = z.input<typeof PreguntaExtraSchema>;

export const PreguntaEvaluacionSchema = z.object({
  id: z.uuid().optional(),
  texto: z.string().trim().min(3).max(2000),
  tipo: z.enum(s.tipoPregunta.enumValues).refine((t) => t !== "archivo", "Usa 'permite adjuntos' para pedir archivos"),
  opciones: z.array(Opcion).max(20).optional(),
  /** Valor(es) de la opción correcta (autocalificable). */
  respuestaCorrecta: z.union([z.string(), z.array(z.string())]).optional(),
  /** Referencia para preguntas abiertas (la usa la IA / RRHH). */
  respuestaEsperada: z.string().trim().max(5000).optional(),
  puntaje: z.coerce.number().min(0).max(1000).default(1),
  obligatoria: z.boolean().default(true),
});
export type PreguntaEvaluacionInput = z.input<typeof PreguntaEvaluacionSchema>;

export const EvaluacionSchema = z
  .object({
    tipo: z.enum(s.tipoEvaluacion.enumValues),
    titulo: z.string().trim().min(3).max(200),
    instrucciones: z.string().trim().max(10000).optional(),
    lectura: z.string().trim().max(50000).optional(),
    tiempoLimiteMinutos: z.coerce.number().int().min(1).max(600).optional(),
    diasParaEntregar: z.coerce.number().int().min(1).max(60).optional(),
    permiteAdjuntos: z.boolean().default(false),
    criteriosCalificacion: z.string().trim().max(10000).optional(),
    activa: z.boolean().default(true),
    preguntas: z.array(PreguntaEvaluacionSchema).max(100).default([]),
  })
  .superRefine((d, ctx) => {
    if (d.tipo === "quiz_lectura" && !d.lectura) {
      ctx.addIssue({ code: "custom", path: ["lectura"], message: "El quiz de lectura necesita el texto de la lectura" });
    }
    if (d.tipo !== "prueba_tecnica" && d.preguntas.length === 0) {
      ctx.addIssue({ code: "custom", path: ["preguntas"], message: "Agrega al menos una pregunta" });
    }
    if (d.tipo === "prueba_tecnica" && d.preguntas.length === 0 && !d.permiteAdjuntos) {
      ctx.addIssue({ code: "custom", path: ["permiteAdjuntos"], message: "La prueba técnica necesita preguntas o permitir adjuntar la entrega" });
    }
  });
export type EvaluacionInput = z.input<typeof EvaluacionSchema>;

function prepararPreguntaEvaluacion(p: z.output<typeof PreguntaEvaluacionSchema>, orden: number) {
  const opciones = normalizarOpciones(p.tipo, p.opciones);
  let correcta: string | string[] | null = null;
  if (opciones && p.respuestaCorrecta !== undefined && p.respuestaCorrecta.length > 0) {
    const valores = new Set(opciones.map((o) => o.valor));
    const lista = Array.isArray(p.respuestaCorrecta) ? p.respuestaCorrecta : [p.respuestaCorrecta];
    if (lista.some((v) => !valores.has(v))) {
      throw new ErrorDominio("invalido", `"${p.texto.slice(0, 40)}…": la respuesta correcta no está entre las opciones`);
    }
    if (p.tipo !== "opcion_multiple" && lista.length > 1) {
      throw new ErrorDominio("invalido", `"${p.texto.slice(0, 40)}…": solo puede haber una respuesta correcta`);
    }
    correcta = p.tipo === "opcion_multiple" ? lista : lista[0];
  }
  return {
    texto: p.texto,
    tipo: p.tipo,
    opciones,
    respuestaCorrecta: correcta,
    respuestaEsperada: p.respuestaEsperada || null,
    puntaje: String(p.puntaje),
    obligatoria: p.obligatoria,
    orden,
  };
}

// ─── Consultas ─────────────────────────────────────────────────────────────

/** Todo lo configurado en la plaza, con respuestas correctas (vista RRHH). */
export async function obtenerConfiguracion(actor: Actor, plazaId: string) {
  await plazaConfigurable(db, plazaId, actor, { lectura: true });
  const [preguntasExtra, evals] = await Promise.all([
    db.select().from(s.plazaPreguntas).where(eq(s.plazaPreguntas.plazaId, plazaId)).orderBy(asc(s.plazaPreguntas.orden)),
    db.select().from(s.evaluaciones).where(eq(s.evaluaciones.plazaId, plazaId)).orderBy(asc(s.evaluaciones.orden), asc(s.evaluaciones.creadoEn)),
  ]);
  const ids = evals.map((e) => e.id);
  const [preguntas, adjuntos, usos] = ids.length
    ? await Promise.all([
        db.select().from(s.evaluacionPreguntas).where(inArray(s.evaluacionPreguntas.evaluacionId, ids)).orderBy(asc(s.evaluacionPreguntas.orden)),
        db
          .select({ evaluacionId: s.evaluacionArchivos.evaluacionId, id: s.archivos.id, nombre: s.archivos.nombreOriginal, tamano: s.archivos.tamanoBytes })
          .from(s.evaluacionArchivos)
          .innerJoin(s.archivos, eq(s.archivos.id, s.evaluacionArchivos.archivoId))
          .where(inArray(s.evaluacionArchivos.evaluacionId, ids)),
        db
          .select({ evaluacionId: s.evaluacionAsignaciones.evaluacionId, total: sql<number>`count(*)::int` })
          .from(s.evaluacionAsignaciones)
          .where(inArray(s.evaluacionAsignaciones.evaluacionId, ids))
          .groupBy(s.evaluacionAsignaciones.evaluacionId),
      ])
    : [[], [], []];

  return {
    preguntasExtra,
    evaluaciones: evals.map((e) => ({
      ...e,
      preguntas: preguntas.filter((p) => p.evaluacionId === e.id),
      archivos: adjuntos.filter((a) => a.evaluacionId === e.id),
      asignaciones: usos.find((u) => u.evaluacionId === e.id)?.total ?? 0,
    })),
  };
}

// ─── Preguntas extra del formulario ────────────────────────────────────────

export async function agregarPreguntaExtra(actor: Actor, plazaId: string, input: PreguntaExtraInput, canal: Canal = "panel") {
  const d = validar(PreguntaExtraSchema, input);
  if (d.tipo === "archivo") throw new ErrorDominio("invalido", "El CV ya se pide en las preguntas base; no se admiten más archivos en el formulario");
  const opciones = normalizarOpciones(d.tipo, d.opciones);
  return db.transaction(async (tx) => {
    await plazaConfigurable(tx, plazaId, actor);
    const [{ max }] = await tx
      .select({ max: sql<number>`coalesce(max(${s.plazaPreguntas.orden}), 0)::int` })
      .from(s.plazaPreguntas)
      .where(eq(s.plazaPreguntas.plazaId, plazaId));
    const [fila] = await tx
      .insert(s.plazaPreguntas)
      .values({ plazaId, texto: d.texto, ayuda: d.ayuda || null, tipo: d.tipo, opciones, obligatoria: d.obligatoria, orden: max + 1 })
      .returning();
    await auditar(tx, actor, canal, "crear", "plaza_pregunta", fila.id, { plazaId });
    return fila;
  });
}

export async function eliminarPreguntaExtra(actor: Actor, preguntaId: string, canal: Canal = "panel") {
  return db.transaction(async (tx) => {
    const [p] = await tx.select().from(s.plazaPreguntas).where(eq(s.plazaPreguntas.id, preguntaId)).limit(1);
    if (!p) throw new ErrorDominio("no_encontrado", "Pregunta no encontrada");
    await plazaConfigurable(tx, p.plazaId, actor);
    // Las respuestas ya enviadas conservan el texto de la pregunta (preguntaTexto).
    await tx.delete(s.plazaPreguntas).where(eq(s.plazaPreguntas.id, preguntaId));
    await auditar(tx, actor, canal, "eliminar", "plaza_pregunta", preguntaId, { plazaId: p.plazaId, texto: p.texto });
    return { plazaId: p.plazaId };
  });
}

// ─── Evaluaciones ──────────────────────────────────────────────────────────

/** Crea o actualiza una evaluación con sus preguntas (las que no vengan se eliminan). */
export async function guardarEvaluacion(
  actor: Actor,
  plazaId: string,
  input: EvaluacionInput,
  opts: { evaluacionId?: string; canal?: Canal } = {},
) {
  const d = validar(EvaluacionSchema, input);
  const canal = opts.canal ?? "panel";
  const preguntas = d.preguntas.map((p, i) => ({ id: p.id, ...prepararPreguntaEvaluacion(p, i + 1) }));
  const datos = {
    tipo: d.tipo,
    titulo: d.titulo,
    instrucciones: d.instrucciones || null,
    lectura: d.tipo === "quiz_lectura" ? d.lectura || null : null,
    tiempoLimiteMinutos: d.tiempoLimiteMinutos ?? null,
    diasParaEntregar: d.diasParaEntregar ?? null,
    permiteAdjuntos: d.permiteAdjuntos,
    criteriosCalificacion: d.criteriosCalificacion || null,
    activa: d.activa,
  };

  return db.transaction(async (tx) => {
    await plazaConfigurable(tx, plazaId, actor);
    let evaluacionId = opts.evaluacionId;

    if (evaluacionId) {
      const [actual] = await tx.select({ plazaId: s.evaluaciones.plazaId }).from(s.evaluaciones).where(eq(s.evaluaciones.id, evaluacionId));
      if (!actual || actual.plazaId !== plazaId) throw new ErrorDominio("no_encontrado", "Evaluación no encontrada");
      await tx.update(s.evaluaciones).set(datos).where(eq(s.evaluaciones.id, evaluacionId));

      const conservar = preguntas.flatMap((p) => (p.id ? [p.id] : []));
      await tx
        .delete(s.evaluacionPreguntas)
        .where(
          and(
            eq(s.evaluacionPreguntas.evaluacionId, evaluacionId),
            conservar.length ? notInArray(s.evaluacionPreguntas.id, conservar) : undefined,
          ),
        );
    } else {
      const [{ max }] = await tx
        .select({ max: sql<number>`coalesce(max(${s.evaluaciones.orden}), 0)::int` })
        .from(s.evaluaciones)
        .where(eq(s.evaluaciones.plazaId, plazaId));
      const [nueva] = await tx.insert(s.evaluaciones).values({ plazaId, ...datos, orden: max + 1 }).returning({ id: s.evaluaciones.id });
      evaluacionId = nueva.id;
    }

    for (const { id, ...p } of preguntas) {
      if (id) {
        const r = await tx
          .update(s.evaluacionPreguntas)
          .set(p)
          .where(and(eq(s.evaluacionPreguntas.id, id), eq(s.evaluacionPreguntas.evaluacionId, evaluacionId)))
          .returning({ id: s.evaluacionPreguntas.id });
        if (r.length === 0) throw new ErrorDominio("invalido", "Una de las preguntas no pertenece a esta evaluación");
      } else {
        await tx.insert(s.evaluacionPreguntas).values({ evaluacionId, ...p });
      }
    }

    await auditar(tx, actor, canal, opts.evaluacionId ? "editar" : "crear", "evaluacion", evaluacionId, {
      plazaId,
      preguntas: preguntas.length,
    });
    return { id: evaluacionId };
  });
}

/** Si ya se asignó a candidatos solo se desactiva, para no perder sus respuestas. */
export async function eliminarEvaluacion(actor: Actor, evaluacionId: string, canal: Canal = "panel") {
  return db.transaction(async (tx) => {
    const [e] = await tx.select().from(s.evaluaciones).where(eq(s.evaluaciones.id, evaluacionId)).limit(1);
    if (!e) throw new ErrorDominio("no_encontrado", "Evaluación no encontrada");
    await plazaConfigurable(tx, e.plazaId, actor);
    const [{ total }] = await tx
      .select({ total: sql<number>`count(*)::int` })
      .from(s.evaluacionAsignaciones)
      .where(eq(s.evaluacionAsignaciones.evaluacionId, evaluacionId));
    if (total > 0) {
      await tx.update(s.evaluaciones).set({ activa: false }).where(eq(s.evaluaciones.id, evaluacionId));
      await auditar(tx, actor, canal, "desactivar", "evaluacion", evaluacionId, { asignaciones: total });
      return { plazaId: e.plazaId, desactivada: true };
    }
    await tx.delete(s.evaluaciones).where(eq(s.evaluaciones.id, evaluacionId));
    await auditar(tx, actor, canal, "eliminar", "evaluacion", evaluacionId, { plazaId: e.plazaId, titulo: e.titulo });
    return { plazaId: e.plazaId, desactivada: false };
  });
}

/** Adjunta archivos al enunciado (p. ej. la prueba técnica en PDF). */
export async function adjuntarArchivosEvaluacion(actor: Actor, evaluacionId: string, archivos: File[], canal: Canal = "panel") {
  if (archivos.length === 0) throw new ErrorDominio("invalido", "Selecciona al menos un archivo");
  const [e] = await db.select({ plazaId: s.evaluaciones.plazaId }).from(s.evaluaciones).where(eq(s.evaluaciones.id, evaluacionId));
  if (!e) throw new ErrorDominio("no_encontrado", "Evaluación no encontrada");
  await plazaConfigurable(db, e.plazaId, actor);

  return db.transaction(async (tx) => {
    for (const archivo of archivos) {
      const archivoId = await guardarArchivo(archivo, `evaluaciones/${evaluacionId}`, { usuarioId: actor.id, tx });
      await tx.insert(s.evaluacionArchivos).values({ evaluacionId, archivoId });
    }
    await auditar(tx, actor, canal, "adjuntar", "evaluacion", evaluacionId, { archivos: archivos.map((a) => a.name) });
    return { plazaId: e.plazaId };
  });
}

export async function quitarArchivoEvaluacion(actor: Actor, evaluacionId: string, archivoId: string, canal: Canal = "panel") {
  return db.transaction(async (tx) => {
    const [e] = await tx.select({ plazaId: s.evaluaciones.plazaId }).from(s.evaluaciones).where(eq(s.evaluaciones.id, evaluacionId));
    if (!e) throw new ErrorDominio("no_encontrado", "Evaluación no encontrada");
    await plazaConfigurable(tx, e.plazaId, actor);
    await tx
      .delete(s.evaluacionArchivos)
      .where(and(eq(s.evaluacionArchivos.evaluacionId, evaluacionId), eq(s.evaluacionArchivos.archivoId, archivoId)));
    await auditar(tx, actor, canal, "quitar_adjunto", "evaluacion", evaluacionId, { archivoId });
    return { plazaId: e.plazaId };
  });
}
