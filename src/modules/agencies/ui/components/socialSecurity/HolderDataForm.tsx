/**
 * @file HolderDataForm.tsx
 *
 * Paso 1 del wizard de Seguridad Social: formulario donde el cliente
 * final introduce DNI/NIE, fecha de caducidad del DNI y marca el
 * consentimiento del tratamiento de datos según RGPD.
 *
 * @module modules/agencies/ui/components/socialSecurity
 */
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Smartphone, ShieldCheck } from 'lucide-react';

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
  dniSchema,
  dniValidityDateSchema,
  consentSchema,
  todayIsoDate,
} from '@/modules/agencies/ui/lib/validators';
import { ConsentCheckbox } from '@/modules/agencies/ui/components/shared/ConsentCheckbox';

const formSchema = z.object({
  dni: dniSchema,
  fechaCaducidad: dniValidityDateSchema,
  consent: consentSchema,
});

export type HolderFormValues = z.infer<typeof formSchema>;

export interface HolderDataFormProps {
  /** Texto informativo a mostrar bajo el título. */
  introText?: string;
  /** Callback cuando el formulario es válido y se envía. */
  onSubmit: (values: HolderFormValues) => void | Promise<void>;
  /** Loading state externo (deshabilita el botón). */
  isSubmitting?: boolean;
  /** Valores iniciales (en caso de prefill). */
  defaultValues?: Partial<HolderFormValues>;
  /** Pie del card (botones extra, "atrás", etc.). */
  footerExtra?: React.ReactNode;
  /** Etiqueta del botón submit. Por defecto: "Solicitar PIN por SMS". */
  submitLabel?: string;
}

export function HolderDataForm({
  introText,
  onSubmit,
  isSubmitting,
  defaultValues,
  footerExtra,
  submitLabel = 'Solicitar PIN por SMS',
}: HolderDataFormProps) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<HolderFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      dni: '',
      fechaCaducidad: '',
      consent: false,
      ...defaultValues,
    },
    mode: 'onBlur',
  });

  const consentValue = watch('consent');

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-primary" aria-hidden="true" />
          Datos del titular
        </CardTitle>
        {introText && <CardDescription>{introText}</CardDescription>}
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col gap-5"
          noValidate
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="dni">DNI / NIE</Label>
            <Input
              id="dni"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="12345678A"
              aria-invalid={Boolean(errors.dni) || undefined}
              aria-describedby={errors.dni ? 'dni-error' : 'dni-hint'}
              {...register('dni')}
            />
            {errors.dni ? (
              <p
                id="dni-error"
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.dni.message}
              </p>
            ) : (
              <p id="dni-hint" className="text-xs text-muted-foreground">
                8 dígitos seguidos de una letra (DNI) o letra X/Y/Z + 7 dígitos
                + letra (NIE).
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fechaCaducidad">
              Fecha de caducidad del DNI/NIE
            </Label>
            <Input
              id="fechaCaducidad"
              type="date"
              min={todayIsoDate()}
              aria-invalid={Boolean(errors.fechaCaducidad) || undefined}
              aria-describedby={
                errors.fechaCaducidad ? 'fechaCaducidad-error' : undefined
              }
              {...register('fechaCaducidad')}
            />
            {errors.fechaCaducidad && (
              <p
                id="fechaCaducidad-error"
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.fechaCaducidad.message}
              </p>
            )}
          </div>

          <div className="rounded-lg border bg-muted/30 p-3 text-sm">
            <p className="flex items-start gap-2 leading-relaxed">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span>
                Para continuar necesita tener <strong>Cl@ve Móvil</strong>{' '}
                activa y poder recibir un PIN por SMS en su móvil registrado.
              </span>
            </p>
          </div>

          <ConsentCheckbox
            checked={consentValue}
            onCheckedChange={(v) =>
              setValue('consent', v, { shouldValidate: true })
            }
            error={errors.consent?.message}
          />

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {footerExtra}
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Procesando…' : submitLabel}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
