import React from 'react';
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, FileQuestion, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StateHandlerProps {
  status: 'loading' | 'error' | 'empty' | 'success';
  loadingComponent?: React.ReactNode;
  errorComponent?: React.ReactNode;
  emptyComponent?: React.ReactNode;
  children: React.ReactNode;
}

export const StateHandler: React.FC<StateHandlerProps> = ({
  status,
  loadingComponent,
  errorComponent,
  emptyComponent,
  children,
}) => {
  if (status === 'loading') {
    return (
      loadingComponent || (
        <div className="space-y-4 w-full">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-64 w-full" />
          <div className="flex gap-4">
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
      )
    );
  }

  if (status === 'error') {
    return (
      errorComponent || (
        <div className="flex flex-col items-center justify-center p-8 w-full">
          <Alert variant="destructive" className="max-w-md">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription className="flex flex-col gap-4">
              <p>Ocurrió un error inesperado al cargar la información.</p>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => window.location.reload()}
                className="w-fit gap-2 border-destructive/50 hover:bg-destructive/10"
              >
                <RefreshCw className="h-3 w-3" />
                Reintentar
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      )
    );
  }

  if (status === 'empty') {
    return (
      emptyComponent || (
        <div className="flex flex-col items-center justify-center p-12 text-muted-foreground bg-zinc-50/50 dark:bg-zinc-900/50 border border-dashed rounded-xl w-full">
          <FileQuestion className="w-12 h-12 mb-4 opacity-20" />
          <p className="text-lg font-medium">No hay datos disponibles</p>
          <p className="text-sm">No se encontraron registros en este momento.</p>
        </div>
      )
    );
  }

  return <>{children}</>;
};
