/**
 * @file CirbeAdditionalDataForm.tsx
 *
 * Sub-formulario de datos adicionales del flujo CIRBE: fecha de
 * nacimiento (obligatoria, formato ISO en UI / DD/MM/AAAA en payload)
 * y periodo (opcional, formato AAAA/MM).
 *
 * IMPORTANTE: el campo `email` que el backend de CIRBE exige NO se le
 * pide al cliente. Es una constante de la plataforma
 * (CIRBE_NOTIFICATION_EMAIL) que se rellena automáticamente. La
 * notificación que el Banco de España envía a esa dirección NO debe
 * llegar al cliente final — la usa la propia plataforma para gestionar
 * el seguimiento.
 *
 * @module modules/agencies/ui/components/cirbe
 */
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CalendarDays, Info } from 'lucide-react';

import { Button } from '@/shadcn/components/ui/button';
import { Input } from '@/shadcn/components/ui/input';
import { Label } from '@/shadcn/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shadcn/components/ui/card';
import {
  birthdateIsoSchema,
  periodSchema,
} from '@/modules/agencies/ui/lib/validators';

const formSchema = z.object({
  birthdate: birthdateIsoSchema,
  period: periodSchema,
});

export type CirbeAdditionalFormValues = z.infer<typeof formSchema>;

export interface CirbeAdditionalDataFormProps {
  onSubmit: (values: CirbeAdditionalFormValues) => void | Promise<void>;
  isSubmitting?: boolean;
  /** Botones extra a la izquierda del submit (p. ej. "Volver"). */
  footerExtra?: React.ReactNode;
  defaultValues?: Partial<CirbeAdditionalFormValues>;
}

/**
 * Sugiere el periodo por defecto: el mes anterior al actual en formato
 * AAAA/MM. Es lo más razonable porque el del mes en curso aún no está
 * cerrado en CIRBE.
 */
function defaultPeriod(): string {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const yyyy = prev.getFullYear();
  const mm = String(prev.getMonth() + 1).padStart(2, '0');
  return `${yyyy}/${mm}`;
}

export function CirbeAdditionalDataForm({
  onSubmit,
  isSubmitting,
  footerExtra,
  defaultValues,
}: CirbeAdditionalDataFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CirbeAdditionalFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      birthdate: '',
      period: defaultPeriod(),
      ...defaultValues,
    },
    mode: 'onBlur',
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-primary" aria-hidden />
          Datos adicionales para CIRBE
        </CardTitle>
        <CardDescription>
          El Banco de España necesita confirmar su fecha de nacimiento para
          generar el informe.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col gap-5"
          noValidate
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="birthdate">Fecha de nacimiento</Label>
            <Input
              id="birthdate"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              aria-invalid={Boolean(errors.birthdate) || undefined}
              {...register('birthdate')}
            />
            {errors.birthdate && (
              <p
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.birthdate.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="period">
              Periodo del informe{' '}
              <span className="text-xs font-normal text-muted-foreground">
                (opcional)
              </span>
            </Label>
            <Input
              id="period"
              type="text"
              inputMode="numeric"
              placeholder="2026/03"
              aria-invalid={Boolean(errors.period) || undefined}
              aria-describedby="period-hint"
              {...register('period')}
            />
            <p
              id="period-hint"
              className="flex items-start gap-1.5 text-xs text-muted-foreground"
            >
              <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
              Formato AAAA/MM. Si lo deja vacío, se usará el último periodo
              disponible.
            </p>
            {errors.period && (
              <p
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.period.message}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {footerExtra}
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Procesando…' : 'Continuar'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
