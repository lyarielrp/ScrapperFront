/**
 * @file HomePage.tsx
 *
 * Pantalla de inicio. El contenido depende del rol:
 *   - superadmin: redirección directa a /admin (no debería aterrizar aquí)
 *   - gestor: KPIs de su cuenta y resumen de últimas solicitudes.
 *   - operador: lista de últimas solicitudes y atajo a "Nueva solicitud".
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Plus, ArrowRight, Loader2, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/shadcn/components/ui/card';
import { Button } from '@/shared/ui/shadcn/components/ui/button';
import { useAuth } from '@/modules/agencies/ui/auth/AuthContext';
import { requestRepository } from '@/modules/agencies/infrastructure/repositories/HttpRequestRepository';
import type { DocumentRequest, RequestStatus } from '@/modules/agencies/domain/types';
import { AGENCIES_PATHS } from '@/modules/agencies/ui/routes/paths';

const STATUS_TEXT: Record<RequestStatus, string> = {
  pending_client: 'Esperando cliente',
  in_progress: 'En progreso',
  completed: 'Completada',
  failed: 'Fallida',
  expired: 'Caducada',
};

interface KpiData {
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
}

function computeKpis(requests: DocumentRequest[]): KpiData {
  const out: KpiData = { total: requests.length, completed: 0, inProgress: 0, pending: 0 };
  for (const r of requests) {
    if (r.status === 'completed') out.completed += 1;
    else if (r.status === 'in_progress') out.inProgress += 1;
    else if (r.status === 'pending_client') out.pending += 1;
  }
  return out;
}

const HomePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [requests, setRequests] = useState<DocumentRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.role === 'superadmin') return; // redirección manejada abajo
    let cancelled = false;
    setLoading(true);
    requestRepository
      .list()
      .then((data) => {
        if (!cancelled) setRequests(data);
      })
      .catch(() => {
        // Silencioso: si falla, mostramos KPIs en cero.
        if (!cancelled) setRequests([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.role]);

  const kpis = useMemo(() => computeKpis(requests), [requests]);
  const recent = useMemo(() => requests.slice(0, 5), [requests]);

  if (user?.role === 'superadmin') {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Bienvenido, {user?.full_name}</h1>
          <p className="text-sm text-muted-foreground">
            {user?.account_name ? `Cuenta: ${user.account_name}` : ''}
          </p>
        </div>
        <Button onClick={() => navigate(AGENCIES_PATHS.NEW_REQUEST)}>
          <Plus className="mr-1.5 h-4 w-4" /> Nueva solicitud
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard title="Solicitudes" value={kpis.total} loading={loading} />
        <KpiCard title="Completadas" value={kpis.completed} loading={loading} />
        <KpiCard title="En curso" value={kpis.inProgress} loading={loading} />
        <KpiCard title="Pendientes" value={kpis.pending} loading={loading} />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Solicitudes recientes</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(AGENCIES_PATHS.OPERATOR_DASHBOARD)}
          >
            Ver todas <ArrowRight className="ml-1 h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex h-20 items-center justify-center text-muted-foreground gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando…
            </div>
          ) : recent.length === 0 ? (
            <div className="py-8 text-center">
              <FileText className="h-8 w-8 mx-auto mb-3 text-muted-foreground opacity-50" />
              <p className="text-sm text-muted-foreground mb-3">
                Aún no has creado ninguna solicitud.
              </p>
              <Button
                onClick={() => navigate(AGENCIES_PATHS.NEW_REQUEST)}
                variant="outline"
                size="sm"
              >
                Crear la primera
              </Button>
            </div>
          ) : (
            <ul className="space-y-1">
              {recent.map((r) => (
                <li key={r.id}>
                  <button
                    onClick={() =>
                      navigate(AGENCIES_PATHS.REQUEST_DETAIL.replace(':id', r.id))
                    }
                    className="w-full flex items-center justify-between gap-3 px-2 py-2 rounded-md hover:bg-muted/50 text-sm text-left"
                  >
                    <span className="flex-1 truncate">
                      <span className="font-medium">{r.client_full_name}</span>
                      <span className="text-muted-foreground"> · {r.client_email}</span>
                    </span>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {STATUS_TEXT[r.status]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

const KpiCard: React.FC<{ title: string; value: number; loading: boolean }> = ({
  title,
  value,
  loading,
}) => (
  <div className="rounded-lg bg-muted/40 px-4 py-3">
    <div className="text-xs text-muted-foreground">{title}</div>
    <div className="text-2xl font-semibold mt-1">
      {loading ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : value}
    </div>
  </div>
);

export default HomePage;
