/**
 * @file NewRequestPage.tsx
 *
 * Formulario que el operador (o gestor) usa para crear una nueva solicitud.
 *
 * En la versión anterior la unidad era "una agencia completa". Ahora la
 * unidad es "un documento concreto", de modo que el usuario puede pedir
 * solo lo que necesita. La lista de documentos se obtiene del catálogo
 * que expone el backend de gestión en GET /catalog.
 *
 * Estructura visual:
 *   - Paso 1: datos del cliente (nombre + email).
 *   - Paso 2: selección de documentos agrupados por agencia.
 *      - SS y CIRBE: checkboxes individuales.
 *      - AEAT: para cada modelo se elige el conjunto de años que se quiere
 *        (los modelos del catálogo dicen `accepts_years` o
 *        `accepts_certificate_year`).
 *
 * Por defecto, TODOS los documentos están marcados (decisión de producto).
 * El contador en cabecera se actualiza en tiempo real.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/shadcn/components/ui/card';
import { Button } from '@/shared/ui/shadcn/components/ui/button';
import { Input } from '@/shared/ui/shadcn/components/ui/input';
import { Label } from '@/shared/ui/shadcn/components/ui/label';
import { Checkbox } from '@/shared/ui/shadcn/components/ui/checkbox';
import { Alert, AlertDescription } from '@/shared/ui/shadcn/components/ui/alert';
import { requestRepository } from '@/modules/agencies/infrastructure/repositories/HttpRequestRepository';
import { ManagementApiError } from '@/modules/agencies/infrastructure/api/managementClient';
import type {
  AgencyId,
  CatalogDocumentInfo,
  CatalogResponse,
  SelectedDocument,
} from '@/modules/agencies/domain/types';
import { AGENCIES_PATHS } from '@/modules/agencies/ui/routes/paths';

// ---------------------------------------------------------------------------
// Helpers de UI
// ---------------------------------------------------------------------------

const AGENCY_LABEL: Record<AgencyId, string> = {
  'social-security': 'Seguridad Social',
  aeat: 'Agencia Tributaria',
  cirbe: 'CIRBE — Banco de España',
};

const QUARTERLY_KEYS = ['modelo_111', 'modelo_115', 'modelo_130', 'modelo_131', 'modelo_303'];
const ANNUAL_KEYS = ['modelo_180', 'modelo_190', 'modelo_200', 'modelo_347', 'modelo_390'];

function lastNYears(n: number): number[] {
  const current = new Date().getFullYear();
  const out: number[] = [];
  for (let i = 1; i <= n; i++) out.push(current - i);
  return out;
}

const DEFAULT_YEARS = lastNYears(3);

/**
 * Estado interno del formulario por documento. Se mantiene como
 * Record<key, true|años seleccionados> para que el render sea barato.
 */
type DocumentSelection =
  | { kind: 'simple'; selected: boolean }
  | { kind: 'years'; years: number[] }
  | { kind: 'year'; year: number };

type AgencySelectionMap = Record<string, DocumentSelection>;
type SelectionState = Record<AgencyId, AgencySelectionMap>;

function buildInitialSelection(catalog: CatalogResponse): SelectionState {
  const make = (docs: CatalogDocumentInfo[]): AgencySelectionMap => {
    const out: AgencySelectionMap = {};
    for (const d of docs) {
      if (d.accepts_years) {
        out[d.key] = { kind: 'years', years: [...DEFAULT_YEARS] };
      } else if (d.accepts_certificate_year) {
        out[d.key] = { kind: 'year', year: DEFAULT_YEARS[0] };
      } else {
        out[d.key] = { kind: 'simple', selected: true };
      }
    }
    return out;
  };
  return {
    'social-security': make(catalog['social-security']),
    aeat: make(catalog.aeat),
    cirbe: make(catalog.cirbe),
  };
}

/** Cuenta cuántos documentos concretos están seleccionados (cuenta variantes). */
function countSelected(selection: SelectionState): number {
  let total = 0;
  for (const docs of Object.values(selection)) {
    for (const sel of Object.values(docs)) {
      if (sel.kind === 'simple') {
        if (sel.selected) total += 1;
      } else if (sel.kind === 'years') {
        total += sel.years.length;
      } else if (sel.kind === 'year') {
        total += 1;
      }
    }
  }
  return total;
}

/** Para el contador "X de Y" del header de cada agencia. */
function countAgency(selection: AgencySelectionMap): { selected: number; total: number } {
  const keys = Object.keys(selection);
  let selected = 0;
  for (const key of keys) {
    const sel = selection[key];
    if (sel.kind === 'simple') {
      if (sel.selected) selected += 1;
    } else if (sel.kind === 'years') {
      if (sel.years.length > 0) selected += 1;
    } else if (sel.kind === 'year') {
      selected += 1;
    }
  }
  return { selected, total: keys.length };
}

/** Convierte la selección al payload del backend. */
function selectionToPayload(
  selection: SelectionState,
  catalog: CatalogResponse
): SelectedDocument[] {
  const out: SelectedDocument[] = [];
  for (const agency of Object.keys(selection) as AgencyId[]) {
    const docs = catalog[agency];
    for (const def of docs) {
      const sel = selection[agency][def.key];
      if (!sel) continue;
      if (sel.kind === 'simple' && sel.selected) {
        out.push({ agency, document_key: def.key });
      } else if (sel.kind === 'years' && sel.years.length > 0) {
        out.push({ agency, document_key: def.key, params: { years: sel.years } });
      } else if (sel.kind === 'year') {
        out.push({ agency, document_key: def.key, params: { year: sel.year } });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Componentes auxiliares
// ---------------------------------------------------------------------------

interface YearChipsProps {
  years: number[];
  selectedYears: number[];
  onToggle(year: number): void;
}

const YearChips: React.FC<YearChipsProps> = ({ years, selectedYears, onToggle }) => (
  <div className="flex flex-wrap gap-2">
    {years.map((y) => {
      const active = selectedYears.includes(y);
      return (
        <button
          type="button"
          key={y}
          onClick={() => onToggle(y)}
          className={`text-xs rounded-full px-3 py-1 border transition-colors ${
            active
              ? 'bg-blue-50 border-blue-300 text-blue-800 dark:bg-blue-900/40 dark:border-blue-700 dark:text-blue-200'
              : 'bg-transparent border-border text-muted-foreground hover:bg-muted'
          }`}
        >
          {y} {active && '✓'}
        </button>
      );
    })}
  </div>
);

interface AgencySectionProps {
  agency: AgencyId;
  catalog: CatalogDocumentInfo[];
  selection: AgencySelectionMap;
  onChange(updater: (prev: AgencySelectionMap) => AgencySelectionMap): void;
}

const AgencySection: React.FC<AgencySectionProps> = ({
  agency,
  catalog,
  selection,
  onChange,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const counts = countAgency(selection);

  // Las "agencia entera está marcada" se calcula como "todos los docs hijos
  // están con al menos algo seleccionado".
  const everySelected = counts.selected === counts.total && counts.total > 0;

  const toggleAll = () => {
    if (everySelected) {
      // Desmarcar todo
      onChange((prev) => {
        const out: AgencySelectionMap = {};
        for (const key of Object.keys(prev)) {
          const sel = prev[key];
          if (sel.kind === 'simple') out[key] = { kind: 'simple', selected: false };
          else if (sel.kind === 'years') out[key] = { kind: 'years', years: [] };
          else out[key] = sel; // year selectores se mantienen
        }
        return out;
      });
    } else {
      // Marcar todo (con los defaults del catálogo)
      onChange((_) => {
        const out: AgencySelectionMap = {};
        for (const def of catalog) {
          if (def.accepts_years) out[def.key] = { kind: 'years', years: [...DEFAULT_YEARS] };
          else if (def.accepts_certificate_year)
            out[def.key] = { kind: 'year', year: DEFAULT_YEARS[0] };
          else out[def.key] = { kind: 'simple', selected: true };
        }
        return out;
      });
    }
  };

  return (
    <Card className="border-border">
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-center gap-2 text-left"
        >
          {collapsed ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          )}
          <div>
            <CardTitle className="text-base">{AGENCY_LABEL[agency]}</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              {counts.selected} de {counts.total} documentos
            </p>
          </div>
        </button>
        <Button type="button" variant="outline" size="sm" onClick={toggleAll}>
          {everySelected ? 'Quitar todos' : 'Marcar todos'}
        </Button>
      </CardHeader>

      {!collapsed && (
        <CardContent className="space-y-4 pt-0">
          {agency === 'aeat' ? (
            <AeatBody agency={agency} catalog={catalog} selection={selection} onChange={onChange} />
          ) : (
            <SimpleBody agency={agency} catalog={catalog} selection={selection} onChange={onChange} />
          )}
        </CardContent>
      )}
    </Card>
  );
};

const SimpleBody: React.FC<AgencySectionProps> = ({ catalog, selection, onChange }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
    {catalog.map((def) => {
      const sel = selection[def.key];
      const checked = sel?.kind === 'simple' ? sel.selected : false;
      return (
        <label
          key={def.key}
          className="flex items-start gap-2.5 cursor-pointer text-sm rounded-md hover:bg-muted/50 px-2 py-1.5"
          title={def.description}
        >
          <Checkbox
            checked={checked}
            onCheckedChange={(v) =>
              onChange((prev) => ({
                ...prev,
                [def.key]: { kind: 'simple', selected: !!v },
              }))
            }
            className="mt-0.5"
          />
          <span>{def.label}</span>
        </label>
      );
    })}
  </div>
);

/**
 * Cuerpo de la sección AEAT — más complejo: separamos modelo 100, modelos
 * trimestrales, modelos anuales y certificado IRPF.
 */
const AeatBody: React.FC<AgencySectionProps> = ({ catalog, selection, onChange }) => {
  const byKey = (k: string) => catalog.find((d) => d.key === k);

  // Toggle de un año para un modelo concreto (años múltiples).
  const toggleYear = (key: string, year: number) => {
    onChange((prev) => {
      const sel = prev[key];
      if (sel?.kind !== 'years') return prev;
      const has = sel.years.includes(year);
      const next = has ? sel.years.filter((y) => y !== year) : [...sel.years, year].sort((a, b) => b - a);
      return { ...prev, [key]: { kind: 'years', years: next } };
    });
  };

  // Toggle global del modelo (los años entran/salen al chasquido).
  const toggleSimple = (key: string) => {
    onChange((prev) => {
      const sel = prev[key];
      if (sel?.kind === 'years') {
        const target =
          sel.years.length > 0 ? { kind: 'years' as const, years: [] } : { kind: 'years' as const, years: [...DEFAULT_YEARS] };
        return { ...prev, [key]: target };
      }
      return prev;
    });
  };

  const setSingleYear = (key: string, year: number) => {
    onChange((prev) => ({ ...prev, [key]: { kind: 'year', year } }));
  };

  const m100 = byKey('modelo_100');
  const certIrpf = byKey('certificado_irpf');

  return (
    <div className="space-y-5">
      {m100 && (
        <div>
          <p className="text-xs text-muted-foreground mb-2">{m100.label}</p>
          <YearChips
            years={DEFAULT_YEARS}
            selectedYears={
              selection[m100.key]?.kind === 'years'
                ? (selection[m100.key] as { kind: 'years'; years: number[] }).years
                : []
            }
            onToggle={(y) => toggleYear(m100.key, y)}
          />
        </div>
      )}

      <div>
        <p className="text-xs text-muted-foreground mb-2">Modelos trimestrales</p>
        <div className="space-y-2">
          {QUARTERLY_KEYS.map((k) => {
            const def = byKey(k);
            if (!def) return null;
            const sel = selection[k];
            const active = sel?.kind === 'years' && sel.years.length > 0;
            return (
              <div key={k} className="flex items-start gap-2 text-sm">
                <Checkbox
                  checked={active}
                  onCheckedChange={() => toggleSimple(k)}
                  className="mt-0.5"
                />
                <div className="flex-1">
                  <div className="font-medium">{def.label.replace(' (trimestral)', '')}</div>
                  {active && (
                    <div className="mt-1.5">
                      <YearChips
                        years={DEFAULT_YEARS}
                        selectedYears={(sel as { kind: 'years'; years: number[] }).years}
                        onToggle={(y) => toggleYear(k, y)}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <p className="text-xs text-muted-foreground mb-2">Modelos anuales</p>
        <div className="space-y-2">
          {ANNUAL_KEYS.map((k) => {
            const def = byKey(k);
            if (!def) return null;
            const sel = selection[k];
            const active = sel?.kind === 'years' && sel.years.length > 0;
            return (
              <div key={k} className="flex items-start gap-2 text-sm">
                <Checkbox
                  checked={active}
                  onCheckedChange={() => toggleSimple(k)}
                  className="mt-0.5"
                />
                <div className="flex-1">
                  <div className="font-medium">{def.label}</div>
                  {active && (
                    <div className="mt-1.5">
                      <YearChips
                        years={DEFAULT_YEARS}
                        selectedYears={(sel as { kind: 'years'; years: number[] }).years}
                        onToggle={(y) => toggleYear(k, y)}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {certIrpf && (
        <div>
          <p className="text-xs text-muted-foreground mb-2">{certIrpf.label}</p>
          <div className="flex items-center gap-3">
            <Label className="text-sm">Año:</Label>
            <select
              className="border rounded-md px-2 py-1 text-sm bg-background"
              value={
                selection[certIrpf.key]?.kind === 'year'
                  ? (selection[certIrpf.key] as { kind: 'year'; year: number }).year
                  : DEFAULT_YEARS[0]
              }
              onChange={(e) => setSingleYear(certIrpf.key, parseInt(e.target.value, 10))}
            >
              {DEFAULT_YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Página principal
// ---------------------------------------------------------------------------

const NewRequestPage: React.FC = () => {
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [selection, setSelection] = useState<SelectionState | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    requestRepository
      .getCatalog()
      .then((data) => {
        if (cancelled) return;
        setCatalog(data);
        setSelection(buildInitialSelection(data));
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar el catálogo de documentos.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const totalSelected = useMemo(
    () => (selection ? countSelected(selection) : 0),
    [selection]
  );

  const isFormValid =
    clientName.trim().length >= 2 &&
    /\S+@\S+\.\S+/.test(clientEmail) &&
    totalSelected > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || !selection || !catalog) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const documents = selectionToPayload(selection, catalog);
      const created = await requestRepository.create({
        client_full_name: clientName.trim(),
        client_email: clientEmail.trim().toLowerCase(),
        documents,
      });
      navigate(AGENCIES_PATHS.REQUEST_DETAIL.replace(':id', created.id));
    } catch (err) {
      if (err instanceof ManagementApiError) {
        if (err.status === 402) {
          setSubmitError(
            'Tu cuenta ha alcanzado el límite mensual de solicitudes. Contacta con tu administrador para ampliar el plan.'
          );
        } else if (err.status === 403) {
          setSubmitError(
            err.detail ||
              'No tienes permisos suficientes para crear solicitudes.'
          );
        } else {
          setSubmitError(err.detail || 'No se pudo crear la solicitud.');
        }
      } else {
        setSubmitError('No se pudo crear la solicitud.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground gap-2">
        <Loader2 className="h-4 w-4 animate-spin" /> Cargando catálogo…
      </div>
    );
  }
  if (error || !catalog || !selection) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {error || 'No se pudo cargar el catálogo de documentos.'}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <Link
            to={AGENCIES_PATHS.OPERATOR_DASHBOARD}
            className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Volver a solicitudes
          </Link>
          <h1 className="text-2xl font-semibold">Nueva solicitud</h1>
          <p className="text-sm text-muted-foreground">
            Documentación que se le pedirá al cliente final.
          </p>
        </div>
        <span className="text-sm text-muted-foreground whitespace-nowrap">
          {totalSelected} {totalSelected === 1 ? 'documento' : 'documentos'} seleccionado
          {totalSelected === 1 ? '' : 's'}
        </span>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Datos del cliente</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="client-name">Nombre completo</Label>
            <Input
              id="client-name"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Nombre y apellidos"
              required
              minLength={2}
              maxLength={200}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="client-email">Email</Label>
            <Input
              id="client-email"
              type="email"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              placeholder="cliente@ejemplo.com"
              required
            />
            <p className="text-xs text-muted-foreground">
              Recibirá un enlace seguro con su token de acceso.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {(['social-security', 'aeat', 'cirbe'] as AgencyId[]).map((agency) => (
          <AgencySection
            key={agency}
            agency={agency}
            catalog={catalog[agency]}
            selection={selection[agency]}
            onChange={(updater) =>
              setSelection((prev) => {
                if (!prev) return prev;
                return { ...prev, [agency]: updater(prev[agency]) };
              })
            }
          />
        ))}
      </div>

      {submitError && (
        <Alert variant="destructive">
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      )}

      <div className="flex items-center justify-between border-t pt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => navigate(AGENCIES_PATHS.OPERATOR_DASHBOARD)}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={!isFormValid || submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Crear solicitud
        </Button>
      </div>
    </form>
  );
};

export default NewRequestPage;
