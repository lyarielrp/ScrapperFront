/**
 * @file index.ts (routes)
 *
 * Definición completa de rutas del módulo agencies (Inmolender):
 *
 *   ZONA OPERADOR/GESTOR (privadas, layout 'app'):
 *     /agencies              → bandeja de solicitudes
 *     /agencies/new          → crear nueva solicitud
 *     /agencies/request/:id  → detalle de una solicitud
 *
 *   ZONA GESTOR (sólo gestores y superadmin):
 *     /users                 → administrar usuarios de la cuenta
 *
 *   ZONA SUPERADMIN:
 *     /admin                 → panel global
 *     /admin/accounts/new    → crear cuenta
 *     /admin/accounts/:id    → detalle/edición de cuenta
 *     /admin/audit           → audit log
 *     /admin/storage         → almacenamiento por cuenta
 *
 *   ZONA PÚBLICA (cliente final, sin auth):
 *     /public/r/:token       → wizard
 *     /public/done           → pantalla final
 */
import { lazy } from 'react';
import type { ModuleRoute } from '@/core/router/types';
import { AGENCIES_PATHS } from './paths';
import { ADMIN_PATHS, GESTOR_PATHS } from './adminPaths';

// --- Páginas operador/gestor (privadas) ---
const OperatorDashboardPage = lazy(
  () => import('@/modules/agencies/ui/pages/OperatorDashboardPage')
);
const NewRequestPage = lazy(() => import('@/modules/agencies/ui/pages/NewRequestPage'));
const RequestDetailPage = lazy(
  () => import('@/modules/agencies/ui/pages/RequestDetailPage')
);
const UsersPage = lazy(() => import('@/modules/agencies/ui/pages/UsersPage'));

// --- Páginas superadmin ---
const AdminDashboardPage = lazy(
  () => import('@/modules/agencies/ui/pages/admin/AdminDashboardPage')
);
const AccountNewPage = lazy(
  () => import('@/modules/agencies/ui/pages/admin/AccountNewPage')
);
const AccountDetailPage = lazy(
  () => import('@/modules/agencies/ui/pages/admin/AccountDetailPage')
);
const AuditLogPage = lazy(() => import('@/modules/agencies/ui/pages/admin/AuditLogPage'));
const StoragePage = lazy(() => import('@/modules/agencies/ui/pages/admin/StoragePage'));

// --- Cliente final (públicas) ---
const ClientRequestPage = lazy(
  () => import('@/modules/agencies/ui/pages/ClientRequestPage')
);
const ClientCompletedPage = lazy(
  () => import('@/modules/agencies/ui/pages/ClientCompletedPage')
);

export const AGENCIES_ROUTES: ModuleRoute[] = [
  // ----- Operador / gestor -----
  {
    path: AGENCIES_PATHS.OPERATOR_DASHBOARD,
    module: 'agencies',
    layout: 'app',
    title: 'Solicitudes',
    description: 'Bandeja de solicitudes de documentación',
    component: OperatorDashboardPage,
    roles: ['gestor', 'operador', 'superadmin'],
  },
  {
    path: AGENCIES_PATHS.NEW_REQUEST,
    module: 'agencies',
    layout: 'app',
    title: 'Nueva solicitud',
    component: NewRequestPage,
    roles: ['gestor', 'operador'],
  },
  {
    path: AGENCIES_PATHS.REQUEST_DETAIL,
    module: 'agencies',
    layout: 'app',
    title: 'Detalle de solicitud',
    component: RequestDetailPage,
    roles: ['gestor', 'operador', 'superadmin'],
  },

  // ----- Gestor -----
  {
    path: GESTOR_PATHS.USERS,
    module: 'agencies',
    layout: 'app',
    title: 'Usuarios',
    component: UsersPage,
    roles: ['gestor'],
  },

  // ----- Superadmin -----
  {
    path: ADMIN_PATHS.DASHBOARD,
    module: 'agencies',
    layout: 'app',
    title: 'Panel global',
    component: AdminDashboardPage,
    roles: ['superadmin'],
  },
  {
    path: ADMIN_PATHS.ACCOUNT_NEW,
    module: 'agencies',
    layout: 'app',
    title: 'Nueva cuenta',
    component: AccountNewPage,
    roles: ['superadmin'],
  },
  {
    path: ADMIN_PATHS.ACCOUNT_DETAIL,
    module: 'agencies',
    layout: 'app',
    title: 'Detalle de cuenta',
    component: AccountDetailPage,
    roles: ['superadmin'],
  },
  {
    path: ADMIN_PATHS.AUDIT,
    module: 'agencies',
    layout: 'app',
    title: 'Auditoría',
    component: AuditLogPage,
    roles: ['superadmin'],
  },
  {
    path: ADMIN_PATHS.STORAGE,
    module: 'agencies',
    layout: 'app',
    title: 'Almacenamiento',
    component: StoragePage,
    roles: ['superadmin'],
  },

  // ----- Cliente final -----
  {
    path: AGENCIES_PATHS.PUBLIC_REQUEST,
    module: 'agencies',
    layout: 'none',
    requiresAuth: false,
    title: 'Solicitud de documentación',
    component: ClientRequestPage,
  },
  {
    path: AGENCIES_PATHS.PUBLIC_DONE,
    module: 'agencies',
    layout: 'none',
    requiresAuth: false,
    title: 'Proceso completado',
    component: ClientCompletedPage,
  },
];

export { AGENCIES_PATHS } from './paths';
export { ADMIN_PATHS, GESTOR_PATHS } from './adminPaths';
