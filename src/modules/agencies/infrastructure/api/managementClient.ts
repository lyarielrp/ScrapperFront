/**
 * @file managementClient.ts
 *
 * Cliente HTTP dedicado al **backend de gestión** (FastAPI + SQLite).
 *
 * Es independiente del `scraperClient` (que habla con el backend de scraping
 * Playwright) porque cada uno:
 *  - tiene su propio prefijo (`/management-api` vs `/scraper-api`)
 *  - tiene contratos distintos (autenticación JWT vs llamadas anónimas)
 *  - tiene timeouts diferentes
 *
 * Inyecta automáticamente el JWT en el header Authorization si hay uno
 * almacenado, y al recibir 401 limpia el token y redirige al login.
 *
 * @module modules/agencies/infrastructure/api
 */
import axios, { AxiosError, type AxiosInstance, type AxiosRequestConfig } from 'axios';

/**
 * Prefijo de la API de gestión. En desarrollo, vite redirige cualquier
 * llamada a `${VITE_MANAGEMENT_API_PREFIX}/...` al backend FastAPI quitando
 * dicho prefijo (ver vite.config.ts).
 */
const MANAGEMENT_API_PREFIX =
  (import.meta as { env?: Record<string, string | undefined> }).env
    ?.VITE_MANAGEMENT_API_PREFIX || '/management-api';

const TOKEN_STORAGE_KEY = 'inmolender:auth:token';
const LOGIN_PATH = '/auth/login';

/**
 * Excepción enriquecida que el cliente lanza ante respuestas de error.
 */
export class ManagementApiError extends Error {
  public readonly status: number;
  public readonly detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'ManagementApiError';
    this.status = status;
    this.detail = detail;
  }

  /** True si el servidor devuelve 401 (no autenticado o token caducado). */
  isUnauthenticated(): boolean {
    return this.status === 401;
  }

  /** True si el servidor devuelve 403 (cuenta suspendida, sin permisos). */
  isForbidden(): boolean {
    return this.status === 403;
  }

  /** True si la cuenta ha alcanzado el límite mensual de solicitudes (402). */
  isPaymentRequired(): boolean {
    return this.status === 402;
  }

  /** True si el recurso no existe (404). */
  isNotFound(): boolean {
    return this.status === 404;
  }
}

let onUnauthenticated: (() => void) | null = null;

/**
 * Permite a la capa de auth registrar un callback que se ejecutará cuando
 * recibamos un 401. Por ejemplo, AuthService llamará a logout() y al
 * router para llevar al usuario al login.
 */
export function setOnUnauthenticatedHandler(cb: () => void): void {
  onUnauthenticated = cb;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearStoredToken(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
}

const instance: AxiosInstance = axios.create({
  baseURL: MANAGEMENT_API_PREFIX,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

instance.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token && !config.headers?.Authorization) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

instance.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status ?? 0;
    const data = error.response?.data as { detail?: string } | undefined;
    const detail =
      typeof data?.detail === 'string'
        ? data.detail
        : error.message || 'Error de comunicación con el servidor.';

    if (status === 401) {
      clearStoredToken();
      if (onUnauthenticated) {
        try { onUnauthenticated(); } catch { /* noop */ }
      } else if (typeof window !== 'undefined' && !window.location.pathname.startsWith(LOGIN_PATH)) {
        // Fallback si el handler no se registró todavía
        window.location.href = LOGIN_PATH;
      }
    }

    return Promise.reject(new ManagementApiError(status, detail));
  }
);

/**
 * API pública del cliente. Las firmas siguen las convenciones de axios pero
 * extraen `response.data` para que las llamadas resulten más concisas en
 * los repositorios.
 */
export const managementClient = {
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const r = await instance.get<T>(url, config);
    return r.data;
  },
  async post<T, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig): Promise<T> {
    const r = await instance.post<T>(url, data, config);
    return r.data;
  },
  async patch<T, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig): Promise<T> {
    const r = await instance.patch<T>(url, data, config);
    return r.data;
  },
  async put<T, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig): Promise<T> {
    const r = await instance.put<T>(url, data, config);
    return r.data;
  },
  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const r = await instance.delete<T>(url, config);
    return r.data;
  },
};
