/**
 * @file AuthContext.tsx
 *
 * Contexto React de autenticación. Sustituye al sistema de AuthService de
 * la plantilla Katalyst (que estaba pensado para mocks de MSW) por una
 * integración directa con el backend de gestión.
 *
 * Responsabilidades:
 *   - Mantener el usuario actual (`AuthMe`) y el token JWT.
 *   - Exponer `login` y `logout`.
 *   - Hidratar el usuario al cargar la app (si hay token, llama a /auth/me).
 *   - Registrar el handler global de "401" del cliente HTTP para hacer
 *     logout automático y redirigir al login.
 *
 * @module modules/agencies/ui/auth
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  authRepository,
  type AuthLoginResponse,
} from '@/modules/agencies/infrastructure/repositories/HttpRequestRepository';
import {
  clearStoredToken,
  getStoredToken,
  ManagementApiError,
  setOnUnauthenticatedHandler,
  setStoredToken,
} from '@/modules/agencies/infrastructure/api/managementClient';
import type { AuthMe } from '@/modules/agencies/domain/types';

interface AuthContextValue {
  user: AuthMe | null;
  loading: boolean;
  /** True después de la primera comprobación inicial. */
  ready: boolean;
  login(email: string, password: string): Promise<AuthMe>;
  logout(): void;
  refresh(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthMe | null>(null);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => {
    clearStoredToken();
    setUser(null);
  }, []);

  // Registramos en el cliente HTTP qué hacer al recibir 401 globalmente.
  useEffect(() => {
    setOnUnauthenticatedHandler(() => {
      logout();
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/auth/login')) {
        window.location.href = '/auth/login';
      }
    });
  }, [logout]);

  // Hidratación inicial: si hay token, intentamos /auth/me.
  useEffect(() => {
    let cancelled = false;
    const token = getStoredToken();
    if (!token) {
      setReady(true);
      return;
    }
    setLoading(true);
    authRepository
      .me()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch(() => {
        if (!cancelled) {
          clearStoredToken();
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<AuthMe> => {
    setLoading(true);
    try {
      const tokenResponse: AuthLoginResponse = await authRepository.login(email, password);
      setStoredToken(tokenResponse.access_token);
      const me = await authRepository.me();
      setUser(me);
      return me;
    } catch (err) {
      // Limpiamos el token por si quedó algo a medias.
      clearStoredToken();
      setUser(null);
      if (err instanceof ManagementApiError) throw err;
      throw new Error('No se pudo iniciar sesión.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const me = await authRepository.me();
      setUser(me);
    } catch {
      clearStoredToken();
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, ready, login, logout, refresh }),
    [user, loading, ready, login, logout, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

/**
 * Hook para consumir el contexto. Lanza si se usa fuera del provider para
 * evitar bugs sutiles.
 */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de <AuthProvider>.');
  }
  return ctx;
}
