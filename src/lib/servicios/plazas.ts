/**
 * Reglas de negocio de plazas (solicitud → revisión → publicación → cierre).
 * Lo usan el panel web y el servidor MCP: los permisos viven AQUÍ, no en la UI.
 */
import "server-only";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/lib/db";
import { avisarCambioEstado, avisarNuevaSolicitud } from "./avisos-plazas";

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
    /** true = guardar como borrador; false = enviar a RRHH. */
    borrador: z.boolean().default(false),
  })
  .refine((d) => d.salarioMax === undefined || d.salarioMax >= d.salarioMin, {
    message: "El salario máximo debe ser mayor o igual al mínimo",
    path: ["salarioMax"],
  });
export type SolicitudPlazaInput = z.input<typeof SolicitudPlazaSchema>;

// ─── Máquina de estados ────────────────────────────────────────────────────

const TRANSICIONES: Record<EstadoPlaza, EstadoPlaza[]> = {
  borrador: ["solicitada", "cancelada"],
  solicitada: ["en_revision", "aprobada", "rechazada", "cancelada"],
  en_revision: ["solicitada", "aprobada", "rechazada", "cancelada"],
  aprobada: ["publicada", "cancelada"],
  publicada: ["en_proceso", "cubierta", "cancelada"],
  en_proceso: ["publicada", "cubierta", "cancelada"],
  rechazada: [],
  cubierta: [],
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
  filtros: { estado?: EstadoPlaza; areaId?: string } = {},
) {
  const condiciones = [isNull(s.plazas.eliminadaEn)];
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

  const plaza = await db.transaction(async (tx) => {
    if (datos.puestoId) {
      const [puesto] = await tx
        .select({ areaId: s.puestos.areaId })
        .from(s.puestos)
        .where(eq(s.puestos.id, datos.puestoId));
      if (!puesto || puesto.areaId !== datos.areaId) {
        throw new ErrorDominio("invalido", "El puesto no pertenece al área indicada");
      }
    }

    const estado: EstadoPlaza = datos.borrador ? "borrador" : "solicitada";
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
      })
      .returning({ id: s.plazas.id, codigo: s.plazas.codigo, estado: s.plazas.estado });

    await tx.insert(s.plazaHistorial).values({
      plazaId: plaza.id,
      estadoAnterior: null,
      estadoNuevo: estado,
      usuarioId: actor.id,
      canal,
      comentario: estado === "solicitada" ? "Solicitud enviada a RRHH" : "Borrador creado",
    });
    await auditar(tx, actor, canal, "crear", plaza.id, { estado });
    return plaza;
  });
  if (plaza.estado === "solicitada") await avisarNuevaSolicitud(plaza.id);
  return plaza;
}

export async function editarSolicitud(
  actor: Actor,
  plazaId: string,
  cambios: Partial<Omit<SolicitudPlazaInput, "borrador" | "areaId">>,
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
  opts: { comentario?: string; canal?: Canal } = {},
) {
  const canal = opts.canal ?? "panel";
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
    if ((nuevo === "rechazada" || nuevo === "en_revision") && !opts.comentario?.trim()) {
      throw new ErrorDominio("invalido", "Indica el motivo para el solicitante");
    }

    const ahora = new Date();
    const esRevision = ["en_revision", "aprobada", "rechazada"].includes(nuevo);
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
        ...((nuevo === "cubierta" || nuevo === "cancelada") && { cerradaEn: ahora }),
      })
      .where(eq(s.plazas.id, plazaId));

    await tx.insert(s.plazaHistorial).values({
      plazaId,
      estadoAnterior: plaza.estado,
      estadoNuevo: nuevo,
      usuarioId: actor.id,
      canal,
      comentario: opts.comentario,
    });
    await auditar(tx, actor, canal, "cambiar_estado", plazaId, { de: plaza.estado, a: nuevo });
    return { id: plazaId, estadoAnterior: plaza.estado, estado: nuevo };
  });
  if (nuevo === "solicitada") await avisarNuevaSolicitud(plazaId, resultado.estadoAnterior !== "borrador");
  else await avisarCambioEstado(plazaId, nuevo, actor.id, opts.comentario);
  return resultado;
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
    return TRANSICIONES[plaza.estado].filter((e) => e !== "solicitada" || plaza.solicitanteId === actor.id);
  }
  if (plaza.solicitanteId !== actor.id) return [];
  return TRANSICIONES_SOLICITANTE[plaza.estado] ?? [];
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
