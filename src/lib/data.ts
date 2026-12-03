// Datos de demostración (hardcodeados). No hay backend ni integraciones reales.

export type EstadoPlaza =
  | "solicitada"
  | "lista"
  | "publicada"
  | "en_entrevistas"
  | "cubierta";

export type EtapaCandidato =
  | "aplico"
  | "llamada_agendada"
  | "llamada_completada"
  | "entrevista"
  | "oferta"
  | "descartado";

export type Area = {
  slug: string;
  nombre: string;
  responsable: string;
  descripcion: string;
};

export type Plaza = {
  id: string;
  titulo: string;
  area: string; // slug de área
  solicitante: string;
  canal: "Claude" | "Panel" | "Slack";
  fechaSolicitud: string;
  estado: EstadoPlaza;
  modalidad: "Presencial" | "Híbrido" | "Remoto";
  salarioMin: number;
  salarioMax: number;
  vacantes: number;
  beneficios: string[];
  responsabilidades: string[];
  requisitos: string[];
};

export type Candidato = {
  id: string;
  nombre: string;
  email: string;
  telefono: string;
  plazaId: string;
  etapa: EtapaCandidato;
  puntaje: number; // 0-100, evaluación de la IA
  fuente: string;
  aplicoEl: string;
};

export type Duda = { pregunta: string; respuesta: string; resuelta: boolean };

export type Llamada = {
  id: string;
  candidatoId: string;
  plazaId: string;
  fecha: string;
  hora: string;
  estado: "agendada" | "completada" | "no_contesto";
  duracion?: string;
  resumen?: string;
  recomendacion?: "avanzar" | "revisar" | "descartar";
  dudas?: Duda[];
  datos?: Record<string, string>;
  transcripcion?: { quien: "IA" | "Candidato"; texto: string }[];
};

export type EventoAutomatizacion = {
  hora: string;
  tipo: "email" | "llamada" | "recordatorio" | "plaza" | "filtro" | "agenda";
  texto: string;
};

export const areas: Area[] = [
  {
    slug: "tecnologia",
    nombre: "Tecnología",
    responsable: "Carlos Méndez",
    descripcion: "Desarrollo web, aplicaciones e infraestructura.",
  },
  {
    slug: "marketing-digital",
    nombre: "Marketing Digital",
    responsable: "Andrea López",
    descripcion: "Pauta, contenido, SEO y estrategia digital.",
  },
  {
    slug: "diseno",
    nombre: "Diseño",
    responsable: "Javier Ruiz",
    descripcion: "Diseño gráfico, UI/UX y producción audiovisual.",
  },
  {
    slug: "ventas",
    nombre: "Ventas",
    responsable: "Mariela Castillo",
    descripcion: "Desarrollo de negocio y gestión de cuentas.",
  },
  {
    slug: "finanzas",
    nombre: "Finanzas",
    responsable: "Roberto Paz",
    descripcion: "Contabilidad, facturación y control presupuestario.",
  },
];

export const plazas: Plaza[] = [
  {
    id: "PLZ-101",
    titulo: "Desarrollador Web Jr",
    area: "tecnologia",
    solicitante: "Carlos Méndez",
    canal: "Claude",
    fechaSolicitud: "24 nov 2026",
    estado: "en_entrevistas",
    modalidad: "Híbrido",
    salarioMin: 7000,
    salarioMax: 9000,
    vacantes: 2,
    beneficios: [
      "Prestaciones de ley",
      "Seguro médico privado",
      "2 días de home office por semana",
      "Bono de capacitación anual",
    ],
    responsabilidades: [
      "Desarrollar interfaces con React y Next.js",
      "Integrar APIs REST con el equipo backend",
      "Corregir bugs y mantener sitios de clientes",
      "Participar en revisiones de código",
    ],
    requisitos: [
      "1 año de experiencia en desarrollo web",
      "JavaScript / TypeScript",
      "Git",
      "Inglés intermedio (lectura técnica)",
    ],
  },
  {
    id: "PLZ-102",
    titulo: "Desarrollador Backend Semi Senior",
    area: "tecnologia",
    solicitante: "Carlos Méndez",
    canal: "Panel",
    fechaSolicitud: "18 nov 2026",
    estado: "publicada",
    modalidad: "Remoto",
    salarioMin: 14000,
    salarioMax: 18000,
    vacantes: 1,
    beneficios: ["Prestaciones de ley", "Equipo de trabajo", "Horario flexible"],
    responsabilidades: [
      "Diseñar y mantener APIs en Node.js",
      "Modelar bases de datos PostgreSQL",
      "Implementar pruebas automatizadas",
    ],
    requisitos: ["3 años de experiencia", "Node.js", "PostgreSQL", "Docker"],
  },
  {
    id: "PLZ-201",
    titulo: "Especialista en Pauta Digital",
    area: "marketing-digital",
    solicitante: "Andrea López",
    canal: "Claude",
    fechaSolicitud: "26 nov 2026",
    estado: "lista",
    modalidad: "Presencial",
    salarioMin: 8000,
    salarioMax: 10000,
    vacantes: 1,
    beneficios: ["Prestaciones de ley", "Bono por desempeño", "Certificaciones Meta y Google pagadas"],
    responsabilidades: [
      "Configurar y optimizar campañas en Meta Ads y Google Ads",
      "Elaborar reportes mensuales de rendimiento",
      "Coordinar creativos con el equipo de diseño",
    ],
    requisitos: ["2 años en pauta digital", "Meta Business Manager", "Google Ads", "Excel / Sheets"],
  },
  {
    id: "PLZ-202",
    titulo: "Community Manager",
    area: "marketing-digital",
    solicitante: "Andrea López",
    canal: "Slack",
    fechaSolicitud: "28 nov 2026",
    estado: "solicitada",
    modalidad: "Híbrido",
    salarioMin: 6000,
    salarioMax: 7500,
    vacantes: 1,
    beneficios: ["Prestaciones de ley", "Home office 1 día por semana"],
    responsabilidades: [
      "Gestionar comunidades de clientes",
      "Programar contenido en redes sociales",
      "Responder mensajes y reportar menciones",
    ],
    requisitos: ["1 año de experiencia", "Redacción", "Herramientas de programación de contenido"],
  },
  {
    id: "PLZ-301",
    titulo: "Diseñador UI/UX",
    area: "diseno",
    solicitante: "Javier Ruiz",
    canal: "Claude",
    fechaSolicitud: "20 nov 2026",
    estado: "lista",
    modalidad: "Híbrido",
    salarioMin: 9000,
    salarioMax: 12000,
    vacantes: 1,
    beneficios: ["Prestaciones de ley", "Seguro médico", "Licencias Figma y Adobe"],
    responsabilidades: [
      "Diseñar flujos y prototipos en Figma",
      "Mantener el sistema de diseño",
      "Realizar pruebas de usabilidad",
    ],
    requisitos: ["Portafolio", "Figma", "2 años de experiencia en producto digital"],
  },
  {
    id: "PLZ-401",
    titulo: "Ejecutivo de Cuentas",
    area: "ventas",
    solicitante: "Mariela Castillo",
    canal: "Panel",
    fechaSolicitud: "10 nov 2026",
    estado: "cubierta",
    modalidad: "Presencial",
    salarioMin: 6500,
    salarioMax: 8000,
    vacantes: 1,
    beneficios: ["Prestaciones de ley", "Comisiones", "Vehículo de empresa"],
    responsabilidades: ["Prospectar nuevos clientes", "Presentar propuestas comerciales"],
    requisitos: ["2 años en ventas B2B", "Licencia de conducir"],
  },
  {
    id: "PLZ-501",
    titulo: "Analista Contable",
    area: "finanzas",
    solicitante: "Roberto Paz",
    canal: "Claude",
    fechaSolicitud: "27 nov 2026",
    estado: "lista",
    modalidad: "Presencial",
    salarioMin: 7000,
    salarioMax: 8500,
    vacantes: 1,
    beneficios: ["Prestaciones de ley", "Seguro médico"],
    responsabilidades: ["Registrar operaciones contables", "Conciliaciones bancarias", "Apoyo en cierres mensuales"],
    requisitos: ["Perito contador o estudiante de CPA", "Excel avanzado"],
  },
];

export const candidatos: Candidato[] = [
  { id: "C-01", nombre: "Lucía Hernández", email: "lucia.h@correo.com", telefono: "+502 5512 3344", plazaId: "PLZ-101", etapa: "entrevista", puntaje: 91, fuente: "Portal de empleos", aplicoEl: "25 nov" },
  { id: "C-02", nombre: "Diego Morales", email: "diego.m@correo.com", telefono: "+502 4423 8890", plazaId: "PLZ-101", etapa: "llamada_completada", puntaje: 84, fuente: "LinkedIn", aplicoEl: "25 nov" },
  { id: "C-03", nombre: "Sofía Ramírez", email: "sofia.r@correo.com", telefono: "+502 3301 2277", plazaId: "PLZ-101", etapa: "llamada_agendada", puntaje: 78, fuente: "Portal de empleos", aplicoEl: "26 nov" },
  { id: "C-04", nombre: "Kevin Ajú", email: "kevin.a@correo.com", telefono: "+502 5590 1122", plazaId: "PLZ-101", etapa: "llamada_completada", puntaje: 52, fuente: "Referido", aplicoEl: "26 nov" },
  { id: "C-05", nombre: "María José Cifuentes", email: "mj.cifuentes@correo.com", telefono: "+502 4780 6655", plazaId: "PLZ-101", etapa: "aplico", puntaje: 73, fuente: "Portal de empleos", aplicoEl: "29 nov" },
  { id: "C-06", nombre: "Pablo Estrada", email: "pablo.e@correo.com", telefono: "+502 3012 9988", plazaId: "PLZ-101", etapa: "descartado", puntaje: 38, fuente: "Portal de empleos", aplicoEl: "25 nov" },
  { id: "C-07", nombre: "Ana Lucía Gómez", email: "analu.g@correo.com", telefono: "+502 5123 4567", plazaId: "PLZ-102", etapa: "llamada_agendada", puntaje: 88, fuente: "LinkedIn", aplicoEl: "21 nov" },
  { id: "C-08", nombre: "Fernando Ixcot", email: "fer.ixcot@correo.com", telefono: "+502 4455 3322", plazaId: "PLZ-102", etapa: "aplico", puntaje: 69, fuente: "Portal de empleos", aplicoEl: "28 nov" },
  { id: "C-09", nombre: "Gabriela Soto", email: "gaby.soto@correo.com", telefono: "+502 3344 5566", plazaId: "PLZ-401", etapa: "oferta", puntaje: 93, fuente: "Referido", aplicoEl: "12 nov" },
];

export const llamadas: Llamada[] = [
  {
    id: "LL-001",
    candidatoId: "C-01",
    plazaId: "PLZ-101",
    fecha: "27 nov 2026",
    hora: "10:00",
    estado: "completada",
    duracion: "08:42",
    recomendacion: "avanzar",
    resumen:
      "Candidata con 1.5 años de experiencia en React y Next.js en una agencia. Comunicación clara y buena disposición. Su pretensión salarial está dentro del rango. Disponible en 2 semanas. Mostró interés especial en el bono de capacitación.",
    dudas: [
      { pregunta: "¿El home office es fijo o rotativo?", respuesta: "Son 2 días fijos por semana, acordados con el líder del área.", resuelta: true },
      { pregunta: "¿Qué stack usan en los proyectos?", respuesta: "React, Next.js, TypeScript y Node.js, con despliegues en la nube.", resuelta: true },
      { pregunta: "¿Hay posibilidad de crecimiento a semi senior?", respuesta: "Se revisa en la evaluación de desempeño semestral.", resuelta: true },
    ],
    datos: {
      "Experiencia": "1.5 años",
      "Pretensión salarial": "Q8,500",
      "Disponibilidad": "2 semanas",
      "Inglés": "Intermedio",
      "Modalidad aceptada": "Híbrido ✓",
      "Ubicación": "Zona 11, Guatemala",
    },
    transcripcion: [
      { quien: "IA", texto: "Hola Lucía, te llamo de parte del equipo de RRHH por tu aplicación a Desarrollador Web Jr. ¿Tienes unos minutos?" },
      { quien: "Candidato", texto: "Sí, claro, adelante." },
      { quien: "IA", texto: "Perfecto. ¿Cuánto tiempo de experiencia tienes trabajando con React?" },
      { quien: "Candidato", texto: "Año y medio, en una agencia, principalmente con Next.js." },
      { quien: "IA", texto: "Excelente. ¿Cuál es tu pretensión salarial mensual?" },
      { quien: "Candidato", texto: "Alrededor de 8,500 quetzales." },
      { quien: "Candidato", texto: "Una pregunta, ¿el home office es fijo o rotativo?" },
      { quien: "IA", texto: "Son 2 días fijos por semana, acordados con el líder del área." },
      { quien: "IA", texto: "Gracias Lucía. El reclutador revisará tu perfil y te contactaremos para la siguiente entrevista." },
    ],
  },
  {
    id: "LL-002",
    candidatoId: "C-02",
    plazaId: "PLZ-101",
    fecha: "28 nov 2026",
    hora: "15:30",
    estado: "completada",
    duracion: "06:15",
    recomendacion: "revisar",
    resumen:
      "Candidato con buena base técnica, pero su pretensión salarial está por encima del rango. Disponible de inmediato. Preguntó por el seguro médico de dependientes y no se tenía la respuesta.",
    dudas: [
      { pregunta: "¿Cuál es el horario de trabajo?", respuesta: "Lunes a viernes de 8:00 a 17:00.", resuelta: true },
      { pregunta: "¿El seguro médico cubre a dependientes?", respuesta: "La IA no tenía esta información; queda pendiente para el reclutador.", resuelta: false },
    ],
    datos: {
      "Experiencia": "1 año",
      "Pretensión salarial": "Q10,000",
      "Disponibilidad": "Inmediata",
      "Inglés": "Básico",
      "Modalidad aceptada": "Híbrido ✓",
      "Ubicación": "Mixco",
    },
    transcripcion: [
      { quien: "IA", texto: "Hola Diego, te llamo por tu aplicación a Desarrollador Web Jr. ¿Es buen momento?" },
      { quien: "Candidato", texto: "Sí, dime." },
      { quien: "IA", texto: "¿Cuál es tu pretensión salarial?" },
      { quien: "Candidato", texto: "10,000 quetzales." },
      { quien: "Candidato", texto: "¿El seguro médico cubre también a mis hijos?" },
      { quien: "IA", texto: "No tengo ese dato confirmado; lo dejo anotado para que el reclutador te responda." },
    ],
  },
  {
    id: "LL-003",
    candidatoId: "C-04",
    plazaId: "PLZ-101",
    fecha: "28 nov 2026",
    hora: "11:00",
    estado: "completada",
    duracion: "04:03",
    recomendacion: "descartar",
    resumen:
      "El candidato no tiene experiencia con React y busca únicamente trabajo 100% remoto. No cumple con la modalidad requerida.",
    dudas: [{ pregunta: "¿Se puede trabajar 100% remoto?", respuesta: "No, la plaza es híbrida con 3 días presenciales.", resuelta: true }],
    datos: {
      "Experiencia": "6 meses (PHP)",
      "Pretensión salarial": "Q7,000",
      "Disponibilidad": "1 mes",
      "Inglés": "Básico",
      "Modalidad aceptada": "Solo remoto ✗",
      "Ubicación": "Quetzaltenango",
    },
  },
  { id: "LL-004", candidatoId: "C-03", plazaId: "PLZ-101", fecha: "1 dic 2026", hora: "09:30", estado: "agendada" },
  { id: "LL-005", candidatoId: "C-07", plazaId: "PLZ-102", fecha: "1 dic 2026", hora: "14:00", estado: "agendada" },
  { id: "LL-006", candidatoId: "C-05", plazaId: "PLZ-101", fecha: "30 nov 2026", hora: "16:00", estado: "no_contesto" },
];

export const actividad: EventoAutomatizacion[] = [
  { hora: "Hoy 09:12", tipo: "plaza", texto: "Claude creó la plaza «Analista Contable» en Finanzas a solicitud de Roberto Paz." },
  { hora: "Hoy 09:05", tipo: "email", texto: "Se envió confirmación de recepción a 4 nuevos candidatos." },
  { hora: "Hoy 08:40", tipo: "agenda", texto: "La IA agendó una llamada con Sofía Ramírez para el 1 dic a las 09:30." },
  { hora: "Hoy 08:30", tipo: "recordatorio", texto: "Se envió recordatorio por WhatsApp a Ana Lucía Gómez (llamada mañana 14:00)." },
  { hora: "Ayer 16:02", tipo: "llamada", texto: "Llamada IA sin respuesta con María José Cifuentes; se reintentará automáticamente." },
  { hora: "Ayer 15:37", tipo: "llamada", texto: "Llamada IA completada con Diego Morales. Resumen disponible (1 duda pendiente)." },
  { hora: "Ayer 11:05", tipo: "filtro", texto: "La IA descartó a Kevin Ajú: no acepta modalidad híbrida." },
];

export const automatizaciones = [
  { nombre: "Confirmación de aplicación", disparador: "El candidato aplica a una plaza", accion: "Enviar email de confirmación con los siguientes pasos", activa: true, ejecuciones: 142 },
  { nombre: "Filtro inicial con IA", disparador: "Nueva aplicación recibida", accion: "Evaluar el CV contra los requisitos y asignar un puntaje", activa: true, ejecuciones: 138 },
  { nombre: "Agendar llamada IA", disparador: "Puntaje ≥ 70", accion: "Enviar enlace de agenda y reservar espacio de llamada", activa: true, ejecuciones: 61 },
  { nombre: "Recordatorio de llamada", disparador: "24 h y 1 h antes de la llamada", accion: "Enviar recordatorio por email y WhatsApp", activa: true, ejecuciones: 118 },
  { nombre: "Reintento sin respuesta", disparador: "El candidato no contesta la llamada", accion: "Reagendar hasta 2 intentos y notificar", activa: true, ejecuciones: 17 },
  { nombre: "Resumen al reclutador", disparador: "Llamada IA completada", accion: "Enviar resumen, dudas y datos al reclutador", activa: true, ejecuciones: 54 },
  { nombre: "Agradecimiento a descartados", disparador: "El candidato es descartado", accion: "Enviar email cordial de cierre del proceso", activa: false, ejecuciones: 0 },
];

// ---------- helpers ----------

export const estadoPlazaInfo: Record<EstadoPlaza, { label: string; clase: string }> = {
  solicitada: { label: "Solicitada", clase: "bg-amber-50 text-amber-700 ring-amber-200" },
  lista: { label: "Lista", clase: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  publicada: { label: "Publicada", clase: "bg-sky-50 text-sky-700 ring-sky-200" },
  en_entrevistas: { label: "En entrevistas", clase: "bg-violet-50 text-violet-700 ring-violet-200" },
  cubierta: { label: "Cubierta", clase: "bg-zinc-100 text-zinc-600 ring-zinc-200" },
};

export const etapaInfo: Record<EtapaCandidato, { label: string; clase: string }> = {
  aplico: { label: "Aplicó", clase: "bg-zinc-100 text-zinc-700 ring-zinc-200" },
  llamada_agendada: { label: "Llamada IA agendada", clase: "bg-sky-50 text-sky-700 ring-sky-200" },
  llamada_completada: { label: "Llamada IA completada", clase: "bg-indigo-50 text-indigo-700 ring-indigo-200" },
  entrevista: { label: "Entrevista", clase: "bg-violet-50 text-violet-700 ring-violet-200" },
  oferta: { label: "Oferta", clase: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  descartado: { label: "Descartado", clase: "bg-rose-50 text-rose-700 ring-rose-200" },
};

export const quetzales = (n: number) => `Q${n.toLocaleString("en-US")}`;

export const getArea = (slug: string) => areas.find((a) => a.slug === slug);
export const getPlaza = (id: string) => plazas.find((p) => p.id === id);
export const getCandidato = (id: string) => candidatos.find((c) => c.id === id);
export const getLlamada = (id: string) => llamadas.find((l) => l.id === id);
export const plazasDeArea = (slug: string) => plazas.filter((p) => p.area === slug);
export const candidatosDePlaza = (id: string) => candidatos.filter((c) => c.plazaId === id);
export const plazasPublicables = () => plazas.filter((p) => p.estado === "lista" || p.estado === "publicada");

export const recomendacionInfo = {
  avanzar: { label: "Avanzar a entrevista", clase: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  revisar: { label: "Revisar", clase: "bg-amber-50 text-amber-700 ring-amber-200" },
  descartar: { label: "Descartar", clase: "bg-rose-50 text-rose-700 ring-rose-200" },
};

