import Link from "next/link";
import { Suspense } from "react";
import { Cargando } from "@/components/plazas/badges";
import { Card, PageHeader, Pill } from "@/components/ui";
import { requerirAdmin } from "@/lib/auth/dal";
import { ESTADO_CORREO, TIPO_CORREO, formatoFecha } from "@/lib/etiquetas";
import { listarCorreos } from "@/lib/servicios/correos";

export default function CorreosPage() {
  return (
    <>
      <PageHeader titulo="Correos" descripcion="Últimos 100 correos del sistema y su estado de entrega (Resend)." />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Listado />
      </Suspense>
    </>
  );
}

async function Listado() {
  await requerirAdmin();
  const correos = await listarCorreos();
  const sinClave = !process.env.RESEND_API_KEY;
  return (
    <div className="space-y-4">
      {sinClave && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          RESEND_API_KEY no está configurada: los correos se registran aquí y en la consola del servidor, pero no se envían.
        </p>
      )}
      <Card>
        {correos.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-zinc-500">Aún no se han enviado correos.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {correos.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{c.asunto}</p>
                  <p className="truncate text-xs text-zinc-500">
                    {TIPO_CORREO[c.tipo]} · {c.destinatario} · {formatoFecha(c.creadoEn)}
                    {c.plazaCodigo && ` · ${c.plazaCodigo}`}
                    {c.postulacionId && (
                      <> · <Link href={`/postulaciones/${c.postulacionId}`} className="text-indigo-600 hover:underline">candidato</Link></>
                    )}
                  </p>
                  {c.error && <p className="truncate text-xs text-rose-600">{c.error}</p>}
                </div>
                <Pill clase={ESTADO_CORREO[c.estado].clase}>{ESTADO_CORREO[c.estado].label}</Pill>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
