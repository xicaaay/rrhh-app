import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cargando } from "@/components/plazas/badges";
import { FormularioPlaza } from "@/components/plazas/formulario-plaza";
import { Card, PageHeader } from "@/components/ui";
import { getActor } from "@/lib/auth/dal";
import * as P from "@/lib/servicios/plazas";

export default function EditarPlazaPage({ params, searchParams }: PageProps<"/plazas/[id]/editar">) {
  return (
    <div className="max-w-3xl">
      <PageHeader titulo="Editar plaza" />
      <Card className="p-6">
        <Suspense fallback={<Cargando alto="h-96" />}>
          <Formulario params={params} searchParams={searchParams} />
        </Suspense>
      </Card>
    </div>
  );
}

async function Formulario({ params, searchParams }: PageProps<"/plazas/[id]/editar">) {
  const { id } = await params;
  const { copia } = await searchParams;
  if (!P.esUuid(id)) notFound();
  const { usuario, actor } = await getActor();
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
    <>
      {typeof copia === "string" && plaza.estado === "borrador" && (
        <div className="mb-5 rounded-lg bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
          <p className="font-medium">Copia de {copia} creada como borrador ({plaza.codigo}).</p>
          <p className="mt-1 text-indigo-800">
            Se copiaron los datos, las preguntas del formulario y las evaluaciones; los candidatos no. Revisa lo que cambió
            (salario, vacantes, justificación) y usa{" "}
            <strong>{usuario.rol === "admin" ? "Guardar y publicar" : "Guardar y enviar a RRHH"}</strong>.
          </p>
        </div>
      )}
      <FormularioPlaza
        catalogo={catalogo}
        esAdmin={usuario.rol === "admin"}
        esPropia={plaza.solicitanteId === actor.id}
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
          etiquetas: plaza.etiquetas,
        }}
      />
    </>
  );
}
