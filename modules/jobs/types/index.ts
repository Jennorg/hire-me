import { z } from "zod";

export const jobStatusSchema = z.enum([
  "Abierta",
  "Cerrada",
  "Borrador",
  "Pausada",
]);

export const jobSchema = z.object({
  id: z.string().uuid().optional(),
  recruiter_id: z.string().uuid().optional(),
  title: z.string().min(2, "El título debe tener al menos 2 caracteres"),
  description: z.string().optional(),
  location: z.string().optional(),
  salary_range: z.string().optional(),
  status: jobStatusSchema.default("Abierta"),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
  updated_by: z.string().uuid().optional(),
  candidates: z.array(z.object({ id: z.string(), status: z.string().optional() })).optional(),
});

export type Job = z.infer<typeof jobSchema>;
export type JobStatus = z.infer<typeof jobStatusSchema>;
