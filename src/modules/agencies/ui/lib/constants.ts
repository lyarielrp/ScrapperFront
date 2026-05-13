/**
 * @file constants.ts
 *
 * Constantes del módulo agencies.
 *
 * @module modules/agencies/ui/lib
 */

/**
 * Email por defecto que se envía al backend en el campo `email` del
 * payload de confirmación CIRBE.
 *
 * Justificación: el Banco de España usa este email para avisar de cuándo
 * el informe está listo. Como esa notificación NO debe llegar al cliente
 * final (que es quien introduce el DNI/PIN), se usa una dirección de la
 * propia plataforma operadora. El cliente final ni siquiera ve el campo.
 *
 * Si en el futuro hace falta cambiarla por entorno, basta con leerla de
 * `import.meta.env.VITE_CIRBE_NOTIFICATION_EMAIL`.
 */
export const CIRBE_NOTIFICATION_EMAIL: string =
  (import.meta.env.VITE_CIRBE_NOTIFICATION_EMAIL as string | undefined) ??
  'inmolender@example.com';

/**
 * Días que un enlace público a una solicitud permanece válido. Tras
 * este plazo, el cliente que abra el enlace verá una pantalla de
 * "enlace caducado".
 */
export const REQUEST_LINK_TTL_DAYS = 7;

/**
 * Path base (en la app) bajo el que vive la zona pública del cliente
 * final. Este path NO requiere login.
 */
export const PUBLIC_REQUEST_BASE_PATH = '/public/r';
