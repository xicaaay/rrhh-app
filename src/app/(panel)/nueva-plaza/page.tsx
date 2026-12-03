import { DemoAviso, PageHeader } from "@/components/ui";
import { ChatCrearPlaza } from "./chat";

export default function NuevaPlazaPage() {
  return (
    <>
      <PageHeader
        titulo="Crear plaza con IA"
        descripcion="Los jefes de área solicitan plazas desde su asistente de IA. La IA pregunta lo necesario y crea la plaza en el área correspondiente."
      />
      <div className="mb-4"><DemoAviso /></div>
      <ChatCrearPlaza />
    </>
  );
}
