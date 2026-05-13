/**
 * @file request.ts
 *
 * Modelo de "Solicitud de documentación" — refactorizado para casar con el
 * backend de gestión (FastAPI + SQLite). Cada solicitud contiene un conjunto
 * de items individuales (un item = un documento concreto), que es la unidad
 * mínima trazable: estado, archivos, errores.
 *
 * IMPORTANTE: este módulo ya NO usa localStorage. La persistencia está en
 * el backend de gestión. La capa de infraestructura
 * (`HttpRequestRepository`) llama a `/management-api/requests/*`.
 *
 * @module modules/agencies/domain/types
 */

/**
 * Identificadores de las agencias soportadas. Coincide con el enum
 * `AgencyId` del backend.
 */
export type AgencyId = 'social-security' | 'aeat' | 'cirbe';

/**
 * Estado del ciclo de vida de la solicitud completa. Coincide con el
 * `RequestStatus` del backend.
 */
export type RequestStatus =
  | 'pending_client'
  | 'in_progress'
  | 'completed'
  | 'failed'
  | 'expired';

/**
 * Estado de un item individual dentro de una solicitud. Coincide con
 * `ItemStatus` del backend.
 */
export type ItemStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'failed'
  | 'skipped';

/**
 * Roles de usuario en la plataforma. Coincide con `UserRole` del backend.
 */
export type UserRole = 'superadmin' | 'gestor' | 'operador';

/**
 * Estado de una cuenta. Coincide con `AccountStatus` del backend.
 */
export type AccountStatus = 'active' | 'suspended';

/**
 * Plan de una cuenta. Coincide con `AccountPlan` del backend.
 */
export type AccountPlan = 'basic' | 'pro' | 'enterprise';

// ---------------------------------------------------------------------------
// ITEMS Y ARCHIVOS
// ---------------------------------------------------------------------------

/**
 * Item individual dentro de una solicitud — equivale a un único documento
 * concreto del catálogo (ej.: "Modelo 303 · 2T · 2024" o "Bases de cotización").
 */
export interface RequestItem {
  id: string;
  agency: AgencyId;
  /** Clave del documento dentro del catálogo (ej. "modelo_303", "bases_cotizacion"). */
  document_key: string;
  /** Etiqueta humana para mostrar al usuario. */
  label: string;
  /** Parámetros específicos del item (year, period, etc.). */
  params: Record<string, unknown>;
  status: ItemStatus;
  error_message?: string | null;
  completed_at?: string | null;
}

/**
 * Archivo descargable asociado a una solicitud (típicamente un PDF).
 */
export interface RequestFile {
  id: string;
  item_id?: string | null;
  label: string;
  /** Path lógico al archivo. Para descargar se concatena con el prefijo del scraper. */
  download_path: string;
  size_bytes: number;
  created_at: string;
}

// ---------------------------------------------------------------------------
// SOLICITUD COMPLETA
// ---------------------------------------------------------------------------

/**
 * Solicitud de documentación tal como la devuelve el backend de gestión.
 */
export interface DocumentRequest {
  id: string;
  /** Token público que recibe el cliente final por email. */
  token: string;
  account_id: string;
  created_by_user_id: string | null;
  client_full_name: string;
  client_email: string;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
  expires_at: string;
  items: RequestItem[];
  files: RequestFile[];
}

// ---------------------------------------------------------------------------
// CREACIÓN DE SOLICITUDES
// ---------------------------------------------------------------------------

/**
 * Documento seleccionado en el formulario de creación. Cada agencia se
 * descompone en N de estos.
 */
export interface SelectedDocument {
  agency: AgencyId;
  document_key: string;
  /** Parámetros que el frontend envía: years[], year, etc. */
  params?: Record<string, unknown>;
}

/**
 * Payload del POST /requests para crear una solicitud nueva.
 */
export interface DocumentRequestCreate {
  client_full_name: string;
  client_email: string;
  documents: SelectedDocument[];
}

// ---------------------------------------------------------------------------
// CATÁLOGO
// ---------------------------------------------------------------------------

/**
 * Información de cada documento del catálogo, tal como la devuelve
 * GET /catalog. Lo consume el formulario "Nueva solicitud" para construir
 * los checkboxes y los selectores de años.
 */
export interface CatalogDocumentInfo {
  key: string;
  label: string;
  description: string;
  accepts_years: boolean;
  accepts_certificate_year: boolean;
}

/**
 * Catálogo completo agrupado por agencia.
 */
export interface CatalogResponse {
  'social-security': CatalogDocumentInfo[];
  aeat: CatalogDocumentInfo[];
  cirbe: CatalogDocumentInfo[];
}

// ---------------------------------------------------------------------------
// USUARIOS Y CUENTAS (vista cliente)
// ---------------------------------------------------------------------------

export interface AuthMe {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  account_id: string | null;
  account_name: string | null;
  account_status: AccountStatus | null;
}

export interface AccountPublic {
  id: string;
  name: string;
  status: AccountStatus;
  plan: AccountPlan;
  max_requests_per_month: number;
  max_storage_mb: number;
  created_at: string;
  updated_at: string;
  user_count: number;
  requests_this_month: number;
  storage_used_mb: number;
}

export interface UserPublic {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  account_id: string | null;
  created_at: string;
  last_login_at?: string | null;
}

export interface GlobalMetrics {
  total_accounts: number;
  active_accounts: number;
  suspended_accounts: number;
  total_users: number;
  requests_last_30_days: number;
  completed_last_30_days: number;
  success_rate_last_30_days: number;
  storage_total_mb: number;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  event_type: string;
  actor_user_id: string | null;
  target_account_id: string | null;
  target_user_id: string | null;
  target_request_id: string | null;
  details: Record<string, unknown>;
  severity: string;
}

export interface AccountStorageInfo {
  account_id: string;
  account_name: string;
  storage_used_mb: number;
  storage_limit_mb: number;
  file_count: number;
}

// ---------------------------------------------------------------------------
// CLIENT-SIDE STATE — NO PERSISTIDO
// ---------------------------------------------------------------------------

/**
 * Datos que el cliente final introduce al abrir el enlace. NO se persisten
 * (solo viven en memoria del componente) para minimizar PII.
 */
export interface ClientHolderData {
  dni: string;
  fechaCaducidad: string; // ISO YYYY-MM-DD
}

/**
 * Estado en memoria del cliente para informar de progreso visual mientras
 * navega por los items de cada agencia. NO es la fuente canónica del estado:
 * la fuente canónica es siempre el backend (RequestItem.status).
 */
export type AgencySectionStatus = 'idle' | 'in_progress' | 'completed' | 'failed';
