import Link from "next/link";
import { Card, EtapaBadge, PageHeader, Puntaje } from "@/components/ui";
import { candidatos, etapaInfo, getPlaza, type EtapaCandidato } from "@/lib/data";

const columnas: EtapaCandidato[] = ["aplico", "llamada_agendada", "llamada_completada", "entrevista", "oferta"];

export default function CandidatosPage() {
  return (
    <>
      <PageHeader
        titulo="Candidatos"
        descripcion="Pipeline de reclutamiento. La IA mueve a los candidatos entre etapas de forma automática."
      />

      <div className="flex gap-4 overflow-x-auto pb-2">
        {columnas.map((col) => {
          const items = candidatos.filter((c) => c.etapa === col);
          return (
            <div key={col} className="w-64 shrink-0">
              <div className="mb-2 flex items-center justify-between px-1">
                <p className="text-xs font-semibold text-zinc-600">{etapaInfo[col].label}</p>
                <span className="text-xs tabular-nums text-zinc-400">{items.length}</span>
              </div>
              <div className="space-y-2 rounded-xl bg-zinc-100/70 p-2">
                {items.map((c) => (
                  <Card key={c.id} className="p-3">
                    <p className="text-sm font-medium">{c.nombre}</p>
                    <Link href={`/plazas/${c.plazaId}`} className="text-xs text-zinc-500 hover:text-indigo-600">
                      {getPlaza(c.plazaId)?.titulo}
                    </Link>
                    <div className="mt-2"><Puntaje valor={c.puntaje} /></div>
                  </Card>
                ))}
                {items.length === 0 && <p className="py-4 text-center text-xs text-zinc-400">Sin candidatos</p>}
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold">Todos los candidatos</h2>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-zinc-100 text-left text-xs text-zinc-500">
            <tr>
              <th className="px-5 py-3 font-medium">Candidato</th>
              <th className="px-5 py-3 font-medium">Plaza</th>
              <th className="px-5 py-3 font-medium">Puntaje IA</th>
              <th className="px-5 py-3 font-medium">Etapa</th>
              <th className="px-5 py-3 font-medium">Fuente</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {candidatos.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-3">
                  <p className="font-medium">{c.nombre}</p>
                  <p className="text-xs text-zinc-400">{c.email} · {c.telefono}</p>
                </td>
                <td className="px-5 py-3">{getPlaza(c.plazaId)?.titulo}</td>
                <td className="px-5 py-3"><Puntaje valor={c.puntaje} /></td>
                <td className="px-5 py-3"><EtapaBadge etapa={c.etapa} /></td>
                <td className="px-5 py-3 text-zinc-500">{c.fuente}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
