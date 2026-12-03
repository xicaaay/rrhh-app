import { Suspense } from "react";
import { Cargando } from "@/components/plazas/badges";
import { TablaPlazas } from "@/components/plazas/tabla-plazas";
import { PageHeader } from "@/components/ui";
import { requerirAdmin } from "@/lib/auth/dal";
import { listarPlazas } from "@/lib/servicios/plazas";

export default function AprobacionesPage() {
  return (
    <>
      <PageHeader titulo="Aprobaciones" descripcion="Solicitudes de plaza que esperan revisión de RRHH." />
      <Suspense fallback={<Cargando alto="h-64" />}>
        <Bandeja />
      </Suspense>
    </>
  );
}

async function Bandeja() {
  const u = await requerirAdmin();
  const actor = { id: u.id, rol: u.rol, areaId: u.areaId };
  const [nuevas, ajustes] = await Promise.all([
    listarPlazas(actor, { estado: "solicitada" }),
    listarPlazas(actor, { estado: "en_revision" }),
  ]);
  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-3 text-sm font-semibold">Por revisar ({nuevas.length})</h2>
        <TablaPlazas plazas={nuevas} mostrarSolicitante vacio="No hay solicitudes nuevas." />
      </section>
      <section>
        <h2 className="mb-3 text-sm font-semibold">Esperando ajustes del solicitante ({ajustes.length})</h2>
        <TablaPlazas plazas={ajustes} mostrarSolicitante vacio="Ninguna solicitud devuelta." />
      </section>
    </div>
  );
}
