/**
 * @file useSocialSecurityFlow.ts
 *
 * Hook que orquesta el flujo completo del wizard de Seguridad Social.
 * Implementa la máquina de estados descrita en la sección 4.3 de la
 * especificación funcional:
 *
 *   collecting_data
 *      → requesting_pin   (POST /bases/{id})
 *      → awaiting_pin
 *      → confirming        (POST /bases/confirm/{id})
 *      → completed
 *
 * Cualquier paso puede transitar a `error`. Si el error es PIN incorrecto
 * (HTTP 400 con detail "PIN incorrecto"), volvemos a `awaiting_pin` sin
 * romper el wizard (criterio CA-04).
 *
 * @module modules/agencies/ui/hooks
 */
import { useCallback, useRef, useState } from 'react';
import {
  initSocialSecurity,
  confirmSocialSecurityPin,
  getSocialSecurityDownloadPaths,
} from '@/modules/agencies/infrastructure/services/socialSecurityService';
import {
  ScraperApiError,
  type SocialSecurityWizardStep,
  type SocialSecurityReport,
} from '@/modules/agencies/domain/types';
import { generateRequesterId } from '../lib/formatters';

export interface SocialSecurityFlowState {
  /** Paso actual del wizard. */
  step: SocialSecurityWizardStep;
  /** Identificador de sesión backend (UUID generado en cliente). */
  requesterId: string | null;
  /** Timestamp en ms del inicio de sesión backend (para el cronómetro). */
  sessionStartedAt: number | null;
  /** Mensaje de error a mostrar al usuario, si lo hay. */
  errorMessage: string | null;
  /** Marca si el último error fue específicamente "PIN incorrecto". */
  pinInvalid: boolean;
  /** Lista de informes disponibles tras completar el flujo. */
  reports: SocialSecurityReport[];
}

export interface InitiateInput {
  dni: string;
  /** Fecha de validez del DNI en ISO YYYY-MM-DD. */
  fechaCaducidad: string;
}

const INITIAL_STATE: SocialSecurityFlowState = {
  step: 'collecting_data',
  requesterId: null,
  sessionStartedAt: null,
  errorMessage: null,
  pinInvalid: false,
  reports: [],
};

export function useSocialSecurityFlow() {
  const [state, setState] = useState<SocialSecurityFlowState>(INITIAL_STATE);
  // Guard simple para evitar dobles invocaciones cuando el usuario hace
  // doble click en un botón antes de que React deshabilite el botón.
  const inFlight = useRef(false);

  /**
   * Paso 1 → 2 → 3: solicita el PIN al portal y espera el SMS.
   * El backend puede tardar entre 30 y 90 segundos en responder.
   */
  const initiate = useCallback(async (input: InitiateInput): Promise<void> => {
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
      await initSocialSecurity(id, {
        dni: input.dni,
        fecha_caducidad: input.fechaCaducidad,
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
  }, []);

  /**
   * Paso 3 → 4 → 5: confirma el PIN, espera la descarga y avanza a
   * resultados. PIN incorrecto vuelve a `awaiting_pin` sin avanzar.
   */
  const confirmPin = useCallback(
    async (pin: string): Promise<void> => {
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
        await confirmSocialSecurityPin(id, { pin });
        const paths = getSocialSecurityDownloadPaths(id);
        setState((s) => ({
          ...s,
          step: 'completed',
          reports: [
            {
              key: 'bases',
              title: 'Bases de cotización',
              description:
                'Informe con las bases mensuales por las que el titular ha cotizado a la Seguridad Social.',
              downloadPath: paths.bases,
            },
            {
              key: 'vidaLaboral',
              title: 'Vida laboral',
              description:
                'Informe con el historial completo de cotizaciones del titular.',
              downloadPath: paths.vidaLaboral,
            },
            {
              key: 'certificado',
              title: 'Certificado de estar al corriente',
              description:
                'Documento que acredita que el titular no tiene deudas con la Seguridad Social.',
              downloadPath: paths.certificado,
            },
          ],
        }));
      } catch (err) {
        if (err instanceof ScraperApiError && err.isInvalidPin()) {
          // PIN incorrecto: volvemos a 'awaiting_pin' para reintentar (CA-04)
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
   * Reinicia el wizard (botón "Hacer otra consulta" o "Reiniciar tras
   * sesión caducada").
   */
  const reset = useCallback((): void => {
    setState(INITIAL_STATE);
  }, []);

  /**
   * Vuelve al paso 1 manteniendo cualquier dato que el usuario quiera
   * conservar (no se conserva nada en esta versión por privacidad).
   */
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
    reset,
    goBackToForm,
  };
}

/**
 * Convierte un error capturado en un mensaje en español apropiado para
 * mostrar al usuario.
 */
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
        return 'No hemos podido conectar con la Seguridad Social. Inténtelo de nuevo.';
      case 'TIMEOUT':
        return 'El portal oficial está tardando demasiado. Vuelva a intentarlo en unos minutos.';
      case 'NETWORK_ERROR':
        return 'Error de red. Compruebe su conexión a Internet.';
      default:
        return err.detail || 'Ha ocurrido un error inesperado.';
    }
  }
  if (err instanceof Error) return err.message;
  return 'Ha ocurrido un error inesperado.';
}
