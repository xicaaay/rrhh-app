/**
 * Reglas de negocio de plazas (solicitud → revisión → publicación → cierre).
 * Lo usan el panel web y el servidor MCP: los permisos viven AQUÍ, no en la UI.
 */
import "server-only";
import { and, asc, desc, eq, isNull, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/lib/db";
import { urlPortal } from "@/lib/auth/enlace-candidato";
import { MENSAJE_CIERRE, normalizarEtiquetas } from "@/lib/etiquetas";
import { avisarCambioEstado, avisarNuevaSolicitud } from "./avisos-plazas";
import { enviarCorreo } from "./correos";

// ─── Tipos comunes ─────────────────────────────────────────────────────────

export type Actor = { id: string; rol: "admin" | "user"; areaId: string | null };
export type Canal = (typeof s.canal.enumValues)[number];
export type EstadoPlaza = (typeof s.estadoPlaza.enumValues)[number];

export class ErrorDominio extends Error {
  constructor(
    public codigo: "no_encontrado" | "prohibido" | "invalido" | "transicion_invalida",
    mensaje: string,
  ) {
    super(mensaje);
  }
}

const esAdmin = (a: Actor) => a.rol === "admin";

/** Valida con zod y convierte los errores en un mensaje legible. */
export function validar<T extends z.ZodType>(schema: T, datos: unknown): z.output<T> {
  const r = schema.safeParse(datos);
  if (!r.success) {
    const detalle = r.error.issues
      .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
      .join("; ");
    throw new ErrorDominio("invalido", detalle);
  }
  return r.data;
}

// ─── Validación de entrada ─────────────────────────────────────────────────

const listaTexto = z.array(z.string().trim().min(1).max(500)).max(30).default([]);

export const SolicitudPlazaSchema = z
  .object({
    areaId: z.uuid(),
    puestoId: z.uuid().optional(),
    titulo: z.string().trim().min(3).max(160),
    descripcion: z.string().trim().max(5000).optional(),
    salarioMin: z.coerce.number().positive(),
    salarioMax: z.coerce.number().positive().optional(),
    moneda: z.string().length(3).default("GTQ"),
    beneficios: listaTexto,
    responsabilidades: listaTexto,
    requisitos: listaTexto,
    vacantes: z.coerce.number().int().min(1).max(50).default(1),
    modalidad: z.enum(s.modalidad.enumValues).optional(),
    ubicacion: z.string().trim().max(160).optional(),
    justificacion: z.string().trim().max(2000).optional(),
    /** Etiquetas internas (URGENTE, BACKUP…); no se muestran al candidato. */
    etiquetas: z.array(z.string()).max(20).default([]).transform(normalizarEtiquetas),
    /** true = guardar como borrador; false = enviar a RRHH (o crearla, si es RRHH). */
    borrador: z.boolean().default(false),
    /** Solo RRHH: publicarla al crearla (si no, queda aprobada sin publicar). */
    publicar: z.boolean().default(false),
  })
  .refine((d) => d.salarioMax === undefined || d.salarioMax >= d.salarioMin, {
    message: "El salario máximo debe ser mayor o igual al mínimo",
    path: ["salarioMax"],
  });
export type SolicitudPlazaInput = z.input<typeof SolicitudPlazaSchema>;

// ─── Máquina de estados ────────────────────────────────────────────────────

const TRANSICIONES: Record<EstadoPlaza, EstadoPlaza[]> = {
  /** "publicada" desde borrador: solo RRHH y solo sus propias plazas (no pasan por aprobación). */
  borrador: ["solicitada", "publicada", "cancelada"],
  solicitada: ["en_revision", "aprobada", "rechazada", "cancelada"],
  en_revision: ["solicitada", "aprobada", "rechazada", "cancelada"],
  aprobada: ["publicada", "cancelada"],
  publicada: ["en_proceso", "cubierta", "cancelada"],
  en_proceso: ["publicada", "cubierta", "cancelada"],
  rechazada: [],
  /** Reabrir: la contratación se cayó y se retoma con los mismos candidatos. */
  cubierta: ["publicada"],
  cancelada: [],
};

/** Lo único que puede hacer un solicitante con su propia plaza. */
const TRANSICIONES_SOLICITANTE: Partial<Record<EstadoPlaza, EstadoPlaza[]>> = {
  borrador: ["solicitada", "cancelada"],
  solicitada: ["cancelada"],
  en_revision: ["solicitada", "cancelada"],
};

/** Estados en los que el solicitante todavía puede editar su solicitud. */
const EDITABLE_POR_SOLICITANTE: EstadoPlaza[] = ["borrador", "en_revision"];

// ─── Helpers internos ──────────────────────────────────────────────────────

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function auditar(
  tx: Tx,
  actor: Actor,
  canal: Canal,
  accion: string,
  entidadId: string,
  detalle?: unknown,
) {
  await tx.insert(s.auditoria).values({
    usuarioId: actor.id,
    canal,
    accion,
    entidad: "plaza",
    entidadId,
    detalle: detalle ?? null,
  });
}

/** Carga la plaza y verifica que el actor pueda verla. */
async function cargarPlazaVisible(actor: Actor, plazaId: string, tx: Tx | typeof db = db) {
  const [plaza] = await tx
    .select()
    .from(s.plazas)
    .where(and(eq(s.plazas.id, plazaId), isNull(s.plazas.eliminadaEn)))
    .limit(1);
  // Mismo error para "no existe" y "no es tuya": no revela plazas ajenas.
  if (!plaza || (!esAdmin(actor) && plaza.solicitanteId !== actor.id)) {
    throw new ErrorDominio("no_encontrado", "Plaza no encontrada");
  }
  return plaza;
}

// ─── Consultas ─────────────────────────────────────────────────────────────

export async function listarPlazas(
  actor: Actor,
  filtros: { estado?: EstadoPlaza; areaId?: string; etiqueta?: string } = {},
) {
  const condiciones = [isNull(s.plazas.eliminadaEn)];
  const etiqueta = filtros.etiqueta?.trim().toUpperCase();
  if (etiqueta) condiciones.push(sql`${s.plazas.etiquetas} @> ${JSON.stringify([etiqueta])}::jsonb`);
  if (!esAdmin(actor)) condiciones.push(eq(s.plazas.solicitanteId, actor.id));
  if (filtros.estado) condiciones.push(eq(s.plazas.estado, filtros.estado));
  if (filtros.areaId) condiciones.push(eq(s.plazas.areaId, filtros.areaId));

  return db
    .select({
      id: s.plazas.id,
      codigo: s.plazas.codigo,
      titulo: s.plazas.titulo,
      estado: s.plazas.estado,
      area: s.areas.nombre,
      areaId: s.plazas.areaId,
      etiquetas: s.plazas.etiquetas,
      solicitante: s.usuarios.nombre,
      salarioMin: s.plazas.salarioMin,
      salarioMax: s.plazas.salarioMax,
      moneda: s.plazas.moneda,
      vacantes: s.plazas.vacantes,
      creadoEn: s.plazas.creadoEn,
      postulaciones: sql<number>`(select count(*)::int from postulaciones p where p.plaza_id = ${s.plazas.id})`,
    })
    .from(s.plazas)
    .innerJoin(s.areas, eq(s.areas.id, s.plazas.areaId))
    .innerJoin(s.usuarios, eq(s.usuarios.id, s.plazas.solicitanteId))
    .where(and(...condiciones))
    .orderBy(desc(s.plazas.creadoEn));
}

export async function obtenerPlaza(actor: Actor, plazaId: string) {
  const plaza = await cargarPlazaVisible(actor, plazaId);
  const historial = await db
    .select({
      estadoAnterior: s.plazaHistorial.estadoAnterior,
      estadoNuevo: s.plazaHistorial.estadoNuevo,
      comentario: s.plazaHistorial.comentario,
      canal: s.plazaHistorial.canal,
      usuario: s.usuarios.nombre,
      creadoEn: s.plazaHistorial.creadoEn,
    })
    .from(s.plazaHistorial)
    .leftJoin(s.usuarios, eq(s.usuarios.id, s.plazaHistorial.usuarioId))
    .where(eq(s.plazaHistorial.plazaId, plazaId))
    .orderBy(asc(s.plazaHistorial.creadoEn));

  // Notas internas: solo RRHH.
  const notas = esAdmin(actor)
    ? await db
        .select()
        .from(s.notasInternas)
        .where(eq(s.notasInternas.plazaId, plazaId))
        .orderBy(asc(s.notasInternas.creadoEn))
    : undefined;

  return { ...plaza, historial, notasInternas: notas };
}

/**
 * Candidatos de una plaza. El solicitante dueño puede verlos, pero el
 * análisis de IA (puntaje, recomendación, resumen) es solo para RRHH.
 */
export async function listarCandidatosDePlaza(actor: Actor, plazaId: string) {
  await cargarPlazaVisible(actor, plazaId);
  const filas = await db
    .select({
      postulacionId: s.postulaciones.id,
      nombre: s.candidatos.nombre,
      email: s.candidatos.email,
      telefono: s.candidatos.telefono,
      etapa: s.postulaciones.etapa,
      fuente: s.postulaciones.fuente,
      aplicoEn: s.postulaciones.aplicoEn,
      puntajeIa: s.postulaciones.puntajeIa,
      recomendacionIa: s.postulaciones.recomendacionIa,
      resumenIa: s.postulaciones.resumenIa,
    })
    .from(s.postulaciones)
    .innerJoin(s.candidatos, eq(s.candidatos.id, s.postulaciones.candidatoId))
    .where(eq(s.postulaciones.plazaId, plazaId))
    .orderBy(desc(s.postulaciones.aplicoEn));

  if (esAdmin(actor)) return filas;
  return filas.map((f) => ({
    postulacionId: f.postulacionId,
    nombre: f.nombre,
    email: f.email,
    telefono: f.telefono,
    etapa: f.etapa,
    fuente: f.fuente,
    aplicoEn: f.aplicoEn,
  }));
}

// ─── Comandos ──────────────────────────────────────────────────────────────

export async function crearSolicitud(actor: Actor, input: SolicitudPlazaInput, canal: Canal = "panel") {
  const datos = validar(SolicitudPlazaSchema, input);

  // Un solicitante solo pide plazas para su propia área.
  if (!esAdmin(actor) && datos.areaId !== actor.areaId) {
    throw new ErrorDominio("prohibido", "Solo puedes solicitar plazas para tu área");
  }

  const plaza = await db.transaction((tx) => insertarPlaza(tx, actor, datos, canal));
  if (plaza.estado === "solicitada") await avisarNuevaSolicitud(plaza.id);
  return plaza;
}

/** Inserta la plaza (borrador o solicitada) con su historial y auditoría. */
async function insertarPlaza(
  tx: Tx,
  actor: Actor,
  datos: z.output<typeof SolicitudPlazaSchema>,
  canal: Canal,
  comentario?: string,
) {
  if (datos.puestoId) {
    const [puesto] = await tx
      .select({ areaId: s.puestos.areaId })
      .from(s.puestos)
      .where(eq(s.puestos.id, datos.puestoId));
    if (!puesto || puesto.areaId !== datos.areaId) {
      throw new ErrorDominio("invalido", "El puesto no pertenece al área indicada");
    }
  }

  // RRHH no se pide aprobación a sí mismo: crea la plaza aprobada o ya publicada.
  const estado: EstadoPlaza = datos.borrador
    ? "borrador"
    : esAdmin(actor)
      ? datos.publicar ? "publicada" : "aprobada"
      : "solicitada";
  const ahora = new Date();
  const [plaza] = await tx
    .insert(s.plazas)
    .values({
      areaId: datos.areaId,
      puestoId: datos.puestoId,
      solicitanteId: actor.id,
      canal,
      estado,
      titulo: datos.titulo,
      descripcion: datos.descripcion,
      salarioMin: String(datos.salarioMin),
      salarioMax: datos.salarioMax !== undefined ? String(datos.salarioMax) : null,
      moneda: datos.moneda,
      beneficios: datos.beneficios,
      responsabilidades: datos.responsabilidades,
      requisitos: datos.requisitos,
      vacantes: datos.vacantes,
      modalidad: datos.modalidad,
      ubicacion: datos.ubicacion,
      justificacion: datos.justificacion,
      etiquetas: datos.etiquetas,
      ...((estado === "aprobada" || estado === "publicada") && { revisadaPorId: actor.id, revisadaEn: ahora }),
      ...(estado === "publicada" && { publicadaEn: ahora }),
    })
    .returning({ id: s.plazas.id, codigo: s.plazas.codigo, estado: s.plazas.estado });

  const textoEstado: Record<string, string> = {
    borrador: "Borrador creado",
    solicitada: "Solicitud enviada a RRHH",
    aprobada: "Creada por RRHH (sin publicar)",
    publicada: "Creada y publicada por RRHH",
  };
  await tx.insert(s.plazaHistorial).values({
    plazaId: plaza.id,
    estadoAnterior: null,
    estadoNuevo: estado,
    usuarioId: actor.id,
    canal,
    comentario: comentario ? `${comentario} · ${textoEstado[estado]}` : textoEstado[estado],
  });
  await auditar(tx, actor, canal, "crear", plaza.id, { estado });
  return plaza;
}

/**
 * Crea una plaza nueva copiando otra (aunque esté cerrada): datos del puesto,
 * preguntas propias del formulario y evaluaciones activas con sus preguntas y
 * adjuntos. Los candidatos NO se copian. Queda como borrador (para revisarla)
 * o se envía directo a RRHH con `enviar`.
 */
export async function duplicarPlaza(
  actor: Actor,
  plazaId: string,
  opts: { cambios?: Partial<Omit<SolicitudPlazaInput, "borrador" | "areaId" | "publicar">>; enviar?: boolean; publicar?: boolean } = {},
  canal: Canal = "panel",
) {
  const nueva = await db.transaction(async (tx) => {
    const origen = await cargarPlazaVisible(actor, plazaId, tx);
    if (!esAdmin(actor) && origen.areaId !== actor.areaId) {
      throw new ErrorDominio("prohibido", "Solo puedes solicitar plazas para tu área");
    }
    const datos = validar(SolicitudPlazaSchema, {
      areaId: origen.areaId,
      puestoId: origen.puestoId ?? undefined,
      titulo: origen.titulo,
      descripcion: origen.descripcion ?? undefined,
      salarioMin: Number(origen.salarioMin),
      salarioMax: origen.salarioMax !== null ? Number(origen.salarioMax) : undefined,
      moneda: origen.moneda,
      beneficios: origen.beneficios,
      responsabilidades: origen.responsabilidades,
      requisitos: origen.requisitos,
      vacantes: origen.vacantes,
      modalidad: origen.modalidad ?? undefined,
      ubicacion: origen.ubicacion ?? undefined,
      justificacion: origen.justificacion ?? undefined,
      etiquetas: origen.etiquetas,
      ...opts.cambios,
      borrador: !opts.enviar && !opts.publicar,
      publicar: opts.publicar ?? false,
    });
    const plaza = await insertarPlaza(tx, actor, datos, canal, `Copia de ${origen.codigo}`);

    // Preguntas propias del formulario
    const preguntas = await tx.select().from(s.plazaPreguntas).where(eq(s.plazaPreguntas.plazaId, origen.id));
    if (preguntas.length > 0) {
      await tx.insert(s.plazaPreguntas).values(
        preguntas.map((p) => ({
          plazaId: plaza.id, texto: p.texto, ayuda: p.ayuda, tipo: p.tipo, opciones: p.opciones, obligatoria: p.obligatoria, orden: p.orden,
        })),
      );
    }

    // Evaluaciones activas, con sus preguntas y adjuntos (los archivos se comparten, no se duplican)
    const evaluaciones = await tx
      .select()
      .from(s.evaluaciones)
      .where(and(eq(s.evaluaciones.plazaId, origen.id), eq(s.evaluaciones.activa, true)));
    for (const e of evaluaciones) {
      const [copia] = await tx
        .insert(s.evaluaciones)
        .values({
          plazaId: plaza.id, tipo: e.tipo, titulo: e.titulo, instrucciones: e.instrucciones, lectura: e.lectura,
          tiempoLimiteMinutos: e.tiempoLimiteMinutos, diasParaEntregar: e.diasParaEntregar, permiteAdjuntos: e.permiteAdjuntos,
          criteriosCalificacion: e.criteriosCalificacion, orden: e.orden, activa: true,
        })
        .returning({ id: s.evaluaciones.id });
      const ps = await tx.select().from(s.evaluacionPreguntas).where(eq(s.evaluacionPreguntas.evaluacionId, e.id));
      if (ps.length > 0) {
        await tx.insert(s.evaluacionPreguntas).values(
          ps.map((p) => ({
            evaluacionId: copia.id, texto: p.texto, tipo: p.tipo, opciones: p.opciones, respuestaCorrecta: p.respuestaCorrecta,
            respuestaEsperada: p.respuestaEsperada, puntaje: p.puntaje, obligatoria: p.obligatoria, orden: p.orden,
          })),
        );
      }
      const adjuntos = await tx.select().from(s.evaluacionArchivos).where(eq(s.evaluacionArchivos.evaluacionId, e.id));
      if (adjuntos.length > 0) {
        await tx.insert(s.evaluacionArchivos).values(adjuntos.map((a) => ({ evaluacionId: copia.id, archivoId: a.archivoId })));
      }
    }
    await auditar(tx, actor, canal, "duplicar", plaza.id, { origen: origen.codigo, preguntas: preguntas.length, evaluaciones: evaluaciones.length });
    return { ...plaza, origen: origen.codigo, preguntasCopiadas: preguntas.length, evaluacionesCopiadas: evaluaciones.length };
  });
  if (nueva.estado === "solicitada") await avisarNuevaSolicitud(nueva.id);
  return nueva;
}

export async function editarSolicitud(
  actor: Actor,
  plazaId: string,
  cambios: Partial<Omit<SolicitudPlazaInput, "borrador" | "areaId" | "publicar">>,
  canal: Canal = "panel",
) {
  return db.transaction(async (tx) => {
    const plaza = await cargarPlazaVisible(actor, plazaId, tx);
    if (!esAdmin(actor) && !EDITABLE_POR_SOLICITANTE.includes(plaza.estado)) {
      throw new ErrorDominio("prohibido", "La solicitud ya no se puede editar en este estado");
    }

    const combinado = validar(SolicitudPlazaSchema, {
      areaId: plaza.areaId,
      puestoId: plaza.puestoId ?? undefined,
      titulo: plaza.titulo,
      descripcion: plaza.descripcion ?? undefined,
      salarioMin: Number(plaza.salarioMin),
      salarioMax: plaza.salarioMax !== null ? Number(plaza.salarioMax) : undefined,
      moneda: plaza.moneda,
      beneficios: plaza.beneficios,
      responsabilidades: plaza.responsabilidades,
      requisitos: plaza.requisitos,
      vacantes: plaza.vacantes,
      modalidad: plaza.modalidad ?? undefined,
      ubicacion: plaza.ubicacion ?? undefined,
      justificacion: plaza.justificacion ?? undefined,
      etiquetas: plaza.etiquetas,
      ...cambios,
    });

    const nuevos = {
        titulo: combinado.titulo,
        salarioMin: String(combinado.salarioMin),
        salarioMax: combinado.salarioMax !== undefined ? String(combinado.salarioMax) : null,
        moneda: combinado.moneda,
        beneficios: combinado.beneficios,
        responsabilidades: combinado.responsabilidades,
        requisitos: combinado.requisitos,
        vacantes: combinado.vacantes,
        modalidad: combinado.modalidad ?? null,
        ubicacion: combinado.ubicacion ?? null,
        justificacion: combinado.justificacion ?? null,
        descripcion: combinado.descripcion ?? null,
        etiquetas: combinado.etiquetas,
    };
    // Solo registra en auditoría los campos que realmente cambiaron.
    const normal = (v: unknown) => JSON.stringify(v ?? null);
    const modificados = (Object.keys(nuevos) as (keyof typeof nuevos)[]).filter(
      (k) => normal(nuevos[k]) !== normal(k.startsWith("salario") && plaza[k] !== null ? String(Number(plaza[k])) : plaza[k]),
    );
    if (modificados.length === 0) return;

    await tx.update(s.plazas).set(nuevos).where(eq(s.plazas.id, plazaId));
    await auditar(tx, actor, canal, "editar", plazaId, { campos: modificados });
  });
}

/** Cambio de estado genérico, validado contra la máquina de estados y el rol. */
export async function cambiarEstado(
  actor: Actor,
  plazaId: string,
  nuevo: EstadoPlaza,
  opts: {
    comentario?: string;
    canal?: Canal;
    /** Al cubrir o cancelar: mensaje para los postulantes (si falta, el sugerido). */
    mensajeCierre?: string;
    /** Al cubrir o cancelar: enviarlo por correo a quienes siguen en proceso. */
    notificarPostulantes?: boolean;
  } = {},
) {
  const canal = opts.canal ?? "panel";
  const cierra = nuevo === "cubierta" || nuevo === "cancelada";
  const mensajeCierre = cierra ? (opts.mensajeCierre?.trim() || MENSAJE_CIERRE[nuevo]).slice(0, 2000) : null;
  const resultado = await db.transaction(async (tx) => {
    const plaza = await cargarPlazaVisible(actor, plazaId, tx);
    const permitidas = esAdmin(actor)
      ? TRANSICIONES[plaza.estado]
      : (TRANSICIONES_SOLICITANTE[plaza.estado] ?? []);

    if (!permitidas.includes(nuevo)) {
      throw new ErrorDominio(
        "transicion_invalida",
        `No se puede pasar de "${plaza.estado}" a "${nuevo}"`,
      );
    }
    if (plaza.estado === "borrador" && nuevo === "publicada" && plaza.solicitanteId !== actor.id) {
      throw new ErrorDominio("transicion_invalida", "Ese borrador es del solicitante: debe enviarlo a RRHH primero");
    }
    if ((nuevo === "rechazada" || nuevo === "en_revision") && !opts.comentario?.trim()) {
      throw new ErrorDominio("invalido", "Indica el motivo para el solicitante");
    }

    const ahora = new Date();
    const esRevision = ["en_revision", "aprobada", "rechazada"].includes(nuevo) || (plaza.estado === "borrador" && nuevo === "publicada");
    const reabre = plaza.estado === "cubierta" && nuevo === "publicada";
    await tx
      .update(s.plazas)
      .set({
        estado: nuevo,
        ...(esRevision && {
          revisadaPorId: actor.id,
          revisadaEn: ahora,
          motivoRevision: opts.comentario ?? null,
        }),
        ...(nuevo === "publicada" && !plaza.publicadaEn && { publicadaEn: ahora }),
        ...(cierra && { cerradaEn: ahora, mensajeCierre }),
        // Al reabrir vuelve a recibir postulaciones aunque su fecha límite ya hubiera pasado.
        ...(reabre && {
          cerradaEn: null,
          mensajeCierre: null,
          ...(plaza.fechaLimitePostulacion && plaza.fechaLimitePostulacion <= ahora && { fechaLimitePostulacion: null }),
        }),
      })
      .where(eq(s.plazas.id, plazaId));

    await tx.insert(s.plazaHistorial).values({
      plazaId,
      estadoAnterior: plaza.estado,
      estadoNuevo: nuevo,
      usuarioId: actor.id,
      canal,
      comentario: opts.comentario ?? (reabre ? "Plaza reabierta" : undefined),
    });
    await auditar(tx, actor, canal, reabre ? "reabrir" : "cambiar_estado", plazaId, { de: plaza.estado, a: nuevo });
    return { id: plazaId, estadoAnterior: plaza.estado, estado: nuevo };
  });
  if (nuevo === "solicitada") await avisarNuevaSolicitud(plazaId, resultado.estadoAnterior !== "borrador");
  else await avisarCambioEstado(plazaId, nuevo, actor.id, opts.comentario);
  const postulantesAvisados = cierra && opts.notificarPostulantes && mensajeCierre ? await avisarCierre(plazaId, mensajeCierre) : 0;
  return { ...resultado, ...(cierra && { mensajeCierre, postulantesAvisados }) };
}

/** Etapas en las que el candidato ya tiene una respuesta final: no se le avisa del cierre. */
const ETAPAS_FINALES = ["contratado", "descartado", "retirado"] as const;

/** Postulantes que siguen en proceso (a quienes se avisaría al cerrar la plaza). */
async function postulantesEnProceso(plazaId: string) {
  return db
    .select({ postulacionId: s.postulaciones.id, nombre: s.candidatos.nombre, email: s.candidatos.email })
    .from(s.postulaciones)
    .innerJoin(s.candidatos, eq(s.candidatos.id, s.postulaciones.candidatoId))
    .where(and(eq(s.postulaciones.plazaId, plazaId), notInArray(s.postulaciones.etapa, [...ETAPAS_FINALES])));
}

export async function contarPostulantesEnProceso(plazaId: string) {
  return (await postulantesEnProceso(plazaId)).length;
}

async function avisarCierre(plazaId: string, mensaje: string) {
  const [plaza] = await db.select({ titulo: s.plazas.titulo }).from(s.plazas).where(eq(s.plazas.id, plazaId)).limit(1);
  const destinatarios = await postulantesEnProceso(plazaId);
  for (const d of destinatarios) {
    await enviarCorreo({
      tipo: "cierre_plaza",
      para: d.email,
      asunto: `Actualización sobre la plaza: ${plaza.titulo}`,
      titulo: `Hola, ${d.nombre.split(" ")[0]}`,
      parrafos: [mensaje],
      boton: { texto: "Ver mi postulación", url: urlPortal(d.postulacionId) },
      refs: { plazaId, postulacionId: d.postulacionId },
    });
  }
  return destinatarios.length;
}

export const aprobarPlaza = (actor: Actor, plazaId: string, comentario?: string, canal?: Canal) =>
  cambiarEstado(actor, plazaId, "aprobada", { comentario, canal });

export const rechazarPlaza = (actor: Actor, plazaId: string, motivo: string, canal?: Canal) =>
  cambiarEstado(actor, plazaId, "rechazada", { comentario: motivo, canal });

export const pedirAjustes = (actor: Actor, plazaId: string, motivo: string, canal?: Canal) =>
  cambiarEstado(actor, plazaId, "en_revision", { comentario: motivo, canal });

/** Borrado lógico, solo RRHH. */
export async function eliminarPlaza(actor: Actor, plazaId: string, canal: Canal = "panel") {
  if (!esAdmin(actor)) throw new ErrorDominio("prohibido", "Solo RRHH puede eliminar plazas");
  return db.transaction(async (tx) => {
    await cargarPlazaVisible(actor, plazaId, tx);
    await tx.update(s.plazas).set({ eliminadaEn: new Date() }).where(eq(s.plazas.id, plazaId));
    await auditar(tx, actor, canal, "eliminar", plazaId);
  });
}

export async function agregarNotaInterna(
  actor: Actor,
  plazaId: string,
  contenido: string,
  opts: { postulacionId?: string; canal?: Canal } = {},
) {
  if (!esAdmin(actor)) throw new ErrorDominio("prohibido", "Las notas internas son solo para RRHH");
  const texto = validar(z.string().trim().min(1).max(5000), contenido);
  return db.transaction(async (tx) => {
    await cargarPlazaVisible(actor, plazaId, tx);
    const [nota] = await tx
      .insert(s.notasInternas)
      .values({ plazaId, postulacionId: opts.postulacionId, autorId: actor.id, contenido: texto })
      .returning();
    await auditar(tx, actor, opts.canal ?? "panel", "nota_interna", plazaId, { notaId: nota.id });
    return nota;
  });
}

// ─── Apoyo para la UI / MCP ────────────────────────────────────────────────

/** Estados a los que el actor puede mover una plaza que está en `estado`. */
export function accionesDisponibles(actor: Actor, plaza: { estado: EstadoPlaza; solicitanteId: string }) {
  if (esAdmin(actor)) {
    // "Enviar/reenviar a RRHH" es acción del solicitante; RRHH no se la envía a sí mismo
    // (salvo que el admin sea quien solicitó la plaza).
    // RRHH publica directo sus propios borradores; no se los envía a sí mismo.
    if (plaza.estado === "borrador") {
      return plaza.solicitanteId === actor.id ? ["publicada", "cancelada"] : ["cancelada"];
    }
    return TRANSICIONES[plaza.estado].filter((e) => e !== "solicitada" || plaza.solicitanteId === actor.id);
  }
  if (plaza.solicitanteId !== actor.id) return [];
  return TRANSICIONES_SOLICITANTE[plaza.estado] ?? [];
}

/** RRHH duplica cualquiera; el solicitante, las suyas de su área. */
export function puedeDuplicar(actor: Actor, plaza: { solicitanteId: string; areaId: string }) {
  return esAdmin(actor) || (plaza.solicitanteId === actor.id && plaza.areaId === actor.areaId);
}

export function puedeEditar(actor: Actor, plaza: { estado: EstadoPlaza; solicitanteId: string }) {
  if (esAdmin(actor)) return !["cubierta", "cancelada", "rechazada"].includes(plaza.estado);
  return plaza.solicitanteId === actor.id && EDITABLE_POR_SOLICITANTE.includes(plaza.estado);
}

/** Áreas y puestos que el actor puede usar al solicitar una plaza. */
export async function catalogoParaSolicitud(actor: Actor) {
  if (!esAdmin(actor) && !actor.areaId) return { areas: [], puestos: [] };
  const areasRows = await db
    .select({ id: s.areas.id, nombre: s.areas.nombre })
    .from(s.areas)
    .where(
      and(
        eq(s.areas.activa, true),
        esAdmin(actor) ? undefined : eq(s.areas.id, actor.areaId!),
      ),
    )
    .orderBy(asc(s.areas.nombre));
  const puestosRows = await db
    .select({ id: s.puestos.id, areaId: s.puestos.areaId, nombre: s.puestos.nombre })
    .from(s.puestos)
    .where(eq(s.puestos.activo, true))
    .orderBy(asc(s.puestos.nombre));
  const ids = new Set(areasRows.map((a) => a.id));
  return { areas: areasRows, puestos: puestosRows.filter((p) => ids.has(p.areaId)) };
}

/** Conteo de plazas por estado visible para el actor. */
export async function resumenPorEstado(actor: Actor) {
  const condiciones = [isNull(s.plazas.eliminadaEn)];
  if (!esAdmin(actor)) condiciones.push(eq(s.plazas.solicitanteId, actor.id));
  const filas = await db
    .select({ estado: s.plazas.estado, total: sql<number>`count(*)::int` })
    .from(s.plazas)
    .where(and(...condiciones))
    .groupBy(s.plazas.estado);
  return Object.fromEntries(filas.map((f) => [f.estado, f.total])) as Partial<Record<EstadoPlaza, number>>;
}

export const esUuid = (v: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);


// ─── Resolución de referencias en lenguaje natural (MCP) ───────────────────

/** Acepta un UUID o un código "PLZ-0001" (sin importar mayúsculas). */
export async function resolverPlazaId(ref: string) {
  const r = ref.trim();
  if (esUuid(r)) return r;
  const [fila] = await db
    .select({ id: s.plazas.id })
    .from(s.plazas)
    .where(and(eq(sql`upper(${s.plazas.codigo})`, r.toUpperCase()), isNull(s.plazas.eliminadaEn)))
    .limit(1);
  if (!fila) throw new ErrorDominio("no_encontrado", `No existe la plaza "${ref}"`);
  return fila.id;
}

/** Acepta UUID, slug o nombre del área. */
export async function resolverAreaId(ref: string) {
  const r = ref.trim();
  if (esUuid(r)) return r;
  const [fila] = await db
    .select({ id: s.areas.id })
    .from(s.areas)
    .where(sql`lower(${s.areas.slug}) = lower(${r}) or lower(${s.areas.nombre}) = lower(${r})`)
    .limit(1);
  if (!fila) throw new ErrorDominio("no_encontrado", `No existe el área "${ref}"`);
  return fila.id;
}

/** Acepta UUID o nombre del puesto dentro del área. Devuelve undefined si no hay coincidencia. */
export async function resolverPuestoId(areaId: string, ref?: string) {
  if (!ref) return undefined;
  const r = ref.trim();
  if (esUuid(r)) return r;
  const [fila] = await db
    .select({ id: s.puestos.id })
    .from(s.puestos)
    .where(and(eq(s.puestos.areaId, areaId), sql`lower(${s.puestos.nombre}) = lower(${r})`))
    .limit(1);
  return fila?.id;
}
