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
      <PageHeader titulo="Solicitar plaza" descripcion="Completa los datos y envíala a RRHH para su revisión." />
      <Card className="p-6">
        <Suspense fallback={<Cargando alto="h-96" />}>
          <Formulario />
        </Suspense>
      </Card>
    </div>
  );
}

async function Formulario() {
  const { actor } = await getActor();
  return <FormularioPlaza catalogo={await catalogoParaSolicitud(actor)} />;
}
