/**
 * @file SocialSecurityWizard.tsx
 *
 * Orquestador del wizard de Seguridad Social. Compone los pasos del
 * `useSocialSecurityFlow` con los componentes UI:
 *
 *   collecting_data    → HolderDataForm
 *   requesting_pin     → ProcessingStep ("Contactando con la SS…")
 *   awaiting_pin       → PinDialog
 *   confirming         → ProcessingStep ("Descargando informes…")
 *   completed          → DownloadResults
 *   error              → mensaje + opción "Reintentar"
 *
 * Este componente está pensado para usarse tanto en la zona pública del
 * cliente (vía enlace por email) como —si en el futuro se reactiva—
 * dentro del wizard del operador.
 *
 * @module modules/agencies/ui/components/socialSecurity
 */
import { useEffect, useRef } from 'react';
import { AlertCircle, RefreshCcw } from 'lucide-react';

import { Button } from '@/shadcn/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shadcn/components/ui/card';

import {
  WizardStepper,
  type WizardStep,
} from '@/modules/agencies/ui/components/shared/WizardStepper';
import { useSocialSecurityFlow } from '@/modules/agencies/ui/hooks/useSocialSecurityFlow';
import type {
  SocialSecurityWizardStep,
  SocialSecurityReport,
} from '@/modules/agencies/domain/types';
import { HolderDataForm } from './HolderDataForm';
import { PinDialog } from './PinDialog';
import { ProcessingStep } from './ProcessingStep';
import { DownloadResults } from './DownloadResults';

export interface SocialSecurityWizardProps {
  /**
   * Callback cuando el flujo termina con éxito. Recibe el `requesterId`
   * y la lista de informes para que el componente padre pueda guardar
   * los paths de descarga en la solicitud.
   */
  onCompleted?: (info: {
    requesterId: string;
    reports: SocialSecurityReport[];
  }) => void;
  /** Callback cuando el cliente cancela y vuelve atrás. */
  onCancel?: () => void;
  /**
   * Si true, se renderiza la cabecera con el stepper visual. Si false,
   * solo se muestra el contenido del paso (útil dentro de un layout
   * que ya tiene su propio stepper externo, p. ej. el wizard del cliente
   * con varias agencias encadenadas).
   */
  showStepper?: boolean;
  /** Texto introductorio para el formulario inicial. */
  introText?: string;
}

/**
 * Etiquetas de los pasos del stepper visual. Las claves coinciden con
 * los valores de `SocialSecurityWizardStep` (excluyendo el estado de
 * error, que se renderiza fuera del stepper).
 */
const STEP_LABELS: Array<{ id: SocialSecurityWizardStep; label: string }> = [
  { id: 'collecting_data', label: 'Datos' },
  { id: 'requesting_pin', label: 'Solicitando PIN' },
  { id: 'awaiting_pin', label: 'PIN' },
  { id: 'confirming', label: 'Descargando' },
  { id: 'completed', label: 'Resultados' },
];

/**
 * Calcula el estado visual de cada paso según el paso actual del flujo.
 */
function computeStepperSteps(
  current: SocialSecurityWizardStep
): WizardStep[] {
  const order = STEP_LABELS.map((s) => s.id);
  const currentIndex = order.indexOf(current);
  return STEP_LABELS.map((s, i) => ({
    id: s.id,
    label: s.label,
    status:
      current === 'error'
        ? i < currentIndex
          ? 'completed'
          : i === currentIndex
            ? 'error'
            : 'pending'
        : i < currentIndex
          ? 'completed'
          : i === currentIndex
            ? 'active'
            : 'pending',
  }));
}

export function SocialSecurityWizard({
  onCompleted,
  onCancel,
  showStepper = true,
  introText,
}: SocialSecurityWizardProps) {
  const { state, initiate, confirmPin, reset, goBackToForm } =
    useSocialSecurityFlow();

  const stepperSteps = computeStepperSteps(state.step);

  return (
    <div className="flex flex-col gap-5">
      {showStepper && state.step !== 'error' && (
        <WizardStepper steps={stepperSteps} />
      )}

      {state.step === 'collecting_data' && (
        <HolderDataForm
          introText={
            introText ??
            'Para acceder a sus informes de la Seguridad Social necesitamos validar su identidad mediante Cl@ve Móvil.'
          }
          onSubmit={(values) =>
            initiate({
              dni: values.dni,
              fechaCaducidad: values.fechaCaducidad,
            })
          }
          footerExtra={
            onCancel && (
              <Button variant="ghost" onClick={onCancel} type="button">
                Cancelar
              </Button>
            )
          }
        />
      )}

      {state.step === 'requesting_pin' && (
        <ProcessingStep
          title="Solicitando PIN al móvil"
          message="Estamos contactando con la Seguridad Social y solicitando el envío del PIN al móvil registrado del titular. Esto puede tardar entre 30 y 90 segundos."
          estimatedSeconds={60}
          phases={[
            'Conectando con el portal Importass…',
            'Seleccionando Cl@ve Móvil…',
            'Solicitando el envío del PIN al móvil…',
            'Esperando confirmación del portal…',
          ]}
        />
      )}

      {state.step === 'awaiting_pin' && (
        <Card>
          <CardHeader>
            <CardTitle>PIN enviado al móvil</CardTitle>
            <CardDescription>
              Hemos enviado un PIN al móvil registrado del titular. Introdúzcalo
              en la ventana que se ha abierto para continuar.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/*
        El PinDialog se renderiza siempre que el flujo esté en awaiting_pin.
        Su `open` controlado por el step garantiza que el modal se cierra
        cuando avanzamos.
      */}
      <PinDialog
        open={state.step === 'awaiting_pin'}
        onOpenChange={(open) => {
          // Si el usuario cierra el modal con ESC o clic fuera, lo
          // entendemos como "cancelar y volver al formulario inicial",
          // siempre que no estemos en plena confirmación.
          if (!open && state.step === 'awaiting_pin') {
            goBackToForm();
          }
        }}
        sessionStartedAt={state.sessionStartedAt}
        errorMessage={state.errorMessage}
        invalid={state.pinInvalid}
        isSubmitting={false}
        onSubmit={(pin) => confirmPin(pin)}
        onCancel={goBackToForm}
        onSessionExpired={() => {
          // La sesión ha caducado en el cliente: forzamos error.
          // El backend devolverá igualmente 410 si se intenta usar.
        }}
      />

      {state.step === 'confirming' && (
        <ProcessingStep
          title="Procesando documentación"
          message="Estamos descargando los tres informes de la Seguridad Social. Este paso puede tardar hasta 60 segundos. No cierre esta ventana."
          estimatedSeconds={60}
          phases={[
            'Autenticando con el PIN…',
            'Descargando bases de cotización…',
            'Descargando informe de vida laboral…',
            'Generando certificado de estar al corriente…',
          ]}
        />
      )}

      {state.step === 'completed' && (
        <CompletedStep
          state={state}
          onRestart={reset}
          onCompleted={onCompleted}
        />
      )}

      {state.step === 'error' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" aria-hidden />
              Ha ocurrido un error
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              {state.errorMessage ??
                'Ha ocurrido un error inesperado. Por favor, vuelva a intentarlo.'}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              {onCancel && (
                <Button variant="ghost" onClick={onCancel}>
                  Cancelar
                </Button>
              )}
              <Button onClick={reset}>
                <RefreshCcw className="h-4 w-4" /> Reintentar desde el principio
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/**
 * Subcomponente para el paso completado. Notifica al padre EXACTAMENTE
 * UNA VEZ cuando el flujo entra en estado completed (mediante useEffect
 * con un useRef que actúa como guard de idempotencia).
 */
function CompletedStep({
  state,
  onRestart,
  onCompleted,
}: {
  state: ReturnType<typeof useSocialSecurityFlow>['state'];
  onRestart: () => void;
  onCompleted?: SocialSecurityWizardProps['onCompleted'];
}) {
  const notifiedRef = useRef(false);

  useEffect(() => {
    if (notifiedRef.current) return;
    if (state.requesterId && state.reports.length > 0 && onCompleted) {
      notifiedRef.current = true;
      onCompleted({
        requesterId: state.requesterId,
        reports: state.reports,
      });
    }
  }, [state.requesterId, state.reports, onCompleted]);

  return (
    <DownloadResults
      reports={state.reports.map((r) => ({
        key: r.key,
        title: r.title,
        description: r.description,
        downloadPath: r.downloadPath,
      }))}
      onRestart={onRestart}
    />
  );
}
