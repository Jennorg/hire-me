'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { candidateSchema, Candidate, CandidateStatus } from '../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { candidateService } from '../services/candidate.service';
import { useJobs } from '@/modules/jobs/hooks/useJobs';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

interface CandidateFormProps {
  onSuccess?: () => void;
  initialData?: Partial<Candidate>;
}

export function CandidateForm({ onSuccess, initialData }: CandidateFormProps) {
  const { toast } = useToast();
  const { jobs, isLoading: isLoadingJobs } = useJobs();
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
    reset
  } = useForm<Candidate>({
    resolver: zodResolver(candidateSchema) as any,
    defaultValues: {
      status: 'Nuevo',
      score: 0,
      ...initialData
    }
  });

  const selectedJobId = watch('job_id');

  const handleJobChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const jobId = e.target.value;
    if (!jobId) {
      setValue('job_id', undefined);
      setValue('role', '');
      return;
    }
    
    const job = jobs.find(j => j.id === jobId);
    if (job) {
      setValue('job_id', jobId, { shouldValidate: true });
      setValue('role', job.title, { shouldValidate: true });
    }
  };

  const onSubmit = async (data: Candidate) => {
    console.log("Submitting payload:", data); // Debug log
    try {
      if (initialData?.id) {
        // 1. Update candidate metadata first
        await candidateService.update(initialData.id, data);

        // 2. If job changed and candidate has a CV, run AI recheck
        if (data.job_id !== initialData.job_id && initialData.cv_url) {
          toast({
            title: "Recalculando score...",
            description: "La vacante ha cambiado. Recalculando el score e insights del candidato con IA.",
          });

          const response = await fetch('/api/candidates/re-evaluate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              candidateId: initialData.id,
              jobId: data.job_id,
            }),
          });

          if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || "Error al recalcular score con la nueva vacante");
          }

          toast({
            title: "Candidato actualizado y re-evaluado",
            description: `${data.name} ha sido modificado y su CV fue re-evaluado para la nueva vacante.`,
          });
        } else {
          toast({
            title: "Candidato actualizado",
            description: `${data.name} ha sido modificado correctamente.`,
          });
        }
      } else {
        await candidateService.create(data as any);
        toast({
          title: "Candidato creado",
          description: `${data.name} ha sido agregado correctamente.`,
        });
      }
      reset();
      onSuccess?.();
    } catch (error) {
      toast({
        title: `Error al ${initialData?.id ? 'actualizar' : 'crear'} candidato`,
        description: (error as Error).message,
        variant: "destructive",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4">
      {/* Registro oculto para 'role' ya que es requerido por el esquema */}
      <input type="hidden" {...register('role')} />
      
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="job_id">Vacante / Posición</Label>
          <select
            id="job_id"
            {...register('job_id', { 
              onChange: handleJobChange 
            })}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">Seleccionar vacante...</option>
            {jobs.map(job => (
              <option key={job.id} value={job.id}>{job.title}</option>
            ))}
          </select>
          {errors.job_id && (
            <p className="text-xs text-destructive">{errors.job_id.message as string}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="name">Nombre Completo</Label>
          <Input
            id="name"
            placeholder="Juan Pérez"
            {...register('name')}
            className={errors.name ? "border-destructive" : ""}
          />
          {errors.name && (
            <p className="text-xs text-destructive">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Correo Electrónico</Label>
          <Input
            id="email"
            type="email"
            placeholder="juan@ejemplo.com"
            {...register('email')}
            className={errors.email ? "border-destructive" : ""}
          />
          {errors.email && (
            <p className="text-xs text-destructive">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="status">Estado</Label>
          <select
            id="status"
            {...register('status')}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="Nuevo">Nuevo</option>
            <option value="Revisión">Revisión</option>
            <option value="Entrevista">Entrevista</option>
            <option value="Prueba Técnica">Prueba Técnica</option>
            <option value="Ofertado">Ofertado</option>
            <option value="Contratado">Contratado</option>
            <option value="Rechazado">Rechazado</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">Notas Internas</Label>
        <textarea
          id="notes"
          {...register('notes')}
          rows={3}
          className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          placeholder="Comentarios adicionales sobre el candidato..."
        />
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="submit" disabled={isSubmitting} className="min-w-[120px]">
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {initialData?.id ? "Guardando..." : "Creando..."}
            </>
          ) : (
            initialData?.id ? "Actualizar Candidato" : "Crear Candidato"
          )}
        </Button>
      </div>
    </form>
  );
}
