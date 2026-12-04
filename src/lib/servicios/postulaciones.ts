/**
 * Postulaciones: portal público de empleos, enlace privado del candidato
 * (estado, evaluaciones, dudas) y gestión de candidatos por RRHH.
 *
 * Visibilidad:
 *  - Candidato (por token): su postulación, sus evaluaciones enviadas (sin
 *    respuestas correctas ni criterios) y sus consultas.
 *  - Solicitante dueño de la plaza: datos, respuestas del formulario y CV.
 *    Nunca análisis de IA, notas internas ni respuestas de evaluaciones.
 *  - RRHH: todo.
 */
import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { hashTokenCandidato, tokenCandidato, urlPortal } from "@/lib/auth/enlace-candidato";
import { db, schema as s } from "@/lib/db";
import { guardarArchivo, hayArchivo, leerArchivo, validarArchivo } from "./archivos";
import { enviarCorreo } from "./correos";
import { ErrorDominio, validar, type Actor, type Canal, type Tx } from "./plazas";

type Pregunta = {
  id: string;
  texto: string;
  ayuda: string | null;
  tipo: (typeof s.tipoPregunta.enumValues)[number];
  opciones: s.OpcionPregunta[] | null;
  obligatoria: boolean;
};
export type EtapaPostulacion = (typeof s.etapaPostulacion.enumValues)[number];
/** Valores crudos de un formulario: texto, varias opciones o un archivo. */
export type ValoresFormulario = Record<string, string | string[] | File | undefined>;

const esAdmin = (a: Actor) => a.rol === "admin";
const ESTADOS_PUBLICOS = ["publicada"] as const;
const GRACIA_MS = 2 * 60 * 1000;

async function auditar(
  tx: Tx | typeof db,
  usuarioId: string | null,
  canal: Canal,
  accion: string,
  entidad: string,
  entidadId: string,
  detalle?: unknown,
) {
  await tx.insert(s.auditoria).values({ usuarioId, canal, accion, entidad, entidadId, detalle: detalle ?? null });
}

// ─── Validación de respuestas ──────────────────────────────────────────────

const vacio = (v: unknown) =>
  v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0);

/** Valida el valor crudo contra el tipo de pregunta y lo normaliza para guardarlo. */
function normalizarRespuesta(p: Pregunta, crudo: string | string[] | File | undefined): unknown {
  const etiqueta = `"${p.texto}"`;
  if (p.tipo === "archivo") throw new Error("los archivos se procesan aparte");
  if (crudo instanceof File) throw new ErrorDominio("invalido", `${etiqueta}: respuesta inválida`);
  if (vacio(crudo)) {
    if (p.obligatoria) throw new ErrorDominio("invalido", `Responde la pregunta ${etiqueta}`);
    return null;
  }
  const texto = Array.isArray(crudo) ? crudo[0] : crudo!.trim();
  const valores = new Set((p.opciones ?? []).map((o) => o.valor));

  switch (p.tipo) {
    case "si_no":
      if (texto !== "si" && texto !== "no") throw new ErrorDominio("invalido", `${etiqueta}: elige Sí o No`);
      return texto;
    case "texto_corto":
      if (texto.length > 300) throw new ErrorDominio("invalido", `${etiqueta}: máximo 300 caracteres`);
      return texto;
    case "texto_largo":
      if (texto.length > 10000) throw new ErrorDominio("invalido", `${etiqueta}: máximo 10,000 caracteres`);
      return texto;
    case "numero":
    case "moneda": {
      const n = Number(texto.replace(/[,\sQq]/g, ""));
      if (!Number.isFinite(n) || n < 0 || n > 1e9) throw new ErrorDominio("invalido", `${etiqueta}: ingresa un número válido`);
      return n;
    }
    case "fecha":
      if (!/^\d{4}-\d{2}-\d{2}$/.test(texto) || Number.isNaN(Date.parse(texto))) {
        throw new ErrorDominio("invalido", `${etiqueta}: fecha inválida`);
      }
      return texto;
    case "opcion_unica":
      if (!valores.has(texto)) throw new ErrorDominio("invalido", `${etiqueta}: opción inválida`);
      return texto;
    case "opcion_multiple": {
      const lista = [...new Set(Array.isArray(crudo) ? crudo : [crudo!])];
      if (lista.some((v) => !valores.has(v))) throw new ErrorDominio("invalido", `${etiqueta}: opción inválida`);
      return lista;
    }
  }
}

function esCorrecta(tipo: Pregunta["tipo"], valor: unknown, correcta: string | string[] | null) {
  if (correcta === null || correcta === undefined) return null;
  if (tipo === "opcion_multiple") {
    const a = new Set(Array.isArray(valor) ? (valor as string[]) : []);
    const b = new Set(Array.isArray(correcta) ? correcta : [correcta]);
    return a.size === b.size && [...a].every((v) => b.has(v));
  }
  if (tipo === "opcion_unica" || tipo === "si_no") return valor === (Array.isArray(correcta) ? correcta[0] : correcta);
  return null;
}

// ─── Portal público ────────────────────────────────────────────────────────

const plazaAbierta = () =>
  and(
    inArray(s.plazas.estado, [...ESTADOS_PUBLICOS]),
    isNull(s.plazas.eliminadaEn),
    or(isNull(s.plazas.fechaLimitePostulacion), gt(s.plazas.fechaLimitePostulacion, sql`now()`)),
  );

const camposPublicos = {
  id: s.plazas.id,
  codigo: s.plazas.codigo,
  titulo: s.plazas.titulo,
  area: s.areas.nombre,
  descripcion: s.plazas.descripcion,
  salarioMin: s.plazas.salarioMin,
  salarioMax: s.plazas.salarioMax,
  moneda: s.plazas.moneda,
  beneficios: s.plazas.beneficios,
  responsabilidades: s.plazas.responsabilidades,
  requisitos: s.plazas.requisitos,
  vacantes: s.plazas.vacantes,
  modalidad: s.plazas.modalidad,
  ubicacion: s.plazas.ubicacion,
  fechaLimitePostulacion: s.plazas.fechaLimitePostulacion,
  publicadaEn: s.plazas.publicadaEn,
};

export async function listarPlazasPublicas() {
  return db
    .select(camposPublicos)
    .from(s.plazas)
    .innerJoin(s.areas, eq(s.areas.id, s.plazas.areaId))
    .where(plazaAbierta())
    .orderBy(desc(s.plazas.publicadaEn));
}

/** Plaza pública + formulario (preguntas base y extra). null si no está abierta. */
export async function obtenerPlazaPublica(codigo: string) {
  const [plaza] = await db
    .select(camposPublicos)
    .from(s.plazas)
    .innerJoin(s.areas, eq(s.areas.id, s.plazas.areaId))
    .where(and(eq(sql`upper(${s.plazas.codigo})`, codigo.trim().toUpperCase()), plazaAbierta()))
    .limit(1);
  if (!plaza) return null;
  const [base, extra] = await Promise.all([
    db
      .select({
        id: s.preguntasBase.id,
        clave: s.preguntasBase.clave,
        texto: s.preguntasBase.texto,
        ayuda: s.preguntasBase.ayuda,
        tipo: s.preguntasBase.tipo,
        opciones: s.preguntasBase.opciones,
        obligatoria: s.preguntasBase.obligatoria,
      })
      .from(s.preguntasBase)
      .where(eq(s.preguntasBase.activa, true))
      .orderBy(asc(s.preguntasBase.orden)),
    db
      .select({
        id: s.plazaPreguntas.id,
        texto: s.plazaPreguntas.texto,
        ayuda: s.plazaPreguntas.ayuda,
        tipo: s.plazaPreguntas.tipo,
        opciones: s.plazaPreguntas.opciones,
        obligatoria: s.plazaPreguntas.obligatoria,
      })
      .from(s.plazaPreguntas)
      .where(eq(s.plazaPreguntas.plazaId, plaza.id))
      .orderBy(asc(s.plazaPreguntas.orden)),
  ]);
  return { plaza, preguntasBase: base, preguntasExtra: extra };
}

const CandidatoSchema = z.object({
  nombre: z.string().trim().min(3, "Ingresa tu nombre completo").max(160),
  email: z.email("Correo inválido").trim().toLowerCase().max(255),
  telefono: z.string().trim().min(8, "Teléfono inválido").max(40),
});

/**
 * Registra la postulación. Los nombres de campo del formulario son
 * `base:<id>` y `extra:<id>`. Devuelve la URL privada del candidato.
 */
export async function postular(
  codigo: string,
  candidato: z.input<typeof CandidatoSchema>,
  valores: ValoresFormulario,
  fuente?: string,
) {
  const datos = validar(CandidatoSchema, candidato);
  const form = await obtenerPlazaPublica(codigo);
  if (!form) throw new ErrorDominio("no_encontrado", "Esta plaza ya no recibe postulaciones");
  const { plaza } = form;

  // Valida todo antes de tocar la base o el almacenamiento.
  const preguntas = [
    ...form.preguntasBase.map((p) => ({ ...p, nombre: `base:${p.id}`, base: true as const })),
    ...form.preguntasExtra.map((p) => ({ ...p, clave: null, nombre: `extra:${p.id}`, base: false as const })),
  ];
  const archivos: { pregunta: (typeof preguntas)[number]; archivo: File }[] = [];
  const respuestas: { pregunta: (typeof preguntas)[number]; valor: unknown }[] = [];
  for (const p of preguntas) {
    const crudo = valores[p.nombre];
    if (p.tipo === "archivo") {
      if (hayArchivo(crudo)) archivos.push({ pregunta: p, archivo: crudo });
      else if (p.obligatoria) throw new ErrorDominio("invalido", `Adjunta: "${p.texto}"`);
      continue;
    }
    respuestas.push({ pregunta: p, valor: normalizarRespuesta(p, crudo) });
  }
  // Validación temprana (tamaño y tipo) antes de crear registros.
  for (const { archivo } of archivos) validarArchivo(archivo);

  const resultado = await db.transaction(async (tx) => {
    const [existente] = await tx
      .select({ id: s.candidatos.id })
      .from(s.candidatos)
      .where(eq(sql`lower(${s.candidatos.email})`, datos.email))
      .limit(1);
    // Si el correo ya existe no se sobrescriben sus datos (evita suplantar a otra persona).
    const candidatoId =
      existente?.id ??
      (await tx.insert(s.candidatos).values(datos).returning({ id: s.candidatos.id }))[0].id;

    const [ya] = await tx
      .select({ id: s.postulaciones.id })
      .from(s.postulaciones)
      .where(and(eq(s.postulaciones.plazaId, plaza.id), eq(s.postulaciones.candidatoId, candidatoId)))
      .limit(1);
    if (ya) throw new ErrorDominio("invalido", "Ya existe una postulación con este correo para esta plaza. Revisa el enlace que te enviamos por correo.");

    const [post] = await tx
      .insert(s.postulaciones)
      .values({ plazaId: plaza.id, candidatoId, fuente: fuente?.slice(0, 80) || "portal" })
      .returning({ id: s.postulaciones.id });
    await tx
      .update(s.postulaciones)
      .set({ tokenAccesoHash: hashTokenCandidato(tokenCandidato(post.id)) })
      .where(eq(s.postulaciones.id, post.id));

    for (const r of respuestas) {
      if (r.valor === null) continue;
      await tx.insert(s.respuestas).values({
        postulacionId: post.id,
        preguntaBaseId: r.pregunta.base ? r.pregunta.id : null,
        plazaPreguntaId: r.pregunta.base ? null : r.pregunta.id,
        preguntaTexto: r.pregunta.texto,
        valor: r.valor,
      });
    }
    for (const { pregunta, archivo } of archivos) {
      const archivoId = await guardarArchivo(archivo, `postulaciones/${post.id}`, { tx });
      await tx.insert(s.respuestas).values({
        postulacionId: post.id,
        preguntaBaseId: pregunta.base ? pregunta.id : null,
        plazaPreguntaId: pregunta.base ? null : pregunta.id,
        preguntaTexto: pregunta.texto,
        valor: { nombre: archivo.name },
        archivoId,
      });
      if (pregunta.clave === "cv") {
        await tx.update(s.postulaciones).set({ cvArchivoId: archivoId }).where(eq(s.postulaciones.id, post.id));
      }
    }
    await auditar(tx, null, "sistema", "postular", "postulacion", post.id, { plazaId: plaza.id });
    return { postulacionId: post.id };
  });

  const url = urlPortal(resultado.postulacionId);
  await enviarCorreo({
    tipo: "confirmacion_postulacion",
    para: datos.email,
    asunto: `Recibimos tu postulación: ${plaza.titulo}`,
    titulo: `Hola, ${datos.nombre.split(" ")[0]}`,
    parrafos: [
      `Recibimos tu postulación a la plaza "${plaza.titulo}" (${plaza.codigo}). Gracias por tu interés.`,
      "En tu enlace privado puedes ver el estado de tu proceso, responder las evaluaciones que te enviemos y escribirnos tus dudas. No lo compartas.",
    ],
    boton: { texto: "Ver mi postulación", url },
    refs: { plazaId: plaza.id, postulacionId: resultado.postulacionId },
  });
  return { ...resultado, url, plaza: { titulo: plaza.titulo, codigo: plaza.codigo } };
}

// ─── Enlace privado del candidato ──────────────────────────────────────────

async function postulacionPorToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) throw new ErrorDominio("no_encontrado", "Enlace inválido");
  const [fila] = await db
    .select({
      id: s.postulaciones.id,
      etapa: s.postulaciones.etapa,
      aplicoEn: s.postulaciones.aplicoEn,
      plazaId: s.postulaciones.plazaId,
      cvArchivoId: s.postulaciones.cvArchivoId,
      candidato: s.candidatos.nombre,
      email: s.candidatos.email,
      plazaTitulo: s.plazas.titulo,
      plazaCodigo: s.plazas.codigo,
      plazaEstado: s.plazas.estado,
    })
    .from(s.postulaciones)
    .innerJoin(s.candidatos, eq(s.candidatos.id, s.postulaciones.candidatoId))
    .innerJoin(s.plazas, eq(s.plazas.id, s.postulaciones.plazaId))
    .where(eq(s.postulaciones.tokenAccesoHash, hashTokenCandidato(token)))
    .limit(1);
  if (!fila) throw new ErrorDominio("no_encontrado", "Enlace inválido o vencido");
  return fila;
}

/** Marca como vencidas las asignaciones cuya fecha límite pasó sin entrega. */
async function marcarVencidas(postulacionId?: string) {
  return db
    .update(s.evaluacionAsignaciones)
    .set({ estado: "vencida" })
    .where(
      and(
        inArray(s.evaluacionAsignaciones.estado, ["enviada", "en_progreso"]),
        lte(s.evaluacionAsignaciones.fechaLimite, sql`now()`),
        postulacionId ? eq(s.evaluacionAsignaciones.postulacionId, postulacionId) : undefined,
      ),
    )
    .returning({ id: s.evaluacionAsignaciones.id });
}

export async function obtenerPortal(token: string) {
  const post = await postulacionPorToken(token);
  await marcarVencidas(post.id);
  const [asignaciones, consultas] = await Promise.all([
    db
      .select({
        id: s.evaluacionAsignaciones.id,
        estado: s.evaluacionAsignaciones.estado,
        enviadaEn: s.evaluacionAsignaciones.enviadaEn,
        fechaLimite: s.evaluacionAsignaciones.fechaLimite,
        entregadaEn: s.evaluacionAsignaciones.entregadaEn,
        titulo: s.evaluaciones.titulo,
        tipo: s.evaluaciones.tipo,
        tiempoLimiteMinutos: s.evaluaciones.tiempoLimiteMinutos,
      })
      .from(s.evaluacionAsignaciones)
      .innerJoin(s.evaluaciones, eq(s.evaluaciones.id, s.evaluacionAsignaciones.evaluacionId))
      .where(and(eq(s.evaluacionAsignaciones.postulacionId, post.id), sql`${s.evaluacionAsignaciones.estado} <> 'pendiente'`))
      .orderBy(asc(s.evaluacionAsignaciones.enviadaEn)),
    db
      .select({
        id: s.consultas.id,
        pregunta: s.consultas.pregunta,
        respuesta: s.consultas.respuesta,
        estado: s.consultas.estado,
        creadoEn: s.consultas.creadoEn,
        respondidaEn: s.consultas.respondidaEn,
      })
      .from(s.consultas)
      .where(eq(s.consultas.postulacionId, post.id))
      .orderBy(asc(s.consultas.creadoEn)),
  ]);
  return { postulacion: post, asignaciones, consultas };
}

async function asignacionDelCandidato(token: string, asignacionId: string) {
  const post = await postulacionPorToken(token);
  await marcarVencidas(post.id);
  const [fila] = await db
    .select({ asignacion: s.evaluacionAsignaciones, evaluacion: s.evaluaciones })
    .from(s.evaluacionAsignaciones)
    .innerJoin(s.evaluaciones, eq(s.evaluaciones.id, s.evaluacionAsignaciones.evaluacionId))
    .where(and(eq(s.evaluacionAsignaciones.id, asignacionId), eq(s.evaluacionAsignaciones.postulacionId, post.id)))
    .limit(1);
  if (!fila || fila.asignacion.estado === "pendiente") throw new ErrorDominio("no_encontrado", "Evaluación no encontrada");
  return { post, ...fila };
}

/** Momento hasta el que se aceptan respuestas (límite de días y/o cronómetro). */
function limiteEntrega(a: { fechaLimite: Date | null; iniciadaEn: Date | null }, minutos: number | null) {
  const limites = [a.fechaLimite?.getTime()];
  if (minutos && a.iniciadaEn) limites.push(a.iniciadaEn.getTime() + minutos * 60_000);
  const validos = limites.filter((x): x is number => typeof x === "number");
  return validos.length ? new Date(Math.min(...validos)) : null;
}

/** Evaluación para el candidato: sin respuestas correctas, esperadas ni criterios. */
export async function obtenerEvaluacionCandidato(token: string, asignacionId: string) {
  const { post, asignacion: a, evaluacion: e } = await asignacionDelCandidato(token, asignacionId);
  const cronometrada = Boolean(e.tiempoLimiteMinutos);
  // Un quiz cronometrado no muestra la lectura ni las preguntas hasta que se inicia.
  const visible = !cronometrada || a.iniciadaEn !== null || ["entregada", "calificada"].includes(a.estado);

  const [preguntas, archivos, respuestas, entregados] = await Promise.all([
    visible
      ? db
          .select({
            id: s.evaluacionPreguntas.id,
            texto: s.evaluacionPreguntas.texto,
            tipo: s.evaluacionPreguntas.tipo,
            opciones: s.evaluacionPreguntas.opciones,
            obligatoria: s.evaluacionPreguntas.obligatoria,
          })
          .from(s.evaluacionPreguntas)
          .where(eq(s.evaluacionPreguntas.evaluacionId, e.id))
          .orderBy(asc(s.evaluacionPreguntas.orden))
      : Promise.resolve([]),
    visible
      ? db
          .select({ id: s.archivos.id, nombre: s.archivos.nombreOriginal, tamano: s.archivos.tamanoBytes })
          .from(s.evaluacionArchivos)
          .innerJoin(s.archivos, eq(s.archivos.id, s.evaluacionArchivos.archivoId))
          .where(eq(s.evaluacionArchivos.evaluacionId, e.id))
      : Promise.resolve([]),
    db
      .select({ preguntaId: s.evaluacionRespuestas.preguntaId, valor: s.evaluacionRespuestas.valor })
      .from(s.evaluacionRespuestas)
      .where(eq(s.evaluacionRespuestas.asignacionId, a.id)),
    db
      .select({ id: s.archivos.id, nombre: s.archivos.nombreOriginal })
      .from(s.asignacionArchivos)
      .innerJoin(s.archivos, eq(s.archivos.id, s.asignacionArchivos.archivoId))
      .where(eq(s.asignacionArchivos.asignacionId, a.id)),
  ]);

  return {
    candidato: post.candidato,
    plaza: { titulo: post.plazaTitulo, codigo: post.plazaCodigo },
    asignacion: {
      id: a.id,
      estado: a.estado,
      fechaLimite: a.fechaLimite,
      iniciadaEn: a.iniciadaEn,
      entregadaEn: a.entregadaEn,
      comentarioCandidato: a.comentarioCandidato,
      limite: limiteEntrega(a, e.tiempoLimiteMinutos),
    },
    evaluacion: {
      titulo: e.titulo,
      tipo: e.tipo,
      instrucciones: e.instrucciones,
      lectura: visible ? e.lectura : null,
      tiempoLimiteMinutos: e.tiempoLimiteMinutos,
      permiteAdjuntos: e.permiteAdjuntos,
    },
    requiereIniciar: cronometrada && a.iniciadaEn === null && ["enviada", "en_progreso"].includes(a.estado),
    preguntas,
    archivos,
    respuestas,
    entregados,
  };
}

export async function iniciarEvaluacion(token: string, asignacionId: string) {
  const { asignacion: a } = await asignacionDelCandidato(token, asignacionId);
  if (a.estado !== "enviada" && a.estado !== "en_progreso") {
    throw new ErrorDominio("invalido", "Esta evaluación ya no se puede iniciar");
  }
  if (a.iniciadaEn) return;
  await db
    .update(s.evaluacionAsignaciones)
    .set({ iniciadaEn: new Date(), estado: "en_progreso" })
    .where(and(eq(s.evaluacionAsignaciones.id, a.id), isNull(s.evaluacionAsignaciones.iniciadaEn)));
}

export async function entregarEvaluacion(
  token: string,
  asignacionId: string,
  valores: ValoresFormulario,
  adjuntos: File[],
  comentario?: string,
) {
  const { post, asignacion: a, evaluacion: e } = await asignacionDelCandidato(token, asignacionId);
  if (a.estado !== "enviada" && a.estado !== "en_progreso") {
    throw new ErrorDominio("invalido", a.estado === "vencida" ? "El plazo de esta evaluación venció" : "Esta evaluación ya fue entregada");
  }
  if (e.tiempoLimiteMinutos && !a.iniciadaEn) throw new ErrorDominio("invalido", "Primero inicia la evaluación");
  const limite = limiteEntrega(a, e.tiempoLimiteMinutos);
  if (limite && Date.now() > limite.getTime() + GRACIA_MS) {
    await db.update(s.evaluacionAsignaciones).set({ estado: "vencida" }).where(eq(s.evaluacionAsignaciones.id, a.id));
    throw new ErrorDominio("invalido", "El tiempo para responder esta evaluación terminó");
  }
  if (!e.permiteAdjuntos && adjuntos.length > 0) throw new ErrorDominio("invalido", "Esta evaluación no admite archivos");
  if (adjuntos.length > 5) throw new ErrorDominio("invalido", "Máximo 5 archivos");

  const preguntas = await db
    .select()
    .from(s.evaluacionPreguntas)
    .where(eq(s.evaluacionPreguntas.evaluacionId, e.id))
    .orderBy(asc(s.evaluacionPreguntas.orden));

  // Si el tiempo se agotó (envío automático), se acepta lo respondido aunque falten obligatorias.
  const tiempoAgotado = limite !== null && Date.now() >= limite.getTime() - 30_000;
  const filas = preguntas.map((p) => {
    const valor = normalizarRespuesta({ ...p, ayuda: null, obligatoria: p.obligatoria && !tiempoAgotado }, valores[`p:${p.id}`]);
    const correcta = esCorrecta(p.tipo, valor, p.respuestaCorrecta ?? null);
    return {
      preguntaId: p.id,
      preguntaTexto: p.texto,
      valor,
      esCorrecta: correcta,
      puntajeObtenido: correcta === null ? null : correcta ? p.puntaje : "0",
    };
  });
  if (e.tipo === "prueba_tecnica" && e.permiteAdjuntos && preguntas.length === 0 && adjuntos.length === 0) {
    throw new ErrorDominio("invalido", "Adjunta tu entrega");
  }
  adjuntos.forEach(validarArchivo);

  const autoMax = preguntas.reduce((t, p) => t + Number(p.puntaje), 0);
  const autoObtenido = filas.reduce((t, f) => t + Number(f.puntajeObtenido ?? 0), 0);

  await db.transaction(async (tx) => {
    // Bloquea la fila para evitar dobles entregas simultáneas.
    const [actual] = await tx
      .select({ estado: s.evaluacionAsignaciones.estado })
      .from(s.evaluacionAsignaciones)
      .where(eq(s.evaluacionAsignaciones.id, a.id))
      .for("update");
    if (actual.estado !== "enviada" && actual.estado !== "en_progreso") {
      throw new ErrorDominio("invalido", "Esta evaluación ya fue entregada");
    }
    for (const f of filas) {
      if (f.valor === null) continue;
      await tx.insert(s.evaluacionRespuestas).values({ asignacionId: a.id, ...f });
    }
    for (const archivo of adjuntos) {
      const archivoId = await guardarArchivo(archivo, `entregas/${a.id}`, { tx });
      await tx.insert(s.asignacionArchivos).values({ asignacionId: a.id, archivoId });
    }
    await tx
      .update(s.evaluacionAsignaciones)
      .set({
        estado: "entregada",
        entregadaEn: new Date(),
        comentarioCandidato: comentario?.trim().slice(0, 5000) || null,
        puntajeObtenido: String(autoObtenido),
        puntajeMaximo: String(autoMax),
      })
      .where(eq(s.evaluacionAsignaciones.id, a.id));

    // Si ya no quedan evaluaciones por responder, avanza la etapa.
    const [{ pendientes }] = await tx
      .select({ pendientes: sql<number>`count(*)::int` })
      .from(s.evaluacionAsignaciones)
      .where(
        and(
          eq(s.evaluacionAsignaciones.postulacionId, post.id),
          inArray(s.evaluacionAsignaciones.estado, ["enviada", "en_progreso"]),
        ),
      );
    if (pendientes === 0 && post.etapa === "evaluacion_enviada") {
      await tx.update(s.postulaciones).set({ etapa: "evaluacion_completada" }).where(eq(s.postulaciones.id, post.id));
    }
    await auditar(tx, null, "sistema", "entregar", "evaluacion_asignacion", a.id, { postulacionId: post.id });
  });
}

const ConsultaSchema = z.string().trim().min(5, "Escribe tu duda (mínimo 5 caracteres)").max(3000);

export async function enviarConsulta(token: string, pregunta: string) {
  const post = await postulacionPorToken(token);
  const texto = validar(ConsultaSchema, pregunta);
  const [{ abiertas }] = await db
    .select({ abiertas: sql<number>`count(*)::int` })
    .from(s.consultas)
    .where(and(eq(s.consultas.postulacionId, post.id), eq(s.consultas.estado, "abierta")));
  if (abiertas >= 5) throw new ErrorDominio("invalido", "Tienes varias dudas sin responder; espera la respuesta de RRHH");
  const [c] = await db
    .insert(s.consultas)
    .values({ postulacionId: post.id, canal: "sistema", pregunta: texto })
    .returning({ id: s.consultas.id });
  return c;
}

/** Archivos que el candidato puede descargar: su CV, sus entregas y los enunciados de sus evaluaciones. */
export async function descargarArchivoCandidato(token: string, archivoId: string) {
  const post = await postulacionPorToken(token);
  const [permitido] = await db.execute<{ ok: number }>(sql`
    select 1 as ok where
      ${post.cvArchivoId}::uuid = ${archivoId}::uuid
      or exists (
        select 1 from evaluacion_archivos ea
        join evaluacion_asignaciones a on a.evaluacion_id = ea.evaluacion_id
        where ea.archivo_id = ${archivoId}::uuid and a.postulacion_id = ${post.id}::uuid and a.estado <> 'pendiente'
          and (a.iniciada_en is not null or exists (select 1 from evaluaciones e where e.id = a.evaluacion_id and e.tiempo_limite_minutos is null))
      )
      or exists (
        select 1 from asignacion_archivos aa
        join evaluacion_asignaciones a on a.id = aa.asignacion_id
        where aa.archivo_id = ${archivoId}::uuid and a.postulacion_id = ${post.id}::uuid
      )
  `);
  if (!permitido) throw new ErrorDominio("no_encontrado", "Archivo no encontrado");
  return leerArchivo(archivoId);
}

// ─── Panel (RRHH y solicitante) ────────────────────────────────────────────

async function postulacionVisible(actor: Actor, postulacionId: string) {
  const [fila] = await db
    .select({ postulacion: s.postulaciones, candidato: s.candidatos, plaza: s.plazas })
    .from(s.postulaciones)
    .innerJoin(s.candidatos, eq(s.candidatos.id, s.postulaciones.candidatoId))
    .innerJoin(s.plazas, eq(s.plazas.id, s.postulaciones.plazaId))
    .where(and(eq(s.postulaciones.id, postulacionId), isNull(s.plazas.eliminadaEn)))
    .limit(1);
  if (!fila || (!esAdmin(actor) && fila.plaza.solicitanteId !== actor.id)) {
    throw new ErrorDominio("no_encontrado", "Postulación no encontrada");
  }
  return fila;
}

export async function obtenerPostulacion(actor: Actor, postulacionId: string) {
  const { postulacion: p, candidato, plaza } = await postulacionVisible(actor, postulacionId);
  await marcarVencidas(postulacionId);
  const admin = esAdmin(actor);

  const [respuestasForm, asignaciones, consultas, correos, notas, evaluacionesPlaza, otras] = await Promise.all([
    db
      .select({
        pregunta: s.respuestas.preguntaTexto,
        valor: s.respuestas.valor,
        archivoId: s.respuestas.archivoId,
        opciones: sql<s.OpcionPregunta[] | null>`coalesce(${s.preguntasBase.opciones}, ${s.plazaPreguntas.opciones})`.mapWith(
          (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v) as s.OpcionPregunta[] | null,
        ),
        tipo: sql<string | null>`coalesce(${s.preguntasBase.tipo}::text, ${s.plazaPreguntas.tipo}::text)`,
        esBase: sql<boolean>`${s.respuestas.preguntaBaseId} is not null`,
      })
      .from(s.respuestas)
      .leftJoin(s.preguntasBase, eq(s.preguntasBase.id, s.respuestas.preguntaBaseId))
      .leftJoin(s.plazaPreguntas, eq(s.plazaPreguntas.id, s.respuestas.plazaPreguntaId))
      .where(eq(s.respuestas.postulacionId, postulacionId))
      .orderBy(asc(sql`coalesce(${s.preguntasBase.orden}, 100 + ${s.plazaPreguntas.orden}, 1000)`)),
    db
      .select({ asignacion: s.evaluacionAsignaciones, evaluacion: s.evaluaciones })
      .from(s.evaluacionAsignaciones)
      .innerJoin(s.evaluaciones, eq(s.evaluaciones.id, s.evaluacionAsignaciones.evaluacionId))
      .where(eq(s.evaluacionAsignaciones.postulacionId, postulacionId))
      .orderBy(asc(s.evaluaciones.orden)),
    db.select().from(s.consultas).where(eq(s.consultas.postulacionId, postulacionId)).orderBy(asc(s.consultas.creadoEn)),
    admin
      ? db
          .select({ tipo: s.correos.tipo, estado: s.correos.estado, asunto: s.correos.asunto, creadoEn: s.correos.creadoEn, error: s.correos.error })
          .from(s.correos)
          .where(eq(s.correos.postulacionId, postulacionId))
          .orderBy(desc(s.correos.creadoEn))
      : Promise.resolve([]),
    admin
      ? db
          .select({ id: s.notasInternas.id, contenido: s.notasInternas.contenido, creadoEn: s.notasInternas.creadoEn })
          .from(s.notasInternas)
          .where(eq(s.notasInternas.postulacionId, postulacionId))
          .orderBy(asc(s.notasInternas.creadoEn))
      : Promise.resolve([]),
    admin
      ? db
          .select({ id: s.evaluaciones.id, titulo: s.evaluaciones.titulo, tipo: s.evaluaciones.tipo, diasParaEntregar: s.evaluaciones.diasParaEntregar })
          .from(s.evaluaciones)
          .where(and(eq(s.evaluaciones.plazaId, plaza.id), eq(s.evaluaciones.activa, true)))
          .orderBy(asc(s.evaluaciones.orden))
      : Promise.resolve([]),
    admin
      ? db
          .select({ postulacionId: s.postulaciones.id, plaza: s.plazas.titulo, codigo: s.plazas.codigo, etapa: s.postulaciones.etapa })
          .from(s.postulaciones)
          .innerJoin(s.plazas, eq(s.plazas.id, s.postulaciones.plazaId))
          .where(and(eq(s.postulaciones.candidatoId, candidato.id), sql`${s.postulaciones.id} <> ${postulacionId}`, isNull(s.plazas.eliminadaEn)))
      : Promise.resolve([]),
  ]);

  // Detalle de cada evaluación: respuestas solo para RRHH.
  const evaluaciones = await Promise.all(
    asignaciones.map(async ({ asignacion: a, evaluacion: e }) => {
      const base = {
        asignacionId: a.id,
        evaluacionId: e.id,
        titulo: e.titulo,
        tipo: e.tipo,
        estado: a.estado,
        enviadaEn: a.enviadaEn,
        fechaLimite: a.fechaLimite,
        iniciadaEn: a.iniciadaEn,
        entregadaEn: a.entregadaEn,
        tiempoLimiteMinutos: e.tiempoLimiteMinutos,
      };
      if (!admin) return { ...base, detalle: null };
      const [respuestas, archivos] = await Promise.all([
        db
          .select({
            pregunta: s.evaluacionRespuestas.preguntaTexto,
            valor: s.evaluacionRespuestas.valor,
            esCorrecta: s.evaluacionRespuestas.esCorrecta,
            puntajeObtenido: s.evaluacionRespuestas.puntajeObtenido,
            puntajeMaximo: s.evaluacionPreguntas.puntaje,
            opciones: s.evaluacionPreguntas.opciones,
            respuestaCorrecta: s.evaluacionPreguntas.respuestaCorrecta,
            respuestaEsperada: s.evaluacionPreguntas.respuestaEsperada,
          })
          .from(s.evaluacionRespuestas)
          .leftJoin(s.evaluacionPreguntas, eq(s.evaluacionPreguntas.id, s.evaluacionRespuestas.preguntaId))
          .where(eq(s.evaluacionRespuestas.asignacionId, a.id))
          .orderBy(asc(s.evaluacionPreguntas.orden)),
        db
          .select({ id: s.archivos.id, nombre: s.archivos.nombreOriginal })
          .from(s.asignacionArchivos)
          .innerJoin(s.archivos, eq(s.archivos.id, s.asignacionArchivos.archivoId))
          .where(eq(s.asignacionArchivos.asignacionId, a.id)),
      ]);
      return {
        ...base,
        detalle: {
          comentarioCandidato: a.comentarioCandidato,
          puntajeObtenido: a.puntajeObtenido,
          puntajeMaximo: a.puntajeMaximo,
          criteriosCalificacion: e.criteriosCalificacion,
          respuestas,
          archivos,
        },
      };
    }),
  );

  const asignadas = new Set(asignaciones.map((x) => x.evaluacion.id));
  return {
    id: p.id,
    etapa: p.etapa,
    fuente: p.fuente,
    aplicoEn: p.aplicoEn,
    cvArchivoId: p.cvArchivoId,
    candidato: { nombre: candidato.nombre, email: candidato.email, telefono: candidato.telefono },
    plaza: { id: plaza.id, codigo: plaza.codigo, titulo: plaza.titulo, estado: plaza.estado },
    respuestas: respuestasForm,
    evaluaciones,
    consultas: admin ? consultas : consultas.map(({ respondidaPorId: _r, ...c }) => (void _r, c)),
    ...(admin && {
      ia: p.analizadoEn ? { puntaje: p.puntajeIa, recomendacion: p.recomendacionIa, resumen: p.resumenIa, analizadoEn: p.analizadoEn } : null,
      notas,
      correos,
      otrasPostulaciones: otras,
      evaluacionesDisponibles: evaluacionesPlaza.filter((e) => !asignadas.has(e.id)),
      urlPortal: urlPortal(p.id),
    }),
  };
}

function soloAdmin(actor: Actor) {
  if (!esAdmin(actor)) throw new ErrorDominio("prohibido", "Solo RRHH puede gestionar candidatos");
}

const MENSAJE_ETAPA: Partial<Record<EtapaPostulacion, string>> = {
  en_revision: "Tu postulación está siendo revisada por nuestro equipo.",
  entrevista: "¡Buenas noticias! Queremos conocerte en una entrevista. Te contactaremos para coordinar el horario.",
  oferta: "¡Felicidades! Avanzaste a la etapa de oferta. Pronto te contactaremos con los detalles.",
  contratado: "¡Bienvenido/a al equipo! Pronto recibirás los siguientes pasos para tu ingreso.",
  descartado:
    "Agradecemos mucho tu tiempo e interés. En esta ocasión decidimos continuar con otros perfiles. Guardaremos tus datos para futuras oportunidades.",
};

export async function cambiarEtapa(
  actor: Actor,
  postulacionId: string,
  etapa: EtapaPostulacion,
  opts: { notificar?: boolean; mensaje?: string; canal?: Canal } = {},
) {
  soloAdmin(actor);
  if (!s.etapaPostulacion.enumValues.includes(etapa)) throw new ErrorDominio("invalido", "Etapa inválida");
  const { postulacion: p, candidato, plaza } = await postulacionVisible(actor, postulacionId);
  if (p.etapa === etapa) return { etapa };
  await db.transaction(async (tx) => {
    await tx.update(s.postulaciones).set({ etapa }).where(eq(s.postulaciones.id, postulacionId));
    await auditar(tx, actor.id, opts.canal ?? "panel", "cambiar_etapa", "postulacion", postulacionId, { de: p.etapa, a: etapa });
  });

  const texto = opts.mensaje?.trim() || MENSAJE_ETAPA[etapa];
  if (opts.notificar && texto) {
    await enviarCorreo({
      tipo: "actualizacion_estado",
      para: candidato.email,
      asunto: `Actualización de tu postulación: ${plaza.titulo}`,
      titulo: `Hola, ${candidato.nombre.split(" ")[0]}`,
      parrafos: [texto],
      boton: etapa === "descartado" ? undefined : { texto: "Ver mi postulación", url: urlPortal(postulacionId) },
      refs: { plazaId: plaza.id, postulacionId },
    });
  }
  return { etapa };
}

/** Envía una evaluación configurada al candidato (con fecha límite si aplica). */
export async function asignarEvaluacion(actor: Actor, postulacionId: string, evaluacionId: string, canal: Canal = "panel") {
  soloAdmin(actor);
  const { postulacion: p, candidato, plaza } = await postulacionVisible(actor, postulacionId);
  const [e] = await db.select().from(s.evaluaciones).where(eq(s.evaluaciones.id, evaluacionId)).limit(1);
  if (!e || e.plazaId !== plaza.id) throw new ErrorDominio("no_encontrado", "La evaluación no pertenece a esta plaza");
  if (!e.activa) throw new ErrorDominio("invalido", "La evaluación está desactivada");
  if (["descartado", "retirado", "contratado"].includes(p.etapa)) {
    throw new ErrorDominio("invalido", "El candidato ya no está en proceso");
  }

  const ahora = new Date();
  const fechaLimite = e.diasParaEntregar ? new Date(ahora.getTime() + e.diasParaEntregar * 86_400_000) : null;
  const asignacion = await db.transaction(async (tx) => {
    const [ya] = await tx
      .select({ id: s.evaluacionAsignaciones.id })
      .from(s.evaluacionAsignaciones)
      .where(and(eq(s.evaluacionAsignaciones.postulacionId, postulacionId), eq(s.evaluacionAsignaciones.evaluacionId, evaluacionId)));
    if (ya) throw new ErrorDominio("invalido", "Esta evaluación ya se envió a este candidato");
    const [a] = await tx
      .insert(s.evaluacionAsignaciones)
      .values({ postulacionId, evaluacionId, estado: "enviada", enviadaEn: ahora, fechaLimite })
      .returning({ id: s.evaluacionAsignaciones.id });
    if (["aplico", "en_revision", "evaluacion_completada"].includes(p.etapa)) {
      await tx.update(s.postulaciones).set({ etapa: "evaluacion_enviada" }).where(eq(s.postulaciones.id, postulacionId));
    }
    await auditar(tx, actor.id, canal, "asignar_evaluacion", "postulacion", postulacionId, { evaluacionId, asignacionId: a.id });
    return a;
  });

  const plazo = fechaLimite
    ? `Tienes hasta el ${new Intl.DateTimeFormat("es-GT", { dateStyle: "full", timeStyle: "short", timeZone: "America/Guatemala" }).format(fechaLimite)} para completarla.`
    : "Complétala en cuanto puedas.";
  await enviarCorreo({
    tipo: "invitacion_evaluacion",
    para: candidato.email,
    asunto: `Evaluación para la plaza ${plaza.titulo}`,
    titulo: `Hola, ${candidato.nombre.split(" ")[0]}`,
    parrafos: [
      `Como parte de tu proceso para "${plaza.titulo}", te enviamos la evaluación "${e.titulo}".`,
      plazo,
      ...(e.tiempoLimiteMinutos ? [`Una vez que la inicies tendrás ${e.tiempoLimiteMinutos} minutos para responderla; empieza cuando tengas tiempo disponible.`] : []),
    ],
    boton: { texto: "Abrir evaluación", url: `${urlPortal(postulacionId)}/evaluacion/${asignacion.id}` },
    refs: { plazaId: plaza.id, postulacionId, asignacionId: asignacion.id },
  });
  return { asignacionId: asignacion.id, fechaLimite };
}

export async function calificarAsignacion(actor: Actor, asignacionId: string, puntaje: number, canal: Canal = "panel") {
  soloAdmin(actor);
  const [a] = await db.select().from(s.evaluacionAsignaciones).where(eq(s.evaluacionAsignaciones.id, asignacionId)).limit(1);
  if (!a) throw new ErrorDominio("no_encontrado", "Evaluación no encontrada");
  await postulacionVisible(actor, a.postulacionId);
  if (a.estado !== "entregada" && a.estado !== "calificada") throw new ErrorDominio("invalido", "Solo se califican evaluaciones entregadas");
  const max = a.puntajeMaximo !== null ? Number(a.puntajeMaximo) : null;
  if (!Number.isFinite(puntaje) || puntaje < 0 || (max !== null && max > 0 && puntaje > max)) {
    throw new ErrorDominio("invalido", max ? `El puntaje debe estar entre 0 y ${max}` : "Puntaje inválido");
  }
  await db.transaction(async (tx) => {
    await tx
      .update(s.evaluacionAsignaciones)
      .set({ puntajeObtenido: String(puntaje), estado: "calificada", calificadaPorId: actor.id })
      .where(eq(s.evaluacionAsignaciones.id, asignacionId));
    await auditar(tx, actor.id, canal, "calificar", "evaluacion_asignacion", asignacionId, { puntaje });
  });
  return { postulacionId: a.postulacionId };
}

export async function responderConsulta(actor: Actor, consultaId: string, respuesta: string, canal: Canal = "panel") {
  soloAdmin(actor);
  const texto = validar(z.string().trim().min(2, "Escribe la respuesta").max(5000), respuesta);
  const [c] = await db.select().from(s.consultas).where(eq(s.consultas.id, consultaId)).limit(1);
  if (!c) throw new ErrorDominio("no_encontrado", "Consulta no encontrada");
  const { candidato, plaza } = await postulacionVisible(actor, c.postulacionId);
  await db.transaction(async (tx) => {
    await tx
      .update(s.consultas)
      .set({ respuesta: texto, estado: "respondida", respondidaPorId: actor.id, respondidaEn: new Date() })
      .where(eq(s.consultas.id, consultaId));
    await auditar(tx, actor.id, canal, "responder_consulta", "postulacion", c.postulacionId, { consultaId });
  });
  await enviarCorreo({
    tipo: "respuesta_consulta",
    para: candidato.email,
    asunto: `Respuesta a tu consulta: ${plaza.titulo}`,
    titulo: `Hola, ${candidato.nombre.split(" ")[0]}`,
    parrafos: [`Tu pregunta: “${c.pregunta}”`, `Respuesta de RRHH: ${texto}`],
    boton: { texto: "Ver mi postulación", url: urlPortal(c.postulacionId) },
    refs: { plazaId: plaza.id, postulacionId: c.postulacionId },
  });
  return { postulacionId: c.postulacionId };
}

/** Reenvía al candidato su enlace privado (por si perdió el correo). */
export async function reenviarEnlace(actor: Actor, postulacionId: string) {
  soloAdmin(actor);
  const { candidato, plaza } = await postulacionVisible(actor, postulacionId);
  return enviarCorreo({
    tipo: "otro",
    para: candidato.email,
    asunto: `Tu enlace de seguimiento: ${plaza.titulo}`,
    titulo: `Hola, ${candidato.nombre.split(" ")[0]}`,
    parrafos: [`Este es tu enlace privado para seguir tu proceso en la plaza "${plaza.titulo}".`],
    boton: { texto: "Ver mi postulación", url: urlPortal(postulacionId) },
    refs: { plazaId: plaza.id, postulacionId },
  });
}

/** Descarga desde el panel: RRHH todo; el solicitante solo CVs/respuestas de sus plazas. */
export async function descargarArchivoPanel(actor: Actor, archivoId: string) {
  if (!esAdmin(actor)) {
    const [permitido] = await db.execute<{ ok: number }>(sql`
      select 1 as ok from respuestas r
      join postulaciones p on p.id = r.postulacion_id
      join plazas pl on pl.id = p.plaza_id
      where r.archivo_id = ${archivoId}::uuid and pl.solicitante_id = ${actor.id}::uuid and pl.eliminada_en is null
      limit 1
    `);
    if (!permitido) throw new ErrorDominio("no_encontrado", "Archivo no encontrado");
  }
  return leerArchivo(archivoId);
}

/** Consultas abiertas (para el contador del menú de RRHH). */
export async function contarConsultasAbiertas() {
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(s.consultas)
    .where(eq(s.consultas.estado, "abierta"));
  return total;
}

/** Bandeja de candidatos para RRHH: todas las postulaciones con filtros. */
export async function listarPostulaciones(actor: Actor, filtros: { etapa?: EtapaPostulacion; plazaId?: string; texto?: string } = {}) {
  soloAdmin(actor);
  const patron = filtros.texto?.trim() ? `%${filtros.texto.trim()}%` : null;
  return db
    .select({
      postulacionId: s.postulaciones.id,
      candidato: s.candidatos.nombre,
      email: s.candidatos.email,
      plaza: s.plazas.titulo,
      codigo: s.plazas.codigo,
      plazaId: s.plazas.id,
      etapa: s.postulaciones.etapa,
      puntajeIa: s.postulaciones.puntajeIa,
      aplicoEn: s.postulaciones.aplicoEn,
      consultasAbiertas: sql<number>`(select count(*)::int from consultas c where c.postulacion_id = ${s.postulaciones.id} and c.estado = 'abierta')`,
    })
    .from(s.postulaciones)
    .innerJoin(s.candidatos, eq(s.candidatos.id, s.postulaciones.candidatoId))
    .innerJoin(s.plazas, eq(s.plazas.id, s.postulaciones.plazaId))
    .where(
      and(
        isNull(s.plazas.eliminadaEn),
        filtros.etapa ? eq(s.postulaciones.etapa, filtros.etapa) : undefined,
        filtros.plazaId ? eq(s.postulaciones.plazaId, filtros.plazaId) : undefined,
        patron ? sql`(${s.candidatos.nombre} ilike ${patron} or ${s.candidatos.email} ilike ${patron})` : undefined,
      ),
    )
    .orderBy(desc(s.postulaciones.aplicoEn))
    .limit(300);
}

// ─── Tareas programadas ────────────────────────────────────────────────────

/**
 * Marca vencidas y envía un recordatorio a quienes tienen una evaluación que
 * vence en menos de 24 h (una sola vez por asignación).
 */
export async function procesarRecordatorios() {
  const vencidas = await marcarVencidas();
  const proximas = await db
    .select({
      asignacionId: s.evaluacionAsignaciones.id,
      postulacionId: s.evaluacionAsignaciones.postulacionId,
      fechaLimite: s.evaluacionAsignaciones.fechaLimite,
      titulo: s.evaluaciones.titulo,
      candidato: s.candidatos.nombre,
      email: s.candidatos.email,
      plazaId: s.plazas.id,
      plaza: s.plazas.titulo,
    })
    .from(s.evaluacionAsignaciones)
    .innerJoin(s.evaluaciones, eq(s.evaluaciones.id, s.evaluacionAsignaciones.evaluacionId))
    .innerJoin(s.postulaciones, eq(s.postulaciones.id, s.evaluacionAsignaciones.postulacionId))
    .innerJoin(s.candidatos, eq(s.candidatos.id, s.postulaciones.candidatoId))
    .innerJoin(s.plazas, eq(s.plazas.id, s.postulaciones.plazaId))
    .where(
      and(
        inArray(s.evaluacionAsignaciones.estado, ["enviada", "en_progreso"]),
        gt(s.evaluacionAsignaciones.fechaLimite, sql`now()`),
        lte(s.evaluacionAsignaciones.fechaLimite, sql`now() + interval '24 hours'`),
        sql`not exists (select 1 from correos c where c.asignacion_id = ${s.evaluacionAsignaciones.id} and c.tipo = 'recordatorio_evaluacion')`,
      ),
    );

  for (const r of proximas) {
    await enviarCorreo({
      tipo: "recordatorio_evaluacion",
      para: r.email,
      asunto: `Recordatorio: tu evaluación vence pronto (${r.plaza})`,
      titulo: `Hola, ${r.candidato.split(" ")[0]}`,
      parrafos: [
        `Te recordamos que la evaluación "${r.titulo}" vence el ${new Intl.DateTimeFormat("es-GT", { dateStyle: "full", timeStyle: "short", timeZone: "America/Guatemala" }).format(r.fechaLimite!)}.`,
      ],
      boton: { texto: "Abrir evaluación", url: `${urlPortal(r.postulacionId)}/evaluacion/${r.asignacionId}` },
      refs: { plazaId: r.plazaId, postulacionId: r.postulacionId, asignacionId: r.asignacionId },
    });
  }
  return { vencidas: vencidas.length, recordatorios: proximas.length };
}
