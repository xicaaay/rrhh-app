/**
 * Modelo del editor de evaluaciones. Sin "use client": lo usan tanto las páginas
 * (servidor, para armar el estado inicial) como el editor (cliente).
 */
import type { TIPO_EVALUACION } from "@/lib/etiquetas";

export type TipoEval = keyof typeof TIPO_EVALUACION;

export type PreguntaEditor = {
  id?: string;
  clave: string;
  texto: string;
  tipo: string;
  /** Una opción por línea; las correctas empiezan con "*". */
  opcionesTexto: string;
  /** Etiqueta → valor de las opciones ya guardadas, para no cambiar su valor al editar el texto de otras. */
  valoresOriginales?: Record<string, string>;
  respuestaEsperada: string;
  puntaje: string;
  obligatoria: boolean;
};

export type EvaluacionEditor = {
  id?: string;
  tipo: TipoEval;
  titulo: string;
  instrucciones: string;
  lectura: string;
  tiempoLimiteMinutos: string;
  diasParaEntregar: string;
  permiteAdjuntos: boolean;
  criteriosCalificacion: string;
  activa: boolean;
  preguntas: PreguntaEditor[];
};

let contador = 0;
const nuevaClave = () => `n${Date.now()}${contador++}`;

export const preguntaVacia = (): PreguntaEditor => ({
  clave: nuevaClave(),
  texto: "",
  tipo: "opcion_unica",
  opcionesTexto: "",
  respuestaEsperada: "",
  puntaje: "1",
  obligatoria: true,
});
