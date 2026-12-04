/**
 * Preguntas base: aplican al formulario de postulación de TODAS las plazas.
 * Las del sistema (DPI, vehículo, zona, CV…) son fijas. RRHH agrega, edita,
 * reordena y desactiva las suyas. Una pregunta con respuestas no se borra ni
 * cambia de tipo u opciones, para no romper el historial de los candidatos.
 */
import "server-only";
import { and, asc, eq, gt, lt, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { slugOpcion } from "@/lib/slug";
import { normalizarOpciones, PreguntaExtraSchema, type PreguntaExtraInput } from "./configuracion-plaza";
import { ErrorDominio, validar, type Actor, type Canal, type Tx } from "./plazas";

export type PreguntaBaseInput = PreguntaExtraInput;

function soloAdmin(actor: Actor) {
  if (actor.rol !== "admin") throw new ErrorDominio("prohibido", "Solo RRHH puede administrar las preguntas base");
}

async function auditar(tx: Tx, actor: Actor, canal: Canal, accion: string, entidadId: string, detalle?: unknown) {
  await tx.insert(s.auditoria).values({ usuarioId: actor.id, canal, accion, entidad: "pregunta_base", entidadId, detalle: detalle ?? null });
}

const respuestasDe = (tx: Tx | typeof db, preguntaId: string) =>
  tx
    .select({ total: sql<number>`count(*)::int` })
    .from(s.respuestas)
    .where(eq(s.respuestas.preguntaBaseId, preguntaId))
    .then(([r]) => r.total);

/** Carga una pregunta editable por RRHH (no del sistema). */
async function editable(tx: Tx, preguntaId: string) {
  const [p] = await tx.select().from(s.preguntasBase).where(eq(s.preguntasBase.id, preguntaId)).limit(1);
  if (!p) throw new ErrorDominio("no_encontrado", "Pregunta no encontrada");
  if (p.sistema) throw new ErrorDominio("prohibido", "Las preguntas del sistema no se pueden modificar");
  return p;
}

function validarEntrada(input: PreguntaBaseInput) {
  const d = validar(PreguntaExtraSchema, input);
  if (d.tipo === "archivo") throw new ErrorDominio("invalido", "El CV ya se pide en las preguntas del sistema; no se admiten más archivos");
  return { ...d, opciones: normalizarOpciones(d.tipo, d.opciones) };
}

/** Todas, en el orden del formulario, con cuántas respuestas tiene cada una. */
export async function listarPreguntasBase(actor: Actor) {
  soloAdmin(actor);
  return db
    .select({
      id: s.preguntasBase.id,
      clave: s.preguntasBase.clave,
      texto: s.preguntasBase.texto,
      ayuda: s.preguntasBase.ayuda,
      tipo: s.preguntasBase.tipo,
      opciones: s.preguntasBase.opciones,
      obligatoria: s.preguntasBase.obligatoria,
      orden: s.preguntasBase.orden,
      activa: s.preguntasBase.activa,
      sistema: s.preguntasBase.sistema,
      respuestas: sql<number>`(select count(*)::int from ${s.respuestas} where ${s.respuestas.preguntaBaseId} = ${s.preguntasBase.id})`,
    })
    .from(s.preguntasBase)
    .orderBy(asc(s.preguntasBase.orden), asc(s.preguntasBase.creadoEn));
}

export async function crearPreguntaBase(actor: Actor, input: PreguntaBaseInput, canal: Canal = "panel") {
  soloAdmin(actor);
  const d = validarEntrada(input);
  return db.transaction(async (tx) => {
    const [{ max }] = await tx.select({ max: sql<number>`coalesce(max(${s.preguntasBase.orden}), 0)::int` }).from(s.preguntasBase);
    // Clave estable y única para la IA / reportes: "rrhh_<texto>".
    const raiz = `rrhh_${slugOpcion(d.texto).slice(0, 40)}`;
    const [existe] = await tx.select({ id: s.preguntasBase.id }).from(s.preguntasBase).where(eq(s.preguntasBase.clave, raiz)).limit(1);
    const clave = existe ? `${raiz}_${Date.now().toString(36)}` : raiz;
    const [fila] = await tx
      .insert(s.preguntasBase)
      .values({
        clave,
        texto: d.texto,
        ayuda: d.ayuda || null,
        tipo: d.tipo,
        opciones: d.opciones,
        obligatoria: d.obligatoria,
        orden: max + 1,
      })
      .returning();
    await auditar(tx, actor, canal, "crear", fila.id, { texto: d.texto });
    return fila;
  });
}

export async function editarPreguntaBase(actor: Actor, preguntaId: string, input: PreguntaBaseInput, canal: Canal = "panel") {
  soloAdmin(actor);
  const d = validarEntrada(input);
  return db.transaction(async (tx) => {
    const antes = await editable(tx, preguntaId);
    if ((await respuestasDe(tx, preguntaId)) > 0) {
      const firma = (o: { valor: string; etiqueta: string }[] | null) => (o ?? []).map((x) => `${x.valor}=${x.etiqueta}`).join("|");
      const mismasOpciones = firma(antes.opciones) === firma(d.opciones);
      if (antes.tipo !== d.tipo || !mismasOpciones) {
        throw new ErrorDominio(
          "invalido",
          "Esta pregunta ya tiene respuestas: puedes cambiar el texto, la ayuda y si es obligatoria, pero no el tipo ni las opciones. Desactívala y crea otra.",
        );
      }
    }
    await tx
      .update(s.preguntasBase)
      .set({ texto: d.texto, ayuda: d.ayuda || null, tipo: d.tipo, opciones: d.opciones, obligatoria: d.obligatoria })
      .where(eq(s.preguntasBase.id, preguntaId));
    await auditar(tx, actor, canal, "editar", preguntaId, { texto: d.texto });
  });
}

export async function cambiarActivaPreguntaBase(actor: Actor, preguntaId: string, activa: boolean, canal: Canal = "panel") {
  soloAdmin(actor);
  return db.transaction(async (tx) => {
    await editable(tx, preguntaId);
    await tx.update(s.preguntasBase).set({ activa }).where(eq(s.preguntasBase.id, preguntaId));
    await auditar(tx, actor, canal, activa ? "activar" : "desactivar", preguntaId);
  });
}

/** Intercambia el orden con la pregunta de RRHH vecina (las del sistema quedan siempre arriba). */
export async function moverPreguntaBase(actor: Actor, preguntaId: string, direccion: "arriba" | "abajo", canal: Canal = "panel") {
  soloAdmin(actor);
  return db.transaction(async (tx) => {
    const p = await editable(tx, preguntaId);
    const arriba = direccion === "arriba";
    const [vecina] = await tx
      .select({ id: s.preguntasBase.id, orden: s.preguntasBase.orden })
      .from(s.preguntasBase)
      .where(and(eq(s.preguntasBase.sistema, false), arriba ? lt(s.preguntasBase.orden, p.orden) : gt(s.preguntasBase.orden, p.orden)))
      .orderBy(arriba ? sql`${s.preguntasBase.orden} desc` : asc(s.preguntasBase.orden))
      .limit(1);
    if (!vecina) return;
    await tx.update(s.preguntasBase).set({ orden: vecina.orden }).where(eq(s.preguntasBase.id, p.id));
    await tx.update(s.preguntasBase).set({ orden: p.orden }).where(eq(s.preguntasBase.id, vecina.id));
    await auditar(tx, actor, canal, "reordenar", preguntaId, { direccion });
  });
}

/** Solo si nadie la ha respondido; si no, hay que desactivarla. */
export async function eliminarPreguntaBase(actor: Actor, preguntaId: string, canal: Canal = "panel") {
  soloAdmin(actor);
  return db.transaction(async (tx) => {
    const p = await editable(tx, preguntaId);
    if ((await respuestasDe(tx, preguntaId)) > 0) {
      throw new ErrorDominio("invalido", "Esta pregunta ya tiene respuestas de candidatos: desactívala en lugar de eliminarla");
    }
    await tx.delete(s.preguntasBase).where(eq(s.preguntasBase.id, preguntaId));
    await auditar(tx, actor, canal, "eliminar", preguntaId, { texto: p.texto });
  });
}
