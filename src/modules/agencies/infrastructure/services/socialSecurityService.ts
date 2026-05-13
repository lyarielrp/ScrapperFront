/**
 * @file socialSecurityService.ts
 *
 * Servicio que encapsula las llamadas al router /bases del backend de
 * scraping. Cada método mapea 1:1 con un endpoint expuesto por FastAPI.
 *
 * Los métodos NO transforman los nombres de los campos del payload — el
 * backend los exige tal cual (ver REGLA 2 de la especificación funcional).
 *
 * @module modules/agencies/infrastructure/services
 */
import { scraperClient } from '@/modules/agencies/infrastructure/api/scraperClient';
import type {
  SocialSecurityInitRequest,
  SocialSecurityInitResponse,
  SocialSecurityPinRequest,
  SocialSecurityConfirmResponse,
  SocialSecurityStatusResponse,
} from '@/modules/agencies/domain/types';

/**
 * Inicia el proceso: navega al portal de la TGSS, selecciona Cl@ve Móvil y
 * solicita el envío del PIN al móvil del titular.
 *
 * Esta llamada PUEDE TARDAR de 30 a 90 segundos (la latencia depende de
 * cuánto tarde el SMS en llegar). El frontend debe configurar un timeout
 * holgado, p. ej. 120 segundos.
 *
 * @param requesterId - Identificador único de sesión generado en el cliente
 *   (UUID v4 recomendado, ver REGLA 3 de la especificación).
 * @param payload - DNI y fecha de caducidad del DNI (ISO YYYY-MM-DD).
 */
export async function initSocialSecurity(
  requesterId: string,
  payload: SocialSecurityInitRequest
): Promise<SocialSecurityInitResponse> {
  return scraperClient.post<
    SocialSecurityInitResponse,
    SocialSecurityInitRequest
  >(`/bases/${requesterId}`, payload, {
    // El portal puede tardar bastante; 120 s nos da margen.
    timeout: 120_000,
  });
}

/**
 * Confirma el PIN recibido por SMS y descarga los tres informes de la
 * Seguridad Social (bases de cotización, vida laboral, certificado de estar
 * al corriente). Esta llamada es la más lenta del flujo: hasta 60 segundos.
 *
 * Si el PIN es incorrecto, el backend devuelve HTTP 400 con
 * `detail: "PIN incorrecto: ..."` — el llamador debe permitir reintentar
 * sin reiniciar el wizard.
 */
export async function confirmSocialSecurityPin(
  requesterId: string,
  payload: SocialSecurityPinRequest
): Promise<SocialSecurityConfirmResponse> {
  return scraperClient.post<
    SocialSecurityConfirmResponse,
    SocialSecurityPinRequest
  >(`/bases/confirm/${requesterId}`, payload, {
    // La confirmación encadena 3 descargas en el portal; subimos el timeout.
    timeout: 120_000,
  });
}

/**
 * Consulta el estado actual de una sesión. Útil para reanudar un wizard
 * tras una recarga de página o para mostrar el estado en el histórico.
 */
export async function getSocialSecurityStatus(
  requesterId: string
): Promise<SocialSecurityStatusResponse> {
  return scraperClient.get<SocialSecurityStatusResponse>(
    `/bases/status/${requesterId}`
  );
}

/**
 * Devuelve las URLs absolutas de cada uno de los tres PDFs disponibles
 * tras completar el flujo. Estas URLs pueden:
 *   - Abrirse en una nueva pestaña con `window.open(url)`.
 *   - Descargarse mediante fetch+blob para forzar el `Content-Disposition`.
 */
export function getSocialSecurityDownloadPaths(requesterId: string): {
  bases: string;
  vidaLaboral: string;
  certificado: string;
} {
  return {
    bases: `/bases/download/${requesterId}`,
    vidaLaboral: `/bases/vida_laboral/${requesterId}`,
    certificado: `/bases/certificado/${requesterId}`,
  };
}

/**
 * Descarga un PDF como Blob, respetando el `Content-Disposition` enviado
 * por el backend para conservar el filename original (CA-09).
 */
export async function downloadSocialSecurityReport(
  path: string
): Promise<{ blob: Blob; filename: string | null }> {
  return scraperClient.getBlob(path, {
    // El backend lee el PDF de Redis: respuesta rápida.
    timeout: 30_000,
  });
}
