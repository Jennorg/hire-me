import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { z } from "zod";

const schema = z.object({
  candidateId: z.string().uuid(),
  suggestedStage: z.enum(["Entrevista", "Prueba Técnica", "Rechazado"]),
  aiSummary: z.string().optional(),
  score: z.number().optional(),
  riskLevel: z.enum(["Low", "Medium", "High"]).optional(),
});

/**
 * POST /api/n8n/create-approval
 *
 * Llamado por n8n (Flujo 1) cuando el candidato NO cumple los criterios de
 * auto-avance y necesita revisión humana.
 *
 * Escribe en Supabase:
 *   - approval_pending = true
 *   - approval_suggested_stage = 'Entrevista' | 'Prueba Técnica' | 'Rechazado'
 *   - approval_ai_summary = resumen para mostrar en el inbox
 *   - approval_requested_at = timestamp
 *
 * El candidato ya tiene status = 'Revisión' (seteado por el pipeline IA).
 * El reclutador verá la tarjeta en AIApprovalInbox y aprobará/rechazará desde la app.
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const secret = process.env.N8N_WEBHOOK_SECRET;

  if (secret && authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Payload inválido", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const { candidateId, suggestedStage, aiSummary, score, riskLevel } = parsed.data;

  try {
    const { data: candidate, error: fetchError } = await supabaseAdmin
      .from("candidates")
      .select("id, name, status")
      .eq("id", candidateId)
      .single();

    if (fetchError || !candidate) {
      return NextResponse.json({ error: "Candidato no encontrado" }, { status: 404 });
    }

    const { error: updateError } = await supabaseAdmin
      .from("candidates")
      .update({
        approval_pending: true,
        approval_suggested_stage: suggestedStage,
        approval_ai_summary: aiSummary ?? null,
        approval_requested_at: new Date().toISOString(),
        // Asegurar que esté en Revisión para que el inbox lo muestre
        status: "Revisión",
        updated_at: new Date().toISOString(),
      })
      .eq("id", candidateId);

    if (updateError) {
      throw new Error(`Error al marcar aprobación pendiente: ${updateError.message}`);
    }

    return NextResponse.json(
      {
        success: true,
        candidateId,
        candidateName: candidate.name,
        approvalPending: true,
        suggestedStage,
        message: `El reclutador verá la solicitud en el AIApprovalInbox.`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[API] /api/n8n/create-approval error:", error);
    return NextResponse.json(
      { error: "Error interno", message: error instanceof Error ? error.message : "Unknown" },
      { status: 500 }
    );
  }
}
