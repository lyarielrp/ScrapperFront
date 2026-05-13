/**
 * @file PinDialog.tsx
 *
 * Modal donde el cliente introduce el PIN SMS recibido. Reutilizable
 * tanto en el flujo SS como en CIRBE: el orquestador externo gestiona
 * el envío y los reintentos. Aquí solo capturamos el PIN.
 *
 * @module modules/agencies/ui/components/socialSecurity
 */
import { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shadcn/components/ui/dialog';
import { Button } from '@/shadcn/components/ui/button';
import { Label } from '@/shadcn/components/ui/label';
import { PinInput } from '@/modules/agencies/ui/components/shared/PinInput';
import { SessionCountdown } from '@/modules/agencies/ui/components/shared/SessionCountdown';

export interface PinDialogProps {
  /** Si el modal está abierto. */
  open: boolean;
  /** Callback al cambiar visibilidad (cerrar con ESC o click fuera). */
  onOpenChange: (open: boolean) => void;
  /** Longitud del PIN. Por defecto 6 (típico Cl@ve Móvil). */
  pinLength?: number;
  /** Inicio de sesión backend (ms) para mostrar el cronómetro. */
  sessionStartedAt: number | null;
  /** Mensaje de error específico (PIN incorrecto, p.ej.). */
  errorMessage?: string | null;
  /** True si el último intento fue PIN incorrecto. */
  invalid?: boolean;
  /** Loading state durante el submit. */
  isSubmitting?: boolean;
  /** Callback al pulsar "Confirmar PIN". */
  onSubmit: (pin: string) => void | Promise<void>;
  /** Callback al pulsar "Cancelar y volver". */
  onCancel?: () => void;
  /** Callback al expirar la sesión. */
  onSessionExpired?: () => void;
  /** Texto del subtítulo (puede personalizarse para SS vs CIRBE). */
  description?: string;
}

export function PinDialog({
  open,
  onOpenChange,
  pinLength = 6,
  sessionStartedAt,
  errorMessage,
  invalid,
  isSubmitting,
  onSubmit,
  onCancel,
  onSessionExpired,
  description,
}: PinDialogProps) {
  const [pin, setPin] = useState('');

  // Limpiamos el input cada vez que el modal se cierra o el último
  // intento falla por PIN incorrecto.
  useEffect(() => {
    if (!open) setPin('');
  }, [open]);
  useEffect(() => {
    if (invalid) setPin('');
  }, [invalid]);

  const canSubmit = pin.length >= 4 && pin.length <= 8 && !isSubmitting;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Introduzca su PIN SMS</DialogTitle>
          <DialogDescription>
            {description ??
              'Hemos solicitado el envío de un PIN al móvil registrado en Cl@ve. Introdúzcalo para continuar.'}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) onSubmit(pin);
          }}
          className="flex flex-col gap-4"
        >
          <Label htmlFor="pin-group" className="sr-only">
            PIN de {pinLength} dígitos
          </Label>
          <PinInput
            length={pinLength}
            value={pin}
            onChange={setPin}
            disabled={isSubmitting}
            invalid={Boolean(invalid)}
            ariaLabelledBy="pin-group"
            autoFocus={open}
          />

          {errorMessage && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{errorMessage}</span>
            </p>
          )}

          <div className="flex justify-center">
            <SessionCountdown
              startedAt={sessionStartedAt}
              onExpire={onSessionExpired}
            />
          </div>
        </form>

        <DialogFooter className="gap-2 sm:justify-between">
          {onCancel ? (
            <Button
              type="button"
              variant="ghost"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Cancelar y volver
            </Button>
          ) : (
            <span />
          )}
          <Button
            type="button"
            disabled={!canSubmit}
            onClick={() => onSubmit(pin)}
          >
            {isSubmitting ? 'Comprobando…' : 'Confirmar PIN'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
