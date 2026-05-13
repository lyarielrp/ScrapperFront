import React from 'react';
import AnimatedDropdown from '@/shared/ui/components/animated-dropdown/AnimatedDropdown';
import AnimatedDropdownTrigger from '@/shared/ui/components/animated-dropdown/AnimatedDropdownTrigger';
import AnimatedDropdownContent from '@/shared/ui/components/animated-dropdown/AnimatedDropdownContent';
import { User, LogOut, Settings as SettingsIcon } from 'lucide-react';
import { FloatingHover } from '@/shared/ui/components/FloatingHover';
import { useHoverBackground } from '@/shared/hooks/useHoverBackground';
import ThemeToggler from '@/shared/ui/components/ThemeToggler';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/modules/agencies/ui/auth/AuthContext';

const ROLE_LABELS: Record<string, string> = {
  superadmin: 'Superadmin',
  gestor: 'Gestor',
  operador: 'Operador',
};

const AvatarMenu: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const { rect, bind, clear } = useHoverBackground<HTMLDivElement>(containerRef);

  const handleLogout = React.useCallback(() => {
    logout();
    navigate('/auth/login', { replace: true });
  }, [logout, navigate]);

  const initial = (user?.full_name || user?.email || '?').charAt(0).toUpperCase();

  return (
    <AnimatedDropdown placement="bottom-end" openOn="hover">
      <AnimatedDropdownTrigger asChild>
        <button
          className="relative inline-flex size-9 items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 border border-gray-200/70 dark:border-neutral-800"
          aria-label="Cuenta de usuario"
        >
          <span className="inline-flex items-center justify-center size-7 rounded-full bg-gray-200 dark:bg-neutral-700 overflow-hidden text-sm font-medium">
            {user ? initial : <User className="size-4" />}
          </span>
          <span className="absolute -bottom-0.5 -right-0.5 inline-flex size-2 rounded-full bg-green-500" />
        </button>
      </AnimatedDropdownTrigger>
      <AnimatedDropdownContent className="z-[60] w-[280px]">
        <div className="px-3 pt-2 pb-3">
          <div className="text-sm font-semibold leading-tight">
            {user?.full_name || 'Sin sesión'}
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400">
            {user?.email}
          </div>
          {user?.role && (
            <div className="mt-1 inline-flex rounded-full bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300">
              {ROLE_LABELS[user.role] || user.role}
              {user.account_name ? ` · ${user.account_name}` : ''}
            </div>
          )}
        </div>

        <ThemeToggler size="sm" />

        <div ref={containerRef} className="relative p-1" onMouseLeave={clear}>
          <FloatingHover rect={rect} />
          <button
            onClick={() => navigate('/settings')}
            className="relative w-full flex items-center gap-2 rounded-xl px-3 py-2 text-sm"
            {...bind}
          >
            <SettingsIcon className="size-4" /> Configuración
          </button>
          <div className="my-1 h-px bg-gray-200/70 dark:bg-neutral-800" />
          <button
            onClick={handleLogout}
            className="relative w-full flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-red-600 dark:text-red-400"
            {...bind}
          >
            <LogOut className="size-4" /> Cerrar sesión
          </button>
        </div>
      </AnimatedDropdownContent>
    </AnimatedDropdown>
  );
};

export default AvatarMenu;
