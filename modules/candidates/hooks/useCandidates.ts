import { useState, useEffect, useCallback } from "react";
import { Candidate, CandidateStatus } from "../types";
import { candidateService } from "../services/candidate.service";
import { useToast } from "@/hooks/use-toast";

export function useCandidates() {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  const fetchCandidates = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await candidateService.getAll();
      setCandidates(data);
      setError(null);
    } catch (err) {
      const error = err as Error;
      setError(error);
      toast({
        title: "Error al cargar candidatos",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const updateCandidateStatus = async (
    id: string, 
    status: CandidateStatus,
    scheduledAt?: string | null,
    meetingLink?: string | null
  ) => {
    try {
      // Optimistic update
      const previousCandidates = [...candidates];
      setCandidates(prev => prev.map(c => c.id === id ? { ...c, status } : c));

      await candidateService.updateStatus(id, status, scheduledAt, meetingLink);
      
      toast({
        title: "Estado actualizado",
        description: `Candidato movido a ${status} correctamente.`,
      });
    } catch (err) {
      const error = err as Error;
      fetchCandidates(); // Revert on error
      toast({
        title: "Error al actualizar estado",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    fetchCandidates();
  }, [fetchCandidates]);

  return {
    candidates,
    isLoading,
    error,
    updateCandidateStatus,
    refresh: fetchCandidates,
  };
}
