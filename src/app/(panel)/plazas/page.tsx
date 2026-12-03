import Link from "next/link";
import { Suspense } from "react";
import { Cargando } from "@/components/plazas/badges";
import { TablaPlazas } from "@/components/plazas/tabla-plazas";
import { PageHeader } from "@/components/ui";
import { getActor } from "@/lib/auth/dal";
import { ESTADO_PLAZA } from "@/lib/etiquetas";
import { listarPlazas, type EstadoPlaza } from "@/lib/servicios/plazas";

export default function PlazasPage({ searchParams }: PageProps<"/plazas">) {
  return (
    <>
      <PageHeader
        titulo="Plazas"
        accion={
          <Link href="/plazas/nueva" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            Solicitar plaza
          </Link>
        }
      />
      <Suspense fallback={<Cargando alto="h-64" />}>
        <Listado searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Listado({ searchParams }: Pick<PageProps<"/plazas">, "searchParams">) {
  const { estado } = await searchParams;
  const filtro = typeof estado === "string" && estado in ESTADO_PLAZA ? (estado as EstadoPlaza) : undefined;
  const { usuario, actor } = await getActor();
  const plazas = await listarPlazas(actor, { estado: filtro });

  const chip = (valor: EstadoPlaza | undefined, label: string) => (
    <Link
      key={label} href={valor ? `/plazas?estado=${valor}` : "/plazas"}
      className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
        filtro === valor ? "bg-zinc-900 text-white" : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-50"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <>
      <p className="-mt-4 mb-4 text-sm text-zinc-500">
        {usuario.rol === "admin" ? "Todas las plazas de la organización." : "Las plazas que has solicitado."}
      </p>
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {chip(undefined, "Todas")}
        {(Object.keys(ESTADO_PLAZA) as EstadoPlaza[]).map((e) => chip(e, ESTADO_PLAZA[e].label))}
      </div>
      <TablaPlazas
        plazas={plazas} mostrarSolicitante={usuario.rol === "admin"}
        vacio={filtro ? "No hay plazas en este estado." : "Aún no hay plazas. Crea la primera solicitud."}
      />
    </>
  );
}
