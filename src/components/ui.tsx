import type { ReactNode } from "react";
import { estadoPlazaInfo, etapaInfo, type EstadoPlaza, type EtapaCandidato } from "@/lib/data";

export function Pill({ clase, children }: { clase: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${clase}`}>
      {children}
    </span>
  );
}

export function EstadoPlazaBadge({ estado }: { estado: EstadoPlaza }) {
  const i = estadoPlazaInfo[estado];
  return <Pill clase={i.clase}>{i.label}</Pill>;
}

export function EtapaBadge({ etapa }: { etapa: EtapaCandidato }) {
  const i = etapaInfo[etapa];
  return <Pill clase={i.clase}>{i.label}</Pill>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-zinc-200 bg-white ${className}`}>{children}</div>;
}

export function PageHeader({ titulo, descripcion, accion }: { titulo: string; descripcion?: string; accion?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-zinc-500">{descripcion}</p>}
      </div>
      {accion}
    </div>
  );
}

export function Puntaje({ valor }: { valor: number }) {
  const color = valor >= 80 ? "bg-emerald-500" : valor >= 60 ? "bg-amber-500" : "bg-rose-500";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-100">
        <div className={`h-full ${color}`} style={{ width: `${valor}%` }} />
      </div>
      <span className="text-xs tabular-nums text-zinc-600">{valor}</span>
    </div>
  );
}

export function DemoAviso() {
  return (
    <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-500">
      Demo: datos de ejemplo sin conexión a servicios reales.
    </div>
  );
}
