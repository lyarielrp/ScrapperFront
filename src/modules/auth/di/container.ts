/**
 * Container del módulo auth.
 *
 * El sistema de DI/IAuthService del template Katalyst se ha eliminado en
 * favor del `AuthContext` React (modules/agencies/ui/auth/AuthContext.tsx)
 * que llama directamente al backend de gestión.
 *
 * Aquí solo dejamos el registro de rutas para mantener la integración con
 * el module-loader.
 */
import type { Container } from 'inversify';
import type { AppModule } from '@/core/di/module-loader';
import { AUTH_ROUTES } from '../ui/routes';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function createAuthModule(_container: Container): AppModule {
  return {
    name: 'auth',
    routes: AUTH_ROUTES,
  };
}
