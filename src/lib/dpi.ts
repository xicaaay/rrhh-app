/**
 * DPI de Guatemala (CUI): 13 dígitos = 8 del correlativo + 1 verificador +
 * 2 del departamento (01–22) + 2 del municipio. Sin dependencias: se usa en
 * servidor y cliente.
 */

/** Deja solo los dígitos (acepta espacios o guiones al escribirlo). */
export const limpiarDpi = (v: string) => v.replace(/[\s-]/g, "");

/** null si es válido; si no, el motivo. */
export function errorDpi(v: string): string | null {
  const d = limpiarDpi(v);
  if (!/^\d{13}$/.test(d)) return "debe tener 13 dígitos";
  const depto = Number(d.slice(9, 11));
  const muni = Number(d.slice(11, 13));
  if (depto < 1 || depto > 22 || muni < 1) return "el número no corresponde a un DPI válido";
  return null;
}

/** "1234567890101" → "1234 56789 0101", como aparece impreso en el documento. */
export const formatearDpi = (v: string) => {
  const d = limpiarDpi(v);
  return `${d.slice(0, 4)} ${d.slice(4, 9)} ${d.slice(9)}`;
};
