import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESION } from "@/lib/auth/constantes";

// Rutas accesibles sin sesión.
const PUBLICAS = ["/login", "/empleos", "/portal"];

/**
 * Verificación optimista: solo revisa que exista la cookie (sin tocar la base).
 * La validación real de la sesión ocurre en la DAL (getUsuarioActual).
 */
export default function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const esPublica = PUBLICAS.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  const tieneSesion = req.cookies.has(COOKIE_SESION);

  if (!esPublica && !tieneSesion) {
    const url = new URL("/login", req.nextUrl);
    if (pathname !== "/") url.searchParams.set("desde", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp)$).*)"],
};
