ALTER TABLE "preguntas_base" ADD COLUMN "sistema" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "preguntas_base" SET "sistema" = true WHERE "clave" IN ('posee_vehiculo', 'zona_residencial', 'cv', 'pretension_salarial', 'anios_experiencia_area', 'disponibilidad_inmediata', 'horario_contacto');--> statement-breakpoint
INSERT INTO "preguntas_base" ("clave", "texto", "ayuda", "tipo", "obligatoria", "orden", "activa", "sistema")
VALUES ('dpi', 'Número de DPI (CUI)', '13 dígitos, tal como aparece en tu DPI.', 'texto_corto', true, 0, true, true)
ON CONFLICT ("clave") DO UPDATE SET "sistema" = true, "activa" = true;
