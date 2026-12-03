import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, PageHeader, Pill } from "@/components/ui";
import { getCandidato, getLlamada, getPlaza, llamadas, recomendacionInfo } from "@/lib/data";

export function generateStaticParams() {
  return llamadas.filter((l) => l.estado === "completada").map((l) => ({ id: l.id }));
}

export default async function LlamadaPage({ params }: PageProps<"/llamadas/[id]">) {
  const { id } = await params;
  const l = getLlamada(id);
  if (!l || l.estado !== "completada") notFound();
  const c = getCandidato(l.candidatoId);
  const p = getPlaza(l.plazaId);
  const rec = recomendacionInfo[l.recomendacion!];

  return (
    <>
      <Link href="/llamadas" className="text-xs text-zinc-500 hover:text-zinc-900">← Llamadas IA</Link>
      <PageHeader
        titulo={`Llamada con ${c?.nombre}`}
        descripcion={`${p?.titulo} · ${l.fecha} ${l.hora} · duración ${l.duracion}`}
        accion={
          <div className="flex gap-2">
            <button className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm hover:bg-zinc-50">Descartar</button>
            <button className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700">Agendar entrevista</button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Resumen para el reclutador</h2>
              <Pill clase={rec.clase}>Recomendación IA: {rec.label}</Pill>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-zinc-700">{l.resumen}</p>
          </Card>

          <Card>
            <h2 className="border-b border-zinc-100 px-5 py-3 text-sm font-semibold">Dudas del candidato</h2>
            <ul className="divide-y divide-zinc-100">
              {l.dudas?.map((d) => (
                <li key={d.pregunta} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium">{d.pregunta}</p>
                    <Pill clase={d.resuelta ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-amber-50 text-amber-700 ring-amber-200"}>
                      {d.resuelta ? "Resuelta" : "Pendiente"}
                    </Pill>
                  </div>
                  <p className="mt-1 text-sm text-zinc-600">{d.respuesta}</p>
                </li>
              ))}
            </ul>
          </Card>

          {l.transcripcion && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold">Transcripción</h2>
              <div className="mt-3 space-y-2">
                {l.transcripcion.map((t, i) => (
                  <div key={i} className="flex gap-3 text-sm">
                    <span className={`w-20 shrink-0 text-xs font-medium ${t.quien === "IA" ? "text-indigo-600" : "text-zinc-500"}`}>{t.quien}</span>
                    <p className="text-zinc-700">{t.texto}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">Datos obtenidos</h2>
            <dl className="mt-3 divide-y divide-zinc-100 text-sm">
              {Object.entries(l.datos ?? {}).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 py-2">
                  <dt className="text-zinc-500">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card className="p-5 text-sm">
            <h2 className="font-semibold">Contacto</h2>
            <p className="mt-2 text-zinc-600">{c?.email}</p>
            <p className="text-zinc-600">{c?.telefono}</p>
            <p className="mt-3 text-xs text-zinc-400">Rango de la plaza: Q{p?.salarioMin.toLocaleString("en-US")} – Q{p?.salarioMax.toLocaleString("en-US")}</p>
          </Card>
        </div>
      </div>
    </>
  );
}
