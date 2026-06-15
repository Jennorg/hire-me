import { NextRequest, NextResponse } from "next/server";
import { cvParserService } from "@/modules/candidates/ai/cv-parser.service";
import { supabaseAdmin } from "@/lib/supabase/server";

export const maxDuration = 60; // Permitir suficiente tiempo para la llamada a Groq/Gemini (máx 60s)

export async function POST(req: NextRequest) {
  try {
    const { rawText, jobId } = await req.json();

    if (!rawText) {
      return NextResponse.json(
        { error: "El campo rawText es requerido para el análisis." },
        { status: 400 }
      );
    }

    if (!jobId) {
      return NextResponse.json(
        { error: "El campo jobId es requerido para asociar la vacante." },
        { status: 400 }
      );
    }

    // 1. Obtener detalles de la vacante para el contexto del análisis
    const { data: job, error: jobError } = await supabaseAdmin
      .from("jobs")
      .select("title, description")
      .eq("id", jobId)
      .single();

    if (jobError || !job) {
      return NextResponse.json(
        { error: `No se pudo encontrar la vacante con ID ${jobId}` },
        { status: 404 }
      );
    }

    // 2. Ejecutar análisis de IA en memoria
    const analysis = await cvParserService.analyzeText(rawText, {
      title: job.title,
      description: job.description || undefined,
    });

    return NextResponse.json(analysis, { status: 200 });
  } catch (error: any) {
    console.error("Error in candidate analysis API:", error);
    return NextResponse.json(
      { error: error.message || "Error interno del servidor durante el análisis de IA." },
      { status: 500 }
    );
  }
}
