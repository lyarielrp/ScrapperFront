/**
 * Rutas del módulo auth.
 *
 * Inmolender no soporta self-signup ni recuperación de contraseña por
 * email (esa función la realiza el superadmin desde el panel). Por ello
 * de todas las páginas del template solo dejamos `/auth/login` activa.
 *
 * Las páginas de register/forgot/reset/mfa siguen existiendo en el código
 * por si en el futuro se quieren reactivar, pero no están enrutadas.
 */
import type { ModuleRoute } from '@/core/router/types';
import { AUTH_PATHS } from './paths';
import { lazy } from 'react';

const LoginMinimal = lazy(() => import('@/modules/auth/ui/pages/minimal/LoginMinimal'));

export const AUTH_ROUTES: ModuleRoute[] = [
  {
    path: AUTH_PATHS.LOGIN,
    module: 'auth',
    layout: 'auth',
    title: 'Acceso',
    component: LoginMinimal,
  },
];

export const getAuthRoutes = (): ModuleRoute[] => AUTH_ROUTES;

export { AUTH_PATHS } from './paths';
