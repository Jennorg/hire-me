'use client';

import React, { useState, useEffect } from 'react';
import { Upload, FileText, CheckCircle2, Loader2, AlertCircle, Briefcase } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useJobs } from '@/modules/jobs/hooks/useJobs';

interface FileProgress {
  name: string;
  progress: number;
  status: 'uploading' | 'parsing' | 'completed' | 'error';
  result?: {
    summary: string;
    classification: string;
    riskLevel: string;
  };
}

interface BulkIngestionProps {
  onSuccess?: () => void;
}

export default function BulkIngestion({ onSuccess }: BulkIngestionProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [files, setFiles] = useState<FileProgress[]>([]);
  const { jobs, isLoading: isLoadingJobs } = useJobs();
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const { toast } = useToast();

  // Set initial selected job to the first active job if available
  useEffect(() => {
    if (jobs.length > 0 && !selectedJobId) {
      setSelectedJobId(jobs[0].id || "");
    }
  }, [jobs, selectedJobId]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    if (!selectedJobId) {
      toast({
        title: "Vacante requerida",
        description: "Por favor, selecciona una vacante antes de cargar archivos.",
        variant: "destructive",
      });
      return;
    }

    const droppedFiles = Array.from(e.dataTransfer.files).filter(f => f.type === 'application/pdf');
    processFiles(droppedFiles);
  };

  const processFiles = (newFiles: File[]) => {
    if (newFiles.length === 0) return;
    if (!selectedJobId) {
      toast({
        title: "Vacante requerida",
        description: "Por favor, selecciona una vacante antes de cargar archivos.",
        variant: "destructive",
      });
      return;
    }

    const newFileEntries: FileProgress[] = newFiles.map(f => ({
      name: f.name,
      progress: 0,
      status: 'uploading'
    }));

    setFiles(prev => [...newFileEntries, ...prev]);

    newFiles.forEach((file) => {
      uploadFile(file, selectedJobId);
    });
  };

  const uploadFile = async (file: File, jobId: string) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('jobId', jobId);

      // Start upload progress animation
      setFiles(prev => prev.map(f => 
        f.name === file.name ? { ...f, progress: 15, status: 'uploading' } : f
      ));

      let currentProgress = 15;
      const progressInterval = setInterval(() => {
        if (currentProgress < 85) {
          currentProgress += Math.floor(Math.random() * 10) + 5;
          setFiles(prev => prev.map(f => 
            f.name === file.name ? { ...f, progress: Math.min(currentProgress, 85) } : f
          ));
        }
      }, 400);

      const response = await fetch('/api/candidates/upload', {
        method: 'POST',
        body: formData,
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Error al procesar el CV");
      }

      const candidate = await response.json();

      setFiles(prev => prev.map(f => 
        f.name === file.name ? { 
          ...f, 
          progress: 100,
          status: 'completed',
          result: {
            summary: candidate.ai_insights?.[0]?.summary || "CV analizado correctamente.",
            classification: candidate.ai_insights?.[0]?.classification || "Senior",
            riskLevel: (candidate.score || 0) > 75 ? "Low" : (candidate.ai_insights?.[0]?.risk_level || "Low")
          }
        } : f
      ));

      toast({
        title: "CV Guardado",
        description: `Candidato ${candidate.name} añadido con éxito.`,
      });

      // Notify parent to refresh board/list
      if (onSuccess) {
        onSuccess();
      }

    } catch (error: any) {
      console.error("Upload error:", error);
      setFiles(prev => prev.map(f => 
        f.name === file.name ? { ...f, status: 'error' } : f
      ));
      toast({
        title: "Error al procesar CV",
        description: error.message || "No se pudo persistir el candidato en la base de datos.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Vacancy selector */}
      <div className="space-y-2">
        <label className="text-sm font-semibold flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
          <Briefcase className="w-4 h-4 text-primary" />
          Seleccionar Vacante Objetivo
        </label>
        <select
          value={selectedJobId}
          onChange={(e) => setSelectedJobId(e.target.value)}
          disabled={isLoadingJobs}
          className="flex h-10 w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoadingJobs ? (
            <option>Cargando vacantes...</option>
          ) : jobs.length === 0 ? (
            <option value="">No hay vacantes activas. Crea una primero.</option>
          ) : (
            jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title} ({job.location})
              </option>
            ))
          )}
        </select>
      </div>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative border-2 border-dashed rounded-xl p-12 transition-all flex flex-col items-center justify-center gap-4 text-center",
          !selectedJobId && "opacity-50 cursor-not-allowed",
          isDragging 
            ? "border-primary bg-primary/5 scale-[1.01]" 
            : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
        )}
      >
        <div className="p-4 bg-primary/10 rounded-full">
          <Upload className={cn("w-8 h-8 text-primary", isDragging && "animate-bounce")} />
        </div>
        <div>
          <p className="text-lg font-semibold">Suelta tus CVs aquí</p>
          <p className="text-sm text-muted-foreground">Solo archivos PDF (ilimitados)</p>
        </div>
        {selectedJobId && (
          <input 
            type="file" 
            multiple 
            accept=".pdf" 
            className="absolute inset-0 opacity-0 cursor-pointer" 
            onChange={(e) => e.target.files && processFiles(Array.from(e.target.files))}
          />
        )}
      </div>

      {files.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Procesamiento en curso</h2>
          <div className="grid grid-cols-1 gap-4 max-h-[40vh] overflow-y-auto pr-1">
            {files.map((file, i) => (
              <Card key={i} className="overflow-hidden border-zinc-200 dark:border-zinc-800">
                <CardContent className="p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-zinc-400" />
                      <span className="font-medium text-sm truncate max-w-[220px]">{file.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {file.status === 'uploading' && <Badge variant="outline" className="animate-pulse">Subiendo...</Badge>}
                      {file.status === 'parsing' && (
                        <div className="flex items-center gap-2">
                          <Loader2 className="w-3 h-3 animate-spin text-primary" />
                          <Badge variant="secondary" className="text-primary">IA en proceso...</Badge>
                        </div>
                      )}
                      {file.status === 'completed' && (
                        <div className="flex items-center gap-1 text-green-600">
                          <CheckCircle2 className="w-4 h-4" />
                          <span className="text-xs font-bold uppercase tracking-wider">Guardado</span>
                        </div>
                      )}
                      {file.status === 'error' && (
                        <div className="flex items-center gap-1 text-destructive">
                          <AlertCircle className="w-4 h-4" />
                          <span className="text-xs font-bold uppercase tracking-wider">Error</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {(file.status === 'uploading' || file.status === 'parsing') && (
                    <Progress value={file.progress} className="h-1.5" />
                  )}

                  {file.status === 'completed' && file.result && (
                    <div className="mt-2 grid grid-cols-3 gap-4 p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-md border border-zinc-100 dark:border-zinc-800">
                      <div className="col-span-2">
                        <p className="text-[10px] uppercase font-bold text-zinc-400">Resumen IA</p>
                        <p className="text-xs mt-1 text-zinc-600 dark:text-zinc-300 leading-relaxed italic">
                          &quot;{file.result.summary}&quot;
                        </p>
                      </div>
                      <div className="flex flex-col gap-2">
                        <div>
                          <p className="text-[10px] uppercase font-bold text-zinc-400">Nivel</p>
                          <Badge variant="secondary" className="text-[10px] h-5 py-0">
                            {file.result.classification}
                          </Badge>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase font-bold text-zinc-400">Riesgo</p>
                          <Badge 
                            variant="outline" 
                            className={cn(
                              "text-[10px] h-5 py-0",
                              file.result.riskLevel.toLowerCase() === 'low' ? 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950/20 dark:text-green-400 dark:border-green-800' : 
                              file.result.riskLevel.toLowerCase() === 'medium' ? 'bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-950/20 dark:text-yellow-400 dark:border-yellow-800' :
                              'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/20 dark:text-red-400 dark:border-red-800'
                            )}
                          >
                            {file.result.riskLevel}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
