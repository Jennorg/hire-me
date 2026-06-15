import { Resumix } from "resumix";
import { generateWithRetry } from "@/lib/gemini/client";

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
  recommendedJobId?: string | null;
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
  async parse(
    pdfBuffer: Buffer, 
    jobContext?: { title: string; description?: string },
    availableJobs?: Array<{ id: string; title: string; description?: string }>
  ): Promise<CvAnalysisResult> {
    try {
      // 1. Use Resumix to parse the PDF
      const result = await Resumix.parse(pdfBuffer, {
        includeRawText: true,
      });

      const rawText = result.rawText || "";
      const analysis = await this.analyzeText(rawText, jobContext, availableJobs);
      
      // Override values if Resumix got more specific structured contact details
      const contactInfo = result.data?.contact || {};
      return {
        ...analysis,
        name: analysis.name === "Candidato Desconocido" && contactInfo.name ? contactInfo.name : analysis.name,
        email: !analysis.email && contactInfo.email ? contactInfo.email : analysis.email,
        rawText, // Ensure we preserve full rawText
      };
    } catch (error) {
      console.error("Error in cvParserService.parse:", error);
      throw error;
    }
  },

  async analyzeText(
    rawText: string,
    jobContext?: { title: string; description?: string },
    availableJobs?: Array<{ id: string; title: string; description?: string }>
  ): Promise<CvAnalysisResult> {
    try {
      const cleanCvText = normalizeText(rawText).slice(0, 20000); // Prevent excessively large prompts to Gemini

      const extractedName = "Candidato Desconocido";
      const extractedEmail = "";
      const extractedRole = jobContext?.title || "Especialista";

      const hasJobs = availableJobs && availableJobs.length > 0;

      // 2. Build prompt for Gemini AI (strict JSON output)
      const prompt = `
        Analiza el siguiente currículum vitae (CV) en el contexto de una vacante de empleo. Sé sumamente crítico, escéptico y estricto al evaluar al candidato. No regales puntos.
        
        ${jobContext ? `Vacante para la que se postula:
        - Puesto: ${jobContext.title}
        - Descripción: ${jobContext.description || "No especificada"}` : ""}

        ${hasJobs ? `
        Vacantes Disponibles en el Sistema:
        ${availableJobs.map(job => `- ID: ${job.id}\n  Título: ${job.title}\n  Descripción: ${job.description || "No especificada"}`).join("\n\n")}
        
        Por favor, evalúa cuál de las vacantes disponibles es la mejor coincidencia para el perfil y la experiencia de este candidato. 
        Si hay una vacante adecuada, selecciona su ID y devuélvelo en el campo "recommendedJobId". 
        Si ninguna de las vacantes disponibles se ajusta en absoluto al perfil del candidato (o la lista está vacía), establece "recommendedJobId" como null.
        ` : ""}

        Currículum Vitae (Texto):
        """
        ${cleanCvText}
        """

        CRITERIOS ESTRICTOS DE EVALUACIÓN (Sé sumamente exigente, los candidatos suelen exagerar):
        - Un puntaje de 90-100 es EXCEPCIONAL y solo debe otorgarse si cumple con el 100% de los requisitos técnicos, stack específico y años de experiencia exactos.
        - Un puntaje de 70-89 indica un encaje sólido, pero con algunas herramientas secundarias faltantes o menor experiencia de la solicitada.
        - Un puntaje de 50-69 indica encaje parcial; conoce conceptos pero le falta experiencia directa con el stack principal.
        - Un puntaje menor a 50 indica encaje deficiente o nulo.
        - Si faltan tecnologías clave de la vacante en el CV, penaliza fuertemente el "technical_fit" y "experience_match".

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
            "technical_fit": 0 a 100 (ajuste técnico riguroso con la vacante),
            "communication": 0 a 100 (habilidad de comunicación y orden percibido),
            "culture_fit": 0 a 100 (ajuste cultural y estabilidad esperada),
            "experience_match": 0 a 100 (nivel de coincidencia estricto de su experiencia en años/roles)
          }${hasJobs ? `,
          "recommendedJobId": "ID de la vacante seleccionada de la lista 'Vacantes Disponibles en el Sistema' (debe ser exactamente el valor del campo 'ID' de la vacante, o null si ninguna coincide)"` : ""}
        }
      `;

      const responseText = await generateWithRetry(prompt);
      
      let parsedJson;
      try {
        // Robust JSON extraction: strip markdown wrappers
        const jsonString = responseText
          .replace(/```json\n?/g, "")
          .replace(/```\n?/g, "")
          .trim();
        
        parsedJson = JSON.parse(jsonString);
      } catch (e) {
        console.error("Error parsing Gemini JSON response:", responseText);
        throw new Error("La IA no retornó un formato JSON válido.");
      }

      // Format and return strictly mapped result
      const scores = {
        technical_fit: Number(parsedJson.scores?.technical_fit) || 50,
        communication: Number(parsedJson.scores?.communication) || 50,
        culture_fit: Number(parsedJson.scores?.culture_fit) || 50,
        experience_match: Number(parsedJson.scores?.experience_match) || 50,
      };

      // Calculate average score to override risk level if fit is high (above 75)
      const averageScore = Math.round(
        (scores.technical_fit + scores.communication + scores.culture_fit + scores.experience_match) / 4
      );
      const riskLevel = averageScore > 75 ? "Low" : (parsedJson.riskLevel || "Medium");

      return {
        name: parsedJson.candidateName || extractedName,
        email: parsedJson.candidateEmail || extractedEmail,
        role: parsedJson.candidateRole || extractedRole,
        summary: parsedJson.summary || "Perfil procesado por IA.",
        classification: parsedJson.classification || "Semi-Senior",
        suggestions: Array.isArray(parsedJson.suggestions) ? parsedJson.suggestions : ["Programar entrevista de filtrado"],
        riskLevel,
        scores,
        rawText,
        recommendedJobId: parsedJson.recommendedJobId || null,
      };
    } catch (error) {
      console.error("Error in cvParserService.analyzeText:", error);
      throw error;
    }
  }
};
