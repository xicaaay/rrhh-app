import { getUsuarioActual } from "@/lib/auth/dal";
import { resumenPorEstado } from "@/lib/servicios/plazas";
import { NAV_ADMIN } from "./nav-items";
import { Nav } from "./sidebar";

/** Enlaces solo para RRHH, con el conteo de solicitudes por revisar. Renderizar dentro de <Suspense>. */
export async function NavAdmin() {
  const u = await getUsuarioActual();
  if (u.rol !== "admin") return null;
  const conteo = await resumenPorEstado({ id: u.id, rol: u.rol, areaId: u.areaId });
  return <Nav items={NAV_ADMIN.map((i) => (i.href === "/aprobaciones" ? { ...i, badge: conteo.solicitada } : i))} />;
}
