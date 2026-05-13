/**
 * @file HttpRequestRepository.ts
 *
 * Repositorio de solicitudes que habla con el backend de gestión real
 * (FastAPI). Sustituye al antiguo `LocalStorageRequestRepository`.
 *
 * Toda la persistencia es server-side. El cliente solo cachea por sesión
 * lo que necesita para renderizar; cualquier mutación viaja al backend.
 *
 * @module modules/agencies/infrastructure/repositories
 */
import { managementClient } from '@/modules/agencies/infrastructure/api/managementClient';
import type {
  AccountPublic,
  AuthMe,
  CatalogResponse,
  DocumentRequest,
  DocumentRequestCreate,
  ItemStatus,
  RequestFile,
  RequestStatus,
  UserPublic,
} from '@/modules/agencies/domain/types';

/**
 * Contrato del repositorio. Lo definimos para poder mockearlo en tests
 * en el futuro y, sobre todo, para mantener la frontera limpia entre la
 * UI y la capa de infraestructura.
 */
export interface IRequestRepository {
  /** Solicitudes visibles al usuario actual (filtrado por backend según rol). */
  list(accountId?: string): Promise<DocumentRequest[]>;

  /** Solicitud por id (con auth). Lanza 403/404 si no es visible. */
  getById(id: string): Promise<DocumentRequest>;

  /** Solicitud por token público (sin auth). */
  getByToken(token: string): Promise<DocumentRequest>;

  /** Crea una solicitud nueva. Operadores y gestores pueden hacerlo. */
  create(input: DocumentRequestCreate): Promise<DocumentRequest>;

  /** Borrar una solicitud. Solo gestor o superadmin. */
  delete(id: string): Promise<void>;

  /** Actualizar el estado global de la solicitud (vía token público). */
  updateStatusByToken(token: string, status: RequestStatus): Promise<DocumentRequest>;

  /** Actualizar un item concreto (vía token público). */
  updateItemByToken(
    token: string,
    itemId: string,
    patch: { status?: ItemStatus; error_message?: string | null }
  ): Promise<void>;

  /** Adjuntar un archivo descargado a una solicitud (vía token público). */
  addFileByToken(
    token: string,
    payload: { item_id?: string; label: string; download_path: string; size_bytes?: number }
  ): Promise<RequestFile>;

  /** Catálogo de documentos por agencia (público). */
  getCatalog(): Promise<CatalogResponse>;
}

export class HttpRequestRepository implements IRequestRepository {
  async list(accountId?: string): Promise<DocumentRequest[]> {
    const params = accountId ? { account_id: accountId } : undefined;
    return managementClient.get<DocumentRequest[]>('/requests', { params });
  }

  async getById(id: string): Promise<DocumentRequest> {
    return managementClient.get<DocumentRequest>(`/requests/${id}`);
  }

  async getByToken(token: string): Promise<DocumentRequest> {
    return managementClient.get<DocumentRequest>(`/requests/by-token/${encodeURIComponent(token)}`);
  }

  async create(input: DocumentRequestCreate): Promise<DocumentRequest> {
    return managementClient.post<DocumentRequest, DocumentRequestCreate>('/requests', input);
  }

  async delete(id: string): Promise<void> {
    await managementClient.delete<void>(`/requests/${id}`);
  }

  async updateStatusByToken(token: string, status: RequestStatus): Promise<DocumentRequest> {
    return managementClient.patch<DocumentRequest, { status: RequestStatus }>(
      `/requests/by-token/${encodeURIComponent(token)}`,
      { status }
    );
  }

  async updateItemByToken(
    token: string,
    itemId: string,
    patch: { status?: ItemStatus; error_message?: string | null }
  ): Promise<void> {
    await managementClient.patch<unknown, typeof patch>(
      `/requests/by-token/${encodeURIComponent(token)}/items/${itemId}`,
      patch
    );
  }

  async addFileByToken(
    token: string,
    payload: { item_id?: string; label: string; download_path: string; size_bytes?: number }
  ): Promise<RequestFile> {
    return managementClient.post<RequestFile, typeof payload>(
      `/requests/by-token/${encodeURIComponent(token)}/files`,
      payload
    );
  }

  async getCatalog(): Promise<CatalogResponse> {
    return managementClient.get<CatalogResponse>('/catalog');
  }
}

/**
 * Repositorio de cuentas y usuarios (panel del superadmin / gestor).
 */
export interface IAccountRepository {
  list(): Promise<AccountPublic[]>;
  getById(id: string): Promise<AccountPublic>;
  create(payload: AccountCreatePayload): Promise<AccountPublic>;
  update(id: string, payload: AccountUpdatePayload): Promise<AccountPublic>;
  delete(id: string): Promise<void>;
}

export interface AccountCreatePayload {
  name: string;
  plan: 'basic' | 'pro' | 'enterprise';
  initial_gestor_email: string;
  initial_gestor_full_name: string;
  initial_gestor_password: string;
}

export interface AccountUpdatePayload {
  name?: string;
  plan?: 'basic' | 'pro' | 'enterprise';
  status?: 'active' | 'suspended';
  max_requests_per_month?: number;
  max_storage_mb?: number;
}

export class HttpAccountRepository implements IAccountRepository {
  list = (): Promise<AccountPublic[]> => managementClient.get<AccountPublic[]>('/accounts');
  getById = (id: string): Promise<AccountPublic> =>
    managementClient.get<AccountPublic>(`/accounts/${id}`);
  create = (payload: AccountCreatePayload): Promise<AccountPublic> =>
    managementClient.post<AccountPublic, AccountCreatePayload>('/accounts', payload);
  update = (id: string, payload: AccountUpdatePayload): Promise<AccountPublic> =>
    managementClient.patch<AccountPublic, AccountUpdatePayload>(`/accounts/${id}`, payload);
  delete = async (id: string): Promise<void> => {
    await managementClient.delete<void>(`/accounts/${id}`);
  };
}

export interface IUserRepository {
  list(accountId?: string): Promise<UserPublic[]>;
  create(
    payload: UserCreatePayload,
    accountId?: string
  ): Promise<UserPublic>;
  update(
    userId: string,
    payload: UserUpdatePayload,
    accountId?: string
  ): Promise<UserPublic>;
  delete(userId: string, accountId?: string): Promise<void>;
  resetPassword(userId: string, newPassword: string): Promise<void>;
}

export interface UserCreatePayload {
  email: string;
  full_name: string;
  password: string;
  role: 'gestor' | 'operador';
}

export interface UserUpdatePayload {
  full_name?: string;
  role?: 'gestor' | 'operador';
  is_active?: boolean;
}

export class HttpUserRepository implements IUserRepository {
  list = (accountId?: string): Promise<UserPublic[]> => {
    const params = accountId ? { account_id: accountId } : undefined;
    return managementClient.get<UserPublic[]>('/users', { params });
  };

  create = (payload: UserCreatePayload, accountId?: string): Promise<UserPublic> => {
    const params = accountId ? { account_id: accountId } : undefined;
    return managementClient.post<UserPublic, UserCreatePayload>('/users', payload, { params });
  };

  update = (
    userId: string,
    payload: UserUpdatePayload,
    accountId?: string
  ): Promise<UserPublic> => {
    const params = accountId ? { account_id: accountId } : undefined;
    return managementClient.patch<UserPublic, UserUpdatePayload>(`/users/${userId}`, payload, {
      params,
    });
  };

  delete = async (userId: string, accountId?: string): Promise<void> => {
    const params = accountId ? { account_id: accountId } : undefined;
    await managementClient.delete<void>(`/users/${userId}`, { params });
  };

  resetPassword = async (userId: string, newPassword: string): Promise<void> => {
    await managementClient.post<unknown, { new_password: string }>(
      `/users/${userId}/reset-password`,
      { new_password: newPassword }
    );
  };
}

// ---------------------------------------------------------------------------
// Auth repository (login y /me) — usado por el AuthContext
// ---------------------------------------------------------------------------

export interface AuthLoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export class HttpAuthRepository {
  async login(email: string, password: string): Promise<AuthLoginResponse> {
    return managementClient.post<AuthLoginResponse, { email: string; password: string }>(
      '/auth/login',
      { email, password }
    );
  }

  async me(): Promise<AuthMe> {
    return managementClient.get<AuthMe>('/auth/me');
  }
}

// ---------------------------------------------------------------------------
// Singletons reutilizables — la UI los importa directamente
// ---------------------------------------------------------------------------

export const requestRepository: IRequestRepository = new HttpRequestRepository();
export const accountRepository: IAccountRepository = new HttpAccountRepository();
export const userRepository: IUserRepository = new HttpUserRepository();
export const authRepository = new HttpAuthRepository();
