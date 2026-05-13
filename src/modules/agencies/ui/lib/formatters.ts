/**
 * @file formatters.ts
 *
 * Helpers de formateo usados en la UI del módulo agencies.
 *
 * @module modules/agencies/ui/lib
 */

/**
 * Genera un identificador de sesión único para los flujos que requieren
 * `requesterId` (ver REGLA 3 de la especificación funcional).
 *
 * Usa la API nativa `crypto.randomUUID()` cuando está disponible (todos
 * los navegadores modernos en contexto seguro). Si no, recurre a un
 * fallback con timestamp + Math.random.
 */
export function generateRequesterId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  // Fallback: usado solo en contextos no seguros (HTTP). En producción
  // siempre se usa HTTPS y crypto.randomUUID() está disponible.
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Aplica máscara de privacidad a un DNI/NIE para mostrarlo en listados
 * sin exponer los datos personales completos. Mantiene los últimos 4
 * dígitos + la letra (formato sugerido por la especificación: "***5678A").
 */
export function maskDni(dni: string): string {
  const cleaned = dni.toUpperCase().trim();
  if (cleaned.length < 5) return cleaned;
  const lastFive = cleaned.slice(-5);
  return `***${lastFive}`;
}

/**
 * Formatea un Date como "DD/MM/AAAA HH:mm" para mostrar en historiales.
 */
export function formatDateTimeEs(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const HH = String(date.getHours()).padStart(2, '0');
  const MM = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${HH}:${MM}`;
}

/**
 * Dispara la descarga de un Blob en el navegador como si fuera una
 * descarga clásica (genera un anchor temporal con `download` y lo
 * clickea).
 *
 * @param blob - Contenido a descargar.
 * @param filename - Nombre de archivo sugerido al usuario.
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  // setTimeout: damos tiempo al navegador a procesar el click antes de
  // revocar el objeto URL.
  setTimeout(() => {
    URL.revokeObjectURL(url);
    document.body.removeChild(anchor);
  }, 100);
}

/**
 * Convierte un valor `unknown` (típicamente un error capturado) en un
 * string legible. Prioriza `error.detail` (formato FastAPI) y `error.message`.
 */
export function describeError(error: unknown): string {
  if (!error) return 'Error desconocido';
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && 'detail' in error) {
    const e = error as { detail?: unknown };
    if (typeof e.detail === 'string') return e.detail;
  }
  return 'Error inesperado';
}
