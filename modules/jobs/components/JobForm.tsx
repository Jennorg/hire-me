'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { jobSchema, Job, JobStatus } from '../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { jobService } from '../services/job.service';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

// Note: Textarea might not be in components/ui yet if not used before, 
// but CandidateForm used a raw textarea. I'll use raw for safety or check if Textarea exists.

interface JobFormProps {
  onSuccess?: () => void;
  initialData?: Partial<Job>;
}

export function JobForm({ onSuccess, initialData }: JobFormProps) {
  const { toast } = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset
  } = useForm<Job>({
    resolver: zodResolver(jobSchema) as any,
    defaultValues: {
      status: 'Abierta',
      ...initialData
    }
  });

  const onSubmit = async (data: Job) => {
    try {
      if (initialData?.id) {
        await jobService.update(initialData.id, data);
        toast({
          title: "Vacante actualizada",
          description: `${data.title} ha sido modificada correctamente.`,
        });
      } else {
        // In a real scenario, recruiter_id should come from auth session
        // For now we pass the data as is, Supabase RLS or triggers might handle it
        await jobService.create(data);
        toast({
          title: "Vacante creada",
          description: `${data.title} ha sido agregada correctamente.`,
        });
      }
      reset();
      onSuccess?.();
    } catch (error) {
      toast({
        title: `Error al ${initialData?.id ? 'actualizar' : 'crear'} vacante`,
        description: (error as Error).message,
        variant: "destructive",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4">
      <div className="space-y-2">
        <Label htmlFor="title">Título de la Vacante</Label>
        <Input
          id="title"
          placeholder="Ej. Senior Frontend Engineer"
          {...register('title')}
          className={errors.title ? "border-destructive" : ""}
        />
        {errors.title && (
          <p className="text-xs text-destructive">{errors.title.message}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="location">Ubicación</Label>
          <Input
            id="location"
            placeholder="Ej. Remoto, CDMX, etc."
            {...register('location')}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="salary_range">Rango Salarial (Opcional)</Label>
          <Input
            id="salary_range"
            placeholder="Ej. $50k - $70k MXN"
            {...register('salary_range')}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="status">Estado</Label>
          <select
            id="status"
            {...register('status')}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="Abierta">Abierta</option>
            <option value="Cerrada">Cerrada</option>
            <option value="Borrador">Borrador</option>
            <option value="Pausada">Pausada</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Descripción del Puesto</Label>
        <textarea
          id="description"
          {...register('description')}
          rows={5}
          className="flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          placeholder="Describe las responsabilidades, requisitos, etc."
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
            initialData?.id ? "Actualizar Vacante" : "Crear Vacante"
          )}
        </Button>
      </div>
    </form>
  );
}
