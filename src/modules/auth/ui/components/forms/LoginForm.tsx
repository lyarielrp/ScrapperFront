/**
 * @file LoginForm.tsx
 *
 * Formulario de login conectado al backend de gestión real (FastAPI).
 *
 * El formulario antiguo del template usaba `IAuthService` inyectado vía
 * inversify y un mock de MSW. Esa capa se ha eliminado: ahora todo va a
 * través de `useAuth()` que llama al endpoint POST /auth/login.
 *
 * Tras un login exitoso redirige a /home (gestor/operador) o a /admin
 * (superadmin), respetando el comportamiento esperado de cada rol.
 */
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/shadcn/components/ui/button';
import { Input } from '@/shared/ui/shadcn/components/ui/input';
import { Label } from '@/shared/ui/shadcn/components/ui/label';
import { useAuth } from '@/modules/agencies/ui/auth/AuthContext';
import { ManagementApiError } from '@/modules/agencies/infrastructure/api/managementClient';

const schema = z.object({
  email: z.string().email('Introduce un email válido'),
  password: z.string().min(1, 'La contraseña es obligatoria'),
});

type Values = z.infer<typeof schema>;

interface Props {
  onSuccess?: () => void;
}

const LoginForm: React.FC<Props> = ({ onSuccess }) => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: Values) => {
    try {
      setError(null);
      const me = await login(values.email, values.password);
      onSuccess?.();
      const redirectTo =
        (location.state as { from?: string } | null)?.from ||
        (me.role === 'superadmin' ? '/admin' : '/home');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ManagementApiError) {
        if (err.status === 401) {
          setError('Email o contraseña incorrectos.');
        } else if (err.status === 403) {
          setError(
            err.detail || 'Tu cuenta está suspendida. Contacta con tu administrador.'
          );
        } else {
          setError(err.detail || 'No se pudo iniciar sesión.');
        }
      } else {
        setError('No se pudo iniciar sesión. Inténtalo de nuevo.');
      }
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="login-email">Email</Label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="tu@email.com"
          {...register('email')}
        />
        {errors.email && (
          <p className="text-xs text-destructive">{errors.email.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="login-password">Contraseña</Label>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          placeholder="Tu contraseña"
          {...register('password')}
        />
        {errors.password && (
          <p className="text-xs text-destructive">{errors.password.message}</p>
        )}
      </div>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Entrar
      </Button>
    </form>
  );
};

export default LoginForm;
