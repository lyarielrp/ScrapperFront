/**
 * @file PinInput.tsx
 *
 * Componente OTP/PIN-input controlado, una caja por dígito, con
 * auto-focus secuencial, soporte de paste, navegación con flechas y
 * teclas Backspace/Delete. Cumple con WCAG 2.1 AA (etiquetas ARIA,
 * navegación por teclado, focus management).
 *
 * Pensado para los flujos /bases (PIN SS) y /cirbe (PIN BdE).
 *
 * @module modules/agencies/ui/components/shared
 */
import { useEffect, useRef } from 'react';
import { cn } from '@/shadcn/lib/utils';

export interface PinInputProps {
  /** Longitud del PIN. Por defecto 6 dígitos. El backend admite 4–8. */
  length?: number;
  /** Valor controlado. Solo dígitos; cualquier carácter no numérico se filtra. */
  value: string;
  /** Setter del valor. */
  onChange: (value: string) => void;
  /** Se dispara cuando el usuario rellena todos los dígitos. */
  onComplete?: (value: string) => void;
  /** Deshabilita los inputs. */
  disabled?: boolean;
  /** ID del label asociado (mejora accesibilidad). */
  ariaLabelledBy?: string;
  /** Marca el input como erróneo (estilo visual + aria-invalid). */
  invalid?: boolean;
  /** Foco automático en el primer dígito al montar. Por defecto true. */
  autoFocus?: boolean;
  /** className extra para el contenedor. */
  className?: string;
}

/**
 * Helper: deja solo dígitos en una cadena.
 */
const onlyDigits = (s: string): string => s.replace(/\D/g, '');

export function PinInput({
  length = 6,
  value,
  onChange,
  onComplete,
  disabled,
  ariaLabelledBy,
  invalid,
  autoFocus = true,
  className,
}: PinInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  // Foco inicial en el primer input.
  useEffect(() => {
    if (autoFocus && !disabled) {
      inputsRef.current[0]?.focus();
    }
  }, [autoFocus, disabled]);

  // Cuando se completa el PIN, dispara onComplete.
  useEffect(() => {
    if (value.length === length) {
      onComplete?.(value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const setDigitAt = (index: number, digit: string): void => {
    const cleaned = onlyDigits(digit).slice(0, 1);
    const chars = value.split('');
    while (chars.length < length) chars.push('');
    chars[index] = cleaned;
    const next = chars.join('').replace(/\s+$/, '');
    onChange(next);
  };

  const focusInput = (index: number): void => {
    const target = inputsRef.current[Math.max(0, Math.min(index, length - 1))];
    target?.focus();
    target?.select();
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    index: number
  ): void => {
    const raw = e.target.value;
    if (!raw) {
      setDigitAt(index, '');
      return;
    }
    const digits = onlyDigits(raw);
    if (digits.length === 0) return;

    if (digits.length === 1) {
      setDigitAt(index, digits);
      if (index < length - 1) focusInput(index + 1);
      return;
    }

    // El usuario pegó varios caracteres aquí: rellenamos desde este punto.
    const slice = digits.slice(0, length - index);
    const chars = value.split('');
    while (chars.length < length) chars.push('');
    for (let i = 0; i < slice.length; i++) {
      chars[index + i] = slice[i];
    }
    onChange(chars.join('').slice(0, length));
    focusInput(Math.min(index + slice.length, length - 1));
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number
  ): void => {
    const key = e.key;
    if (key === 'Backspace') {
      if (value[index]) {
        setDigitAt(index, '');
        return;
      }
      if (index > 0) {
        setDigitAt(index - 1, '');
        focusInput(index - 1);
      }
      e.preventDefault();
      return;
    }
    if (key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusInput(index - 1);
      return;
    }
    if (key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      focusInput(index + 1);
      return;
    }
    if (key === 'Delete') {
      setDigitAt(index, '');
      e.preventDefault();
      return;
    }
    if (key === 'Enter') {
      // Permitir el submit del formulario padre.
      return;
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>): void => {
    const pasted = onlyDigits(e.clipboardData.getData('text')).slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    const padded = pasted.padEnd(length, '').slice(0, length);
    onChange(pasted);
    focusInput(Math.min(padded.length, length - 1));
  };

  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  return (
    <div
      className={cn('flex items-center justify-center gap-2', className)}
      aria-labelledby={ariaLabelledBy}
      role="group"
    >
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            inputsRef.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={length}
          // El maxLength real es 1, pero hay browsers que ignoran si pegas
          // varios caracteres; el handler los reparte correctamente.
          aria-label={`Dígito ${i + 1} de ${length}`}
          aria-invalid={invalid || undefined}
          value={d}
          disabled={disabled}
          onChange={(e) => handleChange(e, i)}
          onKeyDown={(e) => handleKeyDown(e, i)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className={cn(
            'h-12 w-10 rounded-md border bg-background text-center font-mono text-lg outline-none transition-all',
            'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
            'disabled:cursor-not-allowed disabled:opacity-50',
            invalid
              ? 'border-destructive focus-visible:ring-destructive/40'
              : 'border-input'
          )}
        />
      ))}
    </div>
  );
}
