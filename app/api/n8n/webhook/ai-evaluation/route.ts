import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { z } from "zod";

// Schema del payload de evaluación IA (generado por cvPipelineService)
const aiEvaluationSchema = z.object({
  candidateId: z.string().uuid(),
  // Campos de la IA (obligatorios según AGENTS.md)
  summary: z.string(),
  classification: z.enum(["Senior", "Semi-Senior", "Junior"]),
  suggestions: z.array(z.string()),
  riskLevel: z.enum(["Low", "Medium", "High"]),
  // Score promedio de la vacante
  score: z.number().min(0).max(100).default(0),
  // Umbral de coincidencia definido por el reclutador (0-100)
  // Si score >= matchThreshold, se sugiere una etapa no crítica automáticamente
  matchThreshold: z.number().min(0).max(100).default(75),
});

type AIEvaluationPayload = z.infer<typeof aiEvaluationSchema>;

/**
 * Determina el siguiente paso sugerido basado en el análisis de IA.
 * - Si score >= matchThreshold: sugiere etapa no crítica según clasificación
 * - Si riskLevel === "High": siempre requiere revisión manual
 * - Siempre respeta el human-in-the-loop para descarte (acción crítica)
 */
function determineSuggestedStep(
  payload: AIEvaluationPayload
): "interview" | "technical_test" | "reject" | "review" {
  const { score, matchThreshold, riskLevel, classification } = payload;

  // Riesgo alto → siempre revisión manual
  if (riskLevel === "High") return "review";

  // Score bajo el umbral → requiere revisión manual (el reclutador decide)
  if (score < matchThreshold) return "review";

  // Score sobre el umbral: se sugiere avanzar (no crítico)
  // Senior con score alto → entrevista directa
  if (classification === "Senior" && score >= matchThreshold) {
    return "interview";
  }

  // Semi-Senior → prueba técnica primero
  if (classification === "Semi-Senior" && score >= matchThreshold) {
    return "technical_test";
  }

  // Junior → prueba técnica con revisión adicional
  if (classification === "Junior" && score >= matchThreshold) {
    return "technical_test";
  }

  return "review";
}

/**
 * POST /api/n8n/webhook/ai-evaluation
 *
 * Disparado por el pipeline de IA (cvPipelineService) inmediatamente después
 * de procesar un CV. Este endpoint envía el payload al webhook de n8n para
 * iniciar el flujo de automatización.
 *
 * También actualiza el status del candidato a "Revisión" para que aparezca
 * en el AIApprovalInbox del reclutador.
 */
export async function POST(req: NextRequest) {
  // Verificar autenticación interna
  const authHeader = req.headers.get("authorization");
  const internalSecret = process.env.INTERNAL_API_SECRET;

  if (internalSecret && authHeader !== `Bearer ${internalSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  const parsed = aiEvaluationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Payload inválido", details: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const payload = parsed.data;
  const suggestedNextStep = determineSuggestedStep(payload);

  try {
    // 1. Enriquecer con datos del candidato (nombre, email, vacante)
    const { data: candidate, error: fetchError } = await supabaseAdmin
      .from("candidates")
      .select(`
        id, name, email, status, job_id,
        jobs:job_id (title, description,
          recruiters:recruiter_id (email, full_name, company_name)
        )
      `)
      .eq("id", payload.candidateId)
      .single();

    if (fetchError || !candidate) {
      return NextResponse.json(
        { error: "Candidato no encontrado" },
        { status: 404 }
      );
    }

    // 2. Mover a "Revisión" para que aparezca en el AIApprovalInbox
    await supabaseAdmin
      .from("candidates")
      .update({
        status: "Revisión",
        updated_at: new Date().toISOString(),
      })
      .eq("id", payload.candidateId);

    // 3. Construir payload completo para n8n
    const job = candidate.jobs as any;
    const recruiter = job?.recruiters as any;

    const n8nPayload = {
      // Datos del candidato
      candidateId: candidate.id,
      candidateName: candidate.name,
      candidateEmail: candidate.email,
      // Datos de la vacante
      vacancyId: candidate.job_id,
      vacancyTitle: job?.title ?? "la vacante",
      // Datos del reclutador (destinatario de la aprobación)
      recruiterEmail: recruiter?.email ?? "",
      recruiterName: recruiter?.full_name ?? "Reclutador",
      companyName: recruiter?.company_name ?? "",
      // Evaluación IA (formato obligatorio AGENTS.md)
      summary: payload.summary,
      classification: payload.classification,
      suggestions: payload.suggestions,
      riskLevel: payload.riskLevel,
      score: payload.score,
      // Lógica de automatización
      suggestedNextStep,
      matchThreshold: payload.matchThreshold,
      autoAdvance: suggestedNextStep !== "review" && payload.riskLevel !== "High",
      // Metadata
      evaluatedAt: new Date().toISOString(),
      appUrl: (() => {
        const host = req.headers.get("host") || "localhost:3000";
        const protocol = host.includes("localhost") || host.includes("127.0.0.1") ? "http" : "https";
        return `${protocol}://${host}`;
      })(),
    };

    // 4. Enviar a n8n (fire-and-forget con timeout)
    const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL;
    let n8nTriggered = false;
    let n8nError: string | null = null;

    if (n8nWebhookUrl && n8nWebhookUrl !== "your-n8n-webhook-url") {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);

        const n8nRes = await fetch(n8nWebhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(process.env.N8N_WEBHOOK_SECRET
              ? { Authorization: `Bearer ${process.env.N8N_WEBHOOK_SECRET}` }
              : {}),
          },
          body: JSON.stringify(n8nPayload),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        n8nTriggered = n8nRes.ok;

        if (!n8nRes.ok) {
          const errorText = await n8nRes.text().catch(() => "");
          n8nError = `n8n respondió ${n8nRes.status}: ${errorText.slice(0, 200)}`;
          console.error("[Webhook] n8n error response:", n8nError);
        }
      } catch (fetchErr) {
        n8nError =
          fetchErr instanceof Error ? fetchErr.message : "Error de red con n8n";
        console.error("[Webhook] No se pudo contactar a n8n:", n8nError);
      }
    } else {
      console.warn(
        "[Webhook] N8N_WEBHOOK_URL no configurado — flujo n8n no disparado"
      );
      n8nError = "N8N_WEBHOOK_URL no configurado";
    }

    return NextResponse.json(
      {
        success: true,
        candidateId: candidate.id,
        updatedStatus: "Revisión",
        suggestedNextStep,
        n8nTriggered,
        n8nError,
        // Devolver el payload para debugging/logs
        n8nPayload: process.env.NODE_ENV === "development" ? n8nPayload : undefined,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[API] /api/n8n/webhook/ai-evaluation error:", error);
    return NextResponse.json(
      {
        error: "Error interno del servidor",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
