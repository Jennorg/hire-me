import { supabase } from "@/lib/supabase/client";
import { Candidate, CandidateStatus } from "../types";

// ----------------------------------------------------------------
// Helper: Dispara Flujo 2 de n8n (notificación email) de forma
// asíncrona cuando un candidato cambia de etapa.
// Usa API route de Next.js como proxy para evitar CORS.
// ----------------------------------------------------------------
async function triggerWorkflow(
  candidate: any,
  newStage: CandidateStatus,
  scheduledAt?: string | null,
  meetingLink?: string | null
): Promise<void> {
  // Ya no usamos directamente URL de n8n, usamos proxy
  const proxyEndpoint = "/api/n8n/notify";

  try {
    const job = candidate.jobs;
    const recruiter = job?.recruiters;

    await fetch(proxyEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        candidateId: candidate.id,
        candidateName: candidate.name,
        candidateEmail: candidate.email ?? "",
        hasEmail: !!candidate.email,
        newStage,
        vacancyTitle: job?.title ?? "la vacante",
        companyName: recruiter?.company_name ?? "nuestro equipo",
        recruiterEmail: recruiter?.email ?? "",
        recruiterName: recruiter?.full_name ?? "Reclutador",
        appUrl: window.location.origin,
        scheduledAt,
        meetingLink,
      }),
    });
  } catch (err) {
    console.warn("[candidateService] Error al llamar al proxy n8n:", err);
  }
}

export const candidateService = {
  async getAll() {
    const { data, error } = await supabase
      .from("candidates")
      .select(`
        *,
        ai_insights:ai_candidate_insights(summary, classification, risk_level, suggestions),
        scores:scores(metric_name, value)
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return data.map((c) => ({
      ...c,
      score:
        c.scores?.length > 0
          ? Math.round(
              c.scores.reduce((acc: number, s: any) => acc + s.value, 0) /
                c.scores.length
            )
          : 0,
    })) as Candidate[];
  },

  async update(id: string, candidate: Partial<Candidate>) {
    const { score, ai_insights, scores, jobs, ...rest } = candidate as any;
    const { data, error } = await supabase
      .from("candidates")
      .update({
        ...rest,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as Candidate;
  },

  /**
   * Actualiza el estado del candidato en Supabase.
   * Si el candidato tenía una aprobación pendiente (approval_pending = true),
   * la limpia automáticamente al resolver (aprobar o rechazar).
   * Luego dispara el Flujo 2 o 3 de n8n según la etapa.
   */
  async updateStatus(
    id: string, 
    status: CandidateStatus, 
    scheduledAt?: string | null, 
    meetingLink?: string | null
  ) {
    // 1. Leer el candidato con sus relaciones para el webhook
    const { data: current, error: fetchError } = await supabase
      .from("candidates")
      .select(`
        *,
        jobs:job_id (
          title,
          recruiters:recruiter_id (id, email, full_name, company_name)
        )
      `)
      .eq("id", id)
      .single();

    if (fetchError) throw fetchError;

    // 2. Campos a actualizar
    const updatePayload: Record<string, unknown> = {
      status,
      updated_at: new Date().toISOString(),
    };

    // Si tenía aprobación pendiente, limpiarla al resolver
    if (current?.approval_pending) {
      updatePayload.approval_pending = false;
      updatePayload.approval_suggested_stage = null;
      updatePayload.approval_ai_summary = null;
    }

    const { data, error } = await supabase
      .from("candidates")
      .update(updatePayload)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    // 3. Crear registro de entrevista si es la etapa de Entrevista y se proporcionaron los datos
    if (status === "Entrevista" && scheduledAt) {
      const job = current.jobs as any;
      const recruiter = job?.recruiters as any;

      const { error: interviewError } = await supabase
        .from("interviews")
        .insert({
          candidate_id: id,
          recruiter_id: recruiter?.id || null,
          scheduled_at: scheduledAt,
          meeting_link: meetingLink || null,
          status: "scheduled",
        });

      if (interviewError) {
        console.error("[candidateService] Error al crear entrevista:", interviewError);
      }
    }

    // 4. Disparar flujo de n8n (Flujo 2 o 3)
    console.log(`[candidateService] Disparando flujo n8n para candidato ${id} a estado ${status}`);
    triggerWorkflow(current, status, scheduledAt, meetingLink);

    return data as Candidate;
  },

  async create(
    candidate: Omit<
      Candidate,
      "id" | "created_at" | "updated_at" | "ai_insights" | "scores"
    >
  ) {
    const { score, ai_insights, scores, jobs, ...rest } = candidate as any;
    const { data, error } = await supabase
      .from("candidates")
      .insert([rest])
      .select()
      .single();

    if (error) throw error;
    return data as Candidate;
  },

  async delete(id: string) {
    const { error } = await supabase
      .from("candidates")
      .delete()
      .eq("id", id);

    if (error) throw error;
  },
};
