import Link from "next/link";
import { Suspense } from "react";
import { Cargando, EtapaPostulacionBadge } from "@/components/plazas/badges";
import { Card, PageHeader } from "@/components/ui";
import { requerirAdmin } from "@/lib/auth/dal";
import { ETAPA_POSTULACION, formatoFecha } from "@/lib/etiquetas";
import { listarPostulaciones, type EtapaPostulacion } from "@/lib/servicios/postulaciones";

export default function PostulacionesPage({ searchParams }: PageProps<"/postulaciones">) {
  return (
    <>
      <PageHeader titulo="Candidatos" descripcion="Todas las postulaciones recibidas en el portal de empleos." />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Listado searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Listado({ searchParams }: Pick<PageProps<"/postulaciones">, "searchParams">) {
  const u = await requerirAdmin();
  const sp = await searchParams;
  const etapa = typeof sp.etapa === "string" && sp.etapa in ETAPA_POSTULACION ? (sp.etapa as EtapaPostulacion) : undefined;
  const texto = typeof sp.q === "string" ? sp.q : undefined;
  const filas = await listarPostulaciones({ id: u.id, rol: u.rol, areaId: u.areaId }, { etapa, texto });

  return (
    <div className="space-y-4">
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={texto} placeholder="Buscar por nombre o correo" className="w-64 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-500" />
        <select name="etapa" defaultValue={etapa ?? ""} className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm">
          <option value="">Todas las etapas</option>
          {Object.entries(ETAPA_POSTULACION).map(([v, i]) => <option key={v} value={v}>{i.label}</option>)}
        </select>
        <button className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700">Filtrar</button>
      </form>
      <Card>
        {filas.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-zinc-500">No hay postulaciones con estos filtros.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-zinc-100 text-left text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Candidato</th>
                  <th className="px-5 py-2.5 font-medium">Plaza</th>
                  <th className="px-5 py-2.5 font-medium">Etapa</th>
                  <th className="px-5 py-2.5 font-medium">IA</th>
                  <th className="px-5 py-2.5 font-medium">Aplicó</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filas.map((f) => (
                  <tr key={f.postulacionId} className="hover:bg-zinc-50">
                    <td className="px-5 py-3">
                      <Link href={`/postulaciones/${f.postulacionId}`} className="font-medium text-zinc-900 hover:text-indigo-700">{f.candidato}</Link>
                      <p className="text-xs text-zinc-500">{f.email}</p>
                      {f.consultasAbiertas > 0 && <p className="text-xs text-amber-700">{f.consultasAbiertas} duda(s) sin responder</p>}
                    </td>
                    <td className="px-5 py-3">
                      <Link href={`/plazas/${f.plazaId}`} className="text-zinc-700 hover:text-indigo-700">{f.plaza}</Link>
                      <p className="text-xs text-zinc-400">{f.codigo}</p>
                    </td>
                    <td className="px-5 py-3"><EtapaPostulacionBadge etapa={f.etapa} /></td>
                    <td className="px-5 py-3 tabular-nums text-zinc-600">{f.puntajeIa ?? "—"}</td>
                    <td className="px-5 py-3 text-xs text-zinc-500">{formatoFecha(f.aplicoEn)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
