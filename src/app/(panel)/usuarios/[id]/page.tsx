import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { editarUsuarioAccion, restablecerPasswordAccion } from "@/app/actions/usuarios";
import { claseInput } from "@/components/formularios/campo-pregunta";
import { BotonEnviar, FormAccion } from "@/components/form-accion";
import { Cargando } from "@/components/plazas/badges";
import { Card } from "@/components/ui";
import { CamposUsuario } from "@/components/usuarios/campos-usuario";
import { requerirAdmin } from "@/lib/auth/dal";
import { esUuid } from "@/lib/servicios/plazas";
import { listarAreas, listarUsuarios } from "@/lib/servicios/usuarios";

export default function UsuarioPage({ params }: PageProps<"/usuarios/[id]">) {
  return (
    <Suspense fallback={<Cargando alto="h-96" />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: Pick<PageProps<"/usuarios/[id]">, "params">) {
  const { id } = await params;
  const yo = await requerirAdmin();
  if (!esUuid(id)) notFound();
  const [usuarios, areas] = await Promise.all([listarUsuarios({ id: yo.id, rol: yo.rol, areaId: yo.areaId }), listarAreas()]);
  const u = usuarios.find((x) => x.id === id);
  if (!u) notFound();

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link href="/usuarios" className="text-xs text-zinc-500 hover:text-zinc-900">← Usuarios</Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{u.nombre}</h1>
        <p className="text-sm text-zinc-500">{u.email}</p>
      </div>

      <Card className="p-5">
        <h2 className="mb-4 text-sm font-semibold">Datos y permisos</h2>
        <FormAccion accion={editarUsuarioAccion} className="space-y-4" exito="Cambios guardados">
          <input type="hidden" name="usuarioId" value={u.id} />
          <CamposUsuario areas={areas} valores={u} />
          <label className="flex items-center gap-2 text-sm text-zinc-700">
            <input type="checkbox" name="activo" defaultChecked={u.activo} disabled={u.id === yo.id} className="h-4 w-4 accent-indigo-600" />
            Activo (al desactivarlo se cierran sus sesiones y se revocan sus tokens de Claude)
          </label>
          {u.id === yo.id && <input type="hidden" name="activo" value="on" />}
          <BotonEnviar>Guardar cambios</BotonEnviar>
        </FormAccion>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold">Restablecer contraseña</h2>
        <p className="mb-4 mt-1 text-xs text-zinc-500">
          {u.tienePassword ? "Se cerrarán sus sesiones abiertas." : "Este usuario aún no tiene contraseña y no puede entrar."}
        </p>
        <FormAccion accion={restablecerPasswordAccion} className="flex flex-wrap items-start gap-2" exito="Contraseña actualizada" limpiar>
          <input type="hidden" name="usuarioId" value={u.id} />
          <input name="password" type="text" required minLength={10} autoComplete="off" placeholder="Nueva contraseña temporal" className={`${claseInput} max-w-xs`} />
          <BotonEnviar className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60">Restablecer</BotonEnviar>
        </FormAccion>
      </Card>
    </div>
  );
}
