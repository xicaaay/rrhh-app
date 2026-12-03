import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cargando } from "@/components/plazas/badges";
import { FormularioPlaza } from "@/components/plazas/formulario-plaza";
import { Card, PageHeader } from "@/components/ui";
import { getActor } from "@/lib/auth/dal";
import * as P from "@/lib/servicios/plazas";

export default function EditarPlazaPage({ params }: PageProps<"/plazas/[id]/editar">) {
  return (
    <div className="max-w-3xl">
      <PageHeader titulo="Editar solicitud" />
      <Card className="p-6">
        <Suspense fallback={<Cargando alto="h-96" />}>
          <Formulario params={params} />
        </Suspense>
      </Card>
    </div>
  );
}

async function Formulario({ params }: Pick<PageProps<"/plazas/[id]/editar">, "params">) {
  const { id } = await params;
  if (!P.esUuid(id)) notFound();
  const { actor } = await getActor();
  const plaza = await P.obtenerPlaza(actor, id).catch((e) => {
    if (e instanceof P.ErrorDominio) notFound();
    throw e;
  });

  if (!P.puedeEditar(actor, plaza)) {
    return (
      <p className="text-sm text-zinc-600">
        Esta solicitud ya no se puede editar en su estado actual.{" "}
        <Link href={`/plazas/${id}`} className="text-indigo-600 hover:underline">Volver</Link>
      </p>
    );
  }

  // Para mostrar el área/puesto actuales aunque el actor sea admin.
  const catalogo = await P.catalogoParaSolicitud({ ...actor, rol: "admin" });
  return (
    <FormularioPlaza
      catalogo={catalogo}
      valores={{
        id: plaza.id,
        estado: plaza.estado,
        areaId: plaza.areaId,
        puestoId: plaza.puestoId,
        titulo: plaza.titulo,
        descripcion: plaza.descripcion,
        salarioMin: plaza.salarioMin,
        salarioMax: plaza.salarioMax,
        beneficios: plaza.beneficios,
        responsabilidades: plaza.responsabilidades,
        requisitos: plaza.requisitos,
        vacantes: plaza.vacantes,
        modalidad: plaza.modalidad,
        ubicacion: plaza.ubicacion,
        justificacion: plaza.justificacion,
      }}
    />
  );
}
