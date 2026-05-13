/**
 * @file AdminDashboardPage.tsx
 *
 * Panel global del superadmin: KPIs y tabla de cuentas con sus métricas.
 *
 * Funcionalidades:
 *   - Cuatro KPIs (cuentas activas, solicitudes 30d, tasa éxito, almacenamiento).
 *   - Tabla de cuentas con plan, uso de cuota y barras de progreso.
 *   - Acciones: ver detalle, suspender/reactivar, exportar CSV, borrar.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Loader2,
  Pause,
  Play,
  Download,
  Trash2,
  AlertCircle,
  MoreHorizontal,
} from 'lucide-react';
import { Card, CardContent } from '@/shared/ui/shadcn/components/ui/card';
import { Button } from '@/shared/ui/shadcn/components/ui/button';
import { Input } from '@/shared/ui/shadcn/components/ui/input';
import { Alert, AlertDescription } from '@/shared/ui/shadcn/components/ui/alert';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/shadcn/components/ui/dropdown-menu';
import {
  accountRepository,
} from '@/modules/agencies/infrastructure/repositories/HttpRequestRepository';
import { managementClient, ManagementApiError } from '@/modules/agencies/infrastructure/api/managementClient';
import type { AccountPublic, AccountPlan, GlobalMetrics } from '@/modules/agencies/domain/types';
import { ADMIN_PATHS } from '@/modules/agencies/ui/routes/adminPaths';

const PLAN_LABEL: Record<AccountPlan, string> = {
  basic: 'Básico',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

function fmtMb(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(0)} MB`;
}
function fmtLimitMb(limitMb: number): string {
  if (limitMb < 0) return '∞';
  return fmtMb(limitMb);
}
function fmtLimit(limit: number): string {
  if (limit < 0) return '∞';
  return limit.toString();
}

const KpiCard: React.FC<{ label: string; value: React.ReactNode; loading?: boolean }> = ({
  label,
  value,
  loading,
}) => (
  <div className="rounded-md bg-muted/40 px-4 py-3">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className="text-2xl font-semibold mt-1">
      {loading ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : value}
    </div>
  </div>
);

const PercentBar: React.FC<{ pct: number; warn?: boolean }> = ({ pct, warn }) => (
  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
    <div
      className={`h-full rounded-full ${warn ? 'bg-amber-500' : 'bg-blue-500 dark:bg-blue-400'}`}
      style={{ width: `${Math.min(100, pct)}%` }}
    />
  </div>
);

const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState<AccountPublic[]>([]);
  const [metrics, setMetrics] = useState<GlobalMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const refreshAll = React.useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      accountRepository.list(),
      managementClient.get<GlobalMetrics>('/admin/metrics'),
    ])
      .then(([acc, m]) => {
        setAccounts(acc);
        setMetrics(m);
      })
      .catch((err) => {
        setError(
          err instanceof ManagementApiError
            ? err.detail
            : 'No se pudieron cargar los datos.'
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter((a) => a.name.toLowerCase().includes(q));
  }, [accounts, query]);

  const handleToggleSuspend = async (acc: AccountPublic) => {
    const target = acc.status === 'active' ? 'suspended' : 'active';
    const confirmText =
      target === 'suspended'
        ? `¿Suspender la cuenta "${acc.name}"? Sus usuarios no podrán entrar.`
        : `¿Reactivar la cuenta "${acc.name}"?`;
    if (!window.confirm(confirmText)) return;
    try {
      await accountRepository.update(acc.id, { status: target });
      refreshAll();
    } catch (err) {
      alert(
        err instanceof ManagementApiError
          ? err.detail
          : 'No se pudo actualizar la cuenta.'
      );
    }
  };

  const handleExport = async (acc: AccountPublic) => {
    try {
      const token = localStorage.getItem('inmolender:auth:token');
      const url = `/management-api/admin/export/${acc.id}`;
      const r = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!r.ok) throw new Error('No se pudo exportar.');
      const blob = await r.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${acc.name.replace(/[^a-z0-9]+/gi, '_')}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo exportar.');
    }
  };

  const handleDelete = async (acc: AccountPublic) => {
    if (!window.confirm(
      `¿Borrar definitivamente la cuenta "${acc.name}"? Esta acción no se puede deshacer y eliminará TODAS las solicitudes y usuarios asociados.`
    )) return;
    if (!window.confirm('Por favor confirma de nuevo: la cuenta se borrará y no se podrá recuperar.')) return;
    try {
      await accountRepository.delete(acc.id);
      refreshAll();
    } catch (err) {
      alert(
        err instanceof ManagementApiError
          ? err.detail
          : 'No se pudo borrar la cuenta.'
      );
    }
  };

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Panel global</h1>
          <p className="text-sm text-muted-foreground">
            Acceso superadmin · todas las cuentas
          </p>
        </div>
        <Button onClick={() => navigate(ADMIN_PATHS.ACCOUNT_NEW)}>
          <Plus className="mr-1.5 h-4 w-4" /> Nueva cuenta
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard
          label="Cuentas activas"
          value={
            metrics
              ? `${metrics.active_accounts} / ${metrics.total_accounts}`
              : '—'
          }
          loading={loading}
        />
        <KpiCard
          label="Solicitudes (30d)"
          value={metrics?.requests_last_30_days ?? '—'}
          loading={loading}
        />
        <KpiCard
          label="Tasa de éxito (30d)"
          value={metrics ? `${metrics.success_rate_last_30_days}%` : '—'}
          loading={loading}
        />
        <KpiCard
          label="Almacenamiento total"
          value={metrics ? fmtMb(metrics.storage_total_mb) : '—'}
          loading={loading}
        />
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar cuenta…"
          className="pl-9"
        />
      </div>

      <Card>
        <div className="grid grid-cols-12 gap-3 px-4 py-2 bg-muted/40 text-xs text-muted-foreground">
          <div className="col-span-3">Cuenta</div>
          <div className="col-span-2">Estado</div>
          <div className="col-span-1">Plan</div>
          <div className="col-span-2">Solicitudes</div>
          <div className="col-span-3">Almacenamiento</div>
          <div className="col-span-1 text-right">Acciones</div>
        </div>

        {loading ? (
          <CardContent className="py-12 text-center">
            <Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" />
          </CardContent>
        ) : filtered.length === 0 ? (
          <CardContent className="py-12 text-center text-muted-foreground text-sm">
            {accounts.length === 0
              ? 'Aún no hay cuentas. Crea la primera.'
              : 'Ningún resultado para tu búsqueda.'}
          </CardContent>
        ) : (
          filtered.map((a) => {
            const reqPct =
              a.max_requests_per_month > 0
                ? (a.requests_this_month / a.max_requests_per_month) * 100
                : 0;
            const stPct =
              a.max_storage_mb > 0 ? (a.storage_used_mb / a.max_storage_mb) * 100 : 0;
            return (
              <div
                key={a.id}
                className="grid grid-cols-12 gap-3 items-center px-4 py-3 border-t text-sm"
              >
                <div className="col-span-3">
                  <Link
                    to={ADMIN_PATHS.ACCOUNT_DETAIL.replace(':id', a.id)}
                    className="font-medium hover:underline"
                  >
                    {a.name}
                  </Link>
                  <div className="text-xs text-muted-foreground">{a.user_count} usuarios</div>
                </div>
                <div className="col-span-2">
                  <span
                    className={`inline-flex text-[11px] rounded-full border px-2 py-0.5 ${
                      a.status === 'active'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800'
                    }`}
                  >
                    {a.status === 'active' ? 'activa' : 'suspendida'}
                  </span>
                </div>
                <div className="col-span-1 text-xs text-muted-foreground">
                  {PLAN_LABEL[a.plan]}
                </div>
                <div className="col-span-2">
                  <div>
                    {a.requests_this_month} / {fmtLimit(a.max_requests_per_month)}
                  </div>
                  <PercentBar pct={reqPct} warn={reqPct > 80} />
                </div>
                <div className="col-span-3">
                  <div>
                    {fmtMb(a.storage_used_mb)} / {fmtLimitMb(a.max_storage_mb)}
                  </div>
                  <PercentBar pct={stPct} warn={stPct > 80} />
                </div>
                <div className="col-span-1 text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() =>
                          navigate(ADMIN_PATHS.ACCOUNT_DETAIL.replace(':id', a.id))
                        }
                      >
                        Ver detalle
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleToggleSuspend(a)}>
                        {a.status === 'active' ? (
                          <><Pause className="mr-2 h-3.5 w-3.5" /> Suspender</>
                        ) : (
                          <><Play className="mr-2 h-3.5 w-3.5" /> Reactivar</>
                        )}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleExport(a)}>
                        <Download className="mr-2 h-3.5 w-3.5" /> Exportar CSV
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => handleDelete(a)}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="mr-2 h-3.5 w-3.5" /> Borrar cuenta
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
};

export default AdminDashboardPage;
