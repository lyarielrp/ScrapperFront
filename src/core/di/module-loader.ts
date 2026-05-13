import { Container } from 'inversify';
import type { ModuleRoute } from '@/core/router/types';
import { createAuthModule } from '@/modules/auth/di/container';
import { createHomeModule } from '@/modules/home/di/container';
import { createSettingsModule } from '@/modules/settings/di/container';
import { createAgenciesModule } from '@/modules/agencies/di/container';

export interface AppModule {
  name: string;
  routes: ModuleRoute[];
  registerBindings?: () => void;
}

export interface ModuleRegistry {
  modules: Map<string, AppModule>;
  container: Container;
  registerModule: (module: AppModule) => void;
  getModule: (name: string) => AppModule | undefined;
  getAllRoutes: () => ModuleRoute[];
  getRouteBehavior: (pathname: string) => import('@/shared/ui/layouts/behaviors').LayoutBehavior;
}

export function createModuleRegistry(container: Container): ModuleRegistry {
  const modules = new Map<string, AppModule>();
  const registerModule = (module: AppModule) => {
    modules.set(module.name, module);
    if (module.registerBindings) {
      module.registerBindings();
    }
  };

  const getModule = (name: string) => modules.get(name);
  const getAllRoutes = () => Array.from(modules.values()).flatMap(m => m.routes);

  const getRouteBehavior = (pathname: string): import('@/shared/ui/layouts/behaviors').LayoutBehavior => {
    const allRoutes = getAllRoutes();

    const matchRoute = (routePath: string, targetPath: string): boolean => {
      if (routePath.endsWith('/*')) {
        const basePath = routePath.slice(0, -2);
        return targetPath.startsWith(basePath);
      }
      const routeParts = routePath.split('/');
      const pathParts = targetPath.split('/');
      if (routeParts.length !== pathParts.length) return false;
      return routeParts.every((part, i) => {
        if (part.startsWith(':')) return true;
        return part === pathParts[i];
      });
    };

    const findBehavior = (routes: ModuleRoute[]): import('@/shared/ui/layouts/behaviors').LayoutBehavior | null => {
      for (const route of routes) {
        if (matchRoute(route.path, pathname)) {
          return route.layoutBehavior ?? 'default';
        }
        if (route.children) {
          const childBehavior = findBehavior(route.children);
          if (childBehavior) return childBehavior;
        }
      }
      return null;
    };

    return findBehavior(allRoutes) ?? 'default';
  };

  return { modules, container, registerModule, getModule, getAllRoutes, getRouteBehavior };
}

export function loadAllModules(container: Container): ModuleRegistry {
  const registry = createModuleRegistry(container);
  const modules = [
    createAuthModule,
    createHomeModule,
    createSettingsModule,
    createAgenciesModule,
  ];

  modules
    .map(fn => fn(container))
    .forEach(m => registry.registerModule(m));

  return registry;
}
