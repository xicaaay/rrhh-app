import { PageHeader } from "@/components/ui";
import { SelectorPublicar } from "./selector";

export default function PublicarPage() {
  return (
    <>
      <PageHeader
        titulo="Publicar plazas"
        descripcion="Selecciona las plazas marcadas como «Lista» y genera un enlace público para recibir aplicaciones."
      />
      <SelectorPublicar />
    </>
  );
}
