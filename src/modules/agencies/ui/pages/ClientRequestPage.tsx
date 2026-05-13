/**
 * @file ClientRequestPage.tsx
 *
 * Página pública (sin auth) a la que llega el cliente final desde el
 * enlace que le envió su gestor. Resuelve la solicitud por su token y
 * orquesta el wizard de cada agencia presente, en este orden fijo:
 *
 *     Seguridad Social → AEAT → CIRBE
 *
 * Cuando una agencia termina, los archivos descargados se persisten en
 * el backend de gestión vía POST /requests/by-token/{token}/files y los
 * items asociados se marcan como completados. Si el cliente cancela o
 * falla, la siguiente agencia sigue siendo accesible (la solicitud
 * completa solo se marca como `completed` cuando todas las agencias han
 * terminado).
 */
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Loader2, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/shadcn/components/ui/card';
import { Button } from '@/shared/ui/shadcn/components/ui/button';
import { Alert, AlertDescription } from '@/shared/ui/shadcn/components/ui/alert';
import { requestRepository } from '@/modules/agencies/infrastructure/repositories/HttpRequestRepository';
import { ManagementApiError } from '@/modules/agencies/infrastructure/api/managementClient';
import type {
  AgencyId,
  DocumentRequest,
  RequestItem,
} from '@/modules/agencies/domain/types';
import { SocialSecurityWizard } from '@/modules/agencies/ui/components/socialSecurity/SocialSecurityWizard';
import { CirbeWizard } from '@/modules/agencies/ui/components/cirbe/CirbeWizard';
import { AeatWizard } from '@/modules/agencies/ui/components/aeat/AeatWizard';
import type { AeatItemSelection } from '@/modules/agencies/ui/hooks/useAeatFlow';

const AGENCY_ORDER: AgencyId[] = ['social-security', 'aeat', 'cirbe'];

const AGENCY_LABEL: Record<AgencyId, string> = {
  'social-security': 'Seguridad Social',
  aeat: 'Agencia Tributaria',
  cirbe: 'CIRBE — Banco de España',
};

const AGENCY_DESCRIPTION: Record<AgencyId, string> = {
  'social-security':
    'Validaremos su identidad con Cl@ve Móvil y descargaremos sus informes.',
  aeat: 'Validaremos su identidad con Cl@ve PIN para descargar sus modelos y certificados.',
  cirbe: 'Validaremos su identidad con Cl@ve Móvil para generar sus informes CIRBE.',
};

type AgencyStatus = 'pending' | 'active' | 'done' | 'failed' | 'skipped';

const ClientRequestPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();

  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeAgency, setActiveAgency] = useState<AgencyId | null>(null);
  const [agencyStatus, setAgencyStatus] = useState<Record<AgencyId, AgencyStatus>>({
    'social-security': 'pending',
    aeat: 'pending',
    cirbe: 'pending',
  });
  const [persistError, setPersistError] = useState<string | null>(null);

  // Load por token.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    requestRepository
      .getByToken(token)
      .then((data) => {
        if (cancelled) return;
        setRequest(data);

        // Inicializa el status según los items del backend (si una agencia
        // ya está toda completada, la marcamos como 'done').
        const initial: Record<AgencyId, AgencyStatus> = {
          'social-security': 'pending',
          aeat: 'pending',
          cirbe: 'pending',
        };
        for (const agency of AGENCY_ORDER) {
          const items = data.items.filter((i) => i.agency === agency);
          if (items.length === 0) {
            initial[agency] = 'skipped';
          } else if (items.every((i) => i.status === 'completed')) {
            initial[agency] = 'done';
          }
        }
        setAgencyStatus(initial);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ManagementApiError) {
          if (err.isNotFound()) {
            setError('El enlace no es válido o ha caducado.');
          } else if (err.isForbidden()) {
            setError(err.detail);
          } else {
            setError(err.detail || 'No se pudo cargar la solicitud.');
          }
        } else {
          setError('No se pudo cargar la solicitud.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Cuando se carga la solicitud, marcamos como `in_progress` el global y
  // arrancamos por la primera agencia con items pendientes.
  const itemsByAgency = useMemo(() => {
    const out: Record<AgencyId, RequestItem[]> = { 'social-security': [], aeat: [], cirbe: [] };
    if (!request) return out;
    for (const it of request.items) out[it.agency].push(it);
    return out;
  }, [request]);

  const completeAgency = useCallback(
    (agency: AgencyId) => {
      setAgencyStatus((prev) => ({ ...prev, [agency]: 'done' }));
      setActiveAgency(null);
    },
    []
  );

  const failAgency = useCallback((agency: AgencyId) => {
    setAgencyStatus((prev) => ({ ...prev, [agency]: 'failed' }));
    setActiveAgency(null);
  }, []);

  /**
   * Persiste los archivos descargados de una agencia en el backend de
   * gestión y marca los items asociados como completados.
   */
  const persistAgencyResults = useCallback(
    async (
      agency: AgencyId,
      files: Array<{ label: string; download_path: string; size_bytes?: number; item_id?: string }>
    ) => {
      if (!token || !request) return;
      try {
        // Subimos los archivos uno a uno (el backend acepta uno por POST).
        for (const f of files) {
          await requestRepository.addFileByToken(token, {
            label: f.label,
            download_path: f.download_path,
            size_bytes: f.size_bytes ?? 0,
            item_id: f.item_id,
          });
        }
        // Marcamos como completados los items de esa agencia.
        for (const it of itemsByAgency[agency]) {
          await requestRepository.updateItemByToken(token, it.id, {
            status: 'completed',
          });
        }
      } catch (err) {
        const msg =
          err instanceof ManagementApiError
            ? err.detail
            : 'No se pudieron registrar los resultados en el servidor.';
        setPersistError(msg);
      }
    },
    [token, request, itemsByAgency]
  );

  const allDoneOrSkipped = useMemo(
    () =>
      AGENCY_ORDER.every(
        (a) => agencyStatus[a] === 'done' || agencyStatus[a] === 'skipped'
      ),
    [agencyStatus]
  );

  // Una vez todas las agencias han terminado, marcamos la solicitud como
  // `completed` en el backend y redirigimos a la pantalla final.
  useEffect(() => {
    if (!token || !request) return;
    if (!allDoneOrSkipped) return;
    let cancelled = false;
    requestRepository
      .updateStatusByToken(token, 'completed')
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) navigate('/public/done');
      });
    return () => {
      cancelled = true;
    };
  }, [allDoneOrSkipped, token, request, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted/20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (error || !request) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-muted/20">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertCircle className="h-5 w-5 text-destructive" />
              Enlace no válido
            </CardTitle>
            <CardDescription>{error ?? 'Solicitud no encontrada.'}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const aeatItems: AeatItemSelection[] = itemsByAgency.aeat.map((it) => ({
    document_key: it.document_key,
    year: typeof it.params?.year === 'number' ? (it.params.year as number) : undefined,
    period: typeof it.params?.period === 'string' ? (it.params.period as string) : undefined,
  }));

  return (
    <div className="min-h-screen bg-muted/20">
      <header className="bg-background border-b">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-blue-600 dark:text-blue-400" />
          <div>
            <p className="font-medium leading-tight">Inmolender</p>
            <p className="text-xs text-muted-foreground">
              Solicitud de documentación oficial — {request.client_full_name}
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-5">
        <ProgressOverview status={agencyStatus} itemsByAgency={itemsByAgency} />

        {persistError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{persistError}</AlertDescription>
          </Alert>
        )}

        {AGENCY_ORDER.map((agency) => {
          const items = itemsByAgency[agency];
          if (items.length === 0) return null;
          const status = agencyStatus[agency];
          const isActive = activeAgency === agency;

          return (
            <Card key={agency}>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  {status === 'done' && (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  )}
                  {AGENCY_LABEL[agency]}
                </CardTitle>
                <CardDescription>{AGENCY_DESCRIPTION[agency]}</CardDescription>
              </CardHeader>
              <CardContent>
                {status === 'done' ? (
                  <p className="text-sm text-emerald-700 dark:text-emerald-400">
                    Esta sección ya está completada. ¡Gracias!
                  </p>
                ) : status === 'failed' ? (
                  <div className="space-y-3">
                    <Alert variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        El proceso de {AGENCY_LABEL[agency]} no se pudo completar.
                      </AlertDescription>
                    </Alert>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setAgencyStatus((p) => ({ ...p, [agency]: 'pending' }));
                        setActiveAgency(agency);
                      }}
                    >
                      Reintentar
                    </Button>
                  </div>
                ) : isActive ? (
                  agency === 'social-security' ? (
                    <SocialSecurityWizard
                      showStepper
                      onCompleted={async (info) => {
                        await persistAgencyResults(
                          agency,
                          info.reports.map((r) => ({
                            label: r.title,
                            download_path: r.downloadPath,
                          }))
                        );
                        completeAgency(agency);
                      }}
                      onCancel={() => failAgency(agency)}
                    />
                  ) : agency === 'cirbe' ? (
                    <CirbeWizard
                      showStepper
                      onCompleted={async (info) => {
                        await persistAgencyResults(
                          agency,
                          info.reports.map((r) => ({
                            label: r.title,
                            download_path: r.downloadPath,
                          }))
                        );
                        completeAgency(agency);
                      }}
                      onCancel={() => failAgency(agency)}
                    />
                  ) : (
                    <AeatWizard
                      showStepper
                      items={aeatItems}
                      onCompleted={async (info) => {
                        await persistAgencyResults(
                          agency,
                          info.files.map((f) => ({
                            label: f.label,
                            download_path: f.download_path,
                            size_bytes: f.size_bytes,
                          }))
                        );
                        completeAgency(agency);
                      }}
                      onCancel={() => failAgency(agency)}
                    />
                  )
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">
                      {items.length} {items.length === 1 ? 'documento' : 'documentos'} a obtener
                      en esta fase.
                    </p>
                    <Button onClick={() => setActiveAgency(agency)}>
                      Empezar {AGENCY_LABEL[agency]}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}

        <p className="text-xs text-muted-foreground text-center pt-3">
          Inmolender procesa sus datos personales con su consentimiento explícito y
          únicamente para el fin de obtener la documentación oficial solicitada por su
          gestor. No conservamos sus contraseñas ni códigos de Cl@ve.
        </p>
      </main>
    </div>
  );
};

const ProgressOverview: React.FC<{
  status: Record<AgencyId, AgencyStatus>;
  itemsByAgency: Record<AgencyId, RequestItem[]>;
}> = ({ status, itemsByAgency }) => {
  const visible = AGENCY_ORDER.filter((a) => itemsByAgency[a].length > 0);
  const done = visible.filter((a) => status[a] === 'done').length;
  return (
    <Card>
      <CardContent className="py-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">
            Progreso · {done}/{visible.length}
          </span>
          {done === visible.length && (
            <span className="text-xs text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" /> Todo listo
            </span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {AGENCY_ORDER.map((a) => {
            const present = itemsByAgency[a].length > 0;
            const s = status[a];
            const colorClass = !present
              ? 'bg-muted text-muted-foreground'
              : s === 'done'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                : s === 'failed'
                  ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
                  : 'bg-blue-50 text-blue-800 dark:bg-blue-900/30 dark:text-blue-200';
            return (
              <div
                key={a}
                className={`text-xs rounded-md px-2 py-1.5 text-center ${colorClass}`}
              >
                {AGENCY_LABEL[a]}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

export default ClientRequestPage;
