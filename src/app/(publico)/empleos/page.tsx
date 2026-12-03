import { Suspense } from "react";
import { ListadoEmpleos } from "./listado";

export default function EmpleosPage() {
  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-10">
          <p className="text-sm font-medium text-indigo-600">Trabaja con nosotros</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Plazas disponibles</h1>
          <p className="mt-2 text-zinc-500">Somos una empresa de marketing digital y desarrollo. Conoce nuestras vacantes y aplica en minutos.</p>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Suspense fallback={<p className="py-16 text-center text-sm text-zinc-400">Cargando plazas…</p>}>
          <ListadoEmpleos />
        </Suspense>
        <p className="mt-10 text-center text-xs text-zinc-400">Demo · las aplicaciones no se envían a ningún servidor.</p>
      </main>
    </div>
  );
}
