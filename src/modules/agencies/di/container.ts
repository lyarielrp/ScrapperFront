/**
 * @file container.ts
 *
 * Factoría del módulo agencies para el sistema de DI/registro modular
 * de la plantilla. Sigue el mismo patrón que el resto de módulos
 * (auth, home, settings, etc.).
 *
 * No registramos bindings por ahora porque el repositorio de
 * solicitudes se expone como singleton directamente desde
 * `LocalStorageRequestRepository`. Cuando se sustituya por una versión
 * HTTP real, podremos bindearlo aquí y consumirlo en hooks vía
 * `useService(AGENCIES_SYMBOLS.IRequestRepository)`.
 *
 * @module modules/agencies/di
 */
import type { Container } from 'inversify';
import type { AppModule } from '@/core/di/module-loader';
import { AGENCIES_ROUTES } from '../ui/routes';

export function createAgenciesModule(_container: Container): AppModule {
  return {
    name: 'agencies',
    routes: AGENCIES_ROUTES,
    // registerBindings: () => { ... }  // pendiente cuando se inyecten servicios
  };
}
