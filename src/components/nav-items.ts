/** Enlaces del menú. Archivo sin "use client" para poder importarse desde servidor y cliente. */
export type ItemNav = { href: string; label: string; icon: string; badge?: number };

export const NAV_BASE: ItemNav[] = [
  { href: "/", label: "Resumen", icon: "M3 12l9-9 9 9M5 10v10h14V10" },
  { href: "/plazas", label: "Plazas", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/plazas/nueva", label: "Nueva plaza", icon: "M12 4v16m8-8H4" },
  { href: "/conectar-claude", label: "Conectar Claude", icon: "M8 12h8M12 8v8M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2z" },
];

export const NAV_ADMIN: ItemNav[] = [
  { href: "/aprobaciones", label: "Aprobaciones", icon: "M9 12l2 2 4-4M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
  { href: "/postulaciones", label: "Candidatos", icon: "M17 20h5v-2a3 3 0 00-5.4-1.8M17 20H7m10 0v-2c0-.7-.1-1.3-.4-1.8M7 20H2v-2a3 3 0 015.4-1.8M7 20v-2c0-.7.1-1.3.4-1.8m0 0a5 5 0 019.2 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" },
  { href: "/preguntas-base", label: "Preguntas base", icon: "M9 9a3 3 0 115 2.2c-.9.6-2 1.3-2 2.8M12 17h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
  { href: "/correos", label: "Correos", icon: "M3 8l9 6 9-6M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" },
  { href: "/usuarios", label: "Usuarios", icon: "M12 4a4 4 0 110 8 4 4 0 010-8zM4 20a8 8 0 0116 0" },
];
