import { supabase } from "@/lib/supabase/client";
import { Job, JobStatus } from "../types";

export const jobService = {
  async getAll() {
    const { data, error } = await supabase
      .from("jobs")
      .select("*, candidates(id, status)")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data as Job[];
  },

  async getById(id: string) {
    const { data, error } = await supabase
      .from("jobs")
      .select("*, candidates(id, status)")
      .eq("id", id)
      .single();

    if (error) throw error;
    return data as Job;
  },

  async create(job: Omit<Job, "id" | "created_at" | "updated_at">) {
    const { data: { user } } = await supabase.auth.getUser();
    
    const { data, error } = await supabase
      .from("jobs")
      .insert([
        { 
          ...job, 
          recruiter_id: job.recruiter_id || user?.id,
          updated_by: user?.id
        }
      ])
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  },

  async update(id: string, job: Partial<Job>) {
    const { data: { user } } = await supabase.auth.getUser();
    
    // Eliminar campos que no pertenecen a la tabla 'jobs' en DB
    const { candidates, ...jobPayload } = job as any;

    const { data, error } = await supabase
      .from("jobs")
      .update({
        ...jobPayload,
        updated_at: new Date().toISOString(),
        updated_by: user?.id
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  },

  async updateStatus(id: string, status: JobStatus) {
    const { data: { user } } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("jobs")
      .update({
        status,
        updated_at: new Date().toISOString(),
        updated_by: user?.id
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as Job;
  },

  async delete(id: string) {
    const { error } = await supabase
      .from("jobs")
      .delete()
      .eq("id", id);

    if (error) throw error;
  }
};
