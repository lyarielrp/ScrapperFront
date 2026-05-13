/**
 * @file CirbeAwaitingReport.tsx
 *
 * Pantalla que se muestra al cliente tras confirmar el PIN de CIRBE
 * mientras el Banco de España genera el informe. El componente realiza
 * polling al endpoint de status cada 30 s y avanza automáticamente
 * cuando el informe está listo.
 *
 * @module modules/agencies/ui/components/cirbe
 */
import { Hourglass, RadioTower } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shadcn/components/ui/card';
import { Button } from '@/shadcn/components/ui/button';
import { usePolling } from '@/modules/agencies/ui/hooks/usePolling';
import type { CirbeStatusResponse } from '@/modules/agencies/domain/types';

export interface CirbeAwaitingReportProps {
  /** Función que ejecuta una pasada del polling (devuelta por useCirbeFlow). */
  fetchStatus: () => Promise<CirbeStatusResponse>;
  /** Llamado cuando se agotan los intentos. */
  onTimeout?: () => void;
  /** Llamado cuando el cliente decide salir y "ver más tarde". */
  onLeave?: () => void;
}

export function CirbeAwaitingReport({
  fetchStatus,
  onTimeout,
  onLeave,
}: CirbeAwaitingReportProps) {
  const polling = usePolling<CirbeStatusResponse>({
    fetcher: fetchStatus,
    intervalMs: 30_000,
    maxAttempts: 60,
    shouldStop: (s) => s.status === 'completed' || s.status === 'failed',
    onTimeout,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Hourglass className="h-5 w-5 animate-pulse text-primary" aria-hidden />
          Esperando al Banco de España
        </CardTitle>
        <CardDescription>
          Su solicitud ha sido registrada correctamente. El Banco de España
          generará su informe CIRBE en breve.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm leading-relaxed text-muted-foreground">
          La generación del informe puede tardar varios minutos, en algunos casos
          incluso unas horas. Esta página se actualizará automáticamente
          cuando esté listo. Puede mantenerla abierta o volver más tarde.
        </p>

        <div
          className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground"
          aria-live="polite"
        >
          <RadioTower className="h-4 w-4 text-primary" aria-hidden />
          {polling.isPolling
            ? `Comprobando estado… (intento ${polling.attempts})`
            : 'Polling pausado.'}
        </div>

        {polling.error != null && (
          <p
            role="alert"
            className="text-xs text-warning-foreground/90"
          >
            Hubo un fallo temporal en la última comprobación. Reintentando
            automáticamente…
          </p>
        )}

        {onLeave && (
          <div className="flex justify-end pt-2">
            <Button variant="ghost" onClick={onLeave}>
              Ver más tarde
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
