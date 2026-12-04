import type { Metadata } from "next";

// El token va en la URL: que no se indexe ni se filtre por Referer.
export const metadata: Metadata = {
  title: "Mi postulación",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return children;
}
