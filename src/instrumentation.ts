/**
 * Se ejecuta una vez al arrancar el servidor. Inicia el planificador interno de
 * recordatorios (servidores con proceso persistente, como `next start` o `next dev`).
 * En plataformas serverless desactívalo con PLANIFICADOR_INTERNO=false y usa
 * el cron externo /api/cron/recordatorios.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.PLANIFICADOR_INTERNO === "false") return;
  const { iniciarPlanificador } = await import("./lib/planificador");
  iniciarPlanificador();
}
