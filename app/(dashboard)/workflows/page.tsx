import { StateHandler } from "@/components/shared/StateHandler";
import { GitBranch, Play, Settings, Zap, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function WorkflowsPage() {
  const workflows = [
    { id: 1, name: "Parsing de CV con Gemini", type: "AI Processing", status: "Activo", lastRun: "Hace 5 min" },
    { id: 2, name: "Notificación Slack - Nuevo Candidato", type: "Webhook", status: "Inactivo", lastRun: "Ayer" },
    { id: 3, name: "Agendamiento de Entrevistas", type: "n8n Flow", status: "Activo", lastRun: "Hace 2 horas" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Workflows</h1>
          <p className="text-muted-foreground text-sm">Automatiza flujos de trabajo con IA y n8n.</p>
        </div>
        <Button className="gap-2">
          <Zap className="w-4 h-4" />
          Nueva Automatización
        </Button>
      </div>

      <StateHandler status="success">
        <div className="space-y-4">
          {workflows.map((flow) => (
            <Card key={flow.id} className="group hover:border-primary/50 transition-colors border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-zinc-100 dark:bg-zinc-800 rounded-md group-hover:bg-primary/10 transition-colors">
                    <GitBranch className="w-5 h-5 text-zinc-600 dark:text-zinc-400 group-hover:text-primary transition-colors" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">{flow.name}</h3>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-xs text-muted-foreground">{flow.type}</span>
                      <span className="text-[10px] text-zinc-400">•</span>
                      <span className="text-xs text-muted-foreground">Última ejecución: {flow.lastRun}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 px-3">
                    <div className={`w-2 h-2 rounded-full ${flow.status === 'Activo' ? 'bg-green-500 animate-pulse' : 'bg-zinc-300'}`} />
                    <span className="text-xs font-medium">{flow.status}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-9 w-9 hover:text-green-600">
                      <Play className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-9 w-9">
                      <Settings className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-9 w-9">
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </StateHandler>
    </div>
  );
}
