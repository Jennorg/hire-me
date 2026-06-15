'use client';

import React, { useState, useEffect } from 'react';
import { 
  Upload, 
  FileText, 
  CheckCircle2, 
  Loader2, 
  AlertCircle, 
  Briefcase, 
  Trash2, 
  UserPlus, 
  Plus, 
  Mail, 
  User, 
  FileUp
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useJobs } from '@/modules/jobs/hooks/useJobs';
import { candidateService } from '../services/candidate.service';

interface RegistrationRow {
  id: string;
  dbId?: string;
  type: 'pdf';
  file: File | null;
  name: string;
  email: string;
  jobId: string;
  status: 'idle' | 'uploading' | 'parsing' | 'completed' | 'error';
  progress: number;
  errorMsg?: string;
  rawText?: string;
  analysis?: any;
  result?: {
    summary: string;
    classification: string;
    riskLevel: string;
    score: number;
  };
}

interface UnifiedCandidateRegistrationProps {
  onSuccess?: () => void;
}

export default function UnifiedCandidateRegistration({ onSuccess }: UnifiedCandidateRegistrationProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [rows, setRows] = useState<RegistrationRow[]>([]);
  const { jobs, isLoading: isLoadingJobs } = useJobs();
  const { toast } = useToast();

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
    const droppedFiles = Array.from(e.dataTransfer.files).filter(f => f.type === 'application/pdf');
    addPdfRows(droppedFiles);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files).filter(f => f.type === 'application/pdf');
      addPdfRows(selectedFiles);
    }
  };

  const parseCvImmediately = async (row: RegistrationRow) => {
    if (!row.file) return;

    try {
      const formData = new FormData();
      formData.append('file', row.file);

      // Simulate parsing progress
      let currentProgress = 15;
      const progressInterval = setInterval(() => {
        if (currentProgress < 90) {
          currentProgress += Math.floor(Math.random() * 8) + 4;
          setRows(prev => prev.map(r => 
            r.id === row.id && r.status === 'parsing'
              ? { ...r, progress: Math.min(currentProgress, 90) } 
              : r
          ));
        }
      }, 500);

      // Call lightweight info extraction API
      const response = await fetch('/api/candidates/extract-info', {
        method: 'POST',
        body: formData,
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Error al pre-procesar el CV");
      }

      const info = await response.json();

      setRows(prev => prev.map(r => r.id === row.id ? {
        ...r,
        name: info.name || r.name,
        email: info.email || '',
        rawText: info.rawText || '',
        status: 'idle', // Awaiting vacancy selection
        progress: 0,
      } : r));

    } catch (err: any) {
      console.error(`Error extracting info from CV ${row.id}:`, err);
      setRows(prev => prev.map(r => r.id === row.id ? {
        ...r,
        status: 'error',
        progress: 0,
        email: '',
        errorMsg: err.message || "Error al extraer información básica del CV."
      } : r));
      
      toast({
        title: "Error de lectura de CV",
        description: `No se pudo leer la información de: ${row.file?.name}. ${err.message || ""}`,
        variant: "destructive"
      });
    }
  };

  const addPdfRows = (filesList: File[]) => {
    if (filesList.length === 0) return;

    const newRows: RegistrationRow[] = filesList.map(file => {
      // Guess candidate name from filename (e.g. "CV_Juan_Perez.pdf" -> "Juan Perez")
      const baseName = file.name
        .replace(/\.[^/.]+$/, "") // Remove extension
        .replace(/^(cv|resume|curr?iculum|vitae)[-_\s]*/i, "") // Remove cv prefixes
        .replace(/[-_]/g, " ") // Replace dashes/underscores with space
        .replace(/\s+/g, " ") // Collapse spaces
        .trim();

      const capitalizedName = baseName
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');

      return {
        id: crypto.randomUUID(),
        type: 'pdf',
        file,
        name: capitalizedName || 'Candidato CV',
        email: 'Extrayendo...',
        jobId: '',
        status: 'parsing',
        progress: 15,
      };
    });

    setRows(prev => [...prev, ...newRows]);

    // Parse each of these new rows immediately (lightweight extraction)
    newRows.forEach(row => {
      parseCvImmediately(row);
    });
  };

  const removeRow = async (id: string) => {
    const row = rows.find(r => r.id === id);
    if (row && row.dbId) {
      try {
        await candidateService.delete(row.dbId);
        toast({
          title: "Candidato eliminado",
          description: `Se eliminó a ${row.name || 'candidato'} del sistema.`,
        });
      } catch (err) {
        console.error("Error deleting candidate:", err);
        toast({
          title: "Error al eliminar",
          description: "No se pudo eliminar el candidato de la base de datos.",
          variant: "destructive"
        });
        return; // Stop here and don't remove from UI list if DB delete failed
      }
    }
    setRows(prev => prev.filter(r => r.id !== id));
  };

  const updateRowField = (id: string, field: keyof RegistrationRow, value: any) => {
    setRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const handleJobChange = async (row: RegistrationRow, newJobId: string) => {
    if (!newJobId) {
      updateRowField(row.id, 'jobId', '');
      return;
    }

    // Update row state to parsing / recheck
    setRows(prev => prev.map(r => r.id === row.id ? {
      ...r,
      jobId: newJobId,
      status: 'parsing',
      progress: 20
    } : r));

    // Simulate progress during recheck
    let currentProgress = 20;
    const progressInterval = setInterval(() => {
      if (currentProgress < 90) {
        currentProgress += Math.floor(Math.random() * 8) + 4;
        setRows(prev => prev.map(r => 
          r.id === row.id && r.status === 'parsing'
            ? { ...r, progress: Math.min(currentProgress, 90) } 
            : r
        ));
      }
    }, 500);

    if (row.dbId) {
      // Already registered: trigger re-evaluation
      try {
        const response = await fetch('/api/candidates/re-evaluate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            candidateId: row.dbId,
            jobId: newJobId,
          }),
        });

        clearInterval(progressInterval);

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || "Error al re-evaluar el CV");
        }

        const candidate = await response.json();
        const insights = candidate.ai_insights?.[0] || {};

        setRows(prev => prev.map(r => r.id === row.id ? {
          ...r,
          status: 'completed',
          progress: 100,
          result: {
            summary: insights.summary || "CV re-evaluado exitosamente.",
            classification: insights.classification || "Senior",
            riskLevel: insights.risk_level || "Low",
            score: candidate.score || 0,
          }
        } : r));

        toast({
          title: "CV Re-evaluado",
          description: `Se recalculó el score para ${row.name || 'el candidato'} con la nueva vacante.`,
        });

      } catch (err: any) {
        clearInterval(progressInterval);
        console.error("Error re-evaluating candidate:", err);
        setRows(prev => prev.map(r => r.id === row.id ? {
          ...r,
          status: 'error',
          progress: 0,
          errorMsg: err.message || "Error al re-evaluar la vacante."
        } : r));

        toast({
          title: "Error de re-evaluación",
          description: `No se pudo recalcular el score: ${err.message || ""}`,
          variant: "destructive"
        });
      }
    } else {
      // NOT registered in DB yet: Run in-memory analysis only!
      try {
        const response = await fetch('/api/candidates/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            rawText: row.rawText || '',
            jobId: newJobId,
          }),
        });

        clearInterval(progressInterval);

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || "Error al analizar el CV");
        }

        const analysis = await response.json();
        
        // Calculate average score
        const avgScore = Math.round(
          Object.values(analysis.scores).reduce((sum: number, val: any) => sum + Number(val), 0) /
            Object.keys(analysis.scores).length
        );

        setRows(prev => prev.map(r => r.id === row.id ? {
          ...r,
          status: 'completed',
          progress: 100,
          analysis: analysis, // Store pre-calculated analysis in memory
          result: {
            summary: analysis.summary || "CV analizado correctamente.",
            classification: analysis.classification || "Senior",
            riskLevel: analysis.riskLevel || "Low",
            score: avgScore,
          }
        } : r));

        toast({
          title: "CV Analizado",
          description: `Se calculó el score de encaje para ${row.name} en memoria.`,
        });

      } catch (err: any) {
        clearInterval(progressInterval);
        console.error("Error analyzing candidate in-memory:", err);
        setRows(prev => prev.map(r => r.id === row.id ? {
          ...r,
          status: 'error',
          progress: 0,
          errorMsg: err.message || "Error al analizar el CV."
        } : r));

        toast({
          title: "Error de análisis",
          description: `No se pudo evaluar el CV: ${err.message || ""}`,
          variant: "destructive"
        });
      }
    }
  };

  const handleFinalize = async () => {
    // Check if there are any rows without a vacancy selected
    const unsavedRows = rows.filter(r => !r.dbId);
    const incompleteRows = unsavedRows.filter(r => !r.jobId);

    if (incompleteRows.length > 0) {
      toast({
        title: "Vacante requerida",
        description: "Por favor, selecciona una vacante para todos los candidatos antes de finalizar.",
        variant: "destructive",
      });
      return;
    }

    const rowsToRegister = unsavedRows.filter(r => r.jobId && r.status === 'completed');

    if (rowsToRegister.length === 0) {
      if (onSuccess) onSuccess();
      return;
    }

    // Set status to uploading for rows we are registering
    setRows(prev => prev.map(r => !r.dbId && r.jobId ? { ...r, status: 'uploading', progress: 15 } : r));

    try {
      await Promise.all(rowsToRegister.map(async (row) => {
        if (!row.file || !row.analysis) return;

        let currentProgress = 15;
        const progressInterval = setInterval(() => {
          if (currentProgress < 90) {
            currentProgress += 10;
            setRows(prev => prev.map(r => 
              r.id === row.id && r.status === 'uploading'
                ? { ...r, progress: currentProgress }
                : r
            ));
          }
        }, 300);

        try {
          const formData = new FormData();
          formData.append('file', row.file);
          formData.append('jobId', row.jobId);
          formData.append('name', row.name);
          formData.append('email', row.email);
          formData.append('analysis', JSON.stringify(row.analysis));

          const response = await fetch('/api/candidates/upload', {
            method: 'POST',
            body: formData,
          });

          clearInterval(progressInterval);

          if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || "Error al registrar candidato");
          }

          const candidate = await response.json();
          
          setRows(prev => prev.map(r => r.id === row.id ? {
            ...r,
            dbId: candidate.id,
            status: 'completed',
            progress: 100,
          } : r));

        } catch (err: any) {
          clearInterval(progressInterval);
          console.error(`Error finalizing candidate ${row.name}:`, err);
          setRows(prev => prev.map(r => r.id === row.id ? {
            ...r,
            status: 'error',
            progress: 0,
            errorMsg: err.message || "Error al registrar."
          } : r));
          throw err;
        }
      }));

      toast({
        title: "Registro exitoso",
        description: "Se han guardado todos los candidatos en el sistema.",
      });

      if (onSuccess) onSuccess();

    } catch (err: any) {
      toast({
        title: "Error al finalizar",
        description: "Hubo un problema al registrar algunos candidatos. Revisa la lista.",
        variant: "destructive",
      });
    }
  };

  const processRow = async (row: RegistrationRow) => {
    if (!row.jobId) return;

    // Set row state to uploading
    updateRowField(row.id, 'status', 'uploading');
    updateRowField(row.id, 'progress', 15);

    let currentProgress = 15;
    const progressInterval = setInterval(() => {
      if (currentProgress < 85) {
        currentProgress += Math.floor(Math.random() * 10) + 5;
        updateRowField(row.id, 'progress', Math.min(currentProgress, 85));
      }
    }, 450);

    try {
      if (row.file) {
        // Retry PDF flow: use candidates upload API with selected jobId
        const formData = new FormData();
        formData.append('file', row.file);
        formData.append('jobId', row.jobId);
        formData.append('name', row.name);
        formData.append('email', row.email);

        const response = await fetch('/api/candidates/upload', {
          method: 'POST',
          body: formData,
        });

        clearInterval(progressInterval);

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || "Error al procesar el CV");
        }

        const candidate = await response.json();
        const insights = candidate.ai_insights?.[0] || {};

        setRows(prev => prev.map(r => r.id === row.id ? {
          ...r,
          dbId: candidate.id,
          status: 'completed',
          progress: 100,
          name: candidate.name,
          email: candidate.email || r.email,
          result: {
            summary: insights.summary || "CV analizado correctamente.",
            classification: insights.classification || "Senior",
            riskLevel: insights.risk_level || "Low",
            score: candidate.score || 0,
          }
        } : r));
      }
    } catch (err: any) {
      clearInterval(progressInterval);
      console.error(`Error processing row ${row.id}:`, err);
      setRows(prev => prev.map(r => r.id === row.id ? {
        ...r,
        status: 'error',
        progress: 0,
        errorMsg: err.message || "Error al persistir en base de datos."
      } : r));
    }
  };

  const processAllPending = async () => {
    const pendingRows = rows.filter(r => r.status === 'idle' || r.status === 'error');
    const missingJobIds = pendingRows.filter(r => !r.jobId);

    if (missingJobIds.length > 0) {
      toast({
        title: "Vacante requerida",
        description: "Por favor, selecciona una vacante para todos los candidatos antes de procesar.",
        variant: "destructive",
      });
      return;
    }

    if (pendingRows.length === 0) return;

    // Process all in parallel (or sequential, but parallel is faster)
    await Promise.all(pendingRows.map(row => processRow(row)));

    toast({
      title: "Registro finalizado",
      description: "Se han procesado los candidatos de la lista.",
    });

    if (onSuccess) {
      onSuccess();
    }
  };

  const hasPending = rows.some(r => r.status === 'idle' || r.status === 'error');
  const hasRows = rows.length > 0;

  return (
    <div className="space-y-6">
      {/* 1. Drag & Drop Area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "w-full relative border-2 border-dashed rounded-xl p-8 transition-all flex flex-col items-center justify-center gap-3 text-center cursor-pointer",
          isDragging 
            ? "border-primary bg-primary/5 scale-[1.01]" 
            : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors"
        )}
      >
        <div className="p-3 bg-primary/10 rounded-full text-primary">
          <Upload className={cn("w-6 h-6", isDragging && "animate-bounce")} />
        </div>
        <div>
          <p className="text-sm font-semibold">Arrastra tus CVs aquí o haz clic para subir</p>
          <p className="text-xs text-muted-foreground mt-0.5">Formatos PDF (puedes subir varios a la vez)</p>
        </div>
        <input 
          type="file" 
          multiple 
          accept=".pdf" 
          className="absolute inset-0 opacity-0 cursor-pointer" 
          onChange={handleFileChange}
        />
      </div>

      {/* 2. Candidate Ingestion Table */}
      {hasRows ? (
        <Card className="border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-md">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 dark:bg-zinc-850/50 border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3.5 w-[140px]">Origen</th>
                    <th className="px-4 py-3.5 min-w-[200px]">Nombre</th>
                    <th className="px-4 py-3.5 min-w-[200px]">Correo</th>
                    <th className="px-4 py-3.5 min-w-[200px]">Vacante a Solicitar</th>
                    <th className="px-4 py-3.5 text-right w-[150px]">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
                  {rows.map((row) => {
                    const isCompleted = row.status === 'completed';
                    const isProcessing = row.status === 'uploading' || row.status === 'parsing';
                    const isError = row.status === 'error';

                    return (
                      <tr key={row.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30 transition-colors">
                        {/* 1. Origin Column */}
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-800 flex items-center gap-1.5 py-1">
                              <FileText className="w-3 h-3 text-blue-500" />
                              PDF CV
                            </Badge>
                          </div>
                        </td>

                        {/* 2. Name Column */}
                        <td className="px-4 py-3.5 align-middle">
                          {isCompleted ? (
                            <div className="font-semibold text-zinc-800 dark:text-zinc-200">{row.name}</div>
                          ) : (
                            <div className="space-y-1">
                              <Input
                                value={row.name}
                                onChange={(e) => updateRowField(row.id, 'name', e.target.value)}
                                placeholder="Nombre (Opcional)"
                                className="h-8 text-xs bg-background border-zinc-200 dark:border-zinc-800"
                                disabled={isProcessing}
                              />
                              <p className="text-[10px] text-muted-foreground italic truncate max-w-[180px]">
                                Archivo: {row.file?.name}
                              </p>
                            </div>
                          )}
                        </td>

                        {/* 3. Email Column */}
                        <td className="px-4 py-3.5 align-middle">
                          {isCompleted ? (
                            <div className="text-zinc-600 dark:text-zinc-400 text-xs">{row.email || '—'}</div>
                          ) : (
                            <Input
                              value={row.email}
                              onChange={(e) => updateRowField(row.id, 'email', e.target.value)}
                              placeholder="Correo (Opcional)"
                              type="email"
                              className="h-8 text-xs bg-background border-zinc-200 dark:border-zinc-800"
                              disabled={isProcessing}
                            />
                          )}
                        </td>

                        {/* 4. Vacancy Column */}
                        <td className="px-4 py-3.5 align-middle">
                          <select
                            value={row.jobId}
                            onChange={(e) => handleJobChange(row, e.target.value)}
                            disabled={isProcessing || isLoadingJobs}
                            className={cn(
                              "flex h-8 w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-background px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                              !row.jobId && "border-red-400 dark:border-red-900/50 bg-red-50/20"
                            )}
                          >
                            <option value="">-- Seleccionar vacante --</option>
                            {jobs.map((job) => (
                              <option key={job.id} value={job.id}>
                                {job.title}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* 5. Actions / Status Column */}
                        <td className="px-4 py-3.5 align-middle text-right">
                          <div className="flex items-center justify-end gap-2">
                            {isProcessing && (
                              <div className="flex items-center gap-2">
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                                <Progress value={row.progress} className="w-16 h-1.5" />
                              </div>
                            )}

                            {isCompleted && (
                              <div className="flex items-center gap-2">
                                {row.result && row.result.score > 0 && (
                                  <Badge variant="secondary" className="font-bold text-[10px]">
                                    Score: {row.result.score}/100
                                  </Badge>
                                )}
                                <span className="flex items-center gap-1 text-green-600 font-bold text-xs">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Listo
                                </span>
                              </div>
                            )}

                            {isError && (
                              <div className="flex items-center gap-1.5 text-destructive text-xs font-semibold" title={row.errorMsg}>
                                <AlertCircle className="w-3.5 h-3.5" />
                                Error
                              </div>
                            )}

                            {!isProcessing && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => removeRow(row.id)}
                                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/5 rounded-md"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Ingestion Table Footer */}
            <div className="p-4 bg-zinc-50 dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 flex justify-between items-center flex-wrap gap-3">
              <div className="text-xs text-muted-foreground">
                Total en lista: <span className="font-bold text-foreground">{rows.length}</span> candidato(s)
                {rows.some(r => r.status === 'completed') && (
                  <span> (procesados exitosamente)</span>
                )}
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setRows([])} 
                  disabled={rows.some(r => r.status === 'uploading')}
                  className="text-xs border-zinc-200 dark:border-zinc-800"
                >
                  Limpiar Lista
                </Button>
                {hasPending && (
                  <Button 
                    variant="secondary"
                    size="sm" 
                    onClick={processAllPending}
                    className="text-xs"
                  >
                    Reintentar Fallidos
                  </Button>
                )}
                <Button 
                  size="sm" 
                  onClick={handleFinalize}
                  disabled={rows.some(r => r.status === 'uploading' || r.status === 'parsing')}
                  className="text-xs shadow-sm bg-primary hover:bg-primary/95"
                >
                  Registrar y Finalizar
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col items-center justify-center p-12 border border-dashed rounded-xl bg-zinc-50/50 dark:bg-zinc-900/20 text-muted-foreground">
          <Upload className="w-8 h-8 mb-3 opacity-20 text-primary" />
          <p className="text-sm font-semibold">Lista vacía</p>
          <p className="text-xs text-center mt-1">Arrastra archivos PDF aquí para registrar candidatos.</p>
        </div>
      )}
    </div>
  );
}
