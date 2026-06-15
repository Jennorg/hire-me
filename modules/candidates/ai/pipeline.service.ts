import { supabaseAdmin } from "@/lib/supabase/server";
import { cvParserService } from "./cv-parser.service";
import { embeddingService } from "./embedding.service";
import { Candidate } from "../types";

/**
 * Dispara el webhook de n8n de forma asíncrona (fire-and-forget).
 * Si falla, solo registra un warning — no bloquea el flujo principal.
 */
async function triggerLocalEvaluation(payload: {
  candidateId: string;
  summary: string;
  classification: string;
  suggestions: string[];
  riskLevel: string;
  score: number;
  matchThreshold?: number;
}, appUrlOverride?: string) {
  const defaultAppUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const appUrl = appUrlOverride || defaultAppUrl;
  const targetUrl = `${appUrl}/api/n8n/webhook/ai-evaluation`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.INTERNAL_API_SECRET
          ? { Authorization: `Bearer ${process.env.INTERNAL_API_SECRET}` }
          : {}),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn(`[Pipeline] Local evaluation API returned status ${res.status}: ${errText}`);
    } else {
      console.log(`[Pipeline] Local evaluation API triggered successfully for candidate: ${payload.candidateId}`);
    }
  } catch (err) {
    console.warn('[Pipeline] Error triggering local evaluation API:', err instanceof Error ? err.message : err);
  }
}

export const cvPipelineService = {
  /**
   * Processes a PDF CV: uploads to storage, parses text, runs Gemini analysis,
   * generates vector embeddings, and stores everything in the database.
   */
  async processCv(
    pdfBuffer: Buffer,
    fileName: string,
    jobId?: string,
    customName?: string,
    customEmail?: string,
    appUrl?: string
  ): Promise<Candidate> {
    try {
      let finalJobId = jobId;
      let analysis: any = null;

      // 1. Determine recommended job if not provided
      if (!finalJobId) {
        console.log(`[Pipeline] No jobId provided. Recommending one from database...`);
        const { data: jobs, error: jobsError } = await supabaseAdmin
          .from("jobs")
          .select("id, title, description");

        if (jobsError) {
          throw new Error(`Error al consultar vacantes para recomendación: ${jobsError.message}`);
        }

        if (!jobs || jobs.length === 0) {
          throw new Error("No hay vacantes creadas en el sistema. Debe crear al menos una vacante antes de registrar candidatos.");
        }

        // Parse CV with available jobs context to recommend the vacancy directly
        analysis = await cvParserService.parse(pdfBuffer, undefined, jobs);
        let recommendedJobId = analysis.recommendedJobId || null;

        // Fallback to cosine similarity semantic matching if direct recommendation is null
        if (!recommendedJobId) {
          console.log(`[Pipeline] Direct AI recommendation returned null. Calculating cosine similarities as fallback.`);
          
          let cvEmbedding: number[] = [];
          try {
            cvEmbedding = await embeddingService.generate(analysis.rawText);
          } catch (embErr) {
            console.error("[Pipeline] Failed to generate CV embedding for fallback:", embErr);
          }

          if (cvEmbedding.length > 0) {
            const jobEmbeddings = await Promise.all(
              jobs.map(async (job) => {
                try {
                  const textToEmbed = `${job.title} ${job.description || ""}`;
                  const vector = await embeddingService.generate(textToEmbed);
                  return { id: job.id, vector };
                } catch (err) {
                  return { id: job.id, vector: null };
                }
              })
            );

            let highestSimilarity = -1;
            for (const jobEmb of jobEmbeddings) {
              if (jobEmb.vector) {
                // Cosine similarity
                let dotProduct = 0.0;
                let normA = 0.0;
                let normB = 0.0;
                for (let i = 0; i < cvEmbedding.length; i++) {
                  dotProduct += cvEmbedding[i] * jobEmb.vector[i];
                  normA += cvEmbedding[i] * cvEmbedding[i];
                  normB += jobEmb.vector[i] * jobEmb.vector[i];
                }
                const similarity = (normA === 0 || normB === 0) ? 0 : dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
                
                if (similarity > highestSimilarity) {
                  highestSimilarity = similarity;
                  recommendedJobId = jobEmb.id;
                }
              }
            }
          }
        }

        finalJobId = recommendedJobId || jobs[0].id;
      }

      // 2. Fetch Job details for contextual analysis
      const { data: job, error: jobError } = await supabaseAdmin
        .from("jobs")
        .select("title, description")
        .eq("id", finalJobId)
        .single();

      if (jobError || !job) {
        throw new Error(`No se pudo encontrar la vacante con ID ${finalJobId}`);
      }

      // If we don't have the analysis yet (because jobId was provided initially), parse it now
      if (!analysis) {
        analysis = await cvParserService.parse(pdfBuffer, {
          title: job.title,
          description: job.description || undefined,
        });
      }

      // 3. Upload file to Supabase Storage in the 'cvs' bucket
      const fileId = crypto.randomUUID();
      const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
      const storagePath = `${finalJobId}/${fileId}-${sanitizedFileName}`;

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
          job_id: finalJobId,
          name: customName || analysis.name,
          email: customEmail || analysis.email,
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
            model_version: "gemini-embedding-2",
          });

        if (embeddingError) {
          console.error("Failed to insert candidate embedding:", embeddingError);
        }
      }

      // Return candidate with structured formats
      const finalCandidate = {
        ...newCandidate,
        score: Math.round(
          Object.values(analysis.scores).reduce((sum: number, val: any) => sum + Number(val), 0) /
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

      // 6. Disparar webhook local asíncronamente para iniciar la automatización n8n
      //    (fire-and-forget — no bloquea la respuesta al usuario)
      triggerLocalEvaluation({
        candidateId: candidateId,
        summary: analysis.summary,
        classification: analysis.classification,
        suggestions: analysis.suggestions,
        riskLevel: analysis.riskLevel,
        score: finalCandidate.score ?? 0,
        matchThreshold: 75, // Umbral por defecto; en el futuro vendrá del reclutador
      }, appUrl).catch(err => console.warn('[Pipeline] Error disparando evaluación local:', err));

      return finalCandidate;
    } catch (error) {
      console.error("Error in cvPipelineService.processCv:", error);
      throw error;
    }
  },

  /**
   * Re-evaluates a candidate's CV text when they apply to a different job.
   * Recalculates match metrics and updates scores and insights contextually.
   */
  async reEvaluate(candidateId: string, jobId: string, appUrl?: string): Promise<Candidate> {
    try {
      console.log(`[Pipeline] Re-evaluating candidate ${candidateId} for job ${jobId}`);
      
      // 1. Fetch Candidate details to get cv_raw_text
      const { data: candidate, error: candidateFetchError } = await supabaseAdmin
        .from("candidates")
        .select("*")
        .eq("id", candidateId)
        .single();

      if (candidateFetchError || !candidate) {
        throw new Error(`No se pudo encontrar al candidato con ID ${candidateId}`);
      }

      if (!candidate.cv_raw_text) {
        console.warn(`[Pipeline] Candidate ${candidateId} does not have cv_raw_text. Only updating job_id.`);
        // If there is no CV text, just update the job_id and return (can't evaluate without CV text)
        const { data: updatedCandidate, error: updateError } = await supabaseAdmin
          .from("candidates")
          .update({
            job_id: jobId,
            updated_at: new Date().toISOString(),
          })
          .eq("id", candidateId)
          .select()
          .single();

        if (updateError || !updatedCandidate) {
          throw new Error(`Error al actualizar la vacante del candidato: ${updateError?.message}`);
        }
        return updatedCandidate as Candidate;
      }

      // 2. Fetch Job details for contextual analysis
      const { data: job, error: jobError } = await supabaseAdmin
        .from("jobs")
        .select("title, description")
        .eq("id", jobId)
        .single();

      if (jobError || !job) {
        throw new Error(`No se pudo encontrar la vacante con ID ${jobId}`);
      }

      // 3. Run analysis on the raw text
      const analysis = await cvParserService.analyzeText(candidate.cv_raw_text, {
        title: job.title,
        description: job.description || undefined,
      });

      // 4. Update candidates table with new job_id and role
      const { data: updatedCandidate, error: updateError } = await supabaseAdmin
        .from("candidates")
        .update({
          job_id: jobId,
          role: analysis.role,
          updated_at: new Date().toISOString(),
        })
        .eq("id", candidateId)
        .select()
        .single();

      if (updateError || !updatedCandidate) {
        throw new Error(`Error al actualizar el candidato: ${updateError?.message}`);
      }

      // 5. Update Insights: Delete old and insert new
      const { error: deleteInsightsError } = await supabaseAdmin
        .from("ai_candidate_insights")
        .delete()
        .eq("candidate_id", candidateId);

      if (deleteInsightsError) {
        console.error("Failed to delete previous AI insights:", deleteInsightsError);
      }

      const { error: insightsError } = await supabaseAdmin
        .from("ai_candidate_insights")
        .insert({
          candidate_id: candidateId,
          summary: analysis.summary,
          classification: analysis.classification,
          suggestions: analysis.suggestions, // Stored as jsonb
          risk_level: analysis.riskLevel,
          raw_response: {
            re_evaluated_at: new Date().toISOString(),
            previous_job_id: candidate.job_id,
          },
        });

      if (insightsError) {
        console.error("Failed to insert re-evaluated insights:", insightsError);
      }

      // 6. Update Scores: Delete old and insert new
      const { error: deleteScoresError } = await supabaseAdmin
        .from("scores")
        .delete()
        .eq("candidate_id", candidateId);

      if (deleteScoresError) {
        console.error("Failed to delete previous scores:", deleteScoresError);
      }

      const scoreRows = Object.entries(analysis.scores).map(([metric, value]) => ({
        candidate_id: candidateId,
        metric_name: metric,
        value: value,
      }));

      const { error: scoresError } = await supabaseAdmin
        .from("scores")
        .insert(scoreRows);

      if (scoresError) {
        console.error("Failed to insert re-evaluated scores:", scoresError);
      }

      // 7. Format returned candidate
      const finalCandidate = {
        ...updatedCandidate,
        score: Math.round(
          Object.values(analysis.scores).reduce((sum: number, val: any) => sum + Number(val), 0) /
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

      // 8. Trigger local evaluation (n8n webhook)
      triggerLocalEvaluation({
        candidateId: candidateId,
        summary: analysis.summary,
        classification: analysis.classification,
        suggestions: analysis.suggestions,
        riskLevel: analysis.riskLevel,
        score: finalCandidate.score ?? 0,
        matchThreshold: 75,
      }, appUrl).catch(err => console.warn('[Pipeline] Error triggering local evaluation on re-evaluation:', err));

      return finalCandidate;
    } catch (error) {
      console.error("Error in cvPipelineService.reEvaluate:", error);
      throw error;
    }
  },

  /**
   * Directly registers a candidate in the database using pre-calculated analysis.
   * This is used when the user finalized registration after in-memory AI evaluation,
   * completely bypassing running AI generation at this phase.
   */
  async registerWithAnalysis(
    pdfBuffer: Buffer,
    fileName: string,
    jobId: string,
    name: string,
    email: string,
    analysis: {
      role: string;
      summary: string;
      classification: string;
      suggestions: string[];
      riskLevel: string;
      scores: {
        technical_fit: number;
        communication: number;
        culture_fit: number;
        experience_match: number;
      };
      rawText: string;
    },
    appUrl?: string
  ): Promise<Candidate> {
    try {
      console.log(`[Pipeline] Registering candidate ${name} for job ${jobId} using pre-calculated analysis.`);

      // Force risk level to 'Low' if overall fit is high (above 75)
      const scoreAverage = Math.round(
        ((analysis.scores?.technical_fit || 0) +
          (analysis.scores?.communication || 0) +
          (analysis.scores?.culture_fit || 0) +
          (analysis.scores?.experience_match || 0)) / 4
      );
      if (scoreAverage > 75) {
        analysis.riskLevel = "Low";
      }
      
      // 1. Upload file to Supabase Storage in the 'cvs' bucket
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

      // 2. Insert Candidate
      const { data: newCandidate, error: candidateError } = await supabaseAdmin
        .from("candidates")
        .insert({
          job_id: jobId,
          name: name,
          email: email,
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

      // 3. Insert AI Candidate Insights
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
            registered_from_ingestion: true,
          },
        });

      if (insightsError) {
        console.error("Failed to insert AI insights:", insightsError);
      }

      // 4. Insert Scores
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

      // 5. Generate Embedding in the background asynchronously
      embeddingService.generate(analysis.rawText).then(async (embeddingVector) => {
        if (embeddingVector && embeddingVector.length > 0) {
          const { error: embeddingError } = await supabaseAdmin
            .from("candidate_embeddings")
            .insert({
              candidate_id: candidateId,
              embedding: embeddingVector,
              model_version: "gemini-embedding-2",
            });
          if (embeddingError) {
            console.error("Failed to insert candidate embedding:", embeddingError);
          }
        }
      }).catch(err => console.error("Error generating embedding in background:", err));

      // 6. Format returned candidate
      const finalCandidate = {
        ...newCandidate,
        score: Math.round(
          Object.values(analysis.scores).reduce((sum: number, val: any) => sum + Number(val), 0) /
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

      // 7. Trigger local evaluation (n8n webhook)
      triggerLocalEvaluation({
        candidateId: candidateId,
        summary: analysis.summary,
        classification: analysis.classification,
        suggestions: analysis.suggestions,
        riskLevel: analysis.riskLevel,
        score: finalCandidate.score ?? 0,
        matchThreshold: 75,
      }, appUrl).catch(err => console.warn('[Pipeline] Error triggering local evaluation:', err));

      return finalCandidate;
    } catch (error) {
      console.error("Error in cvPipelineService.registerWithAnalysis:", error);
      throw error;
    }
  },
};
