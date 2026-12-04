/**
 * Esquema de base de datos — RRHH (v1)
 *
 * Flujo principal:
 *   Usuario (solicitante) ──solicita──> Plaza ──recibe──> Postulación (Candidato)
 *   Plaza ──configura──> Preguntas extra + Evaluaciones (quiz / prueba técnica)
 *   Postulación ──responde──> Preguntas base + extra + Evaluaciones asignadas
 *   Correos (Resend) y Auditoría registran todo lo que pasa.
 *
 * Visibilidad:
 *   - admin (RRHH): todo.
 *   - user (solicitante): solo plazas donde solicitante_id = su id, y nunca
 *     notas internas, criterios internos ni respuestas esperadas de evaluaciones.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// ─── Helpers ────────────────────────────────────────────────────────────────

const id = () => uuid("id").primaryKey().defaultRandom();
const creadoEn = () =>
  timestamp("creado_en", { withTimezone: true }).notNull().defaultNow();
const actualizadoEn = () =>
  timestamp("actualizado_en", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ─── Enums ──────────────────────────────────────────────────────────────────

export const rolUsuario = pgEnum("rol_usuario", ["admin", "user"]);

/** De dónde llegó una acción/solicitud. */
export const canal = pgEnum("canal", ["panel", "claude_mcp", "email", "sistema"]);

export const estadoPlaza = pgEnum("estado_plaza", [
  "borrador", // el solicitante aún no la envía
  "solicitada", // enviada a RRHH
  "en_revision", // RRHH la está revisando / pidiendo ajustes
  "aprobada", // lista para publicar
  "rechazada",
  "publicada", // recibiendo postulaciones
  "en_proceso", // evaluaciones / entrevistas
  "cubierta",
  "cancelada",
]);

export const modalidad = pgEnum("modalidad", ["presencial", "hibrido", "remoto"]);

export const tipoPregunta = pgEnum("tipo_pregunta", [
  "si_no",
  "texto_corto",
  "texto_largo",
  "numero",
  "moneda",
  "opcion_unica",
  "opcion_multiple",
  "archivo",
  "fecha",
]);

export const etapaPostulacion = pgEnum("etapa_postulacion", [
  "aplico",
  "en_revision",
  "evaluacion_enviada",
  "evaluacion_completada",
  "entrevista",
  "oferta",
  "contratado",
  "descartado",
  "retirado", // el candidato se retiró
]);

export const recomendacionIa = pgEnum("recomendacion_ia", [
  "avanzar",
  "revisar",
  "descartar",
]);

export const tipoEvaluacion = pgEnum("tipo_evaluacion", [
  "cuestionario", // preguntas adicionales agrupadas
  "quiz_lectura", // instrucciones + lectura + preguntas sobre la lectura
  "prueba_tecnica", // enunciado/archivos + entrega con fecha límite
]);

export const estadoAsignacion = pgEnum("estado_asignacion", [
  "pendiente", // asignada, aún no enviada al candidato
  "enviada",
  "en_progreso",
  "entregada",
  "vencida",
  "calificada",
]);

export const tipoCorreo = pgEnum("tipo_correo", [
  "confirmacion_postulacion",
  "invitacion_evaluacion",
  "recordatorio_evaluacion",
  "actualizacion_estado",
  "respuesta_consulta",
  "notificacion_solicitud", // avisos internos al solicitante / RRHH
  "cierre_plaza", // aviso a postulantes en proceso cuando la plaza se cubre o cancela
  "otro",
]);

/** Estados alineados con los webhooks de Resend. */
export const estadoCorreo = pgEnum("estado_correo", [
  "en_cola",
  "enviado",
  "entregado",
  "retrasado",
  "abierto",
  "clic",
  "rebotado",
  "queja",
  "fallido",
]);

export const estadoConsulta = pgEnum("estado_consulta", [
  "abierta",
  "respondida",
  "cerrada",
]);

// ─── Usuarios y acceso ─────────────────────────────────────────────────────

export const areas = pgTable("areas", {
  id: id(),
  slug: varchar("slug", { length: 60 }).notNull().unique(),
  nombre: varchar("nombre", { length: 120 }).notNull(),
  descripcion: text("descripcion"),
  activa: boolean("activa").notNull().default(true),
  creadoEn: creadoEn(),
  actualizadoEn: actualizadoEn(),
});

export const usuarios = pgTable(
  "usuarios",
  {
    id: id(),
    email: varchar("email", { length: 255 }).notNull(),
    nombre: varchar("nombre", { length: 160 }).notNull(),
    rol: rolUsuario("rol").notNull().default("user"),
    /** Cargo del solicitante, p. ej. "Coordinador de Desarrollo". */
    cargo: varchar("cargo", { length: 160 }),
    /** Área a la que pertenece (los admin pueden no tener área). */
    areaId: uuid("area_id").references(() => areas.id, { onDelete: "set null" }),
    /** Hash scrypt. Null = aún no tiene contraseña (no puede iniciar sesión). */
    passwordHash: varchar("password_hash", { length: 255 }),
    activo: boolean("activo").notNull().default(true),
    ultimoAcceso: timestamp("ultimo_acceso", { withTimezone: true }),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [uniqueIndex("usuarios_email_uq").on(sql`lower(${t.email})`)],
);

/** Sesiones web. La cookie lleva el token en claro; aquí solo su hash. */
export const sesiones = pgTable(
  "sesiones",
  {
    id: id(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
    expiraEn: timestamp("expira_en", { withTimezone: true }).notNull(),
    ip: varchar("ip", { length: 64 }),
    userAgent: text("user_agent"),
    creadoEn: creadoEn(),
  },
  (t) => [index("sesiones_usuario_idx").on(t.usuarioId)],
);

/**
 * Tokens personales para el servidor MCP (Claude).
 * Se guarda solo el hash; el permiso efectivo es el rol del usuario dueño.
 */
export const tokensApi = pgTable(
  "tokens_api",
  {
    id: id(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    nombre: varchar("nombre", { length: 120 }).notNull(),
    tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
    /** Primeros caracteres para que el usuario identifique el token. */
    prefijo: varchar("prefijo", { length: 16 }).notNull(),
    ultimoUso: timestamp("ultimo_uso", { withTimezone: true }),
    expiraEn: timestamp("expira_en", { withTimezone: true }),
    revocadoEn: timestamp("revocado_en", { withTimezone: true }),
    creadoEn: creadoEn(),
  },
  (t) => [index("tokens_api_usuario_idx").on(t.usuarioId)],
);

// ─── Catálogo de puestos ───────────────────────────────────────────────────

/** Puestos base por área (plantilla para crear plazas más rápido). */
export const puestos = pgTable(
  "puestos",
  {
    id: id(),
    areaId: uuid("area_id")
      .notNull()
      .references(() => areas.id, { onDelete: "restrict" }),
    nombre: varchar("nombre", { length: 160 }).notNull(),
    descripcion: text("descripcion"),
    responsabilidades: jsonb("responsabilidades").$type<string[]>().notNull().default([]),
    requisitos: jsonb("requisitos").$type<string[]>().notNull().default([]),
    activo: boolean("activo").notNull().default(true),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [uniqueIndex("puestos_area_nombre_uq").on(t.areaId, t.nombre)],
);

// ─── Plazas (solicitudes) ──────────────────────────────────────────────────

export const plazasCodigoSeq = pgSequence("plazas_codigo_seq", { startWith: 1 });

export const plazas = pgTable(
  "plazas",
  {
    id: id(),
    /** Correlativo legible: PLZ-0001 */
    codigo: varchar("codigo", { length: 20 })
      .notNull()
      .unique()
      .default(sql`'PLZ-' || lpad(nextval('plazas_codigo_seq')::text, 4, '0')`),
    areaId: uuid("area_id")
      .notNull()
      .references(() => areas.id, { onDelete: "restrict" }),
    puestoId: uuid("puesto_id").references(() => puestos.id, { onDelete: "set null" }),
    solicitanteId: uuid("solicitante_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "restrict" }),
    canal: canal("canal").notNull().default("panel"),
    estado: estadoPlaza("estado").notNull().default("solicitada"),

    // Datos que llena el solicitante
    titulo: varchar("titulo", { length: 160 }).notNull(),
    descripcion: text("descripcion"),
    salarioMin: numeric("salario_min", { precision: 12, scale: 2 }).notNull(),
    /** Opcional: si no se define, el salario es fijo (= salario_min). */
    salarioMax: numeric("salario_max", { precision: 12, scale: 2 }),
    moneda: varchar("moneda", { length: 3 }).notNull().default("GTQ"),
    beneficios: jsonb("beneficios").$type<string[]>().notNull().default([]),
    responsabilidades: jsonb("responsabilidades").$type<string[]>().notNull().default([]),
    requisitos: jsonb("requisitos").$type<string[]>().notNull().default([]),
    vacantes: integer("vacantes").notNull().default(1),
    modalidad: modalidad("modalidad"),
    ubicacion: varchar("ubicacion", { length: 160 }),
    justificacion: text("justificacion"),

    // Revisión RRHH (aprobación / rechazo)
    revisadaPorId: uuid("revisada_por_id").references(() => usuarios.id, { onDelete: "set null" }),
    revisadaEn: timestamp("revisada_en", { withTimezone: true }),
    /** Motivo visible para el solicitante cuando se rechaza o se piden ajustes. */
    motivoRevision: text("motivo_revision"),

    // Gestión RRHH
    fechaLimitePostulacion: timestamp("fecha_limite_postulacion", { withTimezone: true }),
    /** Etiquetas internas (no públicas): URGENTE, BACKUP… */
    etiquetas: jsonb("etiquetas").$type<string[]>().notNull().default([]),
    /** Mensaje para los postulantes cuando la plaza se cubre o cancela. */
    mensajeCierre: text("mensaje_cierre"),
    publicadaEn: timestamp("publicada_en", { withTimezone: true }),
    cerradaEn: timestamp("cerrada_en", { withTimezone: true }),
    eliminadaEn: timestamp("eliminada_en", { withTimezone: true }),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [
    index("plazas_solicitante_idx").on(t.solicitanteId),
    index("plazas_area_estado_idx").on(t.areaId, t.estado),
    check("plazas_salario_ck", sql`${t.salarioMax} IS NULL OR ${t.salarioMax} >= ${t.salarioMin}`),
    check("plazas_vacantes_ck", sql`${t.vacantes} > 0`),
  ],
);

/** Historial de cambios de estado: lo que ve el solicitante como "seguimiento". */
export const plazaHistorial = pgTable(
  "plaza_historial",
  {
    id: id(),
    plazaId: uuid("plaza_id")
      .notNull()
      .references(() => plazas.id, { onDelete: "cascade" }),
    estadoAnterior: estadoPlaza("estado_anterior"),
    estadoNuevo: estadoPlaza("estado_nuevo").notNull(),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, { onDelete: "set null" }),
    canal: canal("canal").notNull().default("panel"),
    /** Comentario visible para el solicitante. */
    comentario: text("comentario"),
    creadoEn: creadoEn(),
  },
  (t) => [index("plaza_historial_plaza_idx").on(t.plazaId, t.creadoEn)],
);

/**
 * Notas internas de RRHH (solo admin). La IA las usa como criterios
 * adicionales al evaluar candidatos. Si postulacion_id es null, la nota
 * aplica a la plaza completa.
 */
export const notasInternas = pgTable(
  "notas_internas",
  {
    id: id(),
    plazaId: uuid("plaza_id")
      .notNull()
      .references(() => plazas.id, { onDelete: "cascade" }),
    postulacionId: uuid("postulacion_id").references(() => postulaciones.id, {
      onDelete: "cascade",
    }),
    autorId: uuid("autor_id").references(() => usuarios.id, { onDelete: "set null" }),
    contenido: text("contenido").notNull(),
    /** Si true, se incluye como criterio en el análisis de la IA. */
    usarEnAnalisisIa: boolean("usar_en_analisis_ia").notNull().default(true),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [index("notas_internas_plaza_idx").on(t.plazaId, t.postulacionId)],
);

// ─── Archivos ──────────────────────────────────────────────────────────────

/** Metadatos de archivos (CVs, enunciados, entregas). El binario vive en storage. */
export const archivos = pgTable("archivos", {
  id: id(),
  storageKey: varchar("storage_key", { length: 500 }).notNull().unique(),
  nombreOriginal: varchar("nombre_original", { length: 255 }).notNull(),
  mimeType: varchar("mime_type", { length: 120 }).notNull(),
  tamanoBytes: integer("tamano_bytes").notNull(),
  subidoPorUsuarioId: uuid("subido_por_usuario_id").references(() => usuarios.id, {
    onDelete: "set null",
  }),
  creadoEn: creadoEn(),
});

// ─── Preguntas ─────────────────────────────────────────────────────────────

export type OpcionPregunta = { valor: string; etiqueta: string };

/** Preguntas que aplican a TODAS las plazas. */
export const preguntasBase = pgTable("preguntas_base", {
  id: id(),
  /** Identificador estable para lógica/IA, p. ej. "posee_vehiculo". */
  clave: varchar("clave", { length: 60 }).notNull().unique(),
  texto: text("texto").notNull(),
  ayuda: text("ayuda"),
  tipo: tipoPregunta("tipo").notNull(),
  opciones: jsonb("opciones").$type<OpcionPregunta[]>(),
  obligatoria: boolean("obligatoria").notNull().default(true),
  orden: integer("orden").notNull().default(0),
  activa: boolean("activa").notNull().default(true),
  /** Del sistema: fijas, nadie las edita ni las quita. Las demás las administra RRHH. */
  sistema: boolean("sistema").notNull().default(false),
  creadoEn: creadoEn(),
  actualizadoEn: actualizadoEn(),
});

/** Preguntas adicionales específicas de una plaza. */
export const plazaPreguntas = pgTable(
  "plaza_preguntas",
  {
    id: id(),
    plazaId: uuid("plaza_id")
      .notNull()
      .references(() => plazas.id, { onDelete: "cascade" }),
    texto: text("texto").notNull(),
    ayuda: text("ayuda"),
    tipo: tipoPregunta("tipo").notNull(),
    opciones: jsonb("opciones").$type<OpcionPregunta[]>(),
    obligatoria: boolean("obligatoria").notNull().default(false),
    orden: integer("orden").notNull().default(0),
    creadoEn: creadoEn(),
  },
  (t) => [index("plaza_preguntas_plaza_idx").on(t.plazaId, t.orden)],
);

// ─── Evaluaciones (quiz / prueba técnica) ──────────────────────────────────

export const evaluaciones = pgTable(
  "evaluaciones",
  {
    id: id(),
    plazaId: uuid("plaza_id")
      .notNull()
      .references(() => plazas.id, { onDelete: "cascade" }),
    tipo: tipoEvaluacion("tipo").notNull(),
    titulo: varchar("titulo", { length: 200 }).notNull(),
    instrucciones: text("instrucciones"),
    /** Texto de lectura para quiz_lectura. */
    lectura: text("lectura"),
    /** Tiempo para resolverla una vez iniciada (quiz cronometrado). */
    tiempoLimiteMinutos: integer("tiempo_limite_minutos"),
    /** Días que tiene el candidato para entregar desde que se le envía. */
    diasParaEntregar: integer("dias_para_entregar"),
    /** El candidato puede adjuntar archivos en su entrega. */
    permiteAdjuntos: boolean("permite_adjuntos").notNull().default(false),
    /** Criterios de calificación para la IA (solo admin). */
    criteriosCalificacion: text("criterios_calificacion"),
    orden: integer("orden").notNull().default(0),
    activa: boolean("activa").notNull().default(true),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [index("evaluaciones_plaza_idx").on(t.plazaId)],
);

/** Archivos que RRHH adjunta al enunciado de una evaluación. */
export const evaluacionArchivos = pgTable(
  "evaluacion_archivos",
  {
    evaluacionId: uuid("evaluacion_id")
      .notNull()
      .references(() => evaluaciones.id, { onDelete: "cascade" }),
    archivoId: uuid("archivo_id")
      .notNull()
      .references(() => archivos.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.evaluacionId, t.archivoId] })],
);

export const evaluacionPreguntas = pgTable(
  "evaluacion_preguntas",
  {
    id: id(),
    evaluacionId: uuid("evaluacion_id")
      .notNull()
      .references(() => evaluaciones.id, { onDelete: "cascade" }),
    texto: text("texto").notNull(),
    tipo: tipoPregunta("tipo").notNull(),
    opciones: jsonb("opciones").$type<OpcionPregunta[]>(),
    /** Valor(es) correcto(s) para opción única/múltiple — autocalificable. */
    respuestaCorrecta: jsonb("respuesta_correcta").$type<string | string[]>(),
    /** Respuesta de referencia para preguntas abiertas (la usa la IA). */
    respuestaEsperada: text("respuesta_esperada"),
    puntaje: numeric("puntaje", { precision: 6, scale: 2 }).notNull().default("1"),
    obligatoria: boolean("obligatoria").notNull().default(true),
    orden: integer("orden").notNull().default(0),
    creadoEn: creadoEn(),
  },
  (t) => [index("evaluacion_preguntas_eval_idx").on(t.evaluacionId, t.orden)],
);

// ─── Candidatos y postulaciones ────────────────────────────────────────────

/** Persona; puede postularse a varias plazas. */
export const candidatos = pgTable(
  "candidatos",
  {
    id: id(),
    nombre: varchar("nombre", { length: 160 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    telefono: varchar("telefono", { length: 40 }),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [uniqueIndex("candidatos_email_uq").on(sql`lower(${t.email})`)],
);

export const postulaciones = pgTable(
  "postulaciones",
  {
    id: id(),
    plazaId: uuid("plaza_id")
      .notNull()
      .references(() => plazas.id, { onDelete: "cascade" }),
    candidatoId: uuid("candidato_id")
      .notNull()
      .references(() => candidatos.id, { onDelete: "cascade" }),
    etapa: etapaPostulacion("etapa").notNull().default("aplico"),
    fuente: varchar("fuente", { length: 80 }),
    cvArchivoId: uuid("cv_archivo_id").references(() => archivos.id, { onDelete: "set null" }),
    /** Hash del token del enlace privado del candidato (estado, pruebas, dudas). */
    tokenAccesoHash: varchar("token_acceso_hash", { length: 128 }).unique(),

    // Análisis IA
    puntajeIa: integer("puntaje_ia"),
    recomendacionIa: recomendacionIa("recomendacion_ia"),
    resumenIa: text("resumen_ia"),
    analizadoEn: timestamp("analizado_en", { withTimezone: true }),

    aplicoEn: timestamp("aplico_en", { withTimezone: true }).notNull().defaultNow(),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [
    uniqueIndex("postulaciones_plaza_candidato_uq").on(t.plazaId, t.candidatoId),
    index("postulaciones_plaza_etapa_idx").on(t.plazaId, t.etapa),
    check("postulaciones_puntaje_ck", sql`${t.puntajeIa} IS NULL OR ${t.puntajeIa} BETWEEN 0 AND 100`),
  ],
);

/**
 * Respuestas del formulario de postulación (preguntas base + extra).
 * Guarda una copia del texto de la pregunta para conservar el contexto
 * aunque la pregunta se edite después.
 */
export const respuestas = pgTable(
  "respuestas",
  {
    id: id(),
    postulacionId: uuid("postulacion_id")
      .notNull()
      .references(() => postulaciones.id, { onDelete: "cascade" }),
    preguntaBaseId: uuid("pregunta_base_id").references(() => preguntasBase.id, {
      onDelete: "set null",
    }),
    plazaPreguntaId: uuid("plaza_pregunta_id").references(() => plazaPreguntas.id, {
      onDelete: "set null",
    }),
    preguntaTexto: text("pregunta_texto").notNull(),
    valor: jsonb("valor").$type<unknown>(),
    archivoId: uuid("archivo_id").references(() => archivos.id, { onDelete: "set null" }),
    creadoEn: creadoEn(),
  },
  (t) => [
    index("respuestas_postulacion_idx").on(t.postulacionId),
    uniqueIndex("respuestas_base_uq").on(t.postulacionId, t.preguntaBaseId),
    uniqueIndex("respuestas_plaza_uq").on(t.postulacionId, t.plazaPreguntaId),
  ],
);

/** Evaluación asignada a un candidato concreto. */
export const evaluacionAsignaciones = pgTable(
  "evaluacion_asignaciones",
  {
    id: id(),
    postulacionId: uuid("postulacion_id")
      .notNull()
      .references(() => postulaciones.id, { onDelete: "cascade" }),
    evaluacionId: uuid("evaluacion_id")
      .notNull()
      .references(() => evaluaciones.id, { onDelete: "cascade" }),
    estado: estadoAsignacion("estado").notNull().default("pendiente"),
    enviadaEn: timestamp("enviada_en", { withTimezone: true }),
    fechaLimite: timestamp("fecha_limite", { withTimezone: true }),
    /** Minutos para este candidato; si es null se usa el de la evaluación. */
    tiempoLimiteMinutos: integer("tiempo_limite_minutos"),
    /** Última vez que RRHH reabrió la evaluación tras una entrega o vencimiento. */
    reabiertaEn: timestamp("reabierta_en", { withTimezone: true }),
    vecesReabierta: integer("veces_reabierta").notNull().default(0),
    iniciadaEn: timestamp("iniciada_en", { withTimezone: true }),
    entregadaEn: timestamp("entregada_en", { withTimezone: true }),
    /** Comentario libre del candidato al entregar. */
    comentarioCandidato: text("comentario_candidato"),
    puntajeObtenido: numeric("puntaje_obtenido", { precision: 6, scale: 2 }),
    puntajeMaximo: numeric("puntaje_maximo", { precision: 6, scale: 2 }),
    analisisIa: text("analisis_ia"),
    calificadaPorId: uuid("calificada_por_id").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [uniqueIndex("eval_asig_postulacion_eval_uq").on(t.postulacionId, t.evaluacionId)],
);

export const evaluacionRespuestas = pgTable(
  "evaluacion_respuestas",
  {
    id: id(),
    asignacionId: uuid("asignacion_id").notNull(),
    preguntaId: uuid("pregunta_id").references(() => evaluacionPreguntas.id, {
      onDelete: "set null",
    }),
    preguntaTexto: text("pregunta_texto").notNull(),
    valor: jsonb("valor").$type<unknown>(),
    esCorrecta: boolean("es_correcta"),
    puntajeObtenido: numeric("puntaje_obtenido", { precision: 6, scale: 2 }),
    creadoEn: creadoEn(),
  },
  (t) => [
    // Nombre explícito: el autogenerado supera el límite de 63 caracteres de Postgres.
    foreignKey({
      name: "eval_resp_asignacion_fk",
      columns: [t.asignacionId],
      foreignColumns: [evaluacionAsignaciones.id],
    }).onDelete("cascade"),
    uniqueIndex("eval_resp_asig_pregunta_uq").on(t.asignacionId, t.preguntaId),
  ],
);

/** Archivos que entrega el candidato en una evaluación. */
export const asignacionArchivos = pgTable(
  "asignacion_archivos",
  {
    asignacionId: uuid("asignacion_id")
      .notNull()
      .references(() => evaluacionAsignaciones.id, { onDelete: "cascade" }),
    archivoId: uuid("archivo_id")
      .notNull()
      .references(() => archivos.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.asignacionId, t.archivoId] })],
);

/** Dudas que envía el candidato (por correo o enlace) y su respuesta. */
export const consultas = pgTable(
  "consultas",
  {
    id: id(),
    postulacionId: uuid("postulacion_id")
      .notNull()
      .references(() => postulaciones.id, { onDelete: "cascade" }),
    canal: canal("canal").notNull().default("email"),
    pregunta: text("pregunta").notNull(),
    respuesta: text("respuesta"),
    estado: estadoConsulta("estado").notNull().default("abierta"),
    respondidaPorId: uuid("respondida_por_id").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    respondidaEn: timestamp("respondida_en", { withTimezone: true }),
    creadoEn: creadoEn(),
  },
  (t) => [index("consultas_postulacion_idx").on(t.postulacionId, t.estado)],
);

// ─── Correos (Resend) ──────────────────────────────────────────────────────

export const correos = pgTable(
  "correos",
  {
    id: id(),
    /** id devuelto por Resend; se usa para enlazar los webhooks. */
    resendId: varchar("resend_id", { length: 100 }).unique(),
    tipo: tipoCorreo("tipo").notNull(),
    estado: estadoCorreo("estado").notNull().default("en_cola"),
    destinatario: varchar("destinatario", { length: 255 }).notNull(),
    asunto: varchar("asunto", { length: 300 }).notNull(),
    plazaId: uuid("plaza_id").references(() => plazas.id, { onDelete: "set null" }),
    postulacionId: uuid("postulacion_id").references(() => postulaciones.id, {
      onDelete: "set null",
    }),
    asignacionId: uuid("asignacion_id").references(() => evaluacionAsignaciones.id, {
      onDelete: "set null",
    }),
    error: text("error"),
    ultimoEventoEn: timestamp("ultimo_evento_en", { withTimezone: true }),
    creadoEn: creadoEn(),
  },
  (t) => [
    index("correos_postulacion_idx").on(t.postulacionId),
    index("correos_plaza_idx").on(t.plazaId),
  ],
);

/** Eventos crudos de webhook de Resend (email.delivered, email.opened, …). */
export const correoEventos = pgTable(
  "correo_eventos",
  {
    id: id(),
    correoId: uuid("correo_id")
      .notNull()
      .references(() => correos.id, { onDelete: "cascade" }),
    tipo: varchar("tipo", { length: 60 }).notNull(),
    payload: jsonb("payload").notNull(),
    ocurridoEn: timestamp("ocurrido_en", { withTimezone: true }).notNull(),
    creadoEn: creadoEn(),
  },
  (t) => [index("correo_eventos_correo_idx").on(t.correoId)],
);

// ─── Auditoría ─────────────────────────────────────────────────────────────

/** Quién hizo qué y desde dónde (panel o Claude/MCP). */
export const auditoria = pgTable(
  "auditoria",
  {
    id: id(),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, { onDelete: "set null" }),
    canal: canal("canal").notNull(),
    accion: varchar("accion", { length: 60 }).notNull(), // crear, editar, eliminar, cambiar_estado…
    entidad: varchar("entidad", { length: 60 }).notNull(), // plaza, evaluacion, postulacion…
    entidadId: uuid("entidad_id"),
    detalle: jsonb("detalle"),
    creadoEn: creadoEn(),
  },
  (t) => [
    index("auditoria_entidad_idx").on(t.entidad, t.entidadId),
    index("auditoria_usuario_idx").on(t.usuarioId, t.creadoEn),
  ],
);
