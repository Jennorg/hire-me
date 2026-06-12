import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { embeddingService } from "@/modules/candidates/ai/embedding.service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { query, jobId, limit = 10, threshold = 0.5 } = body;

    if (!query || query.trim().length === 0) {
      return NextResponse.json(
        { error: "El término de búsqueda (query) es requerido." },
        { status: 400 }
      );
    }

    // 1. Generate embedding vector for the search query
    const queryEmbedding = await embeddingService.generate(query);

    // 2. Query the vector match RPC function in Supabase
    const { data: matchedCandidates, error: rpcError } = await supabaseAdmin.rpc(
      "match_candidates",
      {
        query_embedding: queryEmbedding,
        match_threshold: threshold,
        match_count: limit,
        filter_job_id: jobId || null, // filter by job if provided
      }
    );

    if (rpcError) {
      console.error("RPC Error matching candidates:", rpcError);
      return NextResponse.json(
        { error: `Error en la base de datos: ${rpcError.message}` },
        { status: 500 }
      );
    }

    if (!matchedCandidates || matchedCandidates.length === 0) {
      return NextResponse.json([]);
    }

    // 3. Fetch full candidate details for matched IDs
    const candidateIds = matchedCandidates.map((m: any) => m.candidate_id);

    const { data: candidates, error: dbError } = await supabaseAdmin
      .from("candidates")
      .select(`
        *,
        ai_insights:ai_candidate_insights(summary, classification, risk_level, suggestions),
        scores:scores(metric_name, value)
      `)
      .in("id", candidateIds);

    if (dbError) {
      console.error("Error fetching candidates details:", dbError);
      return NextResponse.json(
        { error: `Error en la base de datos al obtener detalles: ${dbError.message}` },
        { status: 500 }
      );
    }

    // 4. Map similarity and sort results based on the original similarity match order
    const results = matchedCandidates
      .map((match: any) => {
        const candidate = candidates?.find(c => c.id === match.candidate_id);
        if (!candidate) return null;

        // Calculate average score for display
        const avgScore = candidate.scores?.length > 0
          ? Math.round(candidate.scores.reduce((acc: number, s: any) => acc + s.value, 0) / candidate.scores.length)
          : 0;

        return {
          ...candidate,
          score: avgScore,
          similarity: match.similarity,
        };
      })
      .filter(Boolean);

    return NextResponse.json(results);
  } catch (error: any) {
    console.error("Error in semantic search API:", error);
    return NextResponse.json(
      { error: error.message || "Error interno del servidor en la búsqueda semántica." },
      { status: 500 }
    );
  }
}
