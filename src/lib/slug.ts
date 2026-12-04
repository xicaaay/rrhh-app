/** Convierte una etiqueta en un valor estable: "Mañana (8–12)" → "manana_8_12". Sin dependencias de servidor. */
export const slugOpcion = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 80) || "opcion";

/** Una opción por línea: "Mañana (8–12)" → { valor: "manana_8_12", etiqueta }. */
export const opcionesDeLineas = (v: string) =>
  v
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((etiqueta) => ({ valor: slugOpcion(etiqueta), etiqueta }));
