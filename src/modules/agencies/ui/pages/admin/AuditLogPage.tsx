/**
 * @file AuditLogPage.tsx
 *
 * Log de eventos de auditoría. Solo superadmin.
 */
import React, { useEffect, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { Card, CardContent } from '@/shared/ui/shadcn/components/ui/card';
import { Alert, AlertDescription } from '@/shared/ui/shadcn/components/ui/alert';
import { managementClient, ManagementApiError } from '@/modules/agencies/infrastructure/api/managementClient';
import type { AuditLogEntry } from '@/modules/agencies/domain/types';

const SEVERITY_BADGE: Record<string, string> = {
  info: 'bg-blue-50 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  warning: 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  error: 'bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-300',
};

const AuditLogPage: React.FC = () => {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    managementClient
      .get<AuditLogEntry[]>('/admin/audit', { params: { limit: 500, days: 90 } })
      .then((data) => {
        if (!cancelled) setEntries(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ManagementApiError
              ? err.detail
              : 'No se pudo cargar el audit log.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-4 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold">Auditoría</h1>
        <p className="text-sm text-muted-foreground">
          Eventos registrados de los últimos 90 días.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading && (
        <div className="flex h-40 items-center justify-center text-muted-foreground gap-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando…
        </div>
      )}

      {!loading && !error && (
        <Card>
          <div className="grid grid-cols-12 gap-3 px-4 py-2 bg-muted/40 text-xs text-muted-foreground">
            <div className="col-span-3">Fecha</div>
            <div className="col-span-3">Evento</div>
            <div className="col-span-1">Severidad</div>
            <div className="col-span-5">Detalles</div>
          </div>
          {entries.length === 0 ? (
            <CardContent className="py-12 text-center text-muted-foreground text-sm">
              Sin eventos en el periodo.
            </CardContent>
          ) : (
            entries.map((e) => (
              <div
                key={e.id}
                className="grid grid-cols-12 gap-3 items-start px-4 py-2 border-t text-xs"
              >
                <div className="col-span-3 text-muted-foreground">
                  {new Date(e.timestamp).toLocaleString()}
                </div>
                <div className="col-span-3 font-medium">{e.event_type}</div>
                <div className="col-span-1">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 ${
                      SEVERITY_BADGE[e.severity] || SEVERITY_BADGE.info
                    }`}
                  >
                    {e.severity}
                  </span>
                </div>
                <div className="col-span-5 text-muted-foreground break-words">
                  {Object.keys(e.details ?? {}).length > 0 ? (
                    <code className="text-[10.5px]">{JSON.stringify(e.details)}</code>
                  ) : (
                    '—'
                  )}
                </div>
              </div>
            ))
          )}
        </Card>
      )}
    </div>
  );
};

export default AuditLogPage;
