import { procesarRecordatorios } from "@/lib/servicios/postulaciones";

const INTERVALO_MS = 10 * 60 * 1000;
const g = globalThis as unknown as { planificadorRrhh?: NodeJS.Timeout };

async function ciclo() {
  try {
    const r = await procesarRecordatorios();
    if (r.vencidas || r.recordatorios) console.info("[planificador] recordatorios:", r);
  } catch (e) {
    console.error("[planificador] error al procesar recordatorios", e);
  }
}

/** Revisa vencimientos y recordatorios cada 10 minutos (una sola vez por proceso). */
export function iniciarPlanificador() {
  if (g.planificadorRrhh) return;
  g.planificadorRrhh = setInterval(ciclo, INTERVALO_MS);
  g.planificadorRrhh.unref?.();
  // Primer ciclo poco después de arrancar, sin retrasar el inicio del servidor.
  setTimeout(ciclo, 15_000).unref?.();
  console.info("[planificador] recordatorios cada 10 min");
}
