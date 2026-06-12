import { supabaseAdmin } from "@/lib/supabase/server";
import { cvParserService } from "./cv-parser.service";
import { embeddingService } from "./embedding.service";
import { Candidate } from "../types";

export const cvPipelineService = {
  /**
   * Processes a PDF CV: uploads to storage, parses text, runs Gemini analysis,
   * generates vector embeddings, and stores everything in the database.
   */
  async processCv(
    pdfBuffer: Buffer,
    fileName: string,
    jobId: string
  ): Promise<Candidate> {
    try {
      if (!jobId) {
        throw new Error("El ID de la vacante (job_id) es obligatorio para procesar un CV.");
      }

      // 1. Fetch Job details for contextual analysis
      const { data: job, error: jobError } = await supabaseAdmin
        .from("jobs")
        .select("title, description")
        .eq("id", jobId)
        .single();

      if (jobError || !job) {
        throw new Error(`No se pudo encontrar la vacante con ID ${jobId}`);
      }

      // 2. Upload file to Supabase Storage in the 'cvs' bucket
      const fileId = crypto.randomUUID();
      const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
      const storagePath = `${jobId}/${fileId}-${sanitizedFileName}`;

      const { error: uploadError } = await supabaseAdmin.storage
        .from("cvs")
        .upload(storagePath, pdfBuffer, {
          contentType: "application/pdf",
          upsert: true,
        });

      if (uploadError) {
        console.error("Storage upload error:", uploadError);
        throw new Error(`Error al subir el archivo a Supabase Storage: ${uploadError.message}`);
      }

      // Get public URL of the uploaded file
      const { data: { publicUrl } } = supabaseAdmin.storage
        .from("cvs")
        .getPublicUrl(storagePath);

      // 3. Parse PDF with Resumix & Gemini
      const analysis = await cvParserService.parse(pdfBuffer, {
        title: job.title,
        description: job.description || undefined,
      });

      // 4. Generate Embedding for the raw text of the CV
      let embeddingVector: number[] = [];
      try {
        embeddingVector = await embeddingService.generate(analysis.rawText);
      } catch (embErr) {
        console.error("Failed to generate embedding, proceeding without it:", embErr);
      }

      // 5. Database Transactions: Persist Candidate, Insights, Scores and Embedding
      // Insert Candidate
      const { data: newCandidate, error: candidateError } = await supabaseAdmin
        .from("candidates")
        .insert({
          job_id: jobId,
          name: analysis.name,
          email: analysis.email,
          role: analysis.role,
          status: "Nuevo",
          notes: `CV procesado automáticamente por IA. Archivo: ${fileName}`,
          cv_url: publicUrl,
          cv_raw_text: analysis.rawText,
        })
        .select()
        .single();

      if (candidateError || !newCandidate) {
        throw new Error(`Error al crear el candidato en base de datos: ${candidateError?.message}`);
      }

      const candidateId = newCandidate.id;

      // Insert AI Candidate Insights (Gemini)
      const { error: insightsError } = await supabaseAdmin
        .from("ai_candidate_insights")
        .insert({
          candidate_id: candidateId,
          summary: analysis.summary,
          classification: analysis.classification,
          suggestions: analysis.suggestions, // Stored as jsonb
          risk_level: analysis.riskLevel,
          raw_response: {
            fileName,
            parsed_at: new Date().toISOString(),
          },
        });

      if (insightsError) {
        console.error("Failed to insert AI insights:", insightsError);
      }

      // Insert Scores
      const scoreRows = Object.entries(analysis.scores).map(([metric, value]) => ({
        candidate_id: candidateId,
        metric_name: metric,
        value: value,
      }));

      const { error: scoresError } = await supabaseAdmin
        .from("scores")
        .insert(scoreRows);

      if (scoresError) {
        console.error("Failed to insert scores:", scoresError);
      }

      // Insert Embedding (if generated successfully)
      if (embeddingVector.length > 0) {
        const { error: embeddingError } = await supabaseAdmin
          .from("candidate_embeddings")
          .insert({
            candidate_id: candidateId,
            embedding: embeddingVector, // Supabase-js formats number[] to pgvector automatically
            model_version: "text-embedding-004",
          });

        if (embeddingError) {
          console.error("Failed to insert candidate embedding:", embeddingError);
        }
      }

      // Return candidate with structured formats
      return {
        ...newCandidate,
        score: Math.round(
          Object.values(analysis.scores).reduce((sum, val) => sum + val, 0) /
            Object.keys(analysis.scores).length
        ),
        ai_insights: [
          {
            summary: analysis.summary,
            classification: analysis.classification,
            risk_level: analysis.riskLevel,
            suggestions: analysis.suggestions,
          },
        ],
        scores: scoreRows.map(s => ({
          metric_name: s.metric_name,
          value: s.value,
        })),
      } as Candidate;
    } catch (error) {
      console.error("Error in cvPipelineService.processCv:", error);
      throw error;
    }
  },
};
