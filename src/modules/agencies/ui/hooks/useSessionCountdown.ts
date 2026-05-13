/**
 * @file useSessionCountdown.ts
 *
 * Hook para mostrar un cronómetro descendente del TTL de la sesión backend
 * (15 minutos en /bases y /cirbe). Cuando el cronómetro llega a cero, el
 * componente que lo usa debe mostrar "sesión caducada" y permitir reiniciar
 * el wizard.
 *
 * @module modules/agencies/ui/hooks
 */
import { useEffect, useState } from 'react';

/**
 * TTL del contexto activo en el backend, según especificación 1.2.
 * Coincide con `CONTEXT_TTL = timedelta(minutes=15)` en bases y cirbe.
 */
export const SESSION_TTL_MS = 15 * 60 * 1000;

export interface UseSessionCountdownOptions {
  /** Timestamp en ms (Date.now()) en el que se inició la sesión backend. */
  startedAt: number | null;
  /** TTL total en ms. Por defecto 15 minutos. */
  ttlMs?: number;
  /** Callback cuando el cronómetro llega a cero. */
  onExpire?: () => void;
}

export interface CountdownValue {
  /** Milisegundos restantes (>= 0). 0 si la sesión expiró. */
  remainingMs: number;
  /** Cadena formateada "MM:SS". */
  formatted: string;
  /** True si la sesión ha expirado. */
  expired: boolean;
}

/**
 * Devuelve el tiempo restante de sesión, actualizado cada segundo.
 *
 * El hook es resiliente al hot reload y a cambios en `startedAt`: si
 * cambia, el cronómetro se reinicia.
 */
export function useSessionCountdown(
  options: UseSessionCountdownOptions
): CountdownValue {
  const { startedAt, ttlMs = SESSION_TTL_MS, onExpire } = options;

  const compute = (): number => {
    if (startedAt == null) return ttlMs;
    const elapsed = Date.now() - startedAt;
    return Math.max(0, ttlMs - elapsed);
  };

  const [remainingMs, setRemainingMs] = useState<number>(compute);

  useEffect(() => {
    if (startedAt == null) {
      setRemainingMs(ttlMs);
      return;
    }
    setRemainingMs(compute());
    let firedExpire = false;

    const interval = setInterval(() => {
      const next = compute();
      setRemainingMs(next);
      if (next === 0 && !firedExpire) {
        firedExpire = true;
        onExpire?.();
      }
    }, 1_000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startedAt, ttlMs]);

  const totalSeconds = Math.floor(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(
    seconds
  ).padStart(2, '0')}`;

  return {
    remainingMs,
    formatted,
    expired: remainingMs === 0,
  };
}
