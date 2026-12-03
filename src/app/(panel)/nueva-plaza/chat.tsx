"use client";

import { useEffect, useRef, useState } from "react";

type Paso = { clave: string; etiqueta: string; pregunta: string; sugerencia: string };

const pasos: Paso[] = [
  {
    clave: "area",
    etiqueta: "Área",
    pregunta: "¡Claro! Voy a crear la plaza «Desarrollador Web Jr». ¿A qué área se dirige? (Tecnología, Marketing Digital, Diseño, Ventas o Finanzas)",
    sugerencia: "Tecnología",
  },
  {
    clave: "salario",
    etiqueta: "Salario",
    pregunta: "¿Cuál es el rango salarial mensual de la plaza?",
    sugerencia: "Entre Q7,000 y Q9,000",
  },
  {
    clave: "modalidad",
    etiqueta: "Modalidad y vacantes",
    pregunta: "¿Qué modalidad tendrá (presencial, híbrido o remoto) y cuántas vacantes son?",
    sugerencia: "Híbrido, 2 vacantes",
  },
  {
    clave: "beneficios",
    etiqueta: "Beneficios",
    pregunta: "¿Qué beneficios ofrece la plaza además de las prestaciones de ley?",
    sugerencia: "Seguro médico privado, 2 días de home office y bono de capacitación anual",
  },
  {
    clave: "responsabilidades",
    etiqueta: "Responsabilidades",
    pregunta: "¿Cuáles serán sus principales responsabilidades?",
    sugerencia: "Desarrollar interfaces con React y Next.js, integrar APIs y mantener sitios de clientes",
  },
  {
    clave: "requisitos",
    etiqueta: "Requisitos",
    pregunta: "Por último, ¿qué requisitos debe cumplir el candidato? Los usaré para filtrar los CV automáticamente.",
    sugerencia: "1 año de experiencia, JavaScript/TypeScript, Git e inglés intermedio",
  },
];

type Mensaje = { de: "usuario" | "ia"; texto: string };

const inicial: Mensaje[] = [{ de: "usuario", texto: "Claude, agrega una plaza para Desarrollador Web Jr." }];

export function ChatCrearPlaza() {
  const [mensajes, setMensajes] = useState<Mensaje[]>(inicial);
  const [paso, setPaso] = useState(0);
  const [respuestas, setRespuestas] = useState<Record<string, string>>({});
  const [texto, setTexto] = useState("");
  const [escribiendo, setEscribiendo] = useState(true);
  const fin = useRef<HTMLDivElement>(null);
  const terminado = paso >= pasos.length;

  // La "IA" hace la siguiente pregunta tras un pequeño retraso.
  useEffect(() => {
    if (!escribiendo) return;
    const t = setTimeout(() => {
      setMensajes((m) => [
        ...m,
        {
          de: "ia",
          texto: terminado
            ? "Listo ✅ Creé la plaza «Desarrollador Web Jr» en el área indicada. Quedó en estado «Solicitada» y RRHH recibió una notificación para revisarla y marcarla como lista para publicar."
            : pasos[paso].pregunta,
        },
      ]);
      setEscribiendo(false);
      if (!terminado) setTexto(pasos[paso].sugerencia);
    }, 900);
    return () => clearTimeout(t);
  }, [escribiendo, paso, terminado]);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [mensajes, escribiendo]);

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim() || escribiendo || terminado) return;
    setMensajes((m) => [...m, { de: "usuario", texto }]);
    setRespuestas((r) => ({ ...r, [pasos[paso].clave]: texto }));
    setTexto("");
    setPaso((p) => p + 1);
    setEscribiendo(true);
  }

  function reiniciar() {
    setMensajes(inicial);
    setPaso(0);
    setRespuestas({});
    setTexto("");
    setEscribiendo(true);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="flex h-[560px] flex-col rounded-xl border border-zinc-200 bg-white lg:col-span-3">
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-orange-100 text-xs font-bold text-orange-700">AI</span>
            <div>
              <p className="text-sm font-medium">Asistente IA (Claude)</p>
              <p className="text-[11px] text-zinc-400">Conectado a la plataforma de RRHH</p>
            </div>
          </div>
          <button onClick={reiniciar} className="text-xs text-zinc-500 hover:text-zinc-900">Reiniciar</button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {mensajes.map((m, i) => (
            <div key={i} className={`flex ${m.de === "usuario" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm leading-relaxed ${
                  m.de === "usuario" ? "rounded-br-sm bg-indigo-600 text-white" : "rounded-bl-sm bg-zinc-100 text-zinc-800"
                }`}
              >
                {m.texto}
              </div>
            </div>
          ))}
          {escribiendo && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-sm bg-zinc-100 px-4 py-3">
                <span className="flex gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:300ms]" />
                </span>
              </div>
            </div>
          )}
          <div ref={fin} />
        </div>

        <form onSubmit={enviar} className="flex gap-2 border-t border-zinc-100 p-3">
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            disabled={escribiendo || terminado}
            placeholder={terminado ? "Plaza creada" : "Escribe tu respuesta…"}
            className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 disabled:bg-zinc-50"
          />
          <button
            type="submit"
            disabled={escribiendo || terminado}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            Enviar
          </button>
        </form>
      </div>

      <div className="space-y-4 lg:col-span-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Ficha de la plaza</h2>
            <span className="text-xs tabular-nums text-zinc-400">{Math.min(paso, pasos.length)}/{pasos.length} datos</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
            <div className="h-full bg-indigo-600 transition-all" style={{ width: `${(Math.min(paso, pasos.length) / pasos.length) * 100}%` }} />
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs text-zinc-500">Puesto</dt>
              <dd className="font-medium">Desarrollador Web Jr</dd>
            </div>
            {pasos.map((p) => (
              <div key={p.clave}>
                <dt className="text-xs text-zinc-500">{p.etiqueta}</dt>
                <dd className={respuestas[p.clave] ? "text-zinc-800" : "italic text-zinc-300"}>
                  {respuestas[p.clave] ?? "Pendiente…"}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {terminado && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <p className="font-medium">Automatizaciones disparadas</p>
            <ul className="mt-2 space-y-1 text-xs">
              <li>✓ Plaza registrada en el área con estado «Solicitada»</li>
              <li>✓ Notificación enviada a RRHH para aprobación</li>
              <li>✓ Criterios de filtro IA generados a partir de los requisitos</li>
              <li>✓ Guion de la llamada IA preparado con beneficios y responsabilidades</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
