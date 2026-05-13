/**
 * @file AeatWizard.tsx
 *
 * Wizard del cliente final para la Agencia Tributaria. Reusa los mismos
 * componentes que SS (HolderDataForm, PinDialog, ProcessingStep) y
 * encadena el flujo completo: datos → PIN → confirmación → descarga
 * múltiple.
 *
 * Recibe la lista de items AEAT que el operador seleccionó al crear la
 * solicitud, para construir el payload de descarga adecuado en una sola
 * llamada al backend.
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
import { HolderDataForm } from '@/modules/agencies/ui/components/socialSecurity/HolderDataForm';
import { PinDialog } from '@/modules/agencies/ui/components/socialSecurity/PinDialog';
import { ProcessingStep } from '@/modules/agencies/ui/components/socialSecurity/ProcessingStep';
import {
  useAeatFlow,
  type AeatItemSelection,
  type AeatWizardStep,
} from '@/modules/agencies/ui/hooks/useAeatFlow';
import type { AeatDownloadFile } from '@/modules/agencies/infrastructure/services/aeatService';

export interface AeatWizardProps {
  /** Items AEAT seleccionados (para construir el payload de descarga). */
  items: AeatItemSelection[];
  onCompleted?: (info: { requestId: string; files: AeatDownloadFile[] }) => void;
  onCancel?: () => void;
  showStepper?: boolean;
  introText?: string;
}

const STEP_LABELS: Array<{ id: AeatWizardStep; label: string }> = [
  { id: 'collecting_data', label: 'Datos' },
  { id: 'requesting_pin', label: 'Solicitando PIN' },
  { id: 'awaiting_pin', label: 'PIN' },
  { id: 'confirming', label: 'Validando' },
  { id: 'downloading', label: 'Descargando' },
  { id: 'completed', label: 'Resultados' },
];

function computeStepperSteps(current: AeatWizardStep): WizardStep[] {
  const order = STEP_LABELS.map((s) => s.id);
  const idx = order.indexOf(current);
  return STEP_LABELS.map((s, i) => ({
    id: s.id,
    label: s.label,
    status:
      current === 'error'
        ? i < idx
          ? 'completed'
          : i === idx
            ? 'error'
            : 'pending'
        : i < idx
          ? 'completed'
          : i === idx
            ? 'active'
            : 'pending',
  }));
}

export function AeatWizard({
  items,
  onCompleted,
  onCancel,
  showStepper = true,
  introText,
}: AeatWizardProps) {
  const { state, initiate, confirmPin, reset, goBackToForm } = useAeatFlow(items);
  const completedRef = useRef(false);

  useEffect(() => {
    if (state.step === 'completed' && state.requestId && !completedRef.current) {
      completedRef.current = true;
      onCompleted?.({ requestId: state.requestId, files: state.files });
    }
  }, [state.step, state.requestId, state.files, onCompleted]);

  const stepperSteps = computeStepperSteps(state.step);

  return (
    <div className="flex flex-col gap-5">
      {showStepper && state.step !== 'error' && <WizardStepper steps={stepperSteps} />}

      {state.step === 'collecting_data' && (
        <HolderDataForm
          introText={
            introText ??
            'Para descargar sus documentos de la AEAT necesitamos validar su identidad mediante Cl@ve PIN.'
          }
          onSubmit={(values) =>
            initiate({ dni: values.dni, fechaCaducidad: values.fechaCaducidad })
          }
          submitLabel="Solicitar PIN por SMS"
          footerExtra={
            onCancel ? (
              <Button variant="ghost" onClick={onCancel} type="button">
                Cancelar
              </Button>
            ) : undefined
          }
        />
      )}

      {state.step === 'requesting_pin' && (
        <ProcessingStep
          title="Contactando con la AEAT…"
          message="Estamos abriendo el portal Cl@ve PIN. En unos segundos recibirá un SMS con su código."
        />
      )}

      <PinDialog
        open={state.step === 'awaiting_pin'}
        onOpenChange={(o) => {
          if (!o) goBackToForm();
        }}
        pinLength={6}
        sessionStartedAt={null}
        errorMessage={state.pinInvalid ? 'PIN incorrecto. Inténtelo de nuevo.' : null}
        invalid={state.pinInvalid}
        isSubmitting={false}
        onSubmit={confirmPin}
        onCancel={goBackToForm}
        description="Introduzca el código de 6 dígitos que la AEAT le ha enviado por SMS."
      />

      {state.step === 'confirming' && (
        <ProcessingStep
          title="Validando PIN…"
          message="Estamos confirmando su identidad con la AEAT."
        />
      )}

      {state.step === 'downloading' && (
        <ProcessingStep
          title="Descargando documentos…"
          message="Estamos obteniendo todos los documentos solicitados. Puede tardar varios minutos."
          phases={[
            'Accediendo a su buzón electrónico…',
            'Localizando declaraciones y modelos…',
            'Generando los PDFs…',
          ]}
        />
      )}

      {state.step === 'completed' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">AEAT — descargas listas</CardTitle>
            <CardDescription>
              Hemos recibido {state.files.length}{' '}
              {state.files.length === 1 ? 'documento' : 'documentos'} de la AEAT.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {state.files.map((f) => (
                <li key={f.download_path} className="flex items-center justify-between border-t pt-2 first:border-t-0 first:pt-0">
                  <span>{f.label}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {state.step === 'error' && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertCircle className="h-5 w-5 text-destructive" />
              No se pudo completar el proceso AEAT
            </CardTitle>
            <CardDescription>{state.errorMessage}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={reset} variant="outline">
              <RefreshCcw className="mr-1.5 h-4 w-4" /> Reintentar
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default AeatWizard;
