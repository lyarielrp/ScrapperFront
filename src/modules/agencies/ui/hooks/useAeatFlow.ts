/**
 * @file useAeatFlow.ts
 *
 * Máquina de estados del wizard AEAT (lado cliente). Orquesta:
 *
 *   collecting_data
 *      → requesting_pin   (POST /aeat/solicitar)
 *      → awaiting_pin
 *      → confirming        (POST /aeat/confirmar)
 *      → downloading       (POST /aeat/descargar)
 *      → completed
 *
 * El payload de descarga lo pasa el componente padre (depende de los
 * items AEAT seleccionados en la solicitud, agrupados por modelo).
 */
import { useCallback, useState } from 'react';
import {
  confirmarAeatPin,
  descargarMultipleAeat,
  limpiarSesionAeat,
  solicitarAeat,
  type AeatDownloadFile,
  type DescargaMultipleRequest,
} from '@/modules/agencies/infrastructure/services/aeatService';
import { ScraperApiError } from '@/modules/agencies/domain/types';

export type AeatWizardStep =
  | 'collecting_data'
  | 'requesting_pin'
  | 'awaiting_pin'
  | 'confirming'
  | 'downloading'
  | 'completed'
  | 'error';

export interface AeatFlowState {
  step: AeatWizardStep;
  requestId: string | null;
  errorMessage: string | null;
  pinInvalid: boolean;
  files: AeatDownloadFile[];
}

export interface InitiateInput {
  dni: string;
  fechaCaducidad: string;
}

const INITIAL_STATE: AeatFlowState = {
  step: 'collecting_data',
  requestId: null,
  errorMessage: null,
  pinInvalid: false,
  files: [],
};

/**
 * Construye el payload de DescargaMultiple a partir de la lista de items
 * AEAT que vienen del backend de gestión.
 */
export interface AeatItemSelection {
  document_key: string;
  /** Para modelo_100, anuales, trimestrales: el year. */
  year?: number;
  /** Para trimestrales: 1T/2T/3T/4T. (Sin uso al construir el payload, el backend descarga los 4 si pides el modelo). */
  period?: string;
}

export function buildDescargaPayload(
  requestId: string,
  items: AeatItemSelection[]
): DescargaMultipleRequest {
  const out: DescargaMultipleRequest = { request_id: requestId };

  // Agrupa por document_key acumulando años únicos.
  const yearsByKey = new Map<string, Set<number>>();
  for (const it of items) {
    if (typeof it.year !== 'number') continue;
    const set = yearsByKey.get(it.document_key) ?? new Set<number>();
    set.add(it.year);
    yearsByKey.set(it.document_key, set);
  }
  const yearsOf = (k: string): number[] => Array.from(yearsByKey.get(k) ?? []).sort();

  if (yearsByKey.has('modelo_100')) {
    out.modelo_100 = { years: yearsOf('modelo_100') };
  }

  const trimestrales = (
    [
      ['modelo_111', '111'],
      ['modelo_115', '115'],
      ['modelo_130', '130'],
      ['modelo_131', '131'],
      ['modelo_303', '303'],
    ] as const
  )
    .filter(([k]) => yearsByKey.has(k))
    .map(([k, code]) => ({ modelo: code as '111' | '115' | '130' | '131' | '303', years: yearsOf(k) }));
  if (trimestrales.length > 0) out.trimestrales = trimestrales;

  const anuales = (
    [
      ['modelo_180', '180'],
      ['modelo_190', '190'],
      ['modelo_200', '200'],
      ['modelo_347', '347'],
      ['modelo_390', '390'],
    ] as const
  )
    .filter(([k]) => yearsByKey.has(k))
    .map(([k, code]) => ({ modelo: code as '180' | '190' | '200' | '347' | '390', years: yearsOf(k) }));
  if (anuales.length > 0) out.anuales = anuales;

  const certYears = yearsOf('certificado_irpf');
  if (certYears.length > 0) {
    out.certificado = { year: certYears[0] };
  }

  return out;
}

export function useAeatFlow(items: AeatItemSelection[]) {
  const [state, setState] = useState<AeatFlowState>(INITIAL_STATE);

  const reset = useCallback(() => setState(INITIAL_STATE), []);

  const initiate = useCallback(async (input: InitiateInput) => {
    setState((s) => ({ ...s, step: 'requesting_pin', errorMessage: null }));
    try {
      const r = await solicitarAeat({
        dni: input.dni,
        fecha_validez: input.fechaCaducidad,
      });
      setState((s) => ({
        ...s,
        step: 'awaiting_pin',
        requestId: r.request_id,
        errorMessage: null,
        pinInvalid: false,
      }));
    } catch (err) {
      const message =
        err instanceof ScraperApiError
          ? err.detail
          : 'No se pudo iniciar el proceso AEAT.';
      setState((s) => ({ ...s, step: 'error', errorMessage: message }));
    }
  }, []);

  const confirmPin = useCallback(
    async (pin: string) => {
      setState((s) => ({ ...s, step: 'confirming', pinInvalid: false }));
      try {
        const requestId = state.requestId;
        if (!requestId) throw new Error('Sin sesión activa.');
        await confirmarAeatPin({ request_id: requestId, pin });

        // Tras autenticación, descargamos en una sola llamada.
        setState((s) => ({ ...s, step: 'downloading' }));
        const payload = buildDescargaPayload(requestId, items);
        const r = await descargarMultipleAeat(payload);
        setState((s) => ({
          ...s,
          step: 'completed',
          files: r.files ?? [],
        }));
        // Limpieza opcional de la sesión Playwright.
        limpiarSesionAeat(requestId).catch(() => undefined);
      } catch (err) {
        if (err instanceof ScraperApiError && err.isInvalidPin()) {
          setState((s) => ({ ...s, step: 'awaiting_pin', pinInvalid: true }));
          return;
        }
        const message =
          err instanceof ScraperApiError
            ? err.detail
            : err instanceof Error
              ? err.message
              : 'Error al confirmar el PIN AEAT.';
        setState((s) => ({ ...s, step: 'error', errorMessage: message }));
      }
    },
    [state.requestId, items]
  );

  const goBackToForm = useCallback(() => {
    setState((s) => ({ ...s, step: 'collecting_data', errorMessage: null }));
  }, []);

  return { state, initiate, confirmPin, reset, goBackToForm };
}
