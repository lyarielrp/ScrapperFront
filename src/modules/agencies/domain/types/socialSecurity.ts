/**
 * @file socialSecurity.ts
 *
 * Tipos TypeScript para el flujo de Seguridad Social (router /bases del
 * backend). Implementa el contrato exacto definido en la especificación
 * funcional, sección 2.1.
 *
 * IMPORTANTE: los nombres de los campos son los exigidos por el backend
 * (`fecha_caducidad`, snake_case). NO renombrar.
 *
 * @module modules/agencies/domain/types
 */

// ---------------------------------------------------------------------------
// REQUESTS
// ---------------------------------------------------------------------------

/**
 * Body de POST /bases/{requesterId}.
 *
 * @property dni - DNI o NIE en mayúsculas, sin espacios.
 * @property fecha_caducidad - ISO YYYY-MM-DD; el frontend la convierte desde
 *   el date picker antes de enviarla.
 */
export interface SocialSecurityInitRequest {
  dni: string;
  fecha_caducidad: string;
}

/**
 * Body de POST /bases/confirm/{requesterId}.
 *
 * @property pin - PIN SMS recibido (4-8 dígitos numéricos).
 */
export interface SocialSecurityPinRequest {
  pin: string;
}

// ---------------------------------------------------------------------------
// RESPONSES
// ---------------------------------------------------------------------------

/**
 * Respuesta tras iniciar el proceso. Confirma el envío del PIN al móvil
 * registrado del titular.
 */
export interface SocialSecurityInitResponse {
  status: 'PIN_SENT';
  message: string;
  session: string;
}

/**
 * Respuesta tras confirmar el PIN. Indica que los tres informes están
 * listos para descargar mediante los endpoints específicos.
 */
export interface SocialSecurityConfirmResponse {
  success: boolean;
  reference_id: string;
  status: 'completed';
  message: string;
}

/**
 * Estados que el endpoint GET /bases/status/{requesterId} puede devolver.
 */
export type SocialSecurityStatus =
  | 'awaiting_pin'
  | 'completed'
  | 'failed'
  | 'processing';

export interface SocialSecurityStatusResponse {
  status: SocialSecurityStatus;
  reference_id: string;
  download_url?: string;
}

// ---------------------------------------------------------------------------
// MODELO DE UI
// ---------------------------------------------------------------------------

/**
 * Identificador de cada uno de los tres informes que se descargan en el
 * mismo flujo. Usado para renderizar la pantalla de resultados.
 */
export type SocialSecurityReportKey =
  | 'bases'
  | 'vidaLaboral'
  | 'certificado';

/**
 * Metadatos de cada informe descargable.
 */
export interface SocialSecurityReport {
  key: SocialSecurityReportKey;
  title: string;
  description: string;
  /** Path absoluto (no completo) que el frontend usa con fetch+blob. */
  downloadPath: string;
}

/**
 * Estados explícitos del wizard, modelados como una máquina de estados
 * finita (ver especificación 7.3).
 */
export type SocialSecurityWizardStep =
  | 'collecting_data' // Paso 1: formulario inicial
  | 'requesting_pin' // Paso 2: esperando que el backend pida el PIN
  | 'awaiting_pin' // Paso 3: usuario introduce el PIN
  | 'confirming' // Paso 4: backend descargando los tres PDFs
  | 'completed' // Paso 5: resultados disponibles
  | 'error'; // Cualquier error fuera del flujo de PIN incorrecto
