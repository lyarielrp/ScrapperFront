/**
 * @file common.ts
 *
 * Tipos compartidos para los flujos de las distintas agencias.
 *
 * El backend de scraping (FastAPI) NO ENVUELVE las respuestas de los routers
 * /bases y /cirbe en un objeto { success, data }; devuelve directamente el
 * payload. Por contra, /cadastral SÍ usa el wrapper ApiResponse<T>.
 * Ambos contratos están reflejados aquí.
 *
 * @module modules/agencies/domain/types
 */

/**
 * Wrapper genérico que devuelve el router /cadastral (y otros que usan
 * `utils/responses.success_response` en el backend).
 *
 * Coincide con `schemas/api_response.py::ApiResponse`.
 */
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string | null;
  code?: string | null;
  cached?: boolean;
}

/**
 * Códigos normalizados de error que produce nuestro cliente HTTP a partir
 * del status HTTP devuelto por FastAPI.
 */
export type ApiErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'SESSION_EXPIRED'
  | 'SERVER_ERROR'
  | 'BAD_GATEWAY'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'UNKNOWN';

/**
 * Excepción enriquecida que el cliente HTTP lanza ante respuestas de error.
 * Contiene el `detail` que FastAPI devuelve y un código normalizado para que
 * la UI no tenga que conocer los HTTP codes.
 */
export class ScraperApiError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly detail: string;
  public readonly timestamp: string;

  constructor(status: number, code: ApiErrorCode, detail: string) {
    super(detail);
    this.name = 'ScraperApiError';
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.timestamp = new Date().toISOString();
  }

  /**
   * Atajo para detectar PIN incorrecto: el backend lo devuelve como 400 con
   * un detail que contiene la cadena "PIN incorrecto".
   */
  isInvalidPin(): boolean {
    return this.status === 400 && /pin\s+incorrecto/i.test(this.detail);
  }
}

/**
 * Identificadores de agencias. Definidos en `request.ts` (que es el archivo
 * canónico desde la refactorización del modelo de datos).
 *
 * Mantenemos el re-export por compatibilidad con código existente:
 */
export type { AgencyId } from './request';
