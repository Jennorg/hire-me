'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { 
  Clock, 
  ArrowUpRight,
  Briefcase,
  Target,
  MoreHorizontal,
  RefreshCcw,
  Users
} from 'lucide-react';
import { StateHandler } from '@/components/shared/StateHandler';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useCandidates } from '@/modules/candidates/hooks/useCandidates';
import { useJobs } from '@/modules/jobs/hooks/useJobs';
import { supabase } from '@/lib/supabase/client';

export default function MetricsPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const { candidates, isLoading: isLoadingCandidates, error: candidatesError, refresh: refreshCandidates } = useCandidates();
  const { jobs, isLoading: isLoadingJobs, error: jobsError, refresh: refreshJobs } = useJobs();
  const [interviews, setInterviews] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [recruiters, setRecruiters] = useState<any[]>([]);
  const [isLoadingExtra, setIsLoadingExtra] = useState(true);

  const isLoading = isLoadingCandidates || isLoadingJobs || isLoadingExtra;
  const error = candidatesError || jobsError;

  const fetchExtraData = useCallback(async () => {
    try {
      setIsLoadingExtra(true);
      
      // 1. Fetch scheduled interviews
      const { data: interviewsData, error: interviewsError } = await supabase
        .from('interviews')
        .select('*')
        .eq('status', 'scheduled');
      if (interviewsError) throw interviewsError;
      setInterviews(interviewsData || []);

      // 2. Fetch last 5 audit logs
      const { data: logsData, error: logsError } = await supabase
        .from('audit_logs')
        .select('*')
        .order('changed_at', { ascending: false })
        .limit(5);
      if (logsError) throw logsError;
      setAuditLogs(logsData || []);

      // 3. Fetch recruiters for lookup
      const { data: recruitersData, error: recruitersError } = await supabase
        .from('recruiters')
        .select('id, full_name');
      if (recruitersError) throw recruitersError;
      setRecruiters(recruitersData || []);

    } catch (err) {
      console.error("Error loading extra metrics data:", err);
    } finally {
      setIsLoadingExtra(false);
    }
  }, []);

  useEffect(() => {
    fetchExtraData();
  }, [fetchExtraData]);

  const handleRefresh = async () => {
    await Promise.all([
      refreshCandidates(),
      refreshJobs(),
      fetchExtraData()
    ]);
  };

  // 1. Compute Stat Cards
  const activeCandidatesCount = candidates.filter(
    c => c.status !== 'Contratado' && c.status !== 'Rechazado'
  ).length;

  const interviewsCount = interviews.length;
  
  const pendingOffersCount = candidates.filter(
    c => c.status === 'Ofertado'
  ).length;

  // 2. Compute Job Metrics
  const [jobMetrics, setJobMetrics] = useState<any[]>([]);

  useEffect(() => {
    async function fetchJobMetrics() {
      const metrics = await Promise.all(jobs.map(async (job) => {
        const jobCandidates = candidates.filter((c: any) => c.job_id === job.id);
        const sourcingCount = jobCandidates.filter(c => c.status === 'Nuevo' || c.status === 'Revisión').length;
        const interviewCount = jobCandidates.filter(c => c.status === 'Entrevista').length;
        const testCount = jobCandidates.filter(c => c.status === 'Prueba Técnica').length;
        const offerCount = jobCandidates.filter(c => c.status === 'Ofertado' || c.status === 'Contratado').length;

        const totalCandidates = jobCandidates.length;
        const hiredOrOffered = jobCandidates.filter(c => c.status === 'Contratado' || c.status === 'Ofertado').length;
        const conversionPercent = totalCandidates > 0 ? Math.round((hiredOrOffered / totalCandidates) * 100) : 0;

        const owner = recruiters.find(r => r.id === job.recruiter_id)?.full_name || "Reclutador";

        // Fetch dynamic time to hire
        const { data: timeToHireData } = await supabase
          .rpc('get_job_average_time_to_hire', { job_id_param: job.id });
        
        const avgDays = timeToHireData && timeToHireData.length > 0 ? timeToHireData[0].avg_days : null;

        let jobStatus: "Activa" | "Pausada" | "Borrador" = "Activa";
        if (job.status === "Pausada") jobStatus = "Pausada";
        if (job.status === "Borrador" || job.status === "Cerrada") jobStatus = "Borrador";

        return {
          id: job.id || '',
          title: job.title,
          team: job.location || "Remoto",
          owner,
          totalCandidates,
          stages: [
            { name: "Sourcing", count: sourcingCount, color: "bg-blue-500" },
            { name: "Entrevista", count: interviewCount, color: "bg-purple-500" },
            { name: "Prueba", count: testCount, color: "bg-orange-500" },
            { name: "Oferta", count: offerCount, color: "bg-green-500" },
          ],
          timeToHire: avgDays ? `${avgDays} días` : "N/A",
          conversionRate: `${conversionPercent}%`,
          status: jobStatus
        };
      }));
      setJobMetrics(metrics);
    }
    
    if (jobs.length > 0) fetchJobMetrics();
  }, [jobs, candidates, recruiters]);

  // 3. Recent Activity Formatting
  const formatTime = (isoString: string) => {
    const diffMs = new Date().getTime() - new Date(isoString).getTime();
    const diffMins = Math.max(1, Math.floor(diffMs / 60000));
    if (diffMins < 60) {
      return `hace ${diffMins}m`;
    } else {
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) {
        return `hace ${diffHours}h`;
      } else {
        return `hace ${Math.floor(diffHours / 24)}d`;
      }
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return 'US';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  };

  const recentActivity = auditLogs.map(log => {
    const recruiterName = recruiters.find(r => r.id === log.changed_by)?.full_name || "Reclutador";
    let action = "realizó cambios en";
    let target = log.table_name;

    if (log.table_name === 'candidates') {
      const candidateName = candidates.find(c => c.id === log.record_id)?.name || 'Candidato';
      if (log.action === 'STATUS_CHANGE') {
        action = `movió a ${candidateName} a`;
        target = log.new_data?.status || 'Nuevo estado';
      } else if (log.action === 'INSERT') {
        action = `agregó al candidato`;
        target = candidateName;
      } else {
        action = `actualizó a`;
        target = candidateName;
      }
    } else if (log.table_name === 'jobs') {
      const jobTitle = jobs.find(j => j.id === log.record_id)?.title || 'Vacante';
      if (log.action === 'STATUS_CHANGE') {
        action = `actualizó la vacante ${jobTitle} a`;
        target = log.new_data?.status || 'Nuevo estado';
      } else if (log.action === 'INSERT') {
        action = `creó la vacante`;
        target = jobTitle;
      }
    }

    return {
      id: log.id,
      user: recruiterName,
      action,
      target,
      time: formatTime(log.changed_at),
      avatar: getInitials(recruiterName)
    };
  });

  // 4. Generate Pending Tasks Contextually
  const generatePendingTasks = () => {
    const tasks = [];
    
    const newCandidates = candidates.filter(c => c.status === 'Nuevo');
    if (newCandidates.length > 0) {
      tasks.push({
        id: 'task-1',
        label: `Revisar ${newCandidates.length} CVs nuevos`,
        sub: `${newCandidates[0].role || 'Candidato'} y otros`,
        urgent: newCandidates.length > 3
      });
    }

    const testCandidates = candidates.filter(c => c.status === 'Prueba Técnica');
    if (testCandidates.length > 0) {
      tasks.push({
        id: 'task-2',
        label: `Calificar prueba de ${testCandidates[0].name}`,
        sub: testCandidates[0].role || 'Prueba Técnica',
        urgent: true
      });
    }

    const offeredCandidates = candidates.filter(c => c.status === 'Ofertado');
    if (offeredCandidates.length > 0) {
      tasks.push({
        id: 'task-3',
        label: `Enviar oferta a ${offeredCandidates[0].name}`,
        sub: offeredCandidates[0].role || 'Candidato',
        urgent: false
      });
    }

    if (tasks.length === 0) {
      tasks.push(
        { id: 't-default-1', label: "Crear una nueva vacante", sub: "Expandir equipo", urgent: false },
        { id: 't-default-2', label: "Revisar pipeline general", sub: "Control semanal", urgent: false }
      );
    }

    return tasks;
  };

  const pendingTasks = generatePendingTasks();

  return (
    <div className="space-y-8 max-w-[1200px] mx-auto pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b pb-6 border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">Panel de Operaciones</h1>
          <p className="text-zinc-500 text-sm mt-1">Gestión activa de vacantes y flujo de trabajo del equipo.</p>
        </div>
        <div className="flex gap-2 items-center">
          <Button 
            variant="outline" 
            size="icon" 
            onClick={handleRefresh} 
            disabled={mounted ? isLoading : false}
            className="h-8 w-8 border-zinc-200 dark:border-zinc-800"
          >
            <RefreshCcw className={cn("w-4 h-4", (mounted && isLoading) && "animate-spin")} />
          </Button>

          <Button variant="outline" size="sm" className="font-bold h-8 border-zinc-200 dark:border-zinc-800">
            Reporte Semanal
          </Button>
        </div>
      </div>

      <StateHandler status={isLoading ? "loading" : error ? "error" : "success"}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Operational Stats */}
          <div className="lg:col-span-2 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatBox label="Candidatos Activos" value={String(activeCandidatesCount)} sub="En proceso hoy" />
              <StatBox label="Entrevistas" value={String(interviewsCount)} sub="Agendadas" />
              <StatBox label="Ofertas Pendientes" value={String(pendingOffersCount)} sub="Esperando respuesta" color="text-primary" />
            </div>

            <Card className="rounded-xl shadow-sm overflow-hidden border-zinc-200 dark:border-zinc-800">
              <CardHeader className="px-6 py-4 border-b flex flex-row items-center justify-between bg-zinc-50/50 dark:bg-zinc-800/50 space-y-0">
                <CardTitle className="text-sm font-bold uppercase tracking-wider text-zinc-500">Métricas por Vacante</CardTitle>
                <Link href="/jobs" className="text-xs text-primary font-bold hover:underline h-auto p-0">
                  Ver todas
                </Link>
              </CardHeader>
              <div className="divide-y dark:divide-zinc-800">
                {jobMetrics.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground text-sm">
                    No hay vacantes activas en este momento.
                  </div>
                ) : (
                  jobMetrics.map((job) => (
                    <div key={job.id} className="p-6 space-y-4">
                      <div className="flex items-start justify-between">
                        <div className="flex gap-4">
                          <div className="w-10 h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500">
                            <Briefcase className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-bold text-zinc-900 dark:text-zinc-100">{job.title}</h3>
                            <p className="text-xs text-zinc-500">{job.team} • Responsable: <span className="font-medium text-zinc-700 dark:text-zinc-300">{job.owner}</span></p>
                          </div>
                        </div>
                        <Badge variant={job.status === 'Borrador' ? "secondary" : "default"} className="text-[10px] font-bold uppercase bg-green-500/10 text-green-700 hover:bg-green-500/20 border-green-200">
                          {job.status}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="flex-1 h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden flex">
                          {job.stages.map((s: { name: string; count: number; color: string }, i: number) => (
                            <div 
                              key={i} 
                              className={cn("h-full", s.color)} 
                              style={{ width: `${job.totalCandidates > 0 ? (s.count / job.totalCandidates) * 100 : 0}%` }} 
                              title={`${s.name}: ${s.count}`}
                            />
                          ))}
                        </div>
                        <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">{job.totalCandidates}</span>
                      </div>

                      <div className="flex justify-between items-center pt-2">
                        <div className="flex gap-4">
                          <div className="flex items-center gap-1.5 text-zinc-500">
                            <Clock className="w-3.5 h-3.5" />
                            <span className="text-[11px] font-medium">{job.timeToHire} promedio</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-zinc-500">
                            <Target className="w-3.5 h-3.5" />
                            <span className="text-[11px] font-medium">{job.conversionRate} conversión</span>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-400 hover:text-zinc-900">
                          <MoreHorizontal className="w-5 h-5" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>

          {/* Real-time & Action Sidebar */}
          <div className="space-y-6">
            {/* Activity Log */}
            <Card className="p-5 space-y-4 border-zinc-200 dark:border-zinc-800 shadow-sm">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-zinc-500">Actividad Reciente</CardTitle>
              <div className="space-y-4">
                {recentActivity.length === 0 ? (
                  <div className="text-xs text-muted-foreground text-center py-6">
                    Sin actividad reciente registrada.
                  </div>
                ) : (
                  recentActivity.map((act) => (
                    <div key={act.id} className="flex gap-3 items-start">
                      <Avatar className="w-8 h-8 border dark:border-zinc-700">
                        <AvatarFallback className="text-[10px] font-bold">{act.avatar}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs leading-tight text-zinc-700 dark:text-zinc-300">
                          <span className="font-bold text-zinc-900 dark:text-zinc-100">{act.user}</span> {act.action} <span className="font-bold text-primary underline underline-offset-2 decoration-primary/30">{act.target}</span>
                        </p>
                        <span className="text-[10px] text-zinc-400 font-medium">{act.time}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <Button variant="secondary" size="sm" className="w-full text-[11px] font-bold text-zinc-500 hover:text-zinc-900 transition-colors">
                VER HISTORIAL COMPLETO
              </Button>
            </Card>

            <Card className="bg-primary/5 border-primary/10 p-5 space-y-4 shadow-none">
              <CardHeader className="p-0">
                <CardTitle className="text-sm font-bold text-primary uppercase tracking-wider">Tareas Pendientes</CardTitle>
              </CardHeader>
              <CardContent className="p-0 space-y-3">
                {pendingTasks.map((task) => (
                  <TaskItem key={task.id} label={task.label} sub={task.sub} urgent={task.urgent} />
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </StateHandler>
    </div>
  );
}

function StatBox({ label, value, sub, color }: { label: string, value: string, sub: string, color?: string }) {
  return (
    <Card className="p-5 shadow-sm border-zinc-200 dark:border-zinc-800">
      <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest leading-none mb-2">{label}</p>
      <h3 className={cn("text-3xl font-black tracking-tight", color || "text-zinc-900 dark:text-zinc-100")}>{value}</h3>
      <p className="text-xs text-zinc-500 font-medium mt-1">{sub}</p>
    </Card>
  );
}

function TaskItem({ label, sub, urgent }: { label: string, sub: string, urgent?: boolean }) {
  return (
    <div className="flex items-center justify-between group cursor-pointer">
      <div>
        <p className={cn("text-xs font-bold", urgent ? "text-red-600" : "text-zinc-700 dark:text-zinc-300")}>{label}</p>
        <p className="text-[10px] text-zinc-500">{sub}</p>
      </div>
      <ArrowUpRight className="w-4 h-4 text-zinc-300 group-hover:text-primary transition-colors" />
    </div>
  );
}
