import Link from "next/link";
import { Suspense } from "react";
import { crearUsuarioAccion } from "@/app/actions/usuarios";
import { claseInput } from "@/components/formularios/campo-pregunta";
import { BotonEnviar, FormAccion } from "@/components/form-accion";
import { Cargando } from "@/components/plazas/badges";
import { Card, PageHeader, Pill } from "@/components/ui";
import { CamposUsuario } from "@/components/usuarios/campos-usuario";
import { requerirAdmin } from "@/lib/auth/dal";
import { formatoFecha } from "@/lib/etiquetas";
import { listarAreas, listarUsuarios } from "@/lib/servicios/usuarios";

export default function UsuariosPage() {
  return (
    <>
      <PageHeader titulo="Usuarios" descripcion="Quién puede entrar al panel, con qué rol y para qué área." />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  const u = await requerirAdmin();
  const [usuarios, areas] = await Promise.all([listarUsuarios({ id: u.id, rol: u.rol, areaId: u.areaId }), listarAreas()]);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <ul className="divide-y divide-zinc-100">
          {usuarios.map((x) => (
            <li key={x.id} className={`flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between ${x.activo ? "" : "opacity-50"}`}>
              <div className="min-w-0">
                <Link href={`/usuarios/${x.id}`} className="text-sm font-medium hover:text-indigo-700">{x.nombre}</Link>
                <p className="truncate text-xs text-zinc-500">
                  {x.email}{x.cargo && ` · ${x.cargo}`}{x.area && ` · ${x.area}`}
                </p>
                <p className="text-[11px] text-zinc-400">{x.ultimoAcceso ? `Último acceso ${formatoFecha(x.ultimoAcceso)}` : "Nunca ha entrado"}</p>
              </div>
              <div className="flex gap-2">
                {!x.activo && <Pill clase="bg-zinc-100 text-zinc-500 ring-zinc-200">Inactivo</Pill>}
                <Pill clase={x.rol === "admin" ? "bg-indigo-50 text-indigo-700 ring-indigo-200" : "bg-zinc-100 text-zinc-600 ring-zinc-200"}>
                  {x.rol === "admin" ? "RRHH" : "Solicitante"}
                </Pill>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="h-fit p-5">
        <h2 className="mb-4 text-sm font-semibold">Nuevo usuario</h2>
        <FormAccion accion={crearUsuarioAccion} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-zinc-700">Correo</span>
            <input name="email" type="email" required className={claseInput} />
          </label>
          <div className="[&_.grid]:grid-cols-1">
            <CamposUsuario areas={areas} />
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-zinc-700">Contraseña temporal</span>
            <input name="password" type="text" required minLength={10} autoComplete="off" className={claseInput} />
            <span className="mt-1 block text-xs text-zinc-400">Mínimo 10 caracteres con letras y números. Compártela por un canal seguro; el usuario puede cambiarla en “Mi cuenta”.</span>
          </label>
          <BotonEnviar>Crear usuario</BotonEnviar>
        </FormAccion>
      </Card>
    </div>
  );
}
