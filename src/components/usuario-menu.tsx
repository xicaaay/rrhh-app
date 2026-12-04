import Link from "next/link";
import { salir } from "@/app/actions/auth";
import { getUsuarioActual } from "@/lib/auth/dal";

/** Lee la sesión: renderizar siempre dentro de <Suspense>. */
export async function UsuarioMenu() {
  const usuario = await getUsuarioActual();
  return (
    <div className="flex items-center justify-between gap-2 border-t border-zinc-100 px-5 py-3">
      <div className="min-w-0">
        <Link href="/cuenta" className="block truncate text-sm font-medium text-zinc-900 hover:text-indigo-700">{usuario.nombre}</Link>
        <p className="truncate text-[11px] text-zinc-400">
          {usuario.rol === "admin" ? "RRHH · Administrador" : usuario.cargo ?? "Solicitante"}
        </p>
      </div>
      <form action={salir}>
        <button type="submit" className="rounded-md px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900">
          Salir
        </button>
      </form>
    </div>
  );
}
