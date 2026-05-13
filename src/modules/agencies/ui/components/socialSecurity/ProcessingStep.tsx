/**
 * @file ProcessingStep.tsx
 *
 * Pantalla de espera con animación, usada tanto entre la solicitud de
 * PIN y la recepción ("estamos contactando con la Seguridad Social…")
 * como durante la confirmación ("descargando bases de cotización…").
 *
 * @module modules/agencies/ui/components/socialSecurity
 */
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/shadcn/components/ui/card';

export interface ProcessingStepProps {
  /** Título principal del card. */
  title: string;
  /** Mensaje informativo bajo el título (puede ser largo). */
  message: string;
  /**
   * Lista opcional de fases para ir mostrando rotativamente y dar
   * sensación de progreso (la duración de cada fase la calculamos
   * automáticamente repartiendo `estimatedSeconds`).
   */
  phases?: string[];
  /**
   * Duración estimada total en segundos. Usada para repartir las fases
   * y para mostrar una barra de progreso aproximada. Por defecto 60 s.
   */
  estimatedSeconds?: number;
}

export function ProcessingStep({
  title,
  message,
  phases,
  estimatedSeconds = 60,
}: ProcessingStepProps) {
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  // Rotamos por las fases dividiendo equitativamente el tiempo estimado.
  useEffect(() => {
    if (!phases || phases.length === 0) return;
    const intervalMs = (estimatedSeconds * 1000) / phases.length;
    const interval = setInterval(() => {
      setPhaseIndex((i) => Math.min(i + 1, phases.length - 1));
    }, intervalMs);
    return () => clearInterval(interval);
  }, [phases, estimatedSeconds]);

  // Barra de progreso indeterminada-ish: avanza linealmente hasta el 95%
  // y se queda ahí para no engañar al usuario.
  useEffect(() => {
    const ms = estimatedSeconds * 1000;
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const p = Math.min(95, (elapsed / ms) * 100);
      setProgress(p);
    }, 250);
    return () => clearInterval(interval);
  }, [estimatedSeconds]);

  const currentPhase = phases?.[phaseIndex];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {message}
        </p>

        {/* Barra de progreso aproximada */}
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          aria-label="Progreso de la operación"
          className="h-2 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full bg-primary transition-[width] duration-500 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>

        {currentPhase && (
          <p
            className="text-center text-xs font-medium text-foreground/80"
            aria-live="polite"
          >
            {currentPhase}
          </p>
        )}

        <p className="text-center text-xs text-muted-foreground">
          No cierre esta ventana mientras se completa el proceso.
        </p>
      </CardContent>
    </Card>
  );
}
