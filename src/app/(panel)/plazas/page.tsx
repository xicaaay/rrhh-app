import Link from "next/link";
import { Suspense } from "react";
import { Cargando } from "@/components/plazas/badges";
import { TablaPlazas } from "@/components/plazas/tabla-plazas";
import { PageHeader } from "@/components/ui";
import { getActor } from "@/lib/auth/dal";
import { ESTADO_PLAZA, ETIQUETAS_SUGERIDAS } from "@/lib/etiquetas";
import { catalogoParaSolicitud, listarPlazas, type EstadoPlaza } from "@/lib/servicios/plazas";

export default function PlazasPage({ searchParams }: PageProps<"/plazas">) {
  return (
    <>
      <PageHeader
        titulo="Plazas"
        accion={
          <Link href="/plazas/nueva" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            Nueva plaza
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
  const sp = await searchParams;
  const texto = (v: string | string[] | undefined) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  const estado = texto(sp.estado);
  const filtro = estado && estado in ESTADO_PLAZA ? (estado as EstadoPlaza) : undefined;
  const { usuario, actor } = await getActor();
  const esAdmin = usuario.rol === "admin";
  const { areas } = esAdmin ? await catalogoParaSolicitud(actor) : { areas: [] };
  const areaId = areas.find((a) => a.id === texto(sp.area))?.id;
  const etiqueta = texto(sp.etiqueta)?.toUpperCase();
  const plazas = await listarPlazas(actor, { estado: filtro, areaId, etiqueta });

  // Cada chip cambia un filtro y conserva los demás.
  const url = (cambio: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const valores = { estado: filtro, area: areaId, etiqueta, ...cambio };
    for (const [k, v] of Object.entries(valores)) if (v) q.set(k, v);
    const s = q.toString();
    return s ? `/plazas?${s}` : "/plazas";
  };
  const chip = (href: string, label: string, activo: boolean, clave: string) => (
    <Link
      key={clave} href={href}
      className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
        activo ? "bg-zinc-900 text-white" : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-50"
      }`}
    >
      {label}
    </Link>
  );
  const etiquetasFiltro = [...new Set([...ETIQUETAS_SUGERIDAS, ...(etiqueta ? [etiqueta] : [])])];
  const hayFiltros = Boolean(filtro || areaId || etiqueta);

  return (
    <>
      <p className="-mt-4 mb-4 text-sm text-zinc-500">
        {esAdmin ? "Todas las plazas de la organización." : "Las plazas que has solicitado."}
      </p>
      <div className="mb-4 space-y-2">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {chip(url({ estado: undefined }), "Todas", !filtro, "e-todas")}
          {(Object.keys(ESTADO_PLAZA) as EstadoPlaza[]).map((e) => chip(url({ estado: e }), ESTADO_PLAZA[e].label, filtro === e, `e-${e}`))}
        </div>
        {esAdmin && areas.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="shrink-0 text-xs text-zinc-400">Área</span>
            {chip(url({ area: undefined }), "Todas", !areaId, "a-todas")}
            {areas.map((a) => chip(url({ area: a.id }), a.nombre, areaId === a.id, `a-${a.id}`))}
          </div>
        )}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 text-xs text-zinc-400">Etiqueta</span>
          {chip(url({ etiqueta: undefined }), "Todas", !etiqueta, "t-todas")}
          {etiquetasFiltro.map((e) => chip(url({ etiqueta: e }), e, etiqueta === e, `t-${e}`))}
        </div>
      </div>
      <TablaPlazas
        plazas={plazas} mostrarSolicitante={esAdmin}
        vacio={hayFiltros ? "No hay plazas con estos filtros." : "Aún no hay plazas. Crea la primera."}
      />
    </>
  );
}
