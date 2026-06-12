import { Resumix } from "resumix";
import { getJsonModel } from "@/lib/gemini/client";

export interface CvAnalysisResult {
  name: string;
  email: string;
  role: string;
  summary: string;
  classification: "Senior" | "Semi-Senior" | "Junior";
  suggestions: string[];
  riskLevel: "Low" | "Medium" | "High";
  scores: {
    technical_fit: number;
    communication: number;
    culture_fit: number;
    experience_match: number;
  };
  rawText: string;
}

// Utility to clean and normalize text to optimize context size and remove noise
function normalizeText(text: string): string {
  if (!text) return "";
  return text
    .replace(/[\r\n]+/g, "\n")
    .replace(/[^\x20-\x7E\sáéíóúÁÉÍÓÚñÑüÜ]/g, "") // Keep common Spanish characters
    .replace(/\s+/g, " ")
    .trim();
}

export const cvParserService = {
  async parse(pdfBuffer: Buffer, jobContext?: { title: string; description?: string }): Promise<CvAnalysisResult> {
    try {
      // 1. Use Resumix to parse the PDF
      const result = await Resumix.parse(pdfBuffer, {
        includeRawText: true,
      });

      const rawText = result.rawText || "";
      const cleanCvText = normalizeText(rawText);

      // Extract basic candidate info from Resumix results as a fallback/starting point
      const contactInfo = result.data?.contact || {};
      const extractedName = contactInfo.name || "Candidato Desconocido";
      const extractedEmail = contactInfo.email || "";
      
      // Determine candidate's primary role based on recent experience or education
      const recentExperience = result.data?.experience?.[0];
      const extractedRole = recentExperience?.title || jobContext?.title || "Especialista";

      // 2. Setup Gemini AI Model for strict JSON output
      const model = getJsonModel();

      const prompt = `
        Analiza el siguiente currículum vitae (CV) en el contexto de una vacante de empleo.
        
        ${jobContext ? `Vacante para la que se postula:
        - Puesto: ${jobContext.title}
        - Descripción: ${jobContext.description || "No especificada"}` : ""}

        Currículum Vitae (Texto):
        """
        ${cleanCvText}
        """

        Debes responder ÚNICA y STRICTAMENTE con un objeto JSON válido con la siguiente estructura:
        {
          "candidateName": "Nombre completo del candidato (corrige o complementa si está incompleto)",
          "candidateEmail": "Correo electrónico del candidato",
          "candidateRole": "Puesto o especialidad principal (ej. Frontend Developer, QA Engineer)",
          "summary": "String resumido del perfil profesional. Máximo 3 oraciones.",
          "classification": "Senior" | "Semi-Senior" | "Junior",
          "suggestions": ["Array de strings con siguientes pasos sugeridos. Mínimo 2 sugerencias."],
          "riskLevel": "Low" | "Medium" | "High",
          "scores": {
            "technical_fit": 0 a 100 (ajuste técnico con la vacante),
            "communication": 0 a 100 (habilidad de comunicación percibida),
            "culture_fit": 0 a 100 (ajuste cultural esperado),
            "experience_match": 0 a 100 (nivel de coincidencia de su experiencia)
          }
        }
      `;

      const aiResponse = await model.generateContent(prompt);
      const responseText = aiResponse.response.text();
      
      let parsedJson;
      try {
        parsedJson = JSON.parse(responseText);
      } catch (e) {
        console.error("Error parsing Gemini JSON response:", responseText);
        throw new Error("La IA no retornó un formato JSON válido.");
      }

      // Format and return strictly mapped result
      return {
        name: parsedJson.candidateName || extractedName,
        email: parsedJson.candidateEmail || extractedEmail,
        role: parsedJson.candidateRole || extractedRole,
        summary: parsedJson.summary || "Perfil procesado por IA.",
        classification: parsedJson.classification || "Semi-Senior",
        suggestions: Array.isArray(parsedJson.suggestions) ? parsedJson.suggestions : ["Programar entrevista de filtrado"],
        riskLevel: parsedJson.riskLevel || "Medium",
        scores: {
          technical_fit: Number(parsedJson.scores?.technical_fit) || 70,
          communication: Number(parsedJson.scores?.communication) || 70,
          culture_fit: Number(parsedJson.scores?.culture_fit) || 70,
          experience_match: Number(parsedJson.scores?.experience_match) || 70,
        },
        rawText,
      };
    } catch (error) {
      console.error("Error in cvParserService.parse:", error);
      throw error;
    }
  }
};
