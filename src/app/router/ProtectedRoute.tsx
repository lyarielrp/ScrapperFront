/**
 * @file ProtectedRoute.tsx
 *
 * Guarda rutas que requieren autenticación. Reescrito para usar el
 * AuthContext de Inmolender (en lugar del IAuthService inyectado del
 * template, que ha sido eliminado).
 *
 * Soporta RBAC opcional vía la prop `roles`. Cuando el usuario no tiene
 * uno de los roles permitidos, redirige a `/unauthorized`.
 */
import React from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '@/modules/agencies/ui/auth/AuthContext';
import type { UserRole } from '@/modules/agencies/domain/types';

interface Props {
  /** Roles permitidos. Si se omite, basta con estar autenticado. */
  roles?: UserRole[];
  children?: React.ReactNode;
}

const LOGIN_PATH = '/auth/login';
const UNAUTHORIZED_PATH = '/unauthorized';

const ProtectedRoute: React.FC<Props> = ({ roles, children }) => {
  const { user, ready } = useAuth();
  const location = useLocation();

  // Mientras se hidrata el usuario al inicio de la app, no decidimos nada.
  if (!ready) {
    return (
      <div className="flex h-screen items-center justify-center text-muted-foreground">
        Cargando…
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to={LOGIN_PATH}
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  }

  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    return <Navigate to={UNAUTHORIZED_PATH} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export default ProtectedRoute;
