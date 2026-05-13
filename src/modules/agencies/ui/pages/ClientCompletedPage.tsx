/**
 * @file ClientCompletedPage.tsx
 *
 * Pantalla final que ve el cliente cuando ha terminado todas las
 * agencias. No requiere auth y no expone ningún dato (no recibe ya el
 * token).
 */
import React from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/shadcn/components/ui/card';

const ClientCompletedPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-muted/20 flex items-center justify-center px-4">
      <Card className="max-w-md w-full">
        <CardHeader className="items-center text-center">
          <div className="size-12 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center mb-2">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
          </div>
          <CardTitle>¡Proceso completado!</CardTitle>
          <CardDescription>
            Todos los documentos solicitados han sido enviados a su gestor.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-center text-muted-foreground space-y-3">
          <p>
            Su gestor recibirá una notificación con los documentos descargados y
            podrá continuar con su trámite.
          </p>
          <p>Ya puede cerrar esta ventana.</p>
          <div className="pt-3 flex items-center justify-center gap-2 text-xs">
            <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Inmolender — proceso seguro
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ClientCompletedPage;
