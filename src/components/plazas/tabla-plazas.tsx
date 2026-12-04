import Link from "next/link";
import { Card } from "@/components/ui";
import { claseEtiqueta, formatoSalario } from "@/lib/etiquetas";
import type { listarPlazas } from "@/lib/servicios/plazas";
import { EstadoBadge } from "./badges";

type Fila = Awaited<ReturnType<typeof listarPlazas>>[number];

export function TablaPlazas({ plazas, mostrarSolicitante, vacio }: { plazas: Fila[]; mostrarSolicitante: boolean; vacio: string }) {
  if (plazas.length === 0) {
    return <Card className="p-8 text-center text-sm text-zinc-500">{vacio}</Card>;
  }
  return (
    <Card className="overflow-hidden">
      <ul className="divide-y divide-zinc-100">
        {plazas.map((p) => (
          <li key={p.id}>
            <Link href={`/plazas/${p.id}`} className="flex flex-col gap-2 px-5 py-3 hover:bg-zinc-50 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-zinc-900">
                  <span className="truncate">{p.titulo} <span className="font-normal text-zinc-400">· {p.codigo}</span></span>
                  {p.etiquetas.map((e) => (
                    <span key={e} className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${claseEtiqueta(e)}`}>{e}</span>
                  ))}
                </p>
                <p className="text-xs text-zinc-500">
                  {p.area}
                  {mostrarSolicitante && <> · {p.solicitante}</>} · {formatoSalario(p.salarioMin, p.salarioMax, p.moneda)}
                  {p.vacantes > 1 && <> · {p.vacantes} vacantes</>}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="text-xs tabular-nums text-zinc-500">{p.postulaciones} postulantes</span>
                <EstadoBadge estado={p.estado} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
