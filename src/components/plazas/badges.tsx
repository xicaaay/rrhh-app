import { Pill } from "@/components/ui";
import { ESTADO_PLAZA, ETAPA_POSTULACION } from "@/lib/etiquetas";

export function EstadoBadge({ estado }: { estado: keyof typeof ESTADO_PLAZA }) {
  const i = ESTADO_PLAZA[estado];
  return <Pill clase={i.clase}>{i.label}</Pill>;
}

export function EtapaPostulacionBadge({ etapa }: { etapa: keyof typeof ETAPA_POSTULACION }) {
  const i = ETAPA_POSTULACION[etapa];
  return <Pill clase={i.clase}>{i.label}</Pill>;
}

export function Cargando({ alto = "h-40" }: { alto?: string }) {
  return <div className={`${alto} animate-pulse rounded-xl border border-zinc-200 bg-white`} />;
}
