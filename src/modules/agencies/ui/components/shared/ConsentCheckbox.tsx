/**
 * @file ConsentCheckbox.tsx
 *
 * Checkbox de consentimiento RGPD del titular. Es obligatorio antes de
 * iniciar cualquier flujo de scraping (sección 6.1 de la especificación).
 *
 * Texto del consentimiento centralizado aquí para poder traducirse en el
 * futuro vía i18n y cambiarse desde un único punto.
 *
 * @module modules/agencies/ui/components/shared
 */
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { cn } from '@/shadcn/lib/utils';

export interface ConsentCheckboxProps {
  /** Estado controlado: true si el operador acepta el consentimiento. */
  checked: boolean;
  /** Setter del valor. */
  onCheckedChange: (checked: boolean) => void;
  /** Mensaje de error a mostrar bajo el checkbox. */
  error?: string;
  /** Deshabilita el checkbox. */
  disabled?: boolean;
  /** ID HTML usado para asociar label. */
  id?: string;
  className?: string;
}

/**
 * Texto del consentimiento mostrado al operador. Refleja la
 * responsabilidad del operador respecto al titular: el operador declara
 * que cuenta con autorización del titular.
 */
const CONSENT_TEXT = (
  <>
    Declaro que dispongo del{' '}
    <strong>consentimiento expreso del titular</strong> para acceder a sus
    datos en los portales oficiales y aceptar el tratamiento de los mismos
    conforme al RGPD para los fines de análisis de riesgo financiero.
  </>
);

export function ConsentCheckbox({
  checked,
  onCheckedChange,
  error,
  disabled,
  id = 'consent-checkbox',
  className,
}: ConsentCheckboxProps) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex items-start gap-3">
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(v) => onCheckedChange(v === true)}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5"
        />
        <label
          htmlFor={id}
          className={cn(
            'cursor-pointer select-none text-sm leading-relaxed',
            disabled && 'cursor-not-allowed opacity-50'
          )}
        >
          {CONSENT_TEXT}
        </label>
      </div>
      {error && (
        <p
          id={`${id}-error`}
          className="ml-7 text-xs font-medium text-destructive"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
