/**
 * @file AccountNewPage.tsx
 *
 * Crea una cuenta nueva con su gestor inicial. Solo accesible al superadmin.
 *
 * El backend exige todos los campos en una sola petición: nombre, plan y
 * datos del gestor (email, nombre, contraseña).
 */
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/shadcn/components/ui/card';
import { Button } from '@/shared/ui/shadcn/components/ui/button';
import { Input } from '@/shared/ui/shadcn/components/ui/input';
import { Label } from '@/shared/ui/shadcn/components/ui/label';
import { Alert, AlertDescription } from '@/shared/ui/shadcn/components/ui/alert';
import { accountRepository } from '@/modules/agencies/infrastructure/repositories/HttpRequestRepository';
import { ManagementApiError } from '@/modules/agencies/infrastructure/api/managementClient';
import { ADMIN_PATHS } from '@/modules/agencies/ui/routes/adminPaths';

const schema = z.object({
  name: z.string().min(2, 'Nombre demasiado corto').max(200),
  plan: z.enum(['basic', 'pro', 'enterprise']),
  initial_gestor_email: z.string().email('Email inválido'),
  initial_gestor_full_name: z.string().min(2, 'Nombre demasiado corto').max(200),
  initial_gestor_password: z.string().min(8, 'Mínimo 8 caracteres').max(128),
});

type Values = z.infer<typeof schema>;

const AccountNewPage: React.FC = () => {
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { plan: 'basic' },
  });

  const onSubmit = async (values: Values) => {
    setSubmitError(null);
    try {
      const created = await accountRepository.create(values);
      navigate(ADMIN_PATHS.ACCOUNT_DETAIL.replace(':id', created.id));
    } catch (err) {
      setSubmitError(
        err instanceof ManagementApiError
          ? err.detail
          : 'No se pudo crear la cuenta.'
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl space-y-5">
      <div>
        <Link
          to={ADMIN_PATHS.DASHBOARD}
          className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Volver
        </Link>
        <h1 className="text-2xl font-semibold">Nueva cuenta</h1>
        <p className="text-sm text-muted-foreground">
          Se creará la cuenta y se enviará la primera invitación al gestor.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Datos de la cuenta</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="acc-name">Nombre de la cuenta</Label>
            <Input
              id="acc-name"
              {...register('name')}
              placeholder="Ej. Inmobiliaria del Norte"
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="acc-plan">Plan</Label>
            <select
              id="acc-plan"
              {...register('plan')}
              className="border rounded-md px-3 py-2 text-sm bg-background w-full"
            >
              <option value="basic">Básico — 50 solicitudes/mes, 2 GB</option>
              <option value="pro">Pro — 500 solicitudes/mes, 10 GB</option>
              <option value="enterprise">Enterprise — ilimitado, 50 GB</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Gestor inicial</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="g-name">Nombre completo</Label>
            <Input id="g-name" {...register('initial_gestor_full_name')} />
            {errors.initial_gestor_full_name && (
              <p className="text-xs text-destructive">
                {errors.initial_gestor_full_name.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="g-email">Email</Label>
            <Input id="g-email" type="email" {...register('initial_gestor_email')} />
            {errors.initial_gestor_email && (
              <p className="text-xs text-destructive">
                {errors.initial_gestor_email.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="g-pass">Contraseña inicial</Label>
            <Input
              id="g-pass"
              type="text"
              {...register('initial_gestor_password')}
              placeholder="Mínimo 8 caracteres"
            />
            {errors.initial_gestor_password && (
              <p className="text-xs text-destructive">
                {errors.initial_gestor_password.message}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              El gestor podrá cambiarla tras su primer acceso.
            </p>
          </div>
        </CardContent>
      </Card>

      {submitError && (
        <Alert variant="destructive">
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      )}

      <div className="flex items-center justify-between border-t pt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => navigate(ADMIN_PATHS.DASHBOARD)}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Crear cuenta
        </Button>
      </div>
    </form>
  );
};

export default AccountNewPage;
