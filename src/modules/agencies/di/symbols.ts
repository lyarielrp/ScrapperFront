/**
 * @file symbols.ts
 *
 * Símbolos de inyección de dependencias del módulo agencies.
 *
 * Mientras el módulo no consuma servicios via DI (todo el cableado se
 * hace via singletons exportados directamente desde la carpeta
 * `infrastructure/`), este fichero queda casi vacío. Está listo para
 * cuando se quiera inyectar `IRequestRepository` o servicios de scraper
 * a través del contenedor de inversify (por ejemplo para tests).
 *
 * @module modules/agencies/di
 */
export const AGENCIES_SYMBOLS = {
  IRequestRepository: Symbol.for('agencies.IRequestRepository'),
} as const;
