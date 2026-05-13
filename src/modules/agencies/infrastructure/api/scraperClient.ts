/**
 * @file scraperClient.ts
 *
 * Cliente HTTP dedicado para el backend de scraping (FastAPI).
 *
 * No reusamos el `HttpClient` global del template porque ese cliente
 * espera un wrapper de respuesta `ApiResponse<T>` que solo emiten algunos
 * routers del scraper (cadastral). Los flujos /bases y /cirbe devuelven
 * directamente el payload, y necesitan su propio manejo de errores y
 * timeouts mucho más generosos (algunas operaciones tardan > 60 s).
 *
 * Características:
 *   - baseURL configurable por entorno (`VITE_SCRAPER_API_PREFIX`).
 *   - Timeout configurable por petición.
 *   - Normaliza errores de FastAPI (`{ detail: string }`) a `ScraperApiError`.
 *   - No inyecta token de autenticación (el backend de scraping no autentica
 *     a la entidad cliente).
 *
 * @module modules/agencies/infrastructure/api
 */
import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
} from 'axios';

import {
  ScraperApiError,
  type ApiErrorCode,
} from '@/modules/agencies/domain/types';

/**
 * Prefijo de la API del scraper. En desarrollo, Vite redirige cualquier
 * llamada a `${VITE_SCRAPER_API_PREFIX}/...` al backend FastAPI quitando
 * dicho prefijo (ver `vite.config.ts`).
 *
 * Por defecto se usa `/scraper-api` para no colisionar con `/api`, que
 * la plantilla reserva para el backend Laravel original. Si cambia el
 * prefijo, debe cambiarse también en `vite.config.ts` (mediante la
 * misma variable de entorno).
 */
export const SCRAPER_API_PREFIX: string =
  (import.meta.env.VITE_SCRAPER_API_PREFIX as string | undefined) ??
  '/scraper-api';

/**
 * Mapea HTTP status codes a códigos semánticos para que la UI no tenga
 * que conocerlos. Coincide con la sección 3 de la especificación funcional.
 */
function mapStatusToCode(status: number | undefined): ApiErrorCode {
  switch (status) {
    case 400:
      return 'INVALID_INPUT';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 410:
      return 'SESSION_EXPIRED';
    case 500:
      return 'SERVER_ERROR';
    case 502:
      return 'BAD_GATEWAY';
    case 504:
      return 'TIMEOUT';
    default:
      return status ? 'UNKNOWN' : 'NETWORK_ERROR';
  }
}

/**
 * Convierte cualquier error de axios en una `ScraperApiError`.
 * Si el body del error contiene `{ detail: string }` (formato de FastAPI),
 * se extrae como mensaje.
 */
function normalizeError(error: unknown): ScraperApiError {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ detail?: string }>;
    const status = axiosErr.response?.status;
    const detail =
      axiosErr.response?.data?.detail ??
      axiosErr.message ??
      'Error desconocido';
    return new ScraperApiError(status ?? 0, mapStatusToCode(status), detail);
  }
  if (error instanceof Error) {
    return new ScraperApiError(0, 'UNKNOWN', error.message);
  }
  return new ScraperApiError(0, 'UNKNOWN', 'Error inesperado');
}

/**
 * Crea la instancia axios. Se exporta como singleton para que todas las
 * llamadas compartan interceptors y configuración.
 */
function createInstance(): AxiosInstance {
  const instance = axios.create({
    baseURL: SCRAPER_API_PREFIX,
    timeout: 30_000,
    headers: { 'Content-Type': 'application/json' },
  });

  instance.interceptors.response.use(
    (resp) => resp,
    (err) => Promise.reject(normalizeError(err))
  );

  return instance;
}

const instance = createInstance();

/**
 * Wrapper de la instancia axios que devuelve directamente el payload
 * tipado (sin `response.data`).
 */
export const scraperClient = {
  /**
   * GET con timeout opcional.
   */
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await instance.get<T>(url, config);
    return response.data;
  },

  /**
   * POST con timeout opcional. Para llamadas que pueden tardar > 60 s
   * (p. ej. confirmar PIN), pasar `{ timeout: 120_000 }`.
   */
  async post<T, D = unknown>(
    url: string,
    data?: D,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await instance.post<T>(url, data, config);
    return response.data;
  },

  /**
   * DELETE — solo se usa para `/cache/clear` (panel admin). No se expone
   * en el módulo agencies pero lo añadimos por completitud.
   */
  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await instance.delete<T>(url, config);
    return response.data;
  },

  /**
   * Descarga un archivo binario y lo retorna como Blob. Útil para los
   * endpoints `GET /bases/download/...`, `/vida_laboral/...`, etc., que
   * devuelven el PDF como `StreamingResponse` con
   * `Content-Disposition: attachment; filename=<...>`.
   *
   * El `filename` sugerido por el backend se devuelve junto al blob para
   * respetar el criterio CA-09 ("los PDFs descargados conservan el filename
   * suggested por el backend").
   */
  async getBlob(
    url: string,
    config?: AxiosRequestConfig
  ): Promise<{ blob: Blob; filename: string | null }> {
    const response = await instance.get<Blob>(url, {
      ...config,
      responseType: 'blob',
    });
    const disposition = response.headers['content-disposition'] as
      | string
      | undefined;
    const filename = parseFilenameFromDisposition(disposition) ?? null;
    return { blob: response.data, filename };
  },

  /**
   * Devuelve la URL absoluta para un path del scraper (útil para
   * `<a href>` o `window.open` que abren el PDF en una nueva pestaña).
   */
  resolveUrl(path: string): string {
    return `${SCRAPER_API_PREFIX}${path}`;
  },
};

/**
 * Extrae el filename de una cabecera Content-Disposition. Acepta tanto
 * `filename="foo.pdf"` como `filename=foo.pdf` y `filename*=UTF-8''foo.pdf`.
 */
function parseFilenameFromDisposition(
  disposition: string | undefined
): string | null {
  if (!disposition) return null;
  // RFC 5987 (filename* con encoding)
  const utf8Match = /filename\*\s*=\s*[^']*'[^']*'([^;]+)/i.exec(disposition);
  if (utf8Match) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  // Form clásico
  const match = /filename\s*=\s*"?([^";]+)"?/i.exec(disposition);
  return match ? match[1].trim() : null;
}
