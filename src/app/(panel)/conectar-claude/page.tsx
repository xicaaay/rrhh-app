import { Suspense } from "react";
import { appUrl } from "@/lib/auth/enlace-candidato";
import { revocarTokenAccion } from "@/app/actions/tokens";
import { Cargando } from "@/components/plazas/badges";
import { CrearToken } from "@/components/tokens/crear-token";
import { InstruccionesConexion } from "@/components/tokens/instrucciones-conexion";
import { Card, PageHeader } from "@/components/ui";
import { getUsuarioActual } from "@/lib/auth/dal";
import { formatoFecha } from "@/lib/etiquetas";
import { listarTokens } from "@/lib/servicios/tokens";

const URL_MCP = `${appUrl()}/api/mcp`;

export default function ConectarClaudePage() {
  return (
    <div className="max-w-3xl">
      <PageHeader
        titulo="Conectar Claude"
        descripcion="Gestiona plazas hablando con Claude: “Claude, crea una plaza de Asistente para mi área con salario de Q6,000”."
      />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido />
      </Suspense>
    </div>
  );
}

async function Contenido() {
  const u = await getUsuarioActual();
  const tokens = await listarTokens(u.id);
  const esAdmin = u.rol === "admin";

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <h2 className="text-sm font-semibold">1. Genera tu token personal</h2>
        <p className="mb-4 mt-1 text-sm text-zinc-500">
          Claude actuará con tus permisos ({esAdmin ? "RRHH: acceso completo" : "solo tus solicitudes y tu área"}).
          Cada acción queda registrada como hecha por ti vía Claude.
        </p>
        <CrearToken urlMcp={URL_MCP} />
      </Card>

      <Card className="space-y-3 p-5 text-sm text-zinc-700">
        <h2 className="text-sm font-semibold text-zinc-900">2. Conéctalo</h2>
        <p className="text-zinc-500">
          Al generar el token verás estas instrucciones ya con tu token. También puedes configurarlo a mano: URL{" "}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs">{URL_MCP}</code> y encabezado{" "}
          <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs">Authorization: Bearer &lt;tu token&gt;</code>.
        </p>
        <InstruccionesConexion urlMcp={URL_MCP} />
        <div>
          <p className="font-medium">Puedes pedirle, por ejemplo:</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-zinc-600">
            <li>“Quiero una nueva plaza de Jr. Developer, salario de Q7,000 a Q9,000, con IGSS y bono 14.”</li>
            <li>“¿En qué estado está mi solicitud PLZ-0003?”</li>
            {esAdmin && (
              <>
                <li>“¿Qué solicitudes tengo pendientes de aprobar?”</li>
                <li>“¿Cómo respondió Ana López el quiz? ¿Cumple con lo que busco para la plaza?”</li>
                <li>“Agrega una nota interna a PLZ-0001: priorizar experiencia en fintech.”</li>
              </>
            )}
          </ul>
        </div>
      </Card>

      <Card>
        <h2 className="border-b border-zinc-100 px-5 py-3 text-sm font-semibold">Tus tokens</h2>
        {tokens.length === 0 ? (
          <p className="px-5 py-6 text-sm text-zinc-500">Aún no has generado tokens.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {tokens.map((t) => {
              const revocado = t.revocadoEn !== null;
              return (
                <li key={t.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className={revocado ? "opacity-50" : ""}>
                    <p className="text-sm font-medium">{t.nombre}</p>
                    <p className="text-xs text-zinc-500">
                      <code className="font-mono">{t.prefijo}…</code> · creado {formatoFecha(t.creadoEn)}
                      {t.ultimoUso ? ` · último uso ${formatoFecha(t.ultimoUso)}` : " · sin usar"}
                      {t.expiraEn && !revocado && ` · vence ${formatoFecha(t.expiraEn)}`}
                    </p>
                  </div>
                  {revocado ? (
                    <span className="text-xs text-zinc-400">Revocado</span>
                  ) : (
                    <form action={revocarTokenAccion}>
                      <input type="hidden" name="tokenId" value={t.id} />
                      <button className="rounded-lg px-3 py-1.5 text-sm text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50">Revocar</button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
