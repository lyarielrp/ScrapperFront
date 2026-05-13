/**
 * @file WizardStepper.tsx
 *
 * Indicador visual de progreso para wizards de varios pasos. Muestra el
 * estado de cada paso (pendiente, activo, completado, error) y barras de
 * conexión entre pasos.
 *
 * Cumple WCAG 2.1 AA con etiquetas ARIA (`aria-current`, lista ordenada).
 *
 * @module modules/agencies/ui/components/shared
 */
import { Check, AlertCircle } from 'lucide-react';
import { cn } from '@/shadcn/lib/utils';

export type StepStatus = 'pending' | 'active' | 'completed' | 'error';

export interface WizardStep {
  /** Identificador estable. */
  id: string;
  /** Etiqueta corta (1–2 palabras). */
  label: string;
  /** Estado visual del paso. */
  status: StepStatus;
}

export interface WizardStepperProps {
  steps: WizardStep[];
  className?: string;
}

export function WizardStepper({ steps, className }: WizardStepperProps) {
  return (
    <ol
      className={cn(
        'flex w-full items-center justify-between gap-1',
        className
      )}
      aria-label="Progreso del wizard"
    >
      {steps.map((step, i) => {
        const isLast = i === steps.length - 1;
        return (
          <li
            key={step.id}
            className="flex flex-1 items-center"
            aria-current={step.status === 'active' ? 'step' : undefined}
          >
            <div className="flex flex-col items-center text-center">
              <span
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors',
                  step.status === 'completed' &&
                    'border-success bg-success text-success-foreground',
                  step.status === 'active' &&
                    'border-primary bg-primary text-primary-foreground',
                  step.status === 'pending' &&
                    'border-muted-foreground/30 bg-background text-muted-foreground',
                  step.status === 'error' &&
                    'border-destructive bg-destructive text-white'
                )}
                aria-hidden="true"
              >
                {step.status === 'completed' ? (
                  <Check className="h-4 w-4" />
                ) : step.status === 'error' ? (
                  <AlertCircle className="h-4 w-4" />
                ) : (
                  i + 1
                )}
              </span>
              <span
                className={cn(
                  'mt-1 max-w-[7rem] text-[11px] font-medium leading-tight',
                  step.status === 'active' && 'text-foreground',
                  step.status !== 'active' && 'text-muted-foreground'
                )}
              >
                {step.label}
              </span>
            </div>
            {!isLast && (
              <span
                className={cn(
                  'mx-2 h-0.5 flex-1 rounded-full transition-colors',
                  step.status === 'completed'
                    ? 'bg-success'
                    : 'bg-muted-foreground/20'
                )}
                aria-hidden="true"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
