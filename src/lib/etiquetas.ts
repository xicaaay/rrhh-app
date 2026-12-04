/** Etiquetas y estilos de UI para los enums de la base. Sin dependencias de servidor. */
import type { schema } from "@/lib/db/tipos";

type EstadoPlaza = (typeof schema.estadoPlaza.enumValues)[number];
type EtapaPostulacion = (typeof schema.etapaPostulacion.enumValues)[number];
type Modalidad = (typeof schema.modalidad.enumValues)[number];

export const ESTADO_PLAZA: Record<EstadoPlaza, { label: string; clase: string }> = {
  borrador: { label: "Borrador", clase: "bg-zinc-100 text-zinc-600 ring-zinc-200" },
  solicitada: { label: "Solicitada", clase: "bg-amber-50 text-amber-700 ring-amber-200" },
  en_revision: { label: "Ajustes pedidos", clase: "bg-orange-50 text-orange-700 ring-orange-200" },
  aprobada: { label: "Aprobada", clase: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  rechazada: { label: "Rechazada", clase: "bg-rose-50 text-rose-700 ring-rose-200" },
  publicada: { label: "Publicada", clase: "bg-sky-50 text-sky-700 ring-sky-200" },
  en_proceso: { label: "En proceso", clase: "bg-violet-50 text-violet-700 ring-violet-200" },
  cubierta: { label: "Cubierta", clase: "bg-zinc-100 text-zinc-700 ring-zinc-300" },
  cancelada: { label: "Cancelada", clase: "bg-zinc-50 text-zinc-500 ring-zinc-200" },
};

export const ETAPA_POSTULACION: Record<EtapaPostulacion, { label: string; clase: string }> = {
  aplico: { label: "Aplicó", clase: "bg-zinc-100 text-zinc-700 ring-zinc-200" },
  en_revision: { label: "En revisión", clase: "bg-amber-50 text-amber-700 ring-amber-200" },
  evaluacion_enviada: { label: "Evaluación enviada", clase: "bg-sky-50 text-sky-700 ring-sky-200" },
  evaluacion_completada: { label: "Evaluación completada", clase: "bg-indigo-50 text-indigo-700 ring-indigo-200" },
  entrevista: { label: "Entrevista", clase: "bg-violet-50 text-violet-700 ring-violet-200" },
  oferta: { label: "Oferta", clase: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  contratado: { label: "Contratado", clase: "bg-emerald-100 text-emerald-800 ring-emerald-300" },
  descartado: { label: "Descartado", clase: "bg-rose-50 text-rose-700 ring-rose-200" },
  retirado: { label: "Se retiró", clase: "bg-zinc-50 text-zinc-500 ring-zinc-200" },
};

export const MODALIDAD: Record<Modalidad, string> = {
  presencial: "Presencial",
  hibrido: "Híbrido",
  remoto: "Remoto",
};

/** Texto del botón para cada transición de estado. */
export const ACCION_ESTADO: Record<EstadoPlaza, string> = {
  borrador: "Volver a borrador",
  solicitada: "Enviar a RRHH",
  en_revision: "Pedir ajustes",
  aprobada: "Aprobar",
  rechazada: "Rechazar",
  publicada: "Publicar",
  en_proceso: "Marcar en proceso",
  cubierta: "Marcar como cubierta",
  cancelada: "Cancelar plaza",
};

export function formatoSalario(min: string | number, max: string | number | null, moneda = "GTQ") {
  const f = (n: string | number) =>
    new Intl.NumberFormat("es-GT", { style: "currency", currency: moneda, maximumFractionDigits: 0 }).format(Number(n));
  return max !== null && Number(max) !== Number(min) ? `${f(min)} – ${f(max)}` : f(min);
}

export const formatoFecha = (d: Date | string) =>
  new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Guatemala" }).format(new Date(d));

type TipoPregunta = (typeof schema.tipoPregunta.enumValues)[number];
type TipoEvaluacion = (typeof schema.tipoEvaluacion.enumValues)[number];
type EstadoAsignacion = (typeof schema.estadoAsignacion.enumValues)[number];
type EstadoCorreo = (typeof schema.estadoCorreo.enumValues)[number];
type TipoCorreo = (typeof schema.tipoCorreo.enumValues)[number];

export const TIPO_PREGUNTA: Record<TipoPregunta, string> = {
  si_no: "Sí / No",
  texto_corto: "Texto corto",
  texto_largo: "Texto largo",
  numero: "Número",
  moneda: "Monto (Q)",
  opcion_unica: "Opción única",
  opcion_multiple: "Opción múltiple",
  archivo: "Archivo",
  fecha: "Fecha",
};

export const TIPO_EVALUACION: Record<TipoEvaluacion, { label: string; descripcion: string }> = {
  cuestionario: { label: "Cuestionario", descripcion: "Preguntas adicionales agrupadas." },
  quiz_lectura: { label: "Quiz de lectura", descripcion: "Instrucciones, una lectura y preguntas sobre ella." },
  prueba_tecnica: { label: "Prueba técnica", descripcion: "Enunciado con archivos adjuntos y entrega con fecha límite." },
};

export const ESTADO_ASIGNACION: Record<EstadoAsignacion, { label: string; clase: string }> = {
  pendiente: { label: "Pendiente", clase: "bg-zinc-100 text-zinc-600 ring-zinc-200" },
  enviada: { label: "Enviada", clase: "bg-sky-50 text-sky-700 ring-sky-200" },
  en_progreso: { label: "En progreso", clase: "bg-amber-50 text-amber-700 ring-amber-200" },
  entregada: { label: "Entregada", clase: "bg-indigo-50 text-indigo-700 ring-indigo-200" },
  vencida: { label: "Vencida", clase: "bg-rose-50 text-rose-700 ring-rose-200" },
  calificada: { label: "Calificada", clase: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
};

export const ESTADO_CORREO: Record<EstadoCorreo, { label: string; clase: string }> = {
  en_cola: { label: "Registrado", clase: "bg-zinc-100 text-zinc-600 ring-zinc-200" },
  enviado: { label: "Enviado", clase: "bg-sky-50 text-sky-700 ring-sky-200" },
  entregado: { label: "Entregado", clase: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  retrasado: { label: "Retrasado", clase: "bg-amber-50 text-amber-700 ring-amber-200" },
  abierto: { label: "Abierto", clase: "bg-indigo-50 text-indigo-700 ring-indigo-200" },
  clic: { label: "Clic", clase: "bg-violet-50 text-violet-700 ring-violet-200" },
  rebotado: { label: "Rebotado", clase: "bg-rose-50 text-rose-700 ring-rose-200" },
  queja: { label: "Spam", clase: "bg-rose-50 text-rose-700 ring-rose-200" },
  fallido: { label: "Fallido", clase: "bg-rose-50 text-rose-700 ring-rose-200" },
};

export const TIPO_CORREO: Record<TipoCorreo, string> = {
  confirmacion_postulacion: "Confirmación de postulación",
  invitacion_evaluacion: "Invitación a evaluación",
  recordatorio_evaluacion: "Recordatorio de evaluación",
  actualizacion_estado: "Actualización al candidato",
  respuesta_consulta: "Respuesta a consulta",
  notificacion_solicitud: "Aviso interno",
  cierre_plaza: "Cierre de plaza",
  otro: "Otro",
};

/** Muestra una respuesta guardada usando las etiquetas de sus opciones. */
export function formatearValor(valor: unknown, opciones?: { valor: string; etiqueta: string }[] | null, tipo?: string | null): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  const etiqueta = (v: string) => opciones?.find((o) => o.valor === v)?.etiqueta ?? (v === "si" ? "Sí" : v === "no" ? "No" : v);
  if (Array.isArray(valor)) return valor.map((v) => etiqueta(String(v))).join(", ");
  if (typeof valor === "object") return (valor as { nombre?: string }).nombre ?? JSON.stringify(valor);
  if (tipo === "moneda" && typeof valor === "number") {
    return new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ", maximumFractionDigits: 2 }).format(valor);
  }
  if (tipo === "fecha" && typeof valor === "string") {
    return new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(valor));
  }
  if (typeof valor === "string") return etiqueta(valor);
  return String(valor);
}

export const formatoTamano = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Correo por defecto al mover a un candidato de etapa (RRHH puede reemplazarlo). Sin texto = no se avisa. */
export const MENSAJE_ETAPA: Partial<Record<EtapaPostulacion, string>> = {
  en_revision: "Tu postulación está siendo revisada por nuestro equipo.",
  evaluacion_completada: "Recibimos tu evaluación. Nuestro equipo la revisará y te contaremos los siguientes pasos.",
  entrevista: "¡Buenas noticias! Queremos conocerte en una entrevista. Te contactaremos para coordinar el horario.",
  oferta: "¡Felicidades! Avanzaste a la etapa de oferta. Pronto te contactaremos con los detalles.",
  contratado: "¡Bienvenido/a al equipo! Pronto recibirás los siguientes pasos para tu ingreso.",
  descartado:
    "Agradecemos mucho tu tiempo e interés. En esta ocasión decidimos continuar con otros perfiles. Guardaremos tus datos para futuras oportunidades.",
};

/** Mensaje sugerido a los postulantes cuando la plaza se cubre o se cancela. */
export const MENSAJE_CIERRE: Record<"cubierta" | "cancelada", string> = {
  cubierta:
    "Gracias por tu interés y por el tiempo que dedicaste al proceso. Esta plaza ya fue cubierta. Guardaremos tu perfil y te tendremos en cuenta para futuras oportunidades.",
  cancelada:
    "Gracias por tu interés. Por cambios internos esta plaza se cerró y no continuará el proceso. Guardaremos tu perfil para futuras oportunidades.",
};

/** Etiquetas internas sugeridas para plazas (también se aceptan otras). */
export const ETIQUETAS_SUGERIDAS = ["URGENTE", "BACKUP", "REEMPLAZO", "NUEVO PUESTO", "TEMPORAL"] as const;

export const claseEtiqueta = (e: string) =>
  e === "URGENTE"
    ? "bg-rose-50 text-rose-700 ring-rose-200"
    : e === "BACKUP"
      ? "bg-zinc-100 text-zinc-700 ring-zinc-300"
      : "bg-violet-50 text-violet-700 ring-violet-200";

/** "urgente, Backup" → ["URGENTE", "BACKUP"]: mayúsculas, sin repetidos, máx. 6 de 24 caracteres. */
export const normalizarEtiquetas = (lista: string[]) =>
  [...new Set(lista.map((e) => e.trim().toUpperCase().replace(/\s+/g, " ").slice(0, 24)).filter(Boolean))].slice(0, 6);
