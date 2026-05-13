/**
 * @file usePolling.ts
 *
 * Hook genérico para implementar polling con:
 *
 *   - Intervalo configurable.
 *   - Pausa automática cuando la pestaña pierde el foco
 *     (Page Visibility API), reanudación al volver.
 *   - Tope de intentos para evitar bucles infinitos.
 *   - Callback `shouldStop` para terminar el polling cuando el resultado
 *     ya satisface la condición (p. ej. status === 'completed').
 *
 * Pensado para el flujo CIRBE (sección 7.4 de la especificación), pero
 * lo bastante genérico como para reutilizarse en otros futuros endpoints.
 *
 * @module modules/agencies/ui/hooks
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export interface UsePollingOptions<T> {
  /** Función que ejecuta una pasada del polling. */
  fetcher: () => Promise<T>;
  /** Intervalo en milisegundos entre pasadas. Por defecto 30 s. */
  intervalMs?: number;
  /** Máximo de intentos antes de detener automáticamente. Por defecto 60. */
  maxAttempts?: number;
  /** Devuelve true si hay que dejar de hacer polling. */
  shouldStop?: (data: T) => boolean;
  /** Iniciar polling automáticamente. Por defecto true. */
  enabled?: boolean;
  /** Callback cuando el polling termina por cumplir `shouldStop`. */
  onResolved?: (data: T) => void;
  /** Callback cuando el polling termina por agotar los intentos. */
  onTimeout?: () => void;
  /** Callback cuando una pasada lanza error. */
  onError?: (error: unknown) => void;
}

export interface UsePollingResult<T> {
  /** Último dato obtenido (null si aún no se ha completado ninguna pasada). */
  data: T | null;
  /** True mientras hay un poll en curso o pendiente. */
  isPolling: boolean;
  /** Número de intentos realizados. */
  attempts: number;
  /** Último error capturado, si lo hubo. */
  error: unknown | null;
  /** Detiene manualmente el polling. */
  stop: () => void;
  /** Reinicia el contador de intentos y vuelve a hacer polling. */
  restart: () => void;
}

/**
 * Hook reutilizable para polling.
 *
 * @example
 *   const { data, isPolling, stop } = usePolling({
 *     fetcher: () => getCirbeStatus(requesterId),
 *     intervalMs: 30_000,
 *     maxAttempts: 60,
 *     shouldStop: (s) => s.status === 'completed' || s.status === 'failed',
 *     onResolved: (s) => navigateToResults(s),
 *   });
 */
export function usePolling<T>(
  options: UsePollingOptions<T>
): UsePollingResult<T> {
  const {
    fetcher,
    intervalMs = 30_000,
    maxAttempts = 60,
    shouldStop,
    enabled = true,
    onResolved,
    onTimeout,
    onError,
  } = options;

  const [data, setData] = useState<T | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [isPolling, setIsPolling] = useState(enabled);
  const [error, setError] = useState<unknown | null>(null);

  // Refs para evitar problemas con closures obsoletos en los timers.
  const fetcherRef = useRef(fetcher);
  const shouldStopRef = useRef(shouldStop);
  const onResolvedRef = useRef(onResolved);
  const onTimeoutRef = useRef(onTimeout);
  const onErrorRef = useRef(onError);
  const stoppedRef = useRef(false);

  useEffect(() => {
    fetcherRef.current = fetcher;
    shouldStopRef.current = shouldStop;
    onResolvedRef.current = onResolved;
    onTimeoutRef.current = onTimeout;
    onErrorRef.current = onError;
  }, [fetcher, shouldStop, onResolved, onTimeout, onError]);

  const stop = useCallback(() => {
    stoppedRef.current = true;
    setIsPolling(false);
  }, []);

  const restart = useCallback(() => {
    stoppedRef.current = false;
    setAttempts(0);
    setError(null);
    setIsPolling(true);
  }, []);

  // Bucle de polling.
  useEffect(() => {
    if (!isPolling) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const run = async (currentAttempt: number) => {
      if (cancelled || stoppedRef.current) return;

      // Pausamos si la pestaña no está visible (Page Visibility).
      if (typeof document !== 'undefined' && document.hidden) {
        timer = setTimeout(() => run(currentAttempt), 1_000);
        return;
      }

      try {
        const result = await fetcherRef.current();
        if (cancelled || stoppedRef.current) return;

        setData(result);
        setError(null);
        const nextAttempt = currentAttempt + 1;
        setAttempts(nextAttempt);

        if (shouldStopRef.current?.(result)) {
          stoppedRef.current = true;
          setIsPolling(false);
          onResolvedRef.current?.(result);
          return;
        }

        if (nextAttempt >= maxAttempts) {
          stoppedRef.current = true;
          setIsPolling(false);
          onTimeoutRef.current?.();
          return;
        }

        timer = setTimeout(() => run(nextAttempt), intervalMs);
      } catch (err) {
        if (cancelled || stoppedRef.current) return;
        setError(err);
        onErrorRef.current?.(err);
        // Tras un error, reintentamos en el siguiente tick (no rompemos el
        // polling: los errores transitorios son comunes con scrapers).
        timer = setTimeout(() => run(currentAttempt + 1), intervalMs);
      }
    };

    // Primera pasada inmediata.
    run(0);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isPolling, intervalMs, maxAttempts]);

  return { data, isPolling, attempts, error, stop, restart };
}
