import Link from "next/link";
import { Suspense } from "react";
import { MODALIDAD, formatoSalario } from "@/lib/etiquetas";
import { listarPlazasPublicas } from "@/lib/servicios/postulaciones";

export const metadata = { title: "Plazas disponibles" };

export default function EmpleosPage() {
  return (
    <>
      <div className="mb-8">
        <p className="text-sm font-medium text-indigo-600">Trabaja con nosotros</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Plazas disponibles</h1>
        <p className="mt-2 text-zinc-500">Somos una empresa de marketing digital y desarrollo. Conoce nuestras vacantes y aplica en minutos.</p>
      </div>
      <Suspense fallback={<p className="py-16 text-center text-sm text-zinc-400">Cargando plazas…</p>}>
        <Listado />
      </Suspense>
    </>
  );
}

async function Listado() {
  const plazas = await listarPlazasPublicas();
  if (plazas.length === 0) {
    return <p className="rounded-xl border border-zinc-200 bg-white py-16 text-center text-sm text-zinc-500">Por ahora no hay plazas abiertas. Vuelve pronto.</p>;
  }
  return (
    <ul className="space-y-4">
      {plazas.map((p) => (
        <li key={p.id}>
          <Link href={`/empleos/${p.codigo}`} className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-5 transition-colors hover:border-indigo-300 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">{p.area}</p>
              <h2 className="mt-1 text-lg font-semibold">{p.titulo}</h2>
              <p className="mt-1 text-sm text-zinc-500">
                {[p.modalidad && MODALIDAD[p.modalidad], p.ubicacion, formatoSalario(p.salarioMin, p.salarioMax, p.moneda), `${p.vacantes} vacante${p.vacantes > 1 ? "s" : ""}`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <span className="text-sm font-medium text-indigo-600">Ver y aplicar →</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
