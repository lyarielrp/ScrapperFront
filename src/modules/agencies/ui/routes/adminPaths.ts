/**
 * Rutas del panel del superadmin.
 *
 * Todas estas rutas requieren rol `superadmin`. El sidebar dinámico
 * decide si las muestra según el rol del usuario logado.
 */
export const ADMIN_PATHS = {
  /** Dashboard global con KPIs y tabla de cuentas. */
  DASHBOARD: '/admin',
  /** Crear cuenta nueva (modal o página). */
  ACCOUNT_NEW: '/admin/accounts/new',
  /** Detalle y edición de una cuenta. */
  ACCOUNT_DETAIL: '/admin/accounts/:id',
  /** Audit log global. */
  AUDIT: '/admin/audit',
  /** Almacenamiento por cuenta. */
  STORAGE: '/admin/storage',
} as const;

export type AdminPaths = typeof ADMIN_PATHS;

/**
 * Rutas que ven los gestores dentro de su cuenta.
 */
export const GESTOR_PATHS = {
  /** Gestionar usuarios de la cuenta (operadores y otros gestores). */
  USERS: '/users',
} as const;

export type GestorPaths = typeof GESTOR_PATHS;
