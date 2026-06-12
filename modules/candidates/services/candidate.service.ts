import { supabase } from "@/lib/supabase/client";
import { Candidate, CandidateStatus } from "../types";

export const candidateService = {
  async getAll() {
    const { data, error } = await supabase
      .from("candidates")
      .select(`
        *,
        ai_insights:ai_candidate_insights(summary, classification, risk_level, suggestions),
        scores:scores(metric_name, value)
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;
    
    // Simple score calculation if not explicitly in table (backward compatibility)
    return data.map(c => ({
      ...c,
      score: c.scores?.length > 0 
        ? Math.round(c.scores.reduce((acc: number, s: any) => acc + s.value, 0) / c.scores.length)
        : 0
    })) as Candidate[];
  },

  async update(id: string, candidate: Partial<Candidate>) {
    const { data, error } = await supabase
      .from("candidates")
      .update({ 
        ...candidate,
        updated_at: new Date().toISOString() 
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as Candidate;
  },

  async updateStatus(id: string, status: CandidateStatus) {
    const { data, error } = await supabase
      .from("candidates")
      .update({ 
        status, 
        updated_at: new Date().toISOString() 
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as Candidate;
  },

  async create(candidate: Omit<Candidate, "id" | "created_at" | "updated_at" | "ai_insights" | "scores">) {
    const { data, error } = await supabase
      .from("candidates")
      .insert([candidate])
      .select()
      .single();

    if (error) throw error;
    return data as Candidate;
  },

  async delete(id: string) {
    const { error } = await supabase
      .from("candidates")
      .delete()
      .eq("id", id);

    if (error) throw error;
  }
};
