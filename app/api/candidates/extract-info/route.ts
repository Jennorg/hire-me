import { NextRequest, NextResponse } from "next/server";
import { Resumix } from "resumix";
import { generateWithRetry } from "@/lib/gemini/client";

export const maxDuration = 30; // Rápida extracción de contacto

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json(
        { error: "No se encontró ningún archivo PDF en la petición." },
        { status: 400 }
      );
    }

    // Convert file to Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 1. Parsear localmente con Resumix
    const result = await Resumix.parse(buffer, {
      includeRawText: true,
    });

    let name = result.data?.contact?.name || "";
    let email = result.data?.contact?.email || "";

    // 2. Si no se detectó el nombre localmente, usar Gemini para extracción rápida
    if ((!name || name.trim() === "") && result.rawText) {
      console.log("[Extract Info] Resumix no detectó el nombre. Usando fallback rápido de Gemini.");
      const prompt = `
        Analiza el siguiente texto de un currículum vitae (CV) y extrae únicamente el nombre completo de la persona y su correo electrónico.
        
        Texto del CV:
        """
        ${result.rawText.slice(0, 4000)}
        """

        Responde ESTRICTAMENTE con un objeto JSON válido con la siguiente estructura:
        {
          "name": "Nombre completo encontrado (o cadena vacía si no se encuentra)",
          "email": "Correo electrónico (o cadena vacía si no se encuentra)"
        }
      `;

      try {
        const geminiResponse = await generateWithRetry(prompt);
        const parsed = JSON.parse(geminiResponse);
        if (parsed.name) name = parsed.name;
        if (parsed.email) email = parsed.email;
      } catch (err) {
        console.error("Gemini info extraction fallback failed:", err);
      }
    }

    return NextResponse.json({
      name: name || "",
      email: email || "",
      rawText: result.rawText || "",
    });
  } catch (error: any) {
    console.error("Error in extract-info API:", error);
    return NextResponse.json(
      { error: error.message || "Error al extraer la información básica del CV." },
      { status: 500 }
    );
  }
}
