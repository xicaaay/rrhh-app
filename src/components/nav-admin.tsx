import { getUsuarioActual } from "@/lib/auth/dal";
import { resumenPorEstado } from "@/lib/servicios/plazas";
import { contarConsultasAbiertas } from "@/lib/servicios/postulaciones";
import { NAV_ADMIN } from "./nav-items";
import { Nav } from "./sidebar";

/** Enlaces solo para RRHH, con el conteo de solicitudes por revisar. Renderizar dentro de <Suspense>. */
export async function NavAdmin() {
  const u = await getUsuarioActual();
  if (u.rol !== "admin") return null;
  const [conteo, dudas] = await Promise.all([resumenPorEstado({ id: u.id, rol: u.rol, areaId: u.areaId }), contarConsultasAbiertas()]);
  const badges: Record<string, number | undefined> = { "/aprobaciones": conteo.solicitada, "/postulaciones": dudas || undefined };
  return <Nav items={NAV_ADMIN.map((i) => (i.href in badges ? { ...i, badge: badges[i.href] } : i))} />;
}
