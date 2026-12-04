/** Convierte una etiqueta en un valor estable: "Mañana (8–12)" → "manana_8_12". Sin dependencias de servidor. */
export const slugOpcion = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 80) || "opcion";
