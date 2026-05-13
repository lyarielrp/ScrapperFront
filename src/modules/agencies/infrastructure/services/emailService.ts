/**
 * @file emailService.ts
 *
 * Composición de mailto: para que el operador envíe el enlace al cliente.
 * En el futuro este módulo apuntará a un microservicio de email real.
 */
import type { AgencyId, DocumentRequest } from '@/modules/agencies/domain/types';
import { PUBLIC_REQUEST_BASE_PATH } from '@/modules/agencies/ui/lib/constants';

const AGENCY_LABEL: Record<AgencyId, string> = {
  'social-security': 'Seguridad Social',
  aeat: 'Agencia Tributaria',
  cirbe: 'CIRBE (Banco de España)',
};

export function buildClientLink(token: string): string {
  if (typeof window === 'undefined') {
    return `${PUBLIC_REQUEST_BASE_PATH}/${token}`;
  }
  return `${window.location.origin}${PUBLIC_REQUEST_BASE_PATH}/${token}`;
}

/**
 * Lista las agencias presentes en la solicitud (en orden estable).
 */
function uniqueAgencies(request: DocumentRequest): AgencyId[] {
  const seen = new Set<AgencyId>();
  for (const it of request.items) seen.add(it.agency);
  return Array.from(seen);
}

export function buildEmailBody(request: DocumentRequest): string {
  const link = buildClientLink(request.token);
  const list = uniqueAgencies(request)
    .map((a) => `  - ${AGENCY_LABEL[a]}`)
    .join('\n');
  return [
    `Hola ${request.client_full_name},`,
    '',
    'Le escribimos en nombre de su gestor para solicitarle, con su consentimiento,',
    'el acceso a la documentación oficial necesaria para un análisis de riesgo.',
    '',
    'Documentos requeridos:',
    list,
    '',
    'Para iniciar el proceso, abra el siguiente enlace seguro desde su móvil:',
    '',
    link,
    '',
    'Necesitará tener su DNI/NIE a mano y poder recibir un código (PIN) por SMS',
    'a su móvil registrado en Cl@ve.',
    '',
    'Si no ha solicitado este servicio, ignore este mensaje.',
    '',
    'Gracias por su colaboración.',
  ].join('\n');
}

export function buildEmailSubject(request: DocumentRequest): string {
  return `Solicitud de documentación oficial — ${request.client_full_name}`;
}

export function buildMailto(request: DocumentRequest): string {
  const subject = encodeURIComponent(buildEmailSubject(request));
  const body = encodeURIComponent(buildEmailBody(request));
  return `mailto:${request.client_email}?subject=${subject}&body=${body}`;
}

export function openMailto(request: DocumentRequest): void {
  if (typeof window === 'undefined') return;
  window.location.href = buildMailto(request);
}
