import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MODALIDAD, formatoFecha, formatoSalario } from "@/lib/etiquetas";
import { obtenerPlazaPublica } from "@/lib/servicios/postulaciones";
import { FormularioPostulacion } from "./formulario";

export default function PlazaPublicaPage({ params, searchParams }: PageProps<"/empleos/[codigo]">) {
  return (
    <>
      <Link href="/empleos" className="text-xs text-zinc-500 hover:text-zinc-900">← Todas las plazas</Link>
      <Suspense fallback={<div className="mt-4 h-96 animate-pulse rounded-xl border border-zinc-200 bg-white" />}>
        <Detalle params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function Lista({ titulo, items }: { titulo: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{titulo}</h2>
      <ul className="mt-2 space-y-1.5 text-sm text-zinc-700">
        {items.map((i, n) => <li key={n} className="flex gap-2"><span className="text-indigo-500">•</span>{i}</li>)}
      </ul>
    </div>
  );
}

async function Detalle({ params, searchParams }: PageProps<"/empleos/[codigo]">) {
  const { codigo } = await params;
  const sp = await searchParams;
  const form = await obtenerPlazaPublica(decodeURIComponent(codigo));
  if (!form) notFound();
  const { plaza } = form;
  const fuente = typeof sp.fuente === "string" ? sp.fuente : undefined;

  return (
    <div className="mt-3 space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">{plaza.area}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">{plaza.titulo}</h1>
        <p className="mt-2 text-sm text-zinc-500">
          {[plaza.modalidad && MODALIDAD[plaza.modalidad], plaza.ubicacion, formatoSalario(plaza.salarioMin, plaza.salarioMax, plaza.moneda), `${plaza.vacantes} vacante${plaza.vacantes > 1 ? "s" : ""}`]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {plaza.fechaLimitePostulacion && (
          <p className="mt-1 text-xs text-amber-700">Recibimos postulaciones hasta el {formatoFecha(plaza.fechaLimitePostulacion)}</p>
        )}
      </div>

      <div className="space-y-5 rounded-xl border border-zinc-200 bg-white p-6">
        {plaza.descripcion && <p className="whitespace-pre-line text-sm text-zinc-700">{plaza.descripcion}</p>}
        <div className="grid gap-6 sm:grid-cols-3">
          <Lista titulo="Responsabilidades" items={plaza.responsabilidades} />
          <Lista titulo="Requisitos" items={plaza.requisitos} />
          <Lista titulo="Beneficios" items={plaza.beneficios} />
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Aplica a esta plaza</h2>
        <p className="mb-6 mt-1 text-sm text-zinc-500">Los campos con <span className="text-rose-500">*</span> son obligatorios.</p>
        <FormularioPostulacion codigo={plaza.codigo} fuente={fuente} preguntasBase={form.preguntasBase} preguntasExtra={form.preguntasExtra} />
      </div>
    </div>
  );
}
