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
