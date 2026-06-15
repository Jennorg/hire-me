import { NextRequest, NextResponse } from "next/server";
import { getEmailTemplate } from "@/lib/email-templates";

/**
 * POST /api/n8n/notify
 *
 * Proxy seguro para reenviar eventos de cambio de etapa a n8n desde el servidor.
 * Genera el emailSubject y emailHtml localmente y los envía listos a n8n.
 *
 * n8n NO necesita hacer callbacks a la app — solo recibe el payload
 * completo y envía el correo electrónico con los datos ya pregenerados.
 *
 * Flujos involucrados:
 *   - Flujo 2 (Notificación de etapa): NEXT_PUBLIC_N8N_WEBHOOK_NOTIFY_URL
 *   - Flujo 3 (Agendamiento de entrevista): NEXT_PUBLIC_N8N_WEBHOOK_SCHEDULE_URL
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      newStage,
      candidateName,
      candidateEmail,
      vacancyTitle,
      companyName,
      recruiterName,
      recruiterEmail,
      scheduledAt,
      meetingLink,
    } = body;

    if (!newStage) {
      return NextResponse.json(
        { error: "Missing newStage in body" },
        { status: 400 }
      );
    }

    // 1. Generar emailHtml y emailSubject con la plantilla correspondiente
    const { subject: emailSubject, html: emailHtml } = getEmailTemplate({
      candidateName: candidateName || "Candidato",
      newStage,
      vacancyTitle: vacancyTitle || "la vacante",
      companyName: companyName || "nuestro equipo",
      recruiterName: recruiterName || "Reclutador",
      scheduledAt: scheduledAt || null,
      meetingLink: meetingLink || null,
      candidateEmail: candidateEmail || null,
      bookingUrl: body.recruiterBookingUrl || null,
    });

    // 2. Construir payload completo — n8n solo necesita enviar el email
    const n8nPayload = {
      ...body,
      emailSubject,
      emailHtml,
      // Asegurar que estos campos siempre estén presentes
      candidateEmail: candidateEmail || "",
      recruiterEmail: recruiterEmail || "",
      scheduledAt: scheduledAt || null,
      meetingLink: meetingLink || null,
      // Metadata
      notifiedAt: new Date().toISOString(),
    };

    // 3. Determinar la URL del webhook de n8n correcta
    const webhookUrl =
      newStage === "Entrevista"
        ? process.env.N8N_WEBHOOK_URL_SCHEDULE
        : process.env.NEXT_PUBLIC_N8N_WEBHOOK_NOTIFY_URL;

    if (!webhookUrl || webhookUrl.startsWith("your-")) {
      console.warn(
        "[Proxy n8n] Webhook no configurado o tiene valor por defecto en .env"
      );
      // No bloqueamos — la actualización de BD ya se hizo desde el cliente
      return NextResponse.json(
        {
          success: true,
          emailSent: false,
          reason: "N8N webhook URL not configured",
        },
        { status: 200 }
      );
    }

    console.log(
      `[Proxy n8n] Reenviando notificación a n8n para etapa: ${newStage}`
    );

    // 4. Reenviar la petición a n8n (fire-and-forget con timeout)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(webhookUrl, {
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

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        console.error(
          `[Proxy n8n] n8n respondió con error ${response.status}: ${errorText}`
        );
        // No devolvemos error 502 — la actualización de BD ya se hizo
        return NextResponse.json(
          {
            success: true,
            emailSent: false,
            n8nError: `n8n responded with status ${response.status}`,
          },
          { status: 200 }
        );
      }

      return NextResponse.json(
        { success: true, emailSent: true },
        { status: 200 }
      );
    } catch (fetchErr) {
      clearTimeout(timeoutId);
      const errMsg =
        fetchErr instanceof Error ? fetchErr.message : "Error de red con n8n";
      console.error("[Proxy n8n] Error de red al contactar n8n:", errMsg);
      // No devolvemos 500 — la operación principal (BD) ya fue exitosa
      return NextResponse.json(
        { success: true, emailSent: false, n8nError: errMsg },
        { status: 200 }
      );
    }
  } catch (error) {
    console.error("[Proxy n8n] Error en proxy:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
