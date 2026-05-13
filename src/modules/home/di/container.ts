/**
 * Container del módulo home, simplificado para Inmolender.
 * Sin dependencias de IHomeRepository / IGuidedSetupRepository / etc.
 */
import type { Container } from 'inversify';
import type { AppModule } from '@/core/di/module-loader';
import { HOME_ROUTES } from '../ui/routes';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function createHomeModule(_container: Container): AppModule {
  return {
    name: 'home',
    routes: HOME_ROUTES,
  };
}
