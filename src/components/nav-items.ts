/** Enlaces del menú. Archivo sin "use client" para poder importarse desde servidor y cliente. */
export type ItemNav = { href: string; label: string; icon: string; badge?: number };

export const NAV_BASE: ItemNav[] = [
  { href: "/", label: "Resumen", icon: "M3 12l9-9 9 9M5 10v10h14V10" },
  { href: "/plazas", label: "Plazas", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/plazas/nueva", label: "Solicitar plaza", icon: "M12 4v16m8-8H4" },
];

export const NAV_ADMIN: ItemNav[] = [
  { href: "/aprobaciones", label: "Aprobaciones", icon: "M9 12l2 2 4-4M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
];
