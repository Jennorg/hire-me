'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { candidateSchema, Candidate, CandidateStatus } from '../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { candidateService } from '../services/candidate.service';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

interface CandidateFormProps {
  onSuccess?: () => void;
  initialData?: Partial<Candidate>;
}

export function CandidateForm({ onSuccess, initialData }: CandidateFormProps) {
  const { toast } = useToast();
  const {
    register,
    handleSubmit,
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

  const onSubmit = async (data: Candidate) => {
    try {
      if (initialData?.id) {
        await candidateService.update(initialData.id, data);
        toast({
          title: "Candidato actualizado",
          description: `${data.name} ha sido modificado correctamente.`,
        });
      } else {
        await candidateService.create(data);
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
      <div className="grid gap-4 sm:grid-cols-2">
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
          <Label htmlFor="role">Puesto / Posición</Label>
          <Input
            id="role"
            placeholder="Frontend Developer"
            {...register('role')}
            className={errors.role ? "border-destructive" : ""}
          />
          {errors.role && (
            <p className="text-xs text-destructive">{errors.role.message}</p>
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
