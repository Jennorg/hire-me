import { z } from "zod";

export const candidateStatusSchema = z.enum([
  "Nuevo",
  "Revisión",
  "Entrevista",
  "Prueba Técnica",
  "Ofertado",
  "Contratado",
  "Rechazado",
]);

export const candidateSchema = z.object({
  id: z.string().uuid().optional(),
  job_id: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z.string().uuid("Debes seleccionar una vacante válida").optional()
  ),
  name: z.string().min(2, "El nombre debe tener al menos 2 caracteres"),
  role: z.string().min(2, "El puesto debe tener al menos 2 caracteres"),
  score: z.number().min(0).max(100).default(0).optional(),
  status: candidateStatusSchema.default("Nuevo"),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  notes: z.string().optional(),
  cv_url: z.string().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
  // Campos de aprobación humana (gestionados por la app, registrados por n8n)
  approval_pending: z.boolean().optional().default(false),
  approval_suggested_stage: candidateStatusSchema.optional().nullable(),
  approval_ai_summary: z.string().optional().nullable(),
  approval_requested_at: z.string().optional().nullable(),
  ai_insights: z.array(z.object({
    summary: z.string().optional(),
    classification: z.string().optional(),
    risk_level: z.string().optional(),
    suggestions: z.array(z.string()).optional(),
  })).optional(),
  scores: z.array(z.object({
    metric_name: z.string(),
    value: z.number(),
  })).optional(),
});

export type Candidate = z.infer<typeof candidateSchema>;
export type CandidateStatus = z.infer<typeof candidateStatusSchema>;
