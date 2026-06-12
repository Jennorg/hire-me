import React from 'react';
import { MoreHorizontal, ChevronRight, ChevronLeft, User, Briefcase, Star } from 'lucide-react';
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardFooter
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Candidate, CandidateStatus } from "../types";

const STAGES: CandidateStatus[] = [
  "Nuevo",
  "Revisión",
  "Entrevista",
  "Prueba Técnica",
  "Ofertado",
  "Contratado",
  "Rechazado"
];

interface CandidateKanbanProps {
  candidates: Candidate[];
  onMoveCandidate: (id: string, newStatus: CandidateStatus) => void;
  onViewProfile: (name: string) => void;
  onEditCandidate: (candidate: Candidate) => void;
}

export function CandidateKanban({ candidates, onMoveCandidate, onViewProfile, onEditCandidate }: CandidateKanbanProps) {
  const getCandidatesByStage = (stage: CandidateStatus) => {
    return candidates.filter(c => c.status === stage);
  };

  return (
    <div className="w-full overflow-x-auto pb-6 scrollbar-thin scrollbar-thumb-zinc-200 dark:scrollbar-thumb-zinc-800">
      <div className="flex gap-4 min-w-max px-1">
        {STAGES.map((stage) => {
          const stageCandidates = getCandidatesByStage(stage);
          return (
            <div 
              key={stage} 
              className="flex flex-col w-[300px] bg-zinc-50/50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-xl min-h-[65vh]"
            >
              <div className="p-4 flex items-center justify-between sticky top-0 bg-zinc-50/80 dark:bg-zinc-900/80 backdrop-blur-sm rounded-t-xl z-10 border-b border-zinc-100 dark:border-zinc-800/50">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">{stage}</h3>
                  <Badge variant="secondary" className="bg-zinc-200/50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 font-medium">
                    {stageCandidates.length}
                  </Badge>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-400">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </div>

              <div className="flex-1 px-3 py-4 space-y-3 overflow-y-auto max-h-[60vh]">
                {stageCandidates.map((candidate) => (
                  <CandidateCard 
                    key={candidate.id} 
                    candidate={candidate} 
                    onMove={(newStatus) => onMoveCandidate(candidate.id!, newStatus)}
                    onView={() => onViewProfile(candidate.name)}
                    onEdit={() => onEditCandidate(candidate)}
                  />
                ))}
                {stageCandidates.length === 0 && (
                  <div className="h-24 border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg flex items-center justify-center">
                    <p className="text-xs text-muted-foreground italic">Sin candidatos</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface CandidateCardProps {
  candidate: Candidate;
  onMove: (newStatus: CandidateStatus) => void;
  onView: () => void;
  onEdit: () => void;
}

function CandidateCard({ candidate, onMove, onView, onEdit }: CandidateCardProps) {
  const currentIndex = STAGES.indexOf(candidate.status);
  
  return (
    <Card className="shadow-sm border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all group">
      <CardHeader className="p-3 pb-2 space-y-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-sm truncate text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              {candidate.name}
            </h4>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-7 w-7 p-0 shrink-0">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuLabel>Acciones</DropdownMenuLabel>
              <DropdownMenuItem onClick={onView}>Ver perfil</DropdownMenuItem>
              <DropdownMenuItem onClick={onEdit}>Editar</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[10px] uppercase text-muted-foreground font-bold">Mover a</DropdownMenuLabel>
              {STAGES.filter(s => s !== candidate.status).map(stage => (
                <DropdownMenuItem key={stage} onClick={() => onMove(stage)}>
                  {stage}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex items-center gap-1.5 mt-1">
          <Briefcase className="w-3 h-3 text-muted-foreground" />
          <span className="text-[11px] text-muted-foreground truncate font-medium">
            {candidate.role}
          </span>
        </div>
      </CardHeader>
      
      <CardContent className="p-3 pt-0">
        <div className="flex items-center justify-between mt-2">
          <div className="flex items-center gap-1">
            <div className="w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center">
              <User className="w-3 h-3 text-zinc-500" />
            </div>
            <Badge variant="outline" className="h-5 text-[10px] px-1.5 py-0 bg-white dark:bg-zinc-950">
              ID: {candidate.id?.slice(0, 8)}
            </Badge>
          </div>
          <div className="flex items-center gap-1">
            <Star className={cn(
              "w-3 h-3",
              (candidate.score ?? 0) >= 90 ? "text-amber-500 fill-amber-500" : "text-zinc-300"
            )} />
            <span className={cn(
              "text-[11px] font-bold",
              (candidate.score ?? 0) >= 90 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"
            )}>
              {candidate.score ?? 0}
            </span>
          </div>
        </div>
      </CardContent>

      <CardFooter className="p-2 pt-0 flex gap-1 justify-end border-t border-zinc-50 dark:border-zinc-900 mt-1">
        {currentIndex > 0 && (
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-7 w-7 text-zinc-400 hover:text-zinc-600"
            onClick={() => onMove(STAGES[currentIndex - 1])}
            title={`Mover a ${STAGES[currentIndex - 1]}`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </Button>
        )}
        {currentIndex < STAGES.length - 1 && (
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-7 w-7 text-zinc-400 hover:text-zinc-600"
            onClick={() => onMove(STAGES[currentIndex + 1])}
            title={`Mover a ${STAGES[currentIndex + 1]}`}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
