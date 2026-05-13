/**
 * @file cirbe.ts
 *
 * Tipos TypeScript para el flujo CIRBE (router /cirbe del backend).
 * Implementa el contrato exacto definido en la especificación funcional,
 * sección 2.2.
 *
 * IMPORTANTE: el campo se llama **valid_date** (no `fecha_caducidad`); y
 * **birthdate** SIEMPRE va en formato DD/MM/AAAA. La validación pydantic
 * del backend rechazará cualquier otro formato.
 *
 * @module modules/agencies/domain/types
 */

// ---------------------------------------------------------------------------
// REQUESTS
// ---------------------------------------------------------------------------

/**
 * Body de POST /cirbe/{requesterId}.
 *
 * @property dni - DNI o NIE en mayúsculas, sin espacios.
 * @property valid_date - Fecha de validez del DNI en ISO YYYY-MM-DD.
 */
export interface CirbeInitRequest {
  dni: string;
  valid_date: string;
}

/**
 * Body de POST /cirbe/confirm/{requesterId}.
 *
 * @property pin - PIN SMS recibido.
 * @property birthdate - Fecha de nacimiento en formato OBLIGATORIO DD/MM/AAAA.
 * @property email - Email del titular (debe contener al menos '@' y '.').
 * @property period - Periodo opcional del informe en formato AAAA/MM
 *   (p.ej. "2026/03"). Si se omite, el portal aplica el último periodo.
 */
export interface CirbePinRequest {
  pin: string;
  birthdate: string;
  email: string;
  period?: string;
}

// ---------------------------------------------------------------------------
// RESPONSES
// ---------------------------------------------------------------------------

/**
 * Estados que devuelve GET /cirbe/status/{requesterId}.
 *
 * El proceso de generación del informe en el Banco de España no es
 * inmediato (puede tardar de minutos a horas), por eso es necesario
 * el polling.
 */
export type CirbeStatus =
  | 'processing'
  | 'completed'
  | 'failed'
  | 'awaiting_pin';

/**
 * Cuando el informe está listo, el backend incluye dos URLs internas
 * que apuntan al endpoint de descarga de PDFs.
 */
export interface CirbeDownloadUrls {
  global?: string;
  detallado?: string;
}

export interface CirbeStatusResponse {
  status: CirbeStatus;
  reference_id?: string;
  message?: string;
  download_urls?: CirbeDownloadUrls;
}

/** Tipo de informe a descargar en GET /cirbe/download/{id}/{file_type}. */
export type CirbeReportType = 'global' | 'detallado';

// ---------------------------------------------------------------------------
// MODELO DE UI
// ---------------------------------------------------------------------------

/**
 * Estados del wizard de CIRBE. Se distingue del flujo SS porque tras la
 * confirmación del PIN entra en una fase de espera asíncrona.
 */
export type CirbeWizardStep =
  | 'collecting_data'
  | 'requesting_pin'
  | 'awaiting_pin'
  | 'confirming'
  | 'awaiting_report' // Polling al backend hasta que el BdE genere el informe
  | 'completed'
  | 'error';

/**
 * Metadatos de cada informe descargable.
 */
export interface CirbeReport {
  key: CirbeReportType;
  title: string;
  description: string;
  downloadPath: string;
}
