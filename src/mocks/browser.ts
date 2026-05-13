import { setupWorker } from 'msw/browser';
import { settingsHandlers } from '@/modules/settings/infrastructure/mocks/settingsHandlers';

/**
 * MSW handlers que aún quedan activos.
 *
 * - `authHandlers` se han ELIMINADO porque ahora la autenticación se hace
 *   contra el backend de gestión real (Inmolender management) en
 *   /management-api/auth/login.
 * - `settingsHandlers` se conserva como fallback porque algunos componentes
 *   del template Katalyst aún lo consumen (preferencias, theme, etc.).
 *
 * Si en el futuro queremos quitar MSW completamente del bundle, lo único
 * que hace falta es no llamar a `worker.start()` en `main.tsx`.
 */
const handlers = [
  ...settingsHandlers,
];

export const worker = setupWorker(...handlers);
