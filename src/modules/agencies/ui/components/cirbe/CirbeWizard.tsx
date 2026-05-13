/**
 * @file CirbeWizard.tsx
 *
 * Orquestador del wizard CIRBE. Pasos:
 *
 *   collecting_data    → HolderDataForm (DNI + valid_date + consent)
 *   requesting_pin     → ProcessingStep
 *   awaiting_pin       → PinDialog
 *   confirming         → CirbeAdditionalDataForm + envío
 *   awaiting_report    → CirbeAwaitingReport (polling)
 *   completed          → DownloadResults
 *   error              → mensaje + reintentar
 *
 * El paso `confirming` aquí es distinto al de SS: en CIRBE la
 * confirmación incluye una segunda pantalla con campos extra
 * (birthdate, period). Por eso lo modelamos como pantalla y no como
 * spinner.
 *
 * @module modules/agencies/ui/components/cirbe
 */
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, RefreshCcw } from 'lucide-react';

import { Button } from '@/shadcn/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shadcn/components/ui/card';

import { useCirbeFlow } from '@/modules/agencies/ui/hooks/useCirbeFlow';
import { HolderDataForm } from '@/modules/agencies/ui/components/socialSecurity/HolderDataForm';
import { PinDialog } from '@/modules/agencies/ui/components/socialSecurity/PinDialog';
import { ProcessingStep } from '@/modules/agencies/ui/components/socialSecurity/ProcessingStep';
import { DownloadResults } from '@/modules/agencies/ui/components/socialSecurity/DownloadResults';
import { CirbeAdditionalDataForm } from './CirbeAdditionalDataForm';
import { CirbeAwaitingReport } from './CirbeAwaitingReport';
import {
  WizardStepper,
  type WizardStep,
} from '@/modules/agencies/ui/components/shared/WizardStepper';
import type {
  CirbeReport,
  CirbeWizardStep,
} from '@/modules/agencies/domain/types';

export interface CirbeWizardProps {
  onCompleted?: (info: {
    requesterId: string;
    reports: CirbeReport[];
  }) => void;
  onCancel?: () => void;
  showStepper?: boolean;
  introText?: string;
}

const STEP_LABELS: Array<{ id: CirbeWizardStep; label: string }> = [
  { id: 'collecting_data', label: 'Datos' },
  { id: 'requesting_pin', label: 'PIN BdE' },
  { id: 'awaiting_pin', label: 'Confirmar' },
  { id: 'confirming', label: 'Datos extra' },
  { id: 'awaiting_report', label: 'Generación' },
  { id: 'completed', label: 'Resultados' },
];

function computeStepperSteps(current: CirbeWizardStep): WizardStep[] {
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

export function CirbeWizard({
  onCompleted,
  onCancel,
  showStepper = true,
  introText,
}: CirbeWizardProps) {
  const { state, initiate, confirmPin, fetchStatus, reset, goBackToForm } =
    useCirbeFlow();

  // Tras introducir el PIN, antes de hacer el POST de confirmación
  // necesitamos los datos adicionales (birthdate + period). Para no
  // ensuciar la máquina de estados con un nuevo step, los guardamos en
  // memoria local y los aplicamos cuando se conozca el PIN.
  const [pendingPin, setPendingPin] = useState<string | null>(null);

  // Si el flujo abandona awaiting_pin (por reset, error, etc.), limpiamos
  // el PIN pendiente.
  useEffect(() => {
    if (state.step !== 'awaiting_pin') {
      setPendingPin(null);
    }
  }, [state.step]);

  const stepperSteps = computeStepperSteps(state.step);

  // Notificación al padre cuando completed
  const notifiedRef = useRef(false);
  useEffect(() => {
    if (
      state.step === 'completed' &&
      state.requesterId &&
      state.reports.length > 0 &&
      onCompleted &&
      !notifiedRef.current
    ) {
      notifiedRef.current = true;
      onCompleted({
        requesterId: state.requesterId,
        reports: state.reports,
      });
    }
  }, [state.step, state.requesterId, state.reports, onCompleted]);

  return (
    <div className="flex flex-col gap-5">
      {showStepper && state.step !== 'error' && (
        <WizardStepper steps={stepperSteps} />
      )}

      {state.step === 'collecting_data' && (
        <HolderDataForm
          introText={
            introText ??
            'Para acceder a su informe CIRBE necesitamos validar su identidad mediante Cl@ve Móvil.'
          }
          onSubmit={(values) =>
            initiate({
              dni: values.dni,
              validDate: values.fechaCaducidad,
            })
          }
          submitLabel="Solicitar PIN del Banco de España"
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
          title="Solicitando PIN del Banco de España"
          message="Estamos contactando con el Banco de España para solicitar el envío del PIN al móvil registrado del titular."
          estimatedSeconds={60}
          phases={[
            'Conectando con el portal del Banco de España…',
            'Seleccionando Cl@ve Móvil…',
            'Solicitando el envío del PIN…',
          ]}
        />
      )}

      <PinDialog
        open={state.step === 'awaiting_pin' && pendingPin === null}
        onOpenChange={(open) => {
          if (!open && state.step === 'awaiting_pin' && pendingPin === null) {
            goBackToForm();
          }
        }}
        sessionStartedAt={state.sessionStartedAt}
        errorMessage={state.errorMessage}
        invalid={state.pinInvalid}
        description="Hemos solicitado un PIN al móvil registrado en Cl@ve. Introdúzcalo para continuar; a continuación le pediremos un par de datos adicionales."
        onSubmit={(pin) => {
          // Guardamos el PIN sin llamar todavía al backend. El form de
          // datos adicionales que aparece a continuación lanzará el
          // POST de confirmación con todos los datos juntos.
          setPendingPin(pin);
        }}
        onCancel={goBackToForm}
      />

      {state.step === 'awaiting_pin' && pendingPin !== null && (
        <CirbeAdditionalDataForm
          isSubmitting={false}
          onSubmit={(values) =>
            confirmPin({
              pin: pendingPin,
              birthdateIso: values.birthdate,
              period: values.period,
            })
          }
          footerExtra={
            <Button
              variant="ghost"
              type="button"
              onClick={() => {
                setPendingPin(null);
                goBackToForm();
              }}
            >
              Volver
            </Button>
          }
        />
      )}

      {state.step === 'confirming' && (
        <ProcessingStep
          title="Registrando solicitud en el Banco de España"
          message="Estamos enviando los datos al Banco de España para que generen su informe CIRBE."
          estimatedSeconds={45}
          phases={[
            'Validando PIN…',
            'Rellenando datos del titular…',
            'Solicitando generación del informe…',
          ]}
        />
      )}

      {state.step === 'awaiting_report' && (
        <CirbeAwaitingReport
          fetchStatus={fetchStatus}
          onLeave={onCancel}
          onTimeout={() => {
            // Tras agotar reintentos, no marcamos error — permitimos al
            // operador volver más tarde manualmente.
          }}
        />
      )}

      {state.step === 'completed' && (
        <DownloadResults
          heading="Informe CIRBE disponible"
          subheading="El Banco de España ha completado su informe. Puede visualizarlo o descargarlo."
          reports={state.reports.map((r) => ({
            key: r.key,
            title: r.title,
            description: r.description,
            downloadPath: r.downloadPath,
          }))}
          onRestart={reset}
        />
      )}

      {state.step === 'error' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" aria-hidden />
              Ha ocurrido un error
            </CardTitle>
            <CardDescription>
              {state.errorMessage ??
                'Ha ocurrido un error inesperado. Por favor, vuelva a intentarlo.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              {onCancel && (
                <Button variant="ghost" onClick={onCancel}>
                  Cancelar
                </Button>
              )}
              <Button onClick={reset}>
                <RefreshCcw className="h-4 w-4" /> Reintentar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
