import { NextRequest, NextResponse } from "next/server";
import { cvParserService } from "@/modules/candidates/ai/cv-parser.service";
import { embeddingService } from "@/modules/candidates/ai/embedding.service";
import { supabaseAdmin } from "@/lib/supabase/server";

export const maxDuration = 60; // Allow up to 60 seconds for PDF parsing + semantic matching

function cosineSimilarity(vecA: number[], vecB: number[]): number {
  let dotProduct = 0.0;
  let normA = 0.0;
  let normB = 0.0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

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

    // Validate PDF type
    if (file.type !== "application/pdf" && !file.name.endsWith(".pdf")) {
      return NextResponse.json(
        { error: "Formato de archivo inválido. Solo se permiten archivos PDF." },
        { status: 400 }
      );
    }

    // Convert file to Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 1. Fetch all active/open jobs from database first to pass to parsing context
    console.log(`[Parse CV] Fetching active jobs for semantic matching`);
    const { data: jobs, error: jobsError } = await supabaseAdmin
      .from("jobs")
      .select("id, title, description");

    if (jobsError) {
      console.error("[Parse CV] Failed to fetch jobs:", jobsError);
    }

    // 2. Parse PDF using Resumix + Gemini (with available jobs context for direct recommendation)
    console.log(`[Parse CV] Parsing file: ${file.name}`);
    const analysis = await cvParserService.parse(buffer, undefined, jobs || []);

    // 3. Generate vector embedding for the raw CV text using gemini-embedding-2
    // 3. Determine recommended job: primary is Gemini's direct match, fallback is cosine similarity
    let recommendedJobId: string | null = analysis.recommendedJobId || null;
    let matchScore = recommendedJobId ? 0.95 : 0; // high score if matched directly by Gemini

    if (!recommendedJobId && jobs && jobs.length > 0) {
      try {
        console.log(`[Parse CV] Direct match returned null. Generating candidate embedding and calculating similarities as fallback.`);
        
        let cvEmbedding: number[] = [];
        try {
          cvEmbedding = await embeddingService.generate(analysis.rawText);
        } catch (embErr) {
          console.error("[Parse CV] Failed to generate CV embedding, skipping semantic matching fallback:", embErr);
        }

        if (cvEmbedding.length > 0) {
          console.log(`[Parse CV] Calculating cosine similarities against ${jobs.length} jobs`);
          const jobEmbeddings = await Promise.all(
            jobs.map(async (job) => {
              try {
                // Combine title and description to construct a meaningful semantic representation of the job
                const textToEmbed = `${job.title} ${job.description || ""}`;
                const vector = await embeddingService.generate(textToEmbed);
                return { id: job.id, vector };
              } catch (err) {
                console.error(`[Parse CV] Failed to generate embedding for job ${job.id}:`, err);
                return { id: job.id, vector: null };
              }
            })
          );

          let highestSimilarity = -1;
          for (const jobEmb of jobEmbeddings) {
            if (jobEmb.vector) {
              const similarity = cosineSimilarity(cvEmbedding, jobEmb.vector);
              console.log(`[Parse CV] Similarity with job ${jobEmb.id}: ${similarity.toFixed(4)}`);
              if (similarity > highestSimilarity) {
                highestSimilarity = similarity;
                recommendedJobId = jobEmb.id;
              }
            }
          }
          
          matchScore = highestSimilarity;
        }
      } catch (matchErr) {
        console.error("[Parse CV] Error performing semantic matching fallback:", matchErr);
      }
    }

    return NextResponse.json({
      success: true,
      name: analysis.name,
      email: analysis.email,
      role: analysis.role,
      recommendedJobId,
      matchScore,
      analysis: {
        summary: analysis.summary,
        classification: analysis.classification,
        suggestions: analysis.suggestions,
        riskLevel: analysis.riskLevel,
        scores: analysis.scores
      }
    }, { status: 200 });

  } catch (error: any) {
    console.error("Error in parse-cv API:", error);
    return NextResponse.json(
      { error: error.message || "Error interno del servidor durante el pre-procesamiento del CV." },
      { status: 500 }
    );
  }
}
