import { NextRequest, NextResponse } from "next/server";
import { cvPipelineService } from "@/modules/candidates/ai/pipeline.service";

export const maxDuration = 60; // Permitir suficiente tiempo para la llamada a Gemini (máx 60s)

export async function POST(req: NextRequest) {
  try {
    const { candidateId, jobId } = await req.json();

    if (!candidateId) {
      return NextResponse.json(
        { error: "El campo candidateId es requerido." },
        { status: 400 }
      );
    }

    if (!jobId) {
      return NextResponse.json(
        { error: "El campo jobId es requerido." },
        { status: 400 }
      );
    }

    // Obtener la URL de la app dinámicamente a partir de la cabecera host
    const host = req.headers.get("host") || "localhost:3000";
    const protocol = host.includes("localhost") || host.includes("127.0.0.1") ? "http" : "https";
    const appUrl = `${protocol}://${host}`;

    const candidate = await cvPipelineService.reEvaluate(candidateId, jobId, appUrl);

    return NextResponse.json(candidate, { status: 200 });
  } catch (error: any) {
    console.error("Error in re-evaluation API:", error);
    return NextResponse.json(
      { error: error.message || "Error interno del servidor durante la re-evaluación." },
      { status: 500 }
    );
  }
}
