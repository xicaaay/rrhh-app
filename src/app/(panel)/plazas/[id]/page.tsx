import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, EstadoPlazaBadge, EtapaBadge, PageHeader, Puntaje } from "@/components/ui";
import { candidatosDePlaza, getArea, getPlaza, llamadas, plazas, quetzales } from "@/lib/data";

export function generateStaticParams() {
  return plazas.map((p) => ({ id: p.id }));
}

export default async function PlazaPage({ params }: PageProps<"/plazas/[id]">) {
  const { id } = await params;
  const plaza = getPlaza(id);
  if (!plaza) notFound();
  const area = getArea(plaza.area);
  const cands = candidatosDePlaza(plaza.id).sort((a, b) => b.puntaje - a.puntaje);

  const lista = (titulo: string, items: string[]) => (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{titulo}</h3>
      <ul className="mt-2 space-y-1.5 text-sm text-zinc-700">
        {items.map((i) => (
          <li key={i} className="flex gap-2"><span className="text-indigo-500">•</span>{i}</li>
        ))}
      </ul>
    </div>
  );

  return (
    <>
      <Link href={`/areas/${plaza.area}`} className="text-xs text-zinc-500 hover:text-zinc-900">← {area?.nombre}</Link>
      <PageHeader
        titulo={plaza.titulo}
        descripcion={`${plaza.id} · Solicitada por ${plaza.solicitante} vía ${plaza.canal} el ${plaza.fechaSolicitud}`}
        accion={<EstadoPlazaBadge estado={plaza.estado} />}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-5 p-5 lg:col-span-1">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><p className="text-xs text-zinc-500">Salario</p><p className="font-medium tabular-nums">{quetzales(plaza.salarioMin)} – {quetzales(plaza.salarioMax)}</p></div>
            <div><p className="text-xs text-zinc-500">Modalidad</p><p className="font-medium">{plaza.modalidad}</p></div>
            <div><p className="text-xs text-zinc-500">Vacantes</p><p className="font-medium">{plaza.vacantes}</p></div>
            <div><p className="text-xs text-zinc-500">Área</p><p className="font-medium">{area?.nombre}</p></div>
          </div>
          {lista("Responsabilidades", plaza.responsabilidades)}
          {lista("Requisitos", plaza.requisitos)}
          {lista("Beneficios", plaza.beneficios)}
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3">
            <h2 className="text-sm font-semibold">Candidatos ({cands.length})</h2>
            <span className="text-xs text-zinc-400">Ordenados por puntaje IA</span>
          </div>
          {cands.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-zinc-500">
              {plaza.estado === "solicitada" || plaza.estado === "lista"
                ? "La plaza aún no está publicada. Publícala para empezar a recibir candidatos."
                : "Aún no hay candidatos."}
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {cands.map((c) => {
                const llamada = llamadas.find((l) => l.candidatoId === c.id);
                return (
                  <li key={c.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium">{c.nombre}</p>
                      <p className="text-xs text-zinc-500">{c.fuente} · aplicó el {c.aplicoEl}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <Puntaje valor={c.puntaje} />
                      <EtapaBadge etapa={c.etapa} />
                      {llamada?.estado === "completada" && (
                        <Link href={`/llamadas/${llamada.id}`} className="text-xs font-medium text-indigo-600 hover:underline">Resumen</Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
