import { Suspense } from "react";
import { cambiarMiPasswordAccion } from "@/app/actions/usuarios";
import { claseInput } from "@/components/formularios/campo-pregunta";
import { BotonEnviar, FormAccion } from "@/components/form-accion";
import { Cargando } from "@/components/plazas/badges";
import { Card, PageHeader } from "@/components/ui";
import { getUsuarioActual } from "@/lib/auth/dal";

export default function CuentaPage() {
  return (
    <div className="max-w-xl">
      <PageHeader titulo="Mi cuenta" />
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </div>
  );
}

async function Contenido() {
  const u = await getUsuarioActual();
  return (
    <div className="space-y-6">
      <Card className="p-5 text-sm">
        <p className="font-medium">{u.nombre}</p>
        <p className="text-zinc-500">{u.email}</p>
        <p className="mt-1 text-xs text-zinc-400">{u.rol === "admin" ? "RRHH · Administrador" : u.cargo ?? "Solicitante"}</p>
      </Card>
      <Card className="p-5">
        <h2 className="mb-4 text-sm font-semibold">Cambiar contraseña</h2>
        <FormAccion accion={cambiarMiPasswordAccion} className="space-y-3" exito="Contraseña actualizada" limpiar>
          {[
            ["actual", "Contraseña actual", "current-password"],
            ["nueva", "Nueva contraseña", "new-password"],
            ["confirmar", "Confirmar nueva contraseña", "new-password"],
          ].map(([name, label, ac]) => (
            <label key={name} className="block">
              <span className="mb-1 block text-sm font-medium text-zinc-700">{label}</span>
              <input name={name} type="password" required autoComplete={ac} minLength={name === "actual" ? 1 : 10} className={claseInput} />
            </label>
          ))}
          <p className="text-xs text-zinc-400">Mínimo 10 caracteres, con letras y números.</p>
          <BotonEnviar>Cambiar contraseña</BotonEnviar>
        </FormAccion>
      </Card>
    </div>
  );
}
