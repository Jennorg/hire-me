import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/n8n/notify
 * 
 * Proxy seguro para reenviar eventos de cambio de etapa a n8n desde el servidor.
 * Evita problemas de CORS en el navegador y oculta las credenciales de n8n.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { newStage } = body;

    if (!newStage) {
      return NextResponse.json(
        { error: "Missing newStage in body" },
        { status: 400 }
      );
    }

    // Determinar la URL del webhook de n8n correcta
    const webhookUrl = newStage === "Entrevista"
      ? process.env.NEXT_PUBLIC_N8N_WEBHOOK_SCHEDULE_URL
      : process.env.NEXT_PUBLIC_N8N_WEBHOOK_NOTIFY_URL;

    if (!webhookUrl || webhookUrl.startsWith("your-")) {
      console.warn("[Proxy n8n] Webhook no configurado o tiene valor por defecto en .env");
      return NextResponse.json(
        { error: "Webhook URL not configured on server" },
        { status: 501 }
      );
    }

    console.log(`[Proxy n8n] Reenviando notificación de etapa a n8n para etapa: ${newStage}`);

    // Reenviar la petición a n8n
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.N8N_WEBHOOK_SECRET
          ? { Authorization: `Bearer ${process.env.N8N_WEBHOOK_SECRET}` }
          : {}),
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error(`[Proxy n8n] n8n respondió con error ${response.status}: ${errorText}`);
      return NextResponse.json(
        { error: `n8n responded with status ${response.status}`, details: errorText },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true }, { status: 200 });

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
