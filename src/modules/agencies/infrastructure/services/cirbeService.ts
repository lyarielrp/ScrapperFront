/**
 * @file cirbeService.ts
 *
 * Servicio que encapsula las llamadas al router /cirbe del backend de
 * scraping. Particularidades del flujo CIRBE:
 *
 *   1. El campo se llama `valid_date` (no `fecha_caducidad`).
 *   2. La confirmación requiere campos extra: `birthdate` (DD/MM/AAAA),
 *      `email` y `period` opcional.
 *   3. La descarga del informe NO es inmediata — requiere polling al
 *      endpoint /cirbe/status/{id} hasta que `status === 'completed'`.
 *
 * @module modules/agencies/infrastructure/services
 */
import { scraperClient } from '@/modules/agencies/infrastructure/api/scraperClient';
import type {
  CirbeInitRequest,
  CirbePinRequest,
  CirbeStatusResponse,
  CirbeReportType,
} from '@/modules/agencies/domain/types';

/**
 * Inicia el proceso CIRBE: autentica con Cl@ve Móvil y solicita el envío
 * del PIN al móvil del titular.
 */
export async function initCirbe(
  requesterId: string,
  payload: CirbeInitRequest
): Promise<unknown> {
  return scraperClient.post<unknown, CirbeInitRequest>(
    `/cirbe/${requesterId}`,
    payload,
    { timeout: 120_000 }
  );
}

/**
 * Confirma el PIN, navega a la sección de Petición de Informes y rellena
 * fecha de nacimiento, email y periodo. Devuelve un identificador interno
 * que el Banco de España usará para localizar el informe cuando esté listo.
 *
 * Importante: tras esta llamada NO hay PDF disponible todavía. El frontend
 * debe iniciar polling con `getCirbeStatus`.
 */
export async function confirmCirbePin(
  requesterId: string,
  payload: CirbePinRequest
): Promise<unknown> {
  return scraperClient.post<unknown, CirbePinRequest>(
    `/cirbe/confirm/${requesterId}`,
    payload,
    { timeout: 120_000 }
  );
}

/**
 * Consulta el estado del informe en el Banco de España. Los estados
 * posibles son `processing`, `completed` o `failed`. Cuando devuelve
 * `completed`, incluye `download_urls` con las dos rutas internas (global
 * y detallado).
 */
export async function getCirbeStatus(
  requesterId: string
): Promise<CirbeStatusResponse> {
  return scraperClient.get<CirbeStatusResponse>(
    `/cirbe/status/${requesterId}`,
    // Esta llamada navega al portal del BdE en cada invocación; conviene
    // un timeout amplio para evitar falsos timeouts del cliente.
    { timeout: 60_000 }
  );
}

/**
 * Devuelve los paths internos de descarga del informe global y el
 * detallado.
 *
 * El backend ofrece el endpoint `GET /cirbe/download/{id}/{file_type}`
 * que descarga el PDF pasando `file_type` igual a "global" o "detallado".
 */
export function getCirbeDownloadPath(
  requesterId: string,
  fileType: CirbeReportType
): string {
  return `/cirbe/download/${requesterId}/${fileType}`;
}

/**
 * Descarga el informe (global o detallado) como Blob.
 */
export async function downloadCirbeReport(
  requesterId: string,
  fileType: CirbeReportType
): Promise<{ blob: Blob; filename: string | null }> {
  return scraperClient.getBlob(getCirbeDownloadPath(requesterId, fileType), {
    timeout: 60_000,
  });
}
