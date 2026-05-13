/**
 * @file SessionCountdown.tsx
 *
 * Pildora visual con el cronómetro descendente de la sesión backend
 * (TTL 15 min). Cambia de color a amarillo cuando quedan menos de 3 min
 * y a rojo cuando quedan menos de 1 min.
 *
 * @module modules/agencies/ui/components/shared
 */
import { Clock } from 'lucide-react';
import { useSessionCountdown } from '../../hooks/useSessionCountdown';
import { cn } from '@/shadcn/lib/utils';

export interface SessionCountdownProps {
  /** Timestamp en ms en que se inició la sesión backend. */
  startedAt: number | null;
  /** Callback al expirar la sesión. */
  onExpire?: () => void;
  className?: string;
}

const THREE_MIN = 3 * 60 * 1000;
const ONE_MIN = 60 * 1000;

export function SessionCountdown({
  startedAt,
  onExpire,
  className,
}: SessionCountdownProps) {
  const countdown = useSessionCountdown({ startedAt, onExpire });

  // No renderizar si aún no hay sesión iniciada
  if (startedAt == null) return null;

  const danger = countdown.remainingMs <= ONE_MIN;
  const warn = !danger && countdown.remainingMs <= THREE_MIN;

  return (
    <div
      role="timer"
      aria-live="polite"
      aria-label="Tiempo restante de sesión"
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium tabular-nums',
        countdown.expired || danger
          ? 'border-destructive/40 bg-destructive/10 text-destructive'
          : warn
            ? 'border-warning/40 bg-warning/10 text-warning-foreground'
            : 'border-border bg-muted text-muted-foreground',
        className
      )}
    >
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      {countdown.expired ? (
        <span>Sesión caducada</span>
      ) : (
        <span>
          Sesión: <strong>{countdown.formatted}</strong>
        </span>
      )}
    </div>
  );
}
