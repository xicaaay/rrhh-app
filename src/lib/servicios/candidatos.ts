/**
 * Candidatos / postulaciones: expediente completo para análisis de IA (solo RRHH).
 */
import "server-only";
import { and, asc, eq, ilike, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/lib/db";
import { ErrorDominio, type Actor, type Canal } from "./plazas";

function soloAdmin(actor: Actor) {
  if (actor.rol !== "admin") throw new ErrorDominio("prohibido", "Solo RRHH puede ver el expediente de candidatos");
}

/** Busca postulaciones por nombre o correo del candidato (opcionalmente en una plaza). */
export async function buscarCandidatos(actor: Actor, texto: string, plazaId?: string) {
  soloAdmin(actor);
  const patron = `%${texto.trim()}%`;
  return db
    .select({
      postulacionId: s.postulaciones.id,
      candidato: s.candidatos.nombre,
      email: s.candidatos.email,
      plaza: s.plazas.titulo,
      codigoPlaza: s.plazas.codigo,
      etapa: s.postulaciones.etapa,
      puntajeIa: s.postulaciones.puntajeIa,
      aplicoEn: s.postulaciones.aplicoEn,
    })
    .from(s.postulaciones)
    .innerJoin(s.candidatos, eq(s.candidatos.id, s.postulaciones.candidatoId))
    .innerJoin(s.plazas, eq(s.plazas.id, s.postulaciones.plazaId))
    .where(
      and(
        isNull(s.plazas.eliminadaEn),
        or(ilike(s.candidatos.nombre, patron), ilike(s.candidatos.email, patron)),
        plazaId ? eq(s.postulaciones.plazaId, plazaId) : undefined,
      ),
    )
    .orderBy(asc(s.candidatos.nombre))
    .limit(25);
}

/**
 * Todo lo necesario para evaluar a un candidato contra la plaza:
 * descripción del puesto, notas internas de RRHH, respuestas del formulario
 * y de cada evaluación (con respuesta esperada / correcta y criterios).
 */
export async function obtenerExpediente(actor: Actor, postulacionId: string) {
  soloAdmin(actor);
  const [post] = await db
    .select({
      postulacion: s.postulaciones,
      candidato: s.candidatos,
    })
    .from(s.postulaciones)
    .innerJoin(s.candidatos, eq(s.candidatos.id, s.postulaciones.candidatoId))
    .where(eq(s.postulaciones.id, postulacionId))
    .limit(1);
  if (!post) throw new ErrorDominio("no_encontrado", "Postulación no encontrada");

  const plazaId = post.postulacion.plazaId;
  const [[plaza], notas, respuestasForm, asignaciones] = await Promise.all([
    db
      .select({
        codigo: s.plazas.codigo,
        titulo: s.plazas.titulo,
        area: s.areas.nombre,
        descripcion: s.plazas.descripcion,
        responsabilidades: s.plazas.responsabilidades,
        requisitos: s.plazas.requisitos,
        salarioMin: s.plazas.salarioMin,
        salarioMax: s.plazas.salarioMax,
        moneda: s.plazas.moneda,
        modalidad: s.plazas.modalidad,
      })
      .from(s.plazas)
      .innerJoin(s.areas, eq(s.areas.id, s.plazas.areaId))
      .where(eq(s.plazas.id, plazaId)),
    db
      .select({ contenido: s.notasInternas.contenido, postulacionId: s.notasInternas.postulacionId })
      .from(s.notasInternas)
      .where(
        and(
          eq(s.notasInternas.plazaId, plazaId),
          eq(s.notasInternas.usarEnAnalisisIa, true),
          or(isNull(s.notasInternas.postulacionId), eq(s.notasInternas.postulacionId, postulacionId)),
        ),
      )
      .orderBy(asc(s.notasInternas.creadoEn)),
    db
      .select({
        clave: s.preguntasBase.clave,
        pregunta: s.respuestas.preguntaTexto,
        valor: s.respuestas.valor,
        archivoId: s.respuestas.archivoId,
      })
      .from(s.respuestas)
      .leftJoin(s.preguntasBase, eq(s.preguntasBase.id, s.respuestas.preguntaBaseId))
      // El DPI no aporta al análisis: no se comparte con la IA.
      .where(and(eq(s.respuestas.postulacionId, postulacionId), or(isNull(s.preguntasBase.clave), ne(s.preguntasBase.clave, "dpi"))))
      .orderBy(asc(sql`coalesce(${s.preguntasBase.orden}, 1000)`)),
    db
      .select({ asignacion: s.evaluacionAsignaciones, evaluacion: s.evaluaciones })
      .from(s.evaluacionAsignaciones)
      .innerJoin(s.evaluaciones, eq(s.evaluaciones.id, s.evaluacionAsignaciones.evaluacionId))
      .where(eq(s.evaluacionAsignaciones.postulacionId, postulacionId))
      .orderBy(asc(s.evaluaciones.orden)),
  ]);

  const evaluaciones = await Promise.all(
    asignaciones.map(async ({ asignacion, evaluacion }) => {
      const respuestas = await db
        .select({
          pregunta: s.evaluacionRespuestas.preguntaTexto,
          respuesta: s.evaluacionRespuestas.valor,
          respuestaCorrecta: s.evaluacionPreguntas.respuestaCorrecta,
          respuestaEsperada: s.evaluacionPreguntas.respuestaEsperada,
          puntajeMaximo: s.evaluacionPreguntas.puntaje,
          esCorrecta: s.evaluacionRespuestas.esCorrecta,
        })
        .from(s.evaluacionRespuestas)
        .leftJoin(s.evaluacionPreguntas, eq(s.evaluacionPreguntas.id, s.evaluacionRespuestas.preguntaId))
        .where(eq(s.evaluacionRespuestas.asignacionId, asignacion.id))
        .orderBy(asc(s.evaluacionPreguntas.orden));
      return {
        titulo: evaluacion.titulo,
        tipo: evaluacion.tipo,
        instrucciones: evaluacion.instrucciones,
        lectura: evaluacion.lectura,
        criteriosCalificacion: evaluacion.criteriosCalificacion,
        estado: asignacion.estado,
        fechaLimite: asignacion.fechaLimite,
        entregadaEn: asignacion.entregadaEn,
        comentarioCandidato: asignacion.comentarioCandidato,
        puntajeObtenido: asignacion.puntajeObtenido,
        respuestas,
      };
    }),
  );

  return {
    postulacionId,
    candidato: {
      nombre: post.candidato.nombre,
      email: post.candidato.email,
      telefono: post.candidato.telefono,
    },
    etapa: post.postulacion.etapa,
    aplicoEn: post.postulacion.aplicoEn,
    tieneCv: post.postulacion.cvArchivoId !== null,
    plaza,
    notasInternasRrhh: notas.map((n) => n.contenido),
    respuestasFormulario: respuestasForm,
    evaluaciones,
    analisisIaPrevio: post.postulacion.analizadoEn
      ? {
          puntaje: post.postulacion.puntajeIa,
          recomendacion: post.postulacion.recomendacionIa,
          resumen: post.postulacion.resumenIa,
          analizadoEn: post.postulacion.analizadoEn,
        }
      : null,
  };
}

export const AnalisisSchema = z.object({
  puntaje: z.number().int().min(0).max(100),
  recomendacion: z.enum(s.recomendacionIa.enumValues),
  resumen: z.string().trim().min(10).max(4000),
});

export async function guardarAnalisisIa(
  actor: Actor,
  postulacionId: string,
  analisis: z.input<typeof AnalisisSchema>,
  canal: Canal = "claude_mcp",
) {
  soloAdmin(actor);
  const datos = AnalisisSchema.safeParse(analisis);
  if (!datos.success) throw new ErrorDominio("invalido", datos.error.issues.map((i) => i.message).join("; "));

  return db.transaction(async (tx) => {
    const [fila] = await tx
      .update(s.postulaciones)
      .set({
        puntajeIa: datos.data.puntaje,
        recomendacionIa: datos.data.recomendacion,
        resumenIa: datos.data.resumen,
        analizadoEn: new Date(),
      })
      .where(eq(s.postulaciones.id, postulacionId))
      .returning({ id: s.postulaciones.id });
    if (!fila) throw new ErrorDominio("no_encontrado", "Postulación no encontrada");
    await tx.insert(s.auditoria).values({
      usuarioId: actor.id,
      canal,
      accion: "analisis_ia",
      entidad: "postulacion",
      entidadId: postulacionId,
      detalle: { puntaje: datos.data.puntaje, recomendacion: datos.data.recomendacion },
    });
    return fila;
  });
}
