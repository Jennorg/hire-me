'use client';

import { useState, useEffect } from "react";
import { StateHandler } from "@/components/shared/StateHandler";
import { 
  UserPlus, 
  Search, 
  Filter, 
  MoreHorizontal, 
  Eye, 
  Edit, 
  Trash2, 
  LayoutGrid, 
  List,
  RefreshCcw,
  FileUp,
  User,
  Calendar,
  CalendarClock
} from "lucide-react";
import UnifiedCandidateRegistration from "@/modules/candidates/components/UnifiedCandidateRegistration";
import { CandidateKanban } from "@/modules/candidates/components/CandidateKanban";
import { CandidateForm } from "@/modules/candidates/components/CandidateForm";
import { AIApprovalInbox } from "@/modules/candidates/components/AIApprovalInbox";
import { useCandidates } from "@/modules/candidates/hooks/useCandidates";
import { useJobs } from "@/modules/jobs/hooks/useJobs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Candidate, CandidateStatus } from "@/modules/candidates/types";

export default function CandidatesPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState<Candidate | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "kanban">("kanban");
  const { candidates, isLoading: isLoadingCandidates, error: candidatesError, updateCandidateStatus, refresh } = useCandidates();
  const { jobs, isLoading: isLoadingJobs } = useJobs();
  const [selectedJobId, setSelectedJobId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const { toast } = useToast();

  const isLoading = isLoadingCandidates || isLoadingJobs;
  const error = candidatesError;

  const handleViewProfile = (name: string) => {
    toast({
      title: "Cargando perfil",
      description: `Abriendo el perfil detallado de ${name}...`,
    });
  };

  const handleEdit = (candidate: Candidate) => {
    setEditingCandidate(candidate);
    setIsModalOpen(true);
  };

  const handleNew = () => {
    setEditingCandidate(null);
    setIsModalOpen(true);
  };

  const handleSuccess = () => {
    setIsModalOpen(false);
    setEditingCandidate(null);
    refresh();
  };

  const [schedulingCandidateId, setSchedulingCandidateId] = useState<string | null>(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [schedulingMethod, setSchedulingMethod] = useState<"auto" | "manual">("auto");
  const [scheduledAt, setScheduledAt] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [isSubmittingSchedule, setIsSubmittingSchedule] = useState(false);

  const handleMoveCandidate = async (id: string, status: CandidateStatus) => {
    if (status === "Entrevista") {
      setSchedulingCandidateId(id);
      setSchedulingMethod("auto");
      setScheduledAt("");
      setMeetingLink("");
      setShowScheduleModal(true);
    } else {
      try {
        await updateCandidateStatus(id, status);
        toast({
          title: "Estado actualizado",
          description: `El candidato ha sido movido a la etapa de ${status}.`,
        });
      } catch (err) {
        toast({
          title: "Error",
          description: "No se pudo actualizar el estado del candidato.",
          variant: "destructive",
        });
      }
    }
  };

  const confirmScheduling = async () => {
    if (!schedulingCandidateId) return;
    setIsSubmittingSchedule(true);
    try {
      if (schedulingMethod === "manual") {
        if (!scheduledAt) {
          toast({
            title: "Fecha requerida",
            description: "Por favor selecciona una fecha y hora para la entrevista.",
            variant: "destructive",
          });
          setIsSubmittingSchedule(false);
          return;
        }
        await updateCandidateStatus(
          schedulingCandidateId,
          "Entrevista",
          new Date(scheduledAt).toISOString(),
          meetingLink || null
        );
      } else {
        await updateCandidateStatus(schedulingCandidateId, "Entrevista");
      }
      setShowScheduleModal(false);
      setSchedulingCandidateId(null);
      setScheduledAt("");
      setMeetingLink("");
    } catch (err) {
      toast({
        title: "Error al agendar",
        description: "Ocurrió un problema al agendar la entrevista.",
        variant: "destructive",
      });
    } finally {
      setIsSubmittingSchedule(false);
    }
  };

  const handleApprove = async (id: string, status: CandidateStatus) => {
    await handleMoveCandidate(id, status);
  };

  const handleReject = async (id: string) => {
    try {
      await updateCandidateStatus(id, "Rechazado");
      toast({
        title: "Candidato rechazado",
        description: "El candidato ha sido movido a la lista de descartados.",
      });
    } catch (err) {
      toast({
        title: "Error",
        description: "No se pudo actualizar el estado del candidato.",
        variant: "destructive",
      });
    }
  };

  const filteredCandidates = candidates.filter(candidate => {
    const matchesSearch = 
      candidate.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      candidate.role.toLowerCase().includes(searchQuery.toLowerCase());
    
    const candidateJobId = (candidate as any).job_id;
    const matchesJob = selectedJobId === "all" || candidateJobId === selectedJobId;
    
    return matchesSearch && matchesJob;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Candidatos</h1>
          <p className="text-muted-foreground text-sm">Gestiona y analiza los perfiles de los aplicantes con IA.</p>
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

          <div className="hidden md:flex items-center bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg border border-zinc-200 dark:border-zinc-700">
            <Button 
              variant={viewMode === "kanban" ? "secondary" : "ghost"} 
              size="sm" 
              className={cn("h-8 gap-2", viewMode === "kanban" && "bg-white dark:bg-zinc-950 shadow-sm")}
              onClick={() => setViewMode("kanban")}
            >
              <LayoutGrid className="w-4 h-4" />
              Tablero
            </Button>
            <Button 
              variant={viewMode === "table" ? "secondary" : "ghost"} 
              size="sm" 
              className={cn("h-8 gap-2", viewMode === "table" && "bg-white dark:bg-zinc-950 shadow-sm")}
              onClick={() => setViewMode("table")}
            >
              <List className="w-4 h-4" />
              Lista
            </Button>
          </div>

          <Dialog open={isModalOpen} onOpenChange={(open) => {
            setIsModalOpen(open);
            if (!open) setEditingCandidate(null);
          }}>
            <Button onClick={handleNew} className="gap-2 shadow-sm">
              <UserPlus className="w-4 h-4" />
              Nuevo Candidato
            </Button>
            <DialogContent className={cn("max-h-[90vh] overflow-y-auto transition-all", editingCandidate ? "max-w-2xl" : "max-w-4xl")}>
              <DialogHeader>
                <DialogTitle>
                  {editingCandidate ? `Editar Candidato: ${editingCandidate.name}` : "Registrar Candidatos"}
                </DialogTitle>
              </DialogHeader>
              
              <div className="mt-4">
                {editingCandidate ? (
                  <CandidateForm onSuccess={handleSuccess} initialData={editingCandidate} />
                ) : (
                  <UnifiedCandidateRegistration onSuccess={handleSuccess} />
                )}
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4 p-4 bg-white dark:bg-zinc-900 border rounded-xl shadow-sm border-zinc-200 dark:border-zinc-800">
        <div className="flex-1 w-full relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Buscar por nombre o puesto..." 
            className="pl-10 h-10 border-zinc-200 dark:border-zinc-800 w-full"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="flex h-10 w-full sm:w-[220px] rounded-md border border-zinc-200 dark:border-zinc-800 bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="all">Todas las vacantes</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!isLoading && !error && (
        <AIApprovalInbox 
          candidates={candidates} 
          onApprove={handleApprove} 
          onReject={handleReject} 
        />
      )}

      <StateHandler 
        status={isLoading ? "loading" : error ? "error" : filteredCandidates.length === 0 ? "empty" : "success"}
        emptyComponent={
          candidates.length > 0 && filteredCandidates.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-muted-foreground bg-zinc-50/50 dark:bg-zinc-900/50 border border-dashed rounded-xl w-full">
              <Filter className="w-12 h-12 mb-4 opacity-20" />
              <p className="text-lg font-medium">Sin resultados</p>
              <p className="text-sm">No se encontraron candidatos que coincidan con los filtros aplicados.</p>
            </div>
          ) : undefined
        }
      >
        {viewMode === "table" ? (
          <div className="border rounded-xl overflow-hidden bg-white dark:bg-zinc-900 shadow-sm border-zinc-200 dark:border-zinc-800">
            <Table>
              <TableHeader>
                <TableRow className="bg-zinc-50/50 dark:bg-zinc-800/50">
                  <TableHead className="px-6 py-4 font-semibold text-zinc-900 dark:text-zinc-100">Nombre</TableHead>
                  <TableHead className="px-6 py-4 font-semibold text-zinc-900 dark:text-zinc-100">Posición</TableHead>
                  <TableHead className="px-6 py-4 font-semibold text-center text-zinc-900 dark:text-zinc-100">IA Score</TableHead>
                  <TableHead className="px-6 py-4 font-semibold text-zinc-900 dark:text-zinc-100">Estado</TableHead>
                  <TableHead className="px-6 py-4 font-semibold text-right text-zinc-900 dark:text-zinc-100">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCandidates.map((c) => (
                  <TableRow key={c.id} className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/50 transition-colors border-zinc-100 dark:border-zinc-800">
                    <TableCell className="px-6 py-4 font-medium">{c.name}</TableCell>
                    <TableCell className="px-6 py-4 text-muted-foreground">{c.role}</TableCell>
                    <TableCell className="px-6 py-4 text-center">
                      <Badge variant="secondary" className={cn(
                        "font-bold px-2.5 py-0.5 rounded-full",
                        (c.score ?? 0) >= 90 
                          ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border border-green-200 dark:border-green-800" 
                          : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border border-blue-200 dark:border-blue-800"
                      )}>
                        {c.score ?? 0}/100
                      </Badge>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <Badge variant="outline" className="font-medium bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700">
                        {c.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-6 py-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                          <DropdownMenuItem onClick={() => handleViewProfile(c.name)} className="gap-2">
                            <Eye className="w-4 h-4" /> Ver perfil
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEdit(c)} className="gap-2">
                            <Edit className="w-4 h-4" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="gap-2 text-destructive focus:text-destructive">
                            <Trash2 className="w-4 h-4" /> Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <CandidateKanban 
            candidates={filteredCandidates} 
            onMoveCandidate={handleMoveCandidate}
            onViewProfile={handleViewProfile}
            onEditCandidate={handleEdit}
          />
        )}
      </StateHandler>

      <Dialog open={showScheduleModal} onOpenChange={(open) => {
        setShowScheduleModal(open);
        if (!open) {
          setSchedulingCandidateId(null);
          setScheduledAt("");
          setMeetingLink("");
        }
      }}>
        <DialogContent className="max-w-md rounded-2xl p-6 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              Programar Entrevista
            </DialogTitle>
            <p className="text-xs text-muted-foreground">
              Define cómo deseas coordinar la agenda del candidato.
            </p>
          </DialogHeader>

          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">Método de Agendamiento</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSchedulingMethod("auto")}
                  className={cn(
                    "p-4 rounded-xl border text-left flex flex-col gap-2 transition-all text-xs font-semibold",
                    schedulingMethod === "auto"
                      ? "border-primary bg-primary/5 ring-1 ring-primary text-primary"
                      : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-950"
                  )}
                >
                  <Calendar className={cn("w-5 h-5", schedulingMethod === "auto" ? "text-primary" : "text-zinc-400 dark:text-zinc-500")} />
                  <span className="font-bold">Autoprogramación</span>
                  <span className="text-[10px] font-normal text-muted-foreground mt-0.5">
                    El candidato elige su horario según tu disponibilidad.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSchedulingMethod("manual")}
                  className={cn(
                    "p-4 rounded-xl border text-left flex flex-col gap-2 transition-all text-xs font-semibold",
                    schedulingMethod === "manual"
                      ? "border-primary bg-primary/5 ring-1 ring-primary text-primary"
                      : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-950"
                  )}
                >
                  <CalendarClock className={cn("w-5 h-5", schedulingMethod === "manual" ? "text-primary" : "text-zinc-400 dark:text-zinc-500")} />
                  <span className="font-bold">Agendamiento manual</span>
                  <span className="text-[10px] font-normal text-muted-foreground mt-0.5">
                    Ingresar fecha/hora y enlace de reunión específicos ahora.
                  </span>
                </button>
              </div>
            </div>

            {schedulingMethod === "manual" && (
              <div className="space-y-3 pt-2 animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="space-y-1.5">
                  <label htmlFor="scheduledAt" className="text-xs font-bold uppercase tracking-wider text-zinc-400">Fecha y Hora</label>
                  <Input
                    id="scheduledAt"
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="h-10 rounded-xl border-zinc-200 dark:border-zinc-800"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="meetingLink" className="text-xs font-bold uppercase tracking-wider text-zinc-400">Enlace de Reunión (Opcional)</label>
                  <Input
                    id="meetingLink"
                    type="url"
                    placeholder="https://meet.google.com/abc-defg-hij"
                    value={meetingLink}
                    onChange={(e) => setMeetingLink(e.target.value)}
                    className="h-10 rounded-xl border-zinc-200 dark:border-zinc-800"
                  />
                </div>
              </div>
            )}

            {schedulingMethod === "auto" && (
              <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/50 dark:border-zinc-800/50 rounded-xl text-[11px] leading-relaxed text-muted-foreground">
                Se enviará automáticamente un correo electrónico al candidato invitándole a seleccionar un horario libre a través de la disponibilidad de tu calendario sincronizado.
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t dark:border-zinc-800">
              <Button
                variant="outline"
                onClick={() => {
                  setShowScheduleModal(false);
                  setSchedulingCandidateId(null);
                }}
                disabled={isSubmittingSchedule}
                className="h-9 rounded-xl border-zinc-200 dark:border-zinc-800 text-xs"
              >
                Cancelar
              </Button>
              <Button
                onClick={confirmScheduling}
                disabled={isSubmittingSchedule}
                className="h-9 rounded-xl bg-primary hover:bg-primary/95 text-xs shadow-sm"
              >
                Confirmar y Mover
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
