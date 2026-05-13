/**
 * @file useCirbeFlow.ts
 *
 * Hook que orquesta el flujo del wizard de CIRBE. Diferencias con el de
 * Seguridad Social:
 *
 *   1. Tras el PIN se necesitan datos extra: birthdate, email, period.
 *   2. La descarga del informe NO es inmediata — el Banco de España
 *      tarda minutos u horas. Tras la confirmación se entra en una
 *      fase de polling al endpoint /cirbe/status/{id}.
 *
 * Implementa la máquina de estados de la sección 4.4 de la
 * especificación funcional.
 *
 * @module modules/agencies/ui/hooks
 */
import { useCallback, useRef, useState } from 'react';
import {
  initCirbe,
  confirmCirbePin,
  getCirbeStatus,
  getCirbeDownloadPath,
} from '@/modules/agencies/infrastructure/services/cirbeService';
import {
  ScraperApiError,
  type CirbeWizardStep,
  type CirbeReport,
  type CirbeStatusResponse,
} from '@/modules/agencies/domain/types';
import { generateRequesterId } from '../lib/formatters';
import { CIRBE_NOTIFICATION_EMAIL } from '../lib/constants';

export interface CirbeFlowState {
  step: CirbeWizardStep;
  requesterId: string | null;
  sessionStartedAt: number | null;
  errorMessage: string | null;
  pinInvalid: boolean;
  reports: CirbeReport[];
  /** Último estado devuelto por el endpoint de status (durante polling). */
  lastStatus: CirbeStatusResponse | null;
}

export interface CirbeInitiateInput {
  dni: string;
  /** Fecha de validez del DNI en ISO YYYY-MM-DD. */
  validDate: string;
}

export interface CirbeConfirmPinInput {
  pin: string;
  /** Fecha de nacimiento en ISO YYYY-MM-DD; el hook la convierte a DD/MM/AAAA. */
  birthdateIso: string;
  /** Periodo opcional AAAA/MM. */
  period?: string;
}

const INITIAL_STATE: CirbeFlowState = {
  step: 'collecting_data',
  requesterId: null,
  sessionStartedAt: null,
  errorMessage: null,
  pinInvalid: false,
  reports: [],
  lastStatus: null,
};

/**
 * Convierte una fecha ISO YYYY-MM-DD a DD/MM/AAAA exigido por el backend.
 */
function isoToDdMmYyyy(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function useCirbeFlow() {
  const [state, setState] = useState<CirbeFlowState>(INITIAL_STATE);
  const inFlight = useRef(false);

  const initiate = useCallback(
    async (input: CirbeInitiateInput): Promise<void> => {
      if (inFlight.current) return;
      inFlight.current = true;

      const id = generateRequesterId();
      setState((s) => ({
        ...s,
        step: 'requesting_pin',
        requesterId: id,
        errorMessage: null,
        pinInvalid: false,
      }));

      try {
        await initCirbe(id, {
          dni: input.dni,
          valid_date: input.validDate,
        });
        setState((s) => ({
          ...s,
          step: 'awaiting_pin',
          sessionStartedAt: Date.now(),
        }));
      } catch (err) {
        setState((s) => ({
          ...s,
          step: 'error',
          errorMessage: describeFlowError(err),
        }));
      } finally {
        inFlight.current = false;
      }
    },
    []
  );

  const confirmPin = useCallback(
    async (input: CirbeConfirmPinInput): Promise<void> => {
      if (inFlight.current) return;
      const id = state.requesterId;
      if (!id) {
        setState((s) => ({
          ...s,
          step: 'error',
          errorMessage:
            'No hay sesión activa. Vuelva a iniciar el proceso desde el principio.',
        }));
        return;
      }
      inFlight.current = true;
      setState((s) => ({
        ...s,
        step: 'confirming',
        errorMessage: null,
        pinInvalid: false,
      }));

      try {
        await confirmCirbePin(id, {
          pin: input.pin,
          birthdate: isoToDdMmYyyy(input.birthdateIso),
          // El email NO lo introduce el cliente — siempre la dirección de
          // la plataforma (constante).
          email: CIRBE_NOTIFICATION_EMAIL,
          period: input.period,
        });
        // Tras la confirmación, el informe aún NO está disponible.
        // Pasamos al paso de espera asíncrona; el polling se gestiona
        // en el componente que use el hook.
        setState((s) => ({ ...s, step: 'awaiting_report' }));
      } catch (err) {
        if (err instanceof ScraperApiError && err.isInvalidPin()) {
          setState((s) => ({
            ...s,
            step: 'awaiting_pin',
            errorMessage: err.detail,
            pinInvalid: true,
          }));
          return;
        }
        if (err instanceof ScraperApiError && err.code === 'SESSION_EXPIRED') {
          setState((s) => ({
            ...s,
            step: 'error',
            errorMessage:
              'La sesión ha caducado. Vuelva a iniciar el proceso desde el principio.',
          }));
          return;
        }
        setState((s) => ({
          ...s,
          step: 'error',
          errorMessage: describeFlowError(err),
        }));
      } finally {
        inFlight.current = false;
      }
    },
    [state.requesterId]
  );

  /**
   * Una pasada del polling. Pensada para ser llamada desde `usePolling`.
   */
  const fetchStatus = useCallback(async (): Promise<CirbeStatusResponse> => {
    const id = state.requesterId;
    if (!id) {
      throw new Error('No hay sesión activa.');
    }
    const status = await getCirbeStatus(id);
    setState((s) => ({ ...s, lastStatus: status }));
    if (status.status === 'completed' && id) {
      setState((s) => ({
        ...s,
        step: 'completed',
        reports: [
          {
            key: 'global',
            title: 'Informe global',
            description:
              'Vista resumen de la posición CIRBE del titular ante el conjunto de entidades declarantes.',
            downloadPath: getCirbeDownloadPath(id, 'global'),
          },
          {
            key: 'detallado',
            title: 'Informe detallado',
            description:
              'Detalle por entidad y operación con los datos completos declarados a la CIRBE.',
            downloadPath: getCirbeDownloadPath(id, 'detallado'),
          },
        ],
      }));
    }
    if (status.status === 'failed') {
      setState((s) => ({
        ...s,
        step: 'error',
        errorMessage:
          status.message ??
          'El Banco de España no ha podido generar el informe.',
      }));
    }
    return status;
  }, [state.requesterId]);

  const reset = useCallback((): void => {
    setState(INITIAL_STATE);
  }, []);

  const goBackToForm = useCallback((): void => {
    setState((s) => ({
      ...s,
      step: 'collecting_data',
      errorMessage: null,
      pinInvalid: false,
    }));
  }, []);

  return {
    state,
    initiate,
    confirmPin,
    fetchStatus,
    reset,
    goBackToForm,
  };
}

function describeFlowError(err: unknown): string {
  if (err instanceof ScraperApiError) {
    switch (err.code) {
      case 'INVALID_INPUT':
        return err.detail;
      case 'NOT_FOUND':
        return 'La sesión no existe o ha caducado. Reinicie el proceso.';
      case 'CONFLICT':
        return 'Hay otra operación en curso para esta sesión. Espere unos segundos e inténtelo de nuevo.';
      case 'SESSION_EXPIRED':
        return 'La sesión ha caducado. Vuelva a empezar.';
      case 'BAD_GATEWAY':
        return 'No hemos podido conectar con el Banco de España. Inténtelo de nuevo.';
      case 'TIMEOUT':
        return 'El portal del Banco de España está tardando demasiado. Vuelva a intentarlo en unos minutos.';
      case 'NETWORK_ERROR':
        return 'Error de red. Compruebe su conexión a Internet.';
      default:
        return err.detail || 'Ha ocurrido un error inesperado.';
    }
  }
  if (err instanceof Error) return err.message;
  return 'Ha ocurrido un error inesperado.';
}
