"use client";

import React, { useState } from "react";
import { Candidate, CandidateStatus } from "../types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Check,
  X,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Loader2,
  Brain,
  CalendarCheck,
  Code2,
  ChevronRight,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface AIApprovalInboxProps {
  candidates: Candidate[];
  onApprove: (id: string, nextStatus: CandidateStatus) => Promise<void> | void;
  onReject: (id: string) => Promise<void> | void;
}

/**
 * Determina la etapa sugerida para el candidato.
 *
 * Orden de prioridad:
 * 1. approval_suggested_stage de la BD (escrito por n8n con datos reales del análisis IA)
 * 2. Cálculo local de fallback basado en score + classification
 */
function getApprovalTarget(candidate: Candidate): CandidateStatus {
  // 1. Fuente primaria: lo que n8n escribió en la BD
  if (candidate.approval_suggested_stage) {
    return candidate.approval_suggested_stage;
  }

  // 2. Fallback local (cuando la tarjeta está en Revisión pero n8n no escribió la sugerencia)
  const insight = Array.isArray(candidate.ai_insights)
    ? candidate.ai_insights[0]
    : (candidate.ai_insights as any);

  const score = candidate.score ?? 0;
  const classification = insight?.classification;

  if (classification === "Senior" && score >= 70) return "Entrevista";
  if ((classification === "Semi-Senior" || classification === "Junior") && score >= 70)
    return "Prueba Técnica";

  return "Entrevista"; // default conservador
}

const stageButtonConfig: Record<
  string,
  { label: string; icon: React.ReactNode; className: string }
> = {
  Entrevista: {
    label: "Aprobar — Entrevista",
    icon: <CalendarCheck className="w-3.5 h-3.5" />,
    className: "bg-emerald-600 hover:bg-emerald-700 text-white",
  },
  "Prueba Técnica": {
    label: "Aprobar — Prueba Técnica",
    icon: <Code2 className="w-3.5 h-3.5" />,
    className: "bg-indigo-600 hover:bg-indigo-700 text-white",
  },
  Rechazado: {
    label: "Confirmar Descarte",
    icon: <X className="w-3.5 h-3.5" />,
    className: "bg-rose-600 hover:bg-rose-700 text-white",
  },
  Revisión: {
    label: "Mantener en Revisión",
    icon: <ChevronRight className="w-3.5 h-3.5" />,
    className: "bg-amber-500 hover:bg-amber-600 text-white",
  },
};

const riskConfig = {
  Low: {
    label: "Riesgo Bajo",
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800",
    icon: <TrendingDown className="w-3 h-3" />,
  },
  Medium: {
    label: "Riesgo Medio",
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800",
    icon: <TrendingUp className="w-3 h-3" />,
  },
  High: {
    label: "Riesgo Alto",
    color: "text-rose-600 dark:text-rose-400",
    bg: "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800",
    icon: <TrendingUp className="w-3 h-3" />,
  },
};

export const AIApprovalInbox: React.FC<AIApprovalInboxProps> = ({
  candidates,
  onApprove,
  onReject,
}) => {
  const [loadingId, setLoadingId] = useState<string | null>(null);

  // Mostrar candidatos en "Revisión" — tanto los que tienen approval_pending
  // (solicitud registrada por n8n) como los que la app puso en revisión.
  const pendingReview = candidates.filter((c) => c.status === "Revisión");

  if (pendingReview.length === 0) return null;

  const handleApprove = async (candidate: Candidate) => {
    if (!candidate.id) return;
    const target = getApprovalTarget(candidate);
    setLoadingId(candidate.id);
    try {
      await onApprove(candidate.id, target);
    } finally {
      setLoadingId(null);
    }
  };

  const handleReject = async (candidate: Candidate) => {
    if (!candidate.id) return;
    setLoadingId(`${candidate.id}-reject`);
    try {
      await onReject(candidate.id);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <section aria-label="Aprobaciones pendientes" className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3 px-1">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/30 shrink-0">
          <Brain className="w-4 h-4 text-amber-600 dark:text-amber-400" />
        </div>
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            Aprobaciones Pendientes
          </h2>
          <p className="text-xs text-muted-foreground">
            La IA analizó estos candidatos y requieren tu decisión
          </p>
        </div>
        <Badge
          variant="secondary"
          className="ml-auto bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border border-amber-200 dark:border-amber-800 shrink-0"
        >
          {pendingReview.length}
        </Badge>
      </div>

      {/* Info banner */}
      <Alert className="border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/10">
        <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
        <AlertDescription className="text-amber-700 dark:text-amber-300 text-sm">
          Al aprobar o rechazar, el candidato recibirá automáticamente una{" "}
          <strong>notificación por email</strong> (vía n8n).
        </AlertDescription>
      </Alert>

      {/* Grid de tarjetas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {pendingReview.map((candidate) => {
          const insight = Array.isArray(candidate.ai_insights)
            ? candidate.ai_insights[0]
            : (candidate.ai_insights as any);

          const isHighFit = (candidate.score ?? 0) > 75;
          let rawRiskLevel = isHighFit ? "Low" : (insight?.risk_level || "Low");
          if (rawRiskLevel.toLowerCase() === "low") rawRiskLevel = "Low";
          else if (rawRiskLevel.toLowerCase() === "medium") rawRiskLevel = "Medium";
          else if (rawRiskLevel.toLowerCase() === "high") rawRiskLevel = "High";
          
          const riskLevel = rawRiskLevel as keyof typeof riskConfig;
          const risk = riskLevel ? riskConfig[riskLevel] : null;

          // Etapa a la que se moverá si el reclutador aprueba
          const approvalTarget = getApprovalTarget(candidate);
          const btnConf =
            stageButtonConfig[approvalTarget] ?? stageButtonConfig["Entrevista"];

          // ¿La solicitud fue registrada por n8n (tiene approval_pending = true)?
          const fromN8n = candidate.approval_pending === true;

          const isLoading = loadingId === candidate.id;
          const isLoadingReject = loadingId === `${candidate.id}-reject`;
          const isBusy = isLoading || isLoadingReject;

          // Resumen: preferir el del campo approval_ai_summary (n8n) sobre el de ai_insights
          const displaySummary =
            candidate.approval_ai_summary ||
            insight?.summary ||
            null;

          return (
            <Card
              key={candidate.id}
              className={cn(
                "border shadow-sm overflow-hidden transition-all duration-200",
                "border-zinc-200 dark:border-zinc-800",
                "hover:border-amber-300 dark:hover:border-amber-700/50 hover:shadow-md",
                isBusy && "opacity-60 pointer-events-none"
              )}
            >
              <CardHeader className="pb-3 bg-zinc-50/70 dark:bg-zinc-800/30 border-b border-zinc-100 dark:border-zinc-800">
                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-sm font-semibold truncate">
                        {candidate.name}
                      </CardTitle>
                      {fromN8n && (
                        <Badge
                          variant="outline"
                          className="text-[9px] uppercase tracking-widest border-violet-300 text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/30 shrink-0"
                        >
                          n8n
                        </Badge>
                      )}
                    </div>
                    <CardDescription className="text-xs truncate">
                      {candidate.role}
                    </CardDescription>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <Badge
                      variant="secondary"
                      className={cn(
                        "text-xs font-bold tabular-nums",
                        (candidate.score ?? 0) >= 80
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                          : (candidate.score ?? 0) >= 60
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                          : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                      )}
                    >
                      Score: {candidate.score ?? 0}/100
                    </Badge>
                    {insight?.classification && (
                      <Badge
                        variant="outline"
                        className="text-[10px] uppercase tracking-wider font-medium"
                      >
                        {insight.classification}
                      </Badge>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-4 space-y-4">
                {/* Resumen */}
                {displaySummary && (
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2 italic leading-relaxed">
                    &ldquo;{displaySummary}&rdquo;
                  </p>
                )}

                {/* Sugerencias de la IA */}
                {insight?.suggestions && insight.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {(insight.suggestions as string[]).slice(0, 3).map((s, i) => (
                      <Badge
                        key={i}
                        variant="outline"
                        className="text-[11px] bg-zinc-50 dark:bg-zinc-900/50 font-normal text-zinc-600 dark:text-zinc-400 max-w-[200px] truncate"
                      >
                        {s}
                      </Badge>
                    ))}
                    {insight.suggestions.length > 3 && (
                      <Badge variant="outline" className="text-[11px] font-normal text-zinc-400">
                        +{insight.suggestions.length - 3} más
                      </Badge>
                    )}
                  </div>
                )}

                {/* Timestamp de solicitud n8n */}
                {candidate.approval_requested_at && (
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>
                      Solicitud registrada:{" "}
                      {new Date(candidate.approval_requested_at).toLocaleString("es-ES", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                )}

                {/* Footer: riesgo + acciones */}
                <div className="flex items-center justify-between pt-3 border-t border-zinc-100 dark:border-zinc-800 gap-2">
                  {/* Nivel de riesgo */}
                  {risk ? (
                    <div
                      className={cn(
                        "flex items-center gap-1.5 text-xs px-2 py-1 rounded-full border",
                        risk.bg
                      )}
                    >
                      <span className={risk.color}>{risk.icon}</span>
                      <span className={cn("font-medium", risk.color)}>{risk.label}</span>
                    </div>
                  ) : (
                    <div />
                  )}

                  {/* Botones de acción */}
                  <div className="flex items-center gap-2">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 w-8 p-0 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 hover:border-rose-200 dark:hover:border-rose-800 transition-colors"
                            onClick={() => handleReject(candidate)}
                            disabled={isBusy}
                            aria-label={`Rechazar a ${candidate.name}`}
                          >
                            {isLoadingReject ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <X className="w-4 h-4" />
                            )}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top">
                          <p className="font-medium">Rechazar candidato</p>
                          <p className="text-xs text-muted-foreground">
                            Se enviará email de descarte automáticamente
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>

                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="sm"
                            className={cn("h-8 gap-1.5 text-xs font-medium", btnConf.className)}
                            onClick={() => handleApprove(candidate)}
                            disabled={isBusy}
                            aria-label={`Aprobar a ${candidate.name} para ${approvalTarget}`}
                          >
                            {isLoading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              btnConf.icon
                            )}
                            {btnConf.label}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="top">
                          <p className="font-medium">
                            Sugerido por la IA:{" "}
                            <span className="text-primary">{approvalTarget}</span>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            El candidato recibirá un email de confirmación
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </div>

                {/* Indicador de integración */}
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Brain className="w-3 h-3 shrink-0 text-violet-500" />
                  <span>
                    Etapa sugerida por IA:{" "}
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      {approvalTarget}
                    </span>
                    {fromN8n
                      ? " · Registrado por n8n"
                      : " · Calculado localmente"}
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
};
