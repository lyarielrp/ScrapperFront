/**
 * @file OperatorDashboardPage.tsx
 *
 * Bandeja de solicitudes de la cuenta. La ven gestores y operadores; ambos
 * roles ven todas las solicitudes de la cuenta (visibilidad por cuenta,
 * Opción B según especificación).
 *
 * Funcionalidades:
 *   - Listado con badge de estado y barra de progreso (% items completados).
 *   - Filtro por texto (cliente o email).
 *   - Botón "+ Nueva solicitud".
 *   - Click en una fila → detalle.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Loader2, Inbox, AlertCircle } from 'lucide-react';
import { Card, CardContent } from '@/shared/ui/shadcn/components/ui/card';
import { Button } from '@/shared/ui/shadcn/components/ui/button';
import { Input } from '@/shared/ui/shadcn/components/ui/input';
import { Alert, AlertDescription } from '@/shared/ui/shadcn/components/ui/alert';
import { requestRepository } from '@/modules/agencies/infrastructure/repositories/HttpRequestRepository';
import { ManagementApiError } from '@/modules/agencies/infrastructure/api/managementClient';
import type { DocumentRequest, RequestStatus } from '@/modules/agencies/domain/types';
import { AGENCIES_PATHS } from '@/modules/agencies/ui/routes/paths';

const STATUS_LABELS: Record<RequestStatus, { label: string; className: string }> = {
  pending_client: {
    label: 'Esperando cliente',
    className: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800',
  },
  in_progress: {
    label: 'En progreso',
    className: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800',
  },
  completed: {
    label: 'Completada',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800',
  },
  failed: {
    label: 'Fallida',
    className: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800',
  },
  expired: {
    label: 'Caducada',
    className: 'bg-gray-50 text-gray-700 border-gray-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700',
  },
};

function progressOf(req: DocumentRequest): { completed: number; total: number; pct: number } {
  const total = req.items.length;
  const completed = req.items.filter((i) => i.status === 'completed').length;
  return { completed, total, pct: total === 0 ? 0 : Math.round((completed / total) * 100) };
}

const RequestRow: React.FC<{ request: DocumentRequest }> = ({ request }) => {
  const { completed, total, pct } = progressOf(request);
  const status = STATUS_LABELS[request.status];
  const created = new Date(request.created_at);
  return (
    <Link
      to={AGENCIES_PATHS.REQUEST_DETAIL.replace(':id', request.id)}
      className="block hover:bg-muted/50 transition-colors"
    >
      <div className="grid grid-cols-12 gap-3 items-center px-4 py-3 border-t text-sm">
        <div className="col-span-12 md:col-span-4">
          <div className="font-medium">{request.client_full_name}</div>
          <div className="text-xs text-muted-foreground truncate">{request.client_email}</div>
        </div>
        <div className="col-span-6 md:col-span-2">
          <span
            className={`inline-flex items-center text-[11px] rounded-full border px-2 py-0.5 ${status.className}`}
          >
            {status.label}
          </span>
        </div>
        <div className="col-span-6 md:col-span-3">
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 dark:bg-blue-400 rounded-full"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {completed}/{total}
            </span>
          </div>
        </div>
        <div className="col-span-12 md:col-span-3 text-xs text-muted-foreground md:text-right">
          {created.toLocaleDateString()} · {created.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    </Link>
  );
};

const OperatorDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<DocumentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    requestRepository
      .list()
      .then((data) => {
        if (!cancelled) setRequests(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ManagementApiError
              ? err.detail
              : 'No se pudieron cargar las solicitudes.'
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter(
      (r) =>
        r.client_full_name.toLowerCase().includes(q) ||
        r.client_email.toLowerCase().includes(q)
    );
  }, [requests, query]);

  return (
    <div className="space-y-4 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Solicitudes</h1>
          <p className="text-sm text-muted-foreground">
            Gestiona las solicitudes de documentación enviadas a tus clientes.
          </p>
        </div>
        <Button onClick={() => navigate(AGENCIES_PATHS.NEW_REQUEST)}>
          <Plus className="mr-1.5 h-4 w-4" /> Nueva solicitud
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por cliente o email…"
          className="pl-9"
        />
      </div>

      {loading && (
        <div className="flex h-40 items-center justify-center text-muted-foreground gap-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando…
        </div>
      )}

      {error && !loading && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!loading && !error && filtered.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Inbox className="h-8 w-8 mx-auto mb-3 opacity-50" />
            <p className="text-sm">
              {requests.length === 0
                ? 'Aún no has creado ninguna solicitud.'
                : 'Ningún resultado para tu búsqueda.'}
            </p>
            {requests.length === 0 && (
              <Button
                onClick={() => navigate(AGENCIES_PATHS.NEW_REQUEST)}
                variant="outline"
                size="sm"
                className="mt-4"
              >
                Crear la primera
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {!loading && !error && filtered.length > 0 && (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-12 gap-3 px-4 py-2 bg-muted/40 text-xs text-muted-foreground">
            <div className="col-span-12 md:col-span-4">Cliente</div>
            <div className="col-span-6 md:col-span-2">Estado</div>
            <div className="col-span-6 md:col-span-3">Progreso</div>
            <div className="col-span-12 md:col-span-3 md:text-right">Creada</div>
          </div>
          <div>
            {filtered.map((r) => (
              <RequestRow key={r.id} request={r} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};

export default OperatorDashboardPage;
