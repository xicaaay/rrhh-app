import Link from "next/link";
import { Suspense } from "react";
import { Cargando } from "@/components/plazas/badges";
import { TablaPlazas } from "@/components/plazas/tabla-plazas";
import { Card, PageHeader } from "@/components/ui";
import { getActor } from "@/lib/auth/dal";
import { listarPlazas, resumenPorEstado } from "@/lib/servicios/plazas";

export default function ResumenPage() {
  return (
    <>
      <PageHeader
        titulo="Resumen"
        descripcion="Estado de las solicitudes de plazas."
        accion={
          <Link href="/plazas/nueva" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            Solicitar plaza
          </Link>
        }
      />
      <Suspense fallback={<Cargando alto="h-64" />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  const { usuario, actor } = await getActor();
  const [conteo, plazas] = await Promise.all([resumenPorEstado(actor), listarPlazas(actor)]);
  const n = (...estados: (keyof typeof conteo)[]) => estados.reduce((t, e) => t + (conteo[e] ?? 0), 0);
  const esAdmin = usuario.rol === "admin";

  const kpis = esAdmin
    ? [
        { label: "Por revisar", valor: n("solicitada"), nota: "Solicitudes nuevas", href: "/aprobaciones" },
        { label: "Esperando ajustes", valor: n("en_revision"), nota: "Devueltas al solicitante", href: "/plazas?estado=en_revision" },
        { label: "Aprobadas sin publicar", valor: n("aprobada"), nota: "Listas para publicar", href: "/plazas?estado=aprobada" },
        { label: "Activas", valor: n("publicada", "en_proceso"), nota: "Publicadas o en proceso", href: "/plazas?estado=publicada" },
      ]
    : [
        { label: "Borradores", valor: n("borrador"), nota: "Sin enviar", href: "/plazas?estado=borrador" },
        { label: "En RRHH", valor: n("solicitada"), nota: "Esperando revisión", href: "/plazas?estado=solicitada" },
        { label: "Requieren ajustes", valor: n("en_revision"), nota: "RRHH pidió cambios", href: "/plazas?estado=en_revision" },
        { label: "Activas", valor: n("aprobada", "publicada", "en_proceso"), nota: "Aprobadas o publicadas", href: "/plazas" },
      ];

  const pendientes = esAdmin
    ? plazas.filter((p) => p.estado === "solicitada")
    : plazas.filter((p) => p.estado === "en_revision" || p.estado === "borrador");

  return (
    <>
      <p className="-mt-3 mb-5 text-sm text-zinc-500">Hola, {usuario.nombre.split(" ")[0]}.</p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href}>
            <Card className="p-4 transition-colors hover:border-indigo-200">
              <p className="text-xs text-zinc-500">{k.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{k.valor}</p>
              <p className="mt-1 text-xs text-zinc-400">{k.nota}</p>
            </Card>
          </Link>
        ))}
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold text-zinc-900">
        {esAdmin ? "Solicitudes por revisar" : "Requieren tu atención"}
      </h2>
      <TablaPlazas
        plazas={pendientes.slice(0, 8)} mostrarSolicitante={esAdmin}
        vacio={esAdmin ? "No hay solicitudes pendientes de revisión." : "Nada pendiente de tu lado."}
      />

      <div className="mb-3 mt-8 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-900">Recientes</h2>
        <Link href="/plazas" className="text-xs text-indigo-600 hover:underline">Ver todas</Link>
      </div>
      <TablaPlazas plazas={plazas.slice(0, 6)} mostrarSolicitante={esAdmin} vacio="Aún no hay plazas." />
    </>
  );
}
