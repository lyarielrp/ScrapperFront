/**
 * @file StoragePage.tsx
 *
 * Almacenamiento usado por cuenta. Solo superadmin.
 */
import React, { useEffect, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { Card } from '@/shared/ui/shadcn/components/ui/card';
import { Alert, AlertDescription } from '@/shared/ui/shadcn/components/ui/alert';
import { managementClient, ManagementApiError } from '@/modules/agencies/infrastructure/api/managementClient';
import type { AccountStorageInfo } from '@/modules/agencies/domain/types';

function fmtMb(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(1)} MB`;
}
function fmtLimitMb(mb: number): string {
  if (mb < 0) return '∞';
  return fmtMb(mb);
}

const StoragePage: React.FC = () => {
  const [data, setData] = useState<AccountStorageInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    managementClient
      .get<AccountStorageInfo[]>('/admin/storage')
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ManagementApiError
              ? err.detail
              : 'No se pudo cargar el almacenamiento.'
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
    <div className="space-y-4 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold">Almacenamiento</h1>
        <p className="text-sm text-muted-foreground">
          Espacio ocupado por cuenta y archivos almacenados.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="flex h-40 items-center justify-center text-muted-foreground gap-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando…
        </div>
      ) : (
        <Card>
          <div className="grid grid-cols-12 gap-3 px-4 py-2 bg-muted/40 text-xs text-muted-foreground">
            <div className="col-span-5">Cuenta</div>
            <div className="col-span-3">Usado</div>
            <div className="col-span-2">Archivos</div>
            <div className="col-span-2">Cuota</div>
          </div>
          {data.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Sin datos de almacenamiento.
            </div>
          ) : (
            data.map((row) => {
              const pct =
                row.storage_limit_mb > 0
                  ? (row.storage_used_mb / row.storage_limit_mb) * 100
                  : 0;
              return (
                <div
                  key={row.account_id}
                  className="grid grid-cols-12 gap-3 items-center px-4 py-3 border-t text-sm"
                >
                  <div className="col-span-5 font-medium">{row.account_name}</div>
                  <div className="col-span-3">
                    {fmtMb(row.storage_used_mb)}
                    <div className="h-1.5 mt-1 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pct > 80 ? 'bg-amber-500' : 'bg-blue-500 dark:bg-blue-400'
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                  <div className="col-span-2 text-muted-foreground">{row.file_count}</div>
                  <div className="col-span-2 text-muted-foreground">
                    {fmtLimitMb(row.storage_limit_mb)}
                  </div>
                </div>
              );
            })
          )}
        </Card>
      )}
    </div>
  );
};

export default StoragePage;
