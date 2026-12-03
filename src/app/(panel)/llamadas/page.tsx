import Link from "next/link";
import { Card, PageHeader, Pill } from "@/components/ui";
import { getCandidato, getPlaza, llamadas, recomendacionInfo, type Llamada } from "@/lib/data";

const estadoLlamada: Record<Llamada["estado"], { label: string; clase: string }> = {
  agendada: { label: "Agendada", clase: "bg-sky-50 text-sky-700 ring-sky-200" },
  completada: { label: "Completada", clase: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  no_contesto: { label: "No contestó · reintento programado", clase: "bg-amber-50 text-amber-700 ring-amber-200" },
};

export default function LlamadasPage() {
  const proximas = llamadas.filter((l) => l.estado !== "completada");
  const completadas = llamadas.filter((l) => l.estado === "completada");

  return (
    <>
      <PageHeader
        titulo="Llamadas IA"
        descripcion="La IA agenda y realiza las llamadas de preselección, responde dudas y deja un resumen para el reclutador."
      />

      <h2 className="mb-3 text-sm font-semibold">Próximas y pendientes</h2>
      <Card className="divide-y divide-zinc-100">
        {proximas.map((l) => {
          const c = getCandidato(l.candidatoId);
          return (
            <div key={l.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="w-20 text-center">
                  <p className="text-xs text-zinc-500">{l.fecha}</p>
                  <p className="text-sm font-semibold tabular-nums">{l.hora}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">{c?.nombre}</p>
                  <p className="text-xs text-zinc-500">{getPlaza(l.plazaId)?.titulo} · {c?.telefono}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-zinc-400">Recordatorios: email + WhatsApp</span>
                <Pill clase={estadoLlamada[l.estado].clase}>{estadoLlamada[l.estado].label}</Pill>
              </div>
            </div>
          );
        })}
      </Card>

      <h2 className="mb-3 mt-8 text-sm font-semibold">Completadas</h2>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {completadas.map((l) => {
          const c = getCandidato(l.candidatoId);
          const pendientes = l.dudas?.filter((d) => !d.resuelta).length ?? 0;
          const rec = recomendacionInfo[l.recomendacion!];
          return (
            <Link key={l.id} href={`/llamadas/${l.id}`}>
              <Card className="flex h-full flex-col p-5 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{c?.nombre}</p>
                    <p className="text-xs text-zinc-500">{getPlaza(l.plazaId)?.titulo}</p>
                  </div>
                  <span className="text-xs tabular-nums text-zinc-400">{l.duracion}</span>
                </div>
                <p className="mt-3 line-clamp-3 flex-1 text-sm text-zinc-600">{l.resumen}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Pill clase={rec.clase}>{rec.label}</Pill>
                  <span className="text-xs text-zinc-500">
                    {l.dudas?.length} dudas · {pendientes > 0 ? <span className="text-amber-600">{pendientes} pendiente</span> : "todas resueltas"}
                  </span>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </>
  );
}
