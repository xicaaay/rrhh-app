import Link from "next/link";
import { Suspense } from "react";
import { Cargando } from "@/components/plazas/badges";
import { FormularioPlaza } from "@/components/plazas/formulario-plaza";
import { Card, PageHeader } from "@/components/ui";
import { getActor } from "@/lib/auth/dal";
import { catalogoParaSolicitud } from "@/lib/servicios/plazas";

export default function NuevaPlazaPage() {
  return (
    <div className="max-w-3xl">
      <Link href="/plazas" className="text-xs text-zinc-500 hover:text-zinc-900">← Plazas</Link>
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Formulario />
      </Suspense>
    </div>
  );
}

async function Formulario() {
  const { usuario, actor } = await getActor();
  const esAdmin = usuario.rol === "admin";
  return (
    <>
      {esAdmin ? (
        <PageHeader titulo="Crear plaza" descripcion="Como RRHH la creas directamente: publícala de una vez o déjala lista para publicarla después." />
      ) : (
        <PageHeader titulo="Solicitar plaza" descripcion="Completa los datos y envíala a RRHH para su revisión." />
      )}
      <Card className="p-6">
        <FormularioPlaza catalogo={await catalogoParaSolicitud(actor)} esAdmin={esAdmin} />
      </Card>
    </>
  );
}
