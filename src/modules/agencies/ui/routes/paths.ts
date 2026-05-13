/**
 * @file paths.ts
 *
 * Constantes de rutas del módulo agencies.
 *
 *   Zona del operador (privada, requiere login):
 *     - /agencies                   → bandeja de solicitudes
 *     - /agencies/new               → crear nueva solicitud
 *     - /agencies/request/:id       → detalle de una solicitud
 *
 *   Zona del cliente final (pública, vía token):
 *     - /public/r/:token            → punto de entrada del cliente
 *     - /public/done                → pantalla final tras completar
 *
 * @module modules/agencies/ui/routes
 */
export const AGENCIES_PATHS = {
  /** Bandeja del operador (página de aterrizaje del módulo). */
  OPERATOR_DASHBOARD: '/agencies',
  /** Formulario de nueva solicitud. */
  NEW_REQUEST: '/agencies/new',
  /** Detalle de una solicitud (con :id). */
  REQUEST_DETAIL: '/agencies/request/:id',
  /** Acceso público del cliente final con token. */
  PUBLIC_REQUEST: '/public/r/:token',
  /** Pantalla final tras completar todas las fases. */
  PUBLIC_DONE: '/public/done',
} as const;

export type AgenciesPaths = typeof AGENCIES_PATHS;
