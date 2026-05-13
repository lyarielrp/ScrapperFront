/**
 * @file RequestDetailPage.tsx
 *
 * Detalle de una solicitud para el operador/gestor:
 *   - Datos del cliente y enlace público.
 *   - Estado global y por item.
 *   - Lista de archivos descargados.
 *   - Acción "Borrar" (solo gestor o superadmin).
 *   - Botón "Copiar enlace" para enviárselo al cliente.
 */
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Copy,
  Loader2,
  Trash2,
  CheckCircle2,
  Circle,
  AlertCircle,
  XCircle,
  Clock,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/shadcn/components/ui/card';
import { Button } from '@/shared/ui/shadcn/components/ui/button';
import { Alert, AlertDescription } from '@/shared/ui/shadcn/components/ui/alert';
import { useAuth } from '@/modules/agencies/ui/auth/AuthContext';
import { requestRepository } from '@/modules/agencies/infrastructure/repositories/HttpRequestRepository';
import { ManagementApiError } from '@/modules/agencies/infrastructure/api/managementClient';
import type {
  AgencyId,
  DocumentRequest,
  ItemStatus,
  RequestItem,
} from '@/modules/agencies/domain/types';
import { AGENCIES_PATHS } from '@/modules/agencies/ui/routes/paths';

const AGENCY_LABEL: Record<AgencyId, string> = {
  'social-security': 'Seguridad Social',
  aeat: 'Agencia Tributaria',
  cirbe: 'CIRBE',
};

const ITEM_ICONS: Record<ItemStatus, React.ReactNode> = {
  pending: <Circle className="h-4 w-4 text-muted-foreground" />,
  in_progress: <Loader2 className="h-4 w-4 animate-spin text-blue-500" />,
  completed: <CheckCircle2 className="h-4 w-4 text-emerald-500" />,
  failed: <XCircle className="h-4 w-4 text-red-500" />,
  skipped: <AlertCircle className="h-4 w-4 text-amber-500" />,
};

const ITEM_LABELS: Record<ItemStatus, string> = {
  pending: 'Pendiente',
  in_progress: 'En curso',
  completed: 'Completado',
  failed: 'Falló',
  skipped: 'Omitido',
};

function publicUrl(token: string): string {
  return `${window.location.origin}/public/r/${token}`;
}

const ItemRow: React.FC<{ item: RequestItem }> = ({ item }) => (
  <div className="flex items-start gap-3 py-2 border-t first:border-t-0">
    <div className="mt-0.5">{ITEM_ICONS[item.status]}</div>
    <div className="flex-1 min-w-0">
      <div className="text-sm font-medium">{item.label}</div>
      {item.error_message && (
        <div className="text-xs text-red-600 dark:text-red-400 mt-0.5 break-words">
          {item.error_message}
        </div>
      )}
    </div>
    <div className="text-xs text-muted-foreground whitespace-nowrap">
      {ITEM_LABELS[item.status]}
    </div>
  </div>
);

const RequestDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    requestRepository
      .getById(id)
      .then((data) => {
        if (!cancelled) setRequest(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ManagementApiError
              ? err.detail
              : 'No se pudo cargar la solicitud.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleCopyLink = () => {
    if (!request) return;
    navigator.clipboard.writeText(publicUrl(request.token)).then(() => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    });
  };

  const handleDelete = async () => {
    if (!request) return;
    if (!window.confirm(
      `¿Borrar la solicitud de ${request.client_full_name}? Esta acción no se puede deshacer.`
    )) return;
    setDeleting(true);
    try {
      await requestRepository.delete(request.id);
      navigate(AGENCIES_PATHS.OPERATOR_DASHBOARD);
    } catch (err) {
      setError(err instanceof ManagementApiError ? err.detail : 'No se pudo borrar.');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground gap-2">
        <Loader2 className="h-4 w-4 animate-spin" /> Cargando…
      </div>
    );
  }
  if (error || !request) {
    return (
      <div className="space-y-4">
        <Link
          to={AGENCIES_PATHS.OPERATOR_DASHBOARD}
          className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Volver
        </Link>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error || 'Solicitud no encontrada.'}</AlertDescription>
        </Alert>
      </div>
    );
  }

  // Agrupamos los items por agencia para mostrarlos en cards separadas.
  const itemsByAgency: Record<AgencyId, RequestItem[]> = {
    'social-security': [],
    aeat: [],
    cirbe: [],
  };
  for (const item of request.items) itemsByAgency[item.agency].push(item);

  const canDelete = user?.role === 'gestor' || user?.role === 'superadmin';
  const expiresAt = new Date(request.expires_at);
  const isExpired = expiresAt < new Date();

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link
            to={AGENCIES_PATHS.OPERATOR_DASHBOARD}
            className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Volver
          </Link>
          <h1 className="text-2xl font-semibold">{request.client_full_name}</h1>
          <p className="text-sm text-muted-foreground">{request.client_email}</p>
        </div>
        {canDelete && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleDelete}
            disabled={deleting}
            className="text-destructive border-destructive/30 hover:bg-destructive/10"
          >
            {deleting ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
            )}
            Borrar
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Enlace público para el cliente</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs bg-muted/60 rounded px-2 py-2 break-all">
              {publicUrl(request.token)}
            </code>
            <Button variant="outline" size="sm" onClick={handleCopyLink}>
              <Copy className="h-3.5 w-3.5 mr-1.5" />
              {linkCopied ? '¡Copiado!' : 'Copiar'}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground inline-flex items-center gap-1">
            <Clock className="h-3 w-3" /> Caduca el {expiresAt.toLocaleString()}{' '}
            {isExpired && <span className="text-red-600 dark:text-red-400 font-medium">— caducado</span>}
          </p>
        </CardContent>
      </Card>

      {(['social-security', 'aeat', 'cirbe'] as AgencyId[]).map((agency) => {
        const items = itemsByAgency[agency];
        if (items.length === 0) return null;
        const completed = items.filter((i) => i.status === 'completed').length;
        return (
          <Card key={agency}>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base">{AGENCY_LABEL[agency]}</CardTitle>
              <span className="text-xs text-muted-foreground">
                {completed} / {items.length}
              </span>
            </CardHeader>
            <CardContent className="pt-0">
              {items.map((item) => (
                <ItemRow key={item.id} item={item} />
              ))}
            </CardContent>
          </Card>
        );
      })}

      {request.files.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Archivos descargados ({request.files.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {request.files.map((f) => (
                <li key={f.id} className="flex items-center justify-between border-t pt-2 first:border-t-0 first:pt-0">
                  <span>{f.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {(f.size_bytes / 1024).toFixed(1)} KB
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default RequestDetailPage;
