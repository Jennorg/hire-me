import { NextRequest, NextResponse } from "next/server";
import { cvPipelineService } from "@/modules/candidates/ai/pipeline.service";

export const maxDuration = 60; // Allow enough time for Resumix + Gemini parsing (max 60s)

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const jobId = formData.get("jobId") as string;

    if (!file) {
      return NextResponse.json(
        { error: "No se encontró ningún archivo PDF en la petición." },
        { status: 400 }
      );
    }
    if (!jobId) {
      return NextResponse.json(
        { error: "El ID de la vacante (jobId) es requerido." },
        { status: 400 }
      );
    }

    // Validate mime type
    if (file.type !== "application/pdf" && !file.name.endsWith(".pdf")) {
      return NextResponse.json(
        { error: "Formato de archivo inválido. Solo se permiten archivos PDF." },
        { status: 400 }
      );
    }

    // Validate size (limit to 10MB)
    const MAX_SIZE = 10 * 1024 * 1024; // 10MB
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "El archivo excede el tamaño máximo permitido de 10MB." },
        { status: 400 }
      );
    }

    // Convert file to Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Run pipeline
    const candidate = await cvPipelineService.processCv(buffer, file.name, jobId);

    return NextResponse.json(candidate, { status: 201 });
  } catch (error: any) {
    console.error("Error processing CV upload API:", error);
    return NextResponse.json(
      { error: error.message || "Error interno del servidor durante el procesamiento del CV." },
      { status: 500 }
    );
  }
}
