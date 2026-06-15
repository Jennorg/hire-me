'use client';

import { useState, useEffect } from "react";
import { StateHandler } from "@/components/shared/StateHandler";
import { Plus, Briefcase, MapPin, Users, MoreVertical, Edit, Trash2, RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { JobForm } from "@/modules/jobs/components/JobForm";
import { useJobs } from "@/modules/jobs/hooks/useJobs";
import { Job } from "@/modules/jobs/types";
import { cn } from "@/lib/utils";

export default function JobsPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const { jobs, isLoading, error, deleteJob, refresh } = useJobs();

  const handleEdit = (job: Job) => {
    setEditingJob(job);
    setIsModalOpen(true);
  };

  const handleNew = () => {
    setEditingJob(null);
    setIsModalOpen(true);
  };

  const handleSuccess = () => {
    setIsModalOpen(false);
    setEditingJob(null);
    refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Vacantes</h1>
          <p className="text-muted-foreground text-sm">Gestiona tus ofertas laborales activas y cerradas.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="icon" 
            onClick={refresh} 
            disabled={mounted ? isLoading : false}
            className="h-9 w-9 border-zinc-200 dark:border-zinc-800"
          >
            <RefreshCcw className={cn("w-4 h-4", (mounted && isLoading) && "animate-spin")} />
          </Button>
          <Button onClick={handleNew} className="gap-2 shadow-sm">
            <Plus className="w-4 h-4" />
            Crear Vacante
          </Button>
        </div>
      </div>

      <Dialog open={isModalOpen} onOpenChange={(open) => {
        setIsModalOpen(open);
        if (!open) setEditingJob(null);
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingJob ? `Editar Vacante: ${editingJob.title}` : "Crear Nueva Vacante"}
            </DialogTitle>
          </DialogHeader>
          <JobForm onSuccess={handleSuccess} initialData={editingJob || {}} />
        </DialogContent>
      </Dialog>

      <StateHandler status={isLoading ? "loading" : error ? "error" : jobs.length === 0 ? "empty" : "success"}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {jobs.map((job) => (
            <Card key={job.id} className="hover:shadow-md transition-shadow border-zinc-200 dark:border-zinc-800">
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Briefcase className="w-6 h-6 text-primary" />
                </div>
                <Badge 
                  variant={job.status === 'Abierta' ? 'default' : 'secondary'} 
                  className={cn(
                    job.status === 'Abierta' && 'bg-green-100 text-green-700 hover:bg-green-100 border-green-200',
                    job.status === 'Cerrada' && 'bg-zinc-100 text-zinc-700 hover:bg-zinc-100 border-zinc-200',
                    job.status === 'Pausada' && 'bg-yellow-100 text-yellow-700 hover:bg-yellow-100 border-yellow-200',
                    job.status === 'Borrador' && 'bg-blue-100 text-blue-700 hover:bg-blue-100 border-blue-200'
                  )}
                >
                  {job.status}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2">
                <CardTitle className="text-xl font-bold line-clamp-1">{job.title}</CardTitle>
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <MapPin className="w-3 h-3" />
                  {job.location || 'No especificada'}
                </div>
              </CardContent>
              <CardFooter className="pt-4 border-t dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="w-4 h-4" />
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {(() => {
                      const activeCount = job.candidates?.filter(c => c.status !== 'Rechazado').length || 0;
                      return `${activeCount} ${activeCount === 1 ? 'aplicante activo' : 'aplicantes activos'}`;
                    })()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    variant="link" 
                    className="text-sm font-semibold p-0 h-auto"
                    onClick={() => handleEdit(job)}
                  >
                    Gestionar
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleEdit(job)} className="gap-2">
                        <Edit className="w-4 h-4" /> Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive gap-2" onClick={() => job.id && deleteJob(job.id)}>
                        <Trash2 className="w-4 h-4" /> Eliminar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      </StateHandler>
    </div>
  );
}
