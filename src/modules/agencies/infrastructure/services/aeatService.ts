/**
 * @file aeatService.ts
 *
 * Cliente del router /aeat del backend de scraping (Playwright).
 * Implementa el contrato definido por la rama `inmolender-scraper-michel-dev`.
 *
 * Flujo:
 *   1. POST /aeat/solicitar  { dni, fecha_validez }   → request_id
 *   2. POST /aeat/confirmar  { request_id, pin }      → autenticado
 *   3. POST /aeat/descargar  { request_id, ... }      → descarga múltiple
 *   4. DELETE /aeat/limpiar/{id}                       → cierra sesión
 *
 * Una sola sesión Playwright vale para descargar todos los documentos
 * AEAT en un mismo intento, lo que ahorra múltiples Cl@ve PIN al cliente.
 */
import { scraperClient } from '@/modules/agencies/infrastructure/api/scraperClient';

// ---------------------------------------------------------------------------
// TIPOS — coinciden 1:1 con `aeat/models.py` del backend
// ---------------------------------------------------------------------------

export interface AeatSolicitarRequest {
  dni: string;
  /** Fecha de validez del DNI en ISO YYYY-MM-DD. */
  fecha_validez: string;
}

export interface AeatSolicitarResponse {
  success: boolean;
  request_id: string;
  status: 'pending_pin';
  message: string;
}

export interface AeatConfirmPinRequest {
  request_id: string;
  /** PIN de Cl@ve, 6 caracteres. */
  pin: string;
}

export interface AeatConfirmPinResponse {
  success: boolean;
  status: 'authenticated';
  data: Record<string, unknown>;
}

/** Modelos trimestrales soportados. */
export type ModeloTrimestralKey = '111' | '115' | '130' | '131' | '303';

/** Modelos anuales soportados. */
export type ModeloAnualKey = '190' | '180' | '200' | '347' | '390';

export interface ModeloTrimestralPayload {
  modelo: ModeloTrimestralKey;
  years: number[];
}

export interface ModeloAnualPayload {
  modelo: ModeloAnualKey;
  years: number[];
}

export interface CertificadoIRPFPayload {
  /** Año del certificado (ej. 2024). */
  year: number;
  /** Tipo de representación opcional, según contrato del backend. */
  tipo_representacion?: string;
}

export interface DescargaMultipleRequest {
  request_id: string;
  /** Si se envía, descarga el modelo 100 para los años indicados. */
  modelo_100?: { years: number[] };
  /** Modelos trimestrales agrupados por modelo. */
  trimestrales?: ModeloTrimestralPayload[];
  /** Modelos anuales agrupados por modelo. */
  anuales?: ModeloAnualPayload[];
  /** Certificado IRPF para un año concreto. */
  certificado?: CertificadoIRPFPayload;
}

/**
 * Descripción genérica de un archivo AEAT que el backend deja descargable.
 */
export interface AeatDownloadFile {
  /** Etiqueta humana ("Modelo 303 · 2T · 2024", etc.). */
  label: string;
  /** Path relativo del backend (ej. "/aeat/files/<id>.pdf"). */
  download_path: string;
  /** Tamaño en bytes si el backend lo indica. */
  size_bytes?: number;
}

export interface DescargaMultipleResponse {
  success: boolean;
  files: AeatDownloadFile[];
}

// ---------------------------------------------------------------------------
// LLAMADAS
// ---------------------------------------------------------------------------

export async function solicitarAeat(
  payload: AeatSolicitarRequest
): Promise<AeatSolicitarResponse> {
  return scraperClient.post<AeatSolicitarResponse, AeatSolicitarRequest>(
    '/aeat/solicitar',
    payload,
    { timeout: 120_000 }
  );
}

export async function confirmarAeatPin(
  payload: AeatConfirmPinRequest
): Promise<AeatConfirmPinResponse> {
  return scraperClient.post<AeatConfirmPinResponse, AeatConfirmPinRequest>(
    '/aeat/confirmar',
    payload,
    { timeout: 120_000 }
  );
}

export async function descargarMultipleAeat(
  payload: DescargaMultipleRequest
): Promise<DescargaMultipleResponse> {
  return scraperClient.post<DescargaMultipleResponse, DescargaMultipleRequest>(
    '/aeat/descargar',
    payload,
    { timeout: 300_000 }
  );
}

export async function limpiarSesionAeat(requestId: string): Promise<void> {
  await scraperClient.delete<{ success: boolean }>(`/aeat/limpiar/${requestId}`);
}

/** AEAT activa: el backend del scraper expone /aeat. */
export const AEAT_AVAILABLE = true;
