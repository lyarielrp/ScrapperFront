/**
 * @file validators.ts
 *
 * Validadores y schemas Zod usados en los formularios del módulo agencies.
 *
 * Aquí está el algoritmo oficial de validación de DNI/NIE (Anexo B de la
 * especificación funcional). Esta validación es un early-check; el
 * backend NO la sustituye.
 *
 * @module modules/agencies/ui/lib
 */
import { z } from 'zod';

const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';

/**
 * Valida un documento DNI o NIE incluyendo el dígito de control.
 *
 * @param raw - El documento tal y como lo introduce el usuario (puede
 *   contener espacios o minúsculas).
 * @returns true si el formato y el dígito de control son válidos.
 */
export function isValidDniOrNie(raw: string): boolean {
  const dni = raw.toUpperCase().trim().replace(/\s+/g, '');

  // DNI estándar: 8 dígitos + 1 letra
  if (/^\d{8}[A-Z]$/.test(dni)) {
    const num = Number.parseInt(dni.slice(0, 8), 10);
    return dni[8] === DNI_LETTERS[num % 23];
  }

  // NIE: X|Y|Z + 7 dígitos + 1 letra
  if (/^[XYZ]\d{7}[A-Z]$/.test(dni)) {
    const prefix = dni[0] === 'X' ? '0' : dni[0] === 'Y' ? '1' : '2';
    const num = Number.parseInt(prefix + dni.slice(1, 8), 10);
    return dni[8] === DNI_LETTERS[num % 23];
  }

  return false;
}

/**
 * Schema Zod para un campo DNI/NIE con dígito de control válido.
 * Mensajes de error en español, específicos (CA: validación 5.4).
 */
export const dniSchema = z
  .string()
  .min(1, 'El DNI/NIE es obligatorio')
  .transform((v) => v.toUpperCase().trim())
  .refine(
    (v) => /^[A-Z0-9]+$/.test(v),
    'El DNI/NIE solo debe contener letras y números'
  )
  .refine(
    isValidDniOrNie,
    'El DNI/NIE no es válido (revise el dígito de control)'
  );

/**
 * Devuelve la fecha de hoy en formato ISO YYYY-MM-DD (zona horaria local
 * del navegador, que es lo que usa un input type="date").
 */
export function todayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Schema para una fecha ISO YYYY-MM-DD que NO debe estar caducada (es
 * decir, igual o posterior a hoy). Se usa para la fecha de validez del
 * DNI en los flujos /bases y /cirbe.
 */
export const dniValidityDateSchema = z
  .string()
  .min(1, 'La fecha de validez del DNI es obligatoria')
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha con formato inválido (YYYY-MM-DD)')
  .refine((v) => {
    const today = todayIsoDate();
    return v >= today;
  }, 'El DNI no puede estar caducado')
  .refine((v) => {
    // Cota superior razonable: 30 años en el futuro evita typos como año 9999
    const today = new Date();
    const max = new Date(today.getFullYear() + 30, today.getMonth(), today.getDate());
    return new Date(v) <= max;
  }, 'La fecha de validez es demasiado lejana');

/**
 * Schema para una fecha de nacimiento ISO YYYY-MM-DD razonable: entre
 * 1900 y hoy.
 */
export const birthdateIsoSchema = z
  .string()
  .min(1, 'La fecha de nacimiento es obligatoria')
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha con formato inválido (YYYY-MM-DD)')
  .refine((v) => v >= '1900-01-01', 'Fecha demasiado antigua')
  .refine(
    (v) => v <= todayIsoDate(),
    'La fecha de nacimiento no puede ser futura'
  );

/**
 * Convierte una fecha ISO YYYY-MM-DD a DD/MM/AAAA (formato exigido por
 * el backend CIRBE para `birthdate`).
 */
export function isoToDdMmYyyy(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Schema para un PIN SMS: solo dígitos, longitud entre 4 y 8.
 * El backend rechaza cualquier otra forma con HTTP 400.
 */
export const pinSchema = z
  .string()
  .regex(/^\d{4,8}$/, 'El PIN debe tener entre 4 y 8 dígitos numéricos');

/**
 * Schema para email simple: el backend valida exigiendo "@" y "." pero
 * pedimos un formato razonable adicional en cliente.
 */
export const emailSchema = z
  .string()
  .min(1, 'El email es obligatorio')
  .email('Introduzca un email válido (p. ej. nombre@dominio.com)');

/**
 * Schema para periodo CIRBE en formato AAAA/MM (opcional). Si se
 * proporciona, debe ser un mes razonable. Cadena vacía se trata como
 * "no proporcionado".
 */
export const periodSchema = z
  .string()
  .optional()
  .refine(
    (v) => !v || /^\d{4}\/\d{2}$/.test(v),
    'Formato AAAA/MM (p. ej. 2026/03)'
  )
  .refine((v) => {
    if (!v) return true;
    const [, mm] = v.split('/');
    const month = Number.parseInt(mm, 10);
    return month >= 1 && month <= 12;
  }, 'Mes inválido (debe estar entre 01 y 12)');

/**
 * Schema para una referencia catastral: 20 caracteres alfanuméricos
 * (mayúsculas y dígitos).
 */
export const cadastralReferenceSchema = z
  .string()
  .min(1, 'La referencia catastral es obligatoria')
  .transform((v) => v.toUpperCase().trim().replace(/\s+/g, ''))
  .refine(
    (v) => /^[A-Z0-9]{20}$/.test(v),
    'La referencia catastral debe tener exactamente 20 caracteres alfanuméricos'
  );

/**
 * Schema para el consentimiento RGPD del titular: debe ser true.
 */
export const consentSchema = z.boolean().refine((v) => v === true, {
  message: 'Debe confirmar que dispone del consentimiento del titular',
});
