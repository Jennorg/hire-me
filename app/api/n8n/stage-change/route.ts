import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { z } from "zod";
import { getEmailTemplate } from "@/lib/email-templates";

// Schema de validación para el payload de n8n
const stageChangeSchema = z.object({
  candidateId: z.string().uuid(),
  newStage: z.enum([
    "Nuevo",
    "Revisión",
    "Entrevista",
    "Prueba Técnica",
    "Ofertado",
    "Contratado",
    "Rechazado",
  ]),
  approvedBy: z.string().email().optional(),
  source: z.literal("n8n_workflow").default("n8n_workflow"),
  notes: z.string().optional(),
  // Datos para la entrevista (cuando newStage === "Entrevista")
  scheduledAt: z.string().datetime().optional(),
  meetingLink: z.string().url().optional(),
});

/**
 * POST /api/n8n/stage-change
 *
 * Llamado por n8n después de la aprobación humana (human-in-the-loop).
 * Actualiza la etapa del candidato en Supabase y registra el cambio en audit_logs.
 *
 * Requiere header: Authorization: Bearer <N8N_WEBHOOK_SECRET>
 */
export async function POST(req: NextRequest) {
  // 1. Verificar token de autenticación del webhook
  const authHeader = req.headers.get("authorization");
  const webhookSecret = process.env.N8N_WEBHOOK_SECRET;

  if (webhookSecret && authHeader !== `Bearer ${webhookSecret}`) {
    return NextResponse.json(
      { error: "Unauthorized: token inválido o faltante" },
      { status: 401 }
    );
  }

  // 2. Parsear y validar el body
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Body inválido: no es JSON válido" },
      { status: 400 }
    );
  }

  const parsed = stageChangeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Payload inválido",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 422 }
    );
  }

  const { candidateId, newStage, approvedBy, notes, scheduledAt, meetingLink } =
    parsed.data;

  try {
    // 3. Obtener datos actuales del candidato (para auditoría y email)
    const { data: candidate, error: fetchError } = await supabaseAdmin
      .from("candidates")
      .select(
        `
        id, name, email, status, job_id, notes,
        jobs:job_id (
          title,
          recruiters:recruiter_id (email, full_name)
        )
      `
      )
      .eq("id", candidateId)
      .single();

    if (fetchError || !candidate) {
      return NextResponse.json(
        { error: `Candidato no encontrado: ${candidateId}` },
        { status: 404 }
      );
    }

    const previousStage = candidate.status;

    // 4. Actualizar estado del candidato
    const { error: updateError } = await supabaseAdmin
      .from("candidates")
      .update({
        status: newStage,
        updated_at: new Date().toISOString(),
        notes: notes
          ? `${candidate.notes || ""}\n[n8n - ${new Date().toLocaleDateString("es-ES")}]: ${notes}`
          : candidate.notes,
      })
      .eq("id", candidateId);

    if (updateError) {
      throw new Error(`Error al actualizar candidato: ${updateError.message}`);
    }

    // 5. Si se aprobó para entrevista y hay scheduledAt, crear registro en interviews
    let interviewRecord = null;
    if (newStage === "Entrevista" && scheduledAt) {
      const job = candidate.jobs as any;
      const recruiters = job?.recruiters as any;

      const { data: interview, error: interviewError } = await supabaseAdmin
        .from("interviews")
        .insert({
          candidate_id: candidateId,
          recruiter_id: null, // Se actualizará cuando se implemente recruiter lookup
          scheduled_at: scheduledAt,
          meeting_link: meetingLink,
          status: "scheduled",
        })
        .select()
        .single();

      if (interviewError) {
        console.error("Warning: No se pudo crear el registro de entrevista:", interviewError);
      } else {
        interviewRecord = interview;
      }
    }

    // 6. Registrar en audit_logs manualmente (el trigger de BD lo hará, pero lo hacemos explícito con source)
    await supabaseAdmin.from("audit_logs").insert({
      table_name: "candidates",
      record_id: candidateId,
      action: "STATUS_CHANGE",
      old_data: { status: previousStage, source: "manual" },
      new_data: {
        status: newStage,
        source: "n8n_workflow",
        approved_by: approvedBy,
      },
    });

    const job = candidate.jobs as any;
    const recruiter = job?.recruiters as any;

    const { subject: emailSubject, html: emailHtml } = getEmailTemplate({
      candidateName: candidate.name,
      newStage,
      vacancyTitle: job?.title ?? "la vacante",
      companyName: recruiter?.company_name ?? "nuestro equipo",
      recruiterName: recruiter?.full_name ?? "Reclutador",
      scheduledAt: interviewRecord?.scheduled_at ?? scheduledAt,
      meetingLink: interviewRecord?.meeting_link ?? meetingLink,
    });

    // 7. Respuesta exitosa con datos para que n8n continúe el flujo (envío de emails)
    return NextResponse.json(
      {
        success: true,
        candidateId,
        candidateName: candidate.name,
        candidateEmail: candidate.email,
        previousStage,
        newStage,
        interviewId: interviewRecord?.id ?? null,
        scheduledAt: interviewRecord?.scheduled_at ?? null,
        meetingLink: interviewRecord?.meeting_link ?? null,
        // Datos para el template del email
        jobTitle: job?.title ?? "la vacante",
        recruiterName: recruiter?.full_name ?? "el equipo de talento",
        emailSubject,
        emailHtml,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[API] /api/n8n/stage-change error:", error);
    return NextResponse.json(
      {
        error: "Error interno del servidor",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
