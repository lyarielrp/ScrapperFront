import type { ModuleRoute } from '@/core/router/types';
import { HOME_PATHS } from './paths';
import { lazy } from 'react';

const HomePage = lazy(() => import('../pages/HomePage'));

export const HOME_ROUTES: ModuleRoute[] = [
  {
    path: HOME_PATHS.HOME,
    module: 'home',
    layout: 'app',
    title: 'Inicio',
    description: 'Inicio de Inmolender',
    component: HomePage,
  },
];

export const getHomeRoutes = (): ModuleRoute[] => HOME_ROUTES;

export { HOME_PATHS } from './paths';
