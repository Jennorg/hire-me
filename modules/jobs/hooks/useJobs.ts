import { useState, useEffect, useCallback } from "react";
import { Job, JobStatus } from "../types";
import { jobService } from "../services/job.service";
import { useToast } from "@/hooks/use-toast";

export function useJobs() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  const fetchJobs = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await jobService.getAll();
      setJobs(data);
      setError(null);
    } catch (err) {
      const error = err as Error;
      setError(error);
      toast({
        title: "Error al cargar vacantes",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const createJob = async (job: Omit<Job, "id" | "created_at" | "updated_at">) => {
    try {
      const newJob = await jobService.create(job);
      setJobs(prev => [newJob, ...prev]);
      toast({
        title: "Vacante creada",
        description: "La vacante se ha creado correctamente.",
      });
      return newJob;
    } catch (err) {
      const error = err as Error;
      toast({
        title: "Error al crear vacante",
        description: error.message,
        variant: "destructive",
      });
      throw error;
    }
  };

  const updateJob = async (id: string, job: Partial<Job>) => {
    try {
      const updatedJob = await jobService.update(id, job);
      setJobs(prev => prev.map(j => j.id === id ? updatedJob : j));
      toast({
        title: "Vacante actualizada",
        description: "La vacante se ha actualizado correctamente.",
      });
      return updatedJob;
    } catch (err) {
      const error = err as Error;
      toast({
        title: "Error al actualizar vacante",
        description: error.message,
        variant: "destructive",
      });
      throw error;
    }
  };

  const updateJobStatus = async (id: string, status: JobStatus) => {
    try {
      // Optimistic update
      setJobs(prev => prev.map(j => j.id === id ? { ...j, status } : j));
      await jobService.updateStatus(id, status);
      toast({
        title: "Estado actualizado",
        description: `La vacante ahora está en estado ${status}.`,
      });
    } catch (err) {
      const error = err as Error;
      fetchJobs(); // Revert
      toast({
        title: "Error al actualizar estado",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const deleteJob = async (id: string) => {
    try {
      await jobService.delete(id);
      setJobs(prev => prev.filter(j => j.id !== id));
      toast({
        title: "Vacante eliminada",
        description: "La vacante se ha eliminado correctamente.",
      });
    } catch (err) {
      const error = err as Error;
      toast({
        title: "Error al eliminar vacante",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  return {
    jobs,
    isLoading,
    error,
    createJob,
    updateJob,
    updateJobStatus,
    deleteJob,
    refresh: fetchJobs,
  };
}
