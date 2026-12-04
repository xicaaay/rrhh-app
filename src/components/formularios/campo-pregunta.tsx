/** Renderiza una pregunta según su tipo. Sin estado: sirve en servidor y cliente. */

export type PreguntaUI = {
  id: string;
  /** Preguntas base con formato especial, p. ej. "dpi". */
  clave?: string | null;
  texto: string;
  ayuda?: string | null;
  tipo: string;
  opciones?: { valor: string; etiqueta: string }[] | null;
  obligatoria: boolean;
};

export const claseInput =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-zinc-50 disabled:text-zinc-500";

export function CampoPregunta({
  pregunta: p,
  nombre,
  valor,
  deshabilitado,
  numero,
}: {
  pregunta: PreguntaUI;
  nombre: string;
  valor?: unknown;
  deshabilitado?: boolean;
  numero?: number;
}) {
  const requerido = p.obligatoria && !deshabilitado;
  const id = `campo-${nombre.replace(/[^a-z0-9]/gi, "-")}`;
  const texto = typeof valor === "string" || typeof valor === "number" ? String(valor) : "";
  const lista = Array.isArray(valor) ? (valor as string[]) : [];

  let control: React.ReactNode;
  switch (p.tipo) {
    case "si_no":
    case "opcion_unica": {
      const opciones = p.opciones ?? [];
      control = (
        <div className={p.tipo === "si_no" ? "flex gap-4" : "space-y-2"}>
          {opciones.map((o) => (
            <label key={o.valor} className="flex items-center gap-2 text-sm text-zinc-700">
              <input type="radio" name={nombre} value={o.valor} required={requerido} disabled={deshabilitado} defaultChecked={texto === o.valor} className="h-4 w-4 accent-indigo-600" />
              {o.etiqueta}
            </label>
          ))}
        </div>
      );
      break;
    }
    case "opcion_multiple":
      control = (
        <div className="space-y-2">
          {(p.opciones ?? []).map((o) => (
            <label key={o.valor} className="flex items-center gap-2 text-sm text-zinc-700">
              <input type="checkbox" name={`${nombre}[]`} value={o.valor} disabled={deshabilitado} defaultChecked={lista.includes(o.valor)} className="h-4 w-4 accent-indigo-600" />
              {o.etiqueta}
            </label>
          ))}
        </div>
      );
      break;
    case "texto_largo":
      control = <textarea id={id} name={nombre} rows={5} maxLength={10000} required={requerido} disabled={deshabilitado} defaultValue={texto} className={claseInput} />;
      break;
    case "numero":
      control = <input id={id} name={nombre} type="number" min={0} step="any" inputMode="decimal" required={requerido} disabled={deshabilitado} defaultValue={texto} className={`${claseInput} max-w-48`} />;
      break;
    case "moneda":
      control = (
        <div className="flex max-w-56 items-center gap-2">
          <span className="text-sm text-zinc-500">Q</span>
          <input id={id} name={nombre} type="number" min={0} step="0.01" inputMode="decimal" required={requerido} disabled={deshabilitado} defaultValue={texto} className={claseInput} />
        </div>
      );
      break;
    case "fecha":
      control = <input id={id} name={nombre} type="date" required={requerido} disabled={deshabilitado} defaultValue={texto} className={`${claseInput} max-w-48`} />;
      break;
    case "archivo":
      control = (
        <input
          id={id} name={nombre} type="file" required={requerido} disabled={deshabilitado}
          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.zip,.txt"
          className="block w-full text-sm text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
        />
      );
      break;
    default:
      if (p.clave === "dpi") {
        control = (
          <input
            id={id} name={nombre} inputMode="numeric" autoComplete="off" placeholder="0000 00000 0000"
            pattern="[0-9\s\-]{13,17}" title="13 dígitos" maxLength={17}
            required={requerido} disabled={deshabilitado} defaultValue={texto} className={`${claseInput} max-w-56 tabular-nums`}
          />
        );
        break;
      }
      control = <input id={id} name={nombre} maxLength={300} required={requerido} disabled={deshabilitado} defaultValue={texto} className={claseInput} />;
  }

  const agrupado = ["si_no", "opcion_unica", "opcion_multiple"].includes(p.tipo);
  const Contenedor = agrupado ? "fieldset" : "div";
  return (
    <Contenedor className="space-y-2">
      {agrupado ? (
        <legend className="mb-2 text-sm font-medium text-zinc-800">
          {numero !== undefined && <span className="mr-1 text-zinc-400">{numero}.</span>}
          {p.texto}
          {p.obligatoria && <span className="text-rose-500"> *</span>}
        </legend>
      ) : (
        <label htmlFor={id} className="block text-sm font-medium text-zinc-800">
          {numero !== undefined && <span className="mr-1 text-zinc-400">{numero}.</span>}
          <span className="whitespace-pre-line">{p.texto}</span>
          {p.obligatoria && <span className="text-rose-500"> *</span>}
        </label>
      )}
      {p.ayuda && <p className="text-xs text-zinc-500">{p.ayuda}</p>}
      {control}
    </Contenedor>
  );
}
