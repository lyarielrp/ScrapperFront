import React from 'react';
import UtilityOptions from '../UtilityOptions';
import MobileNavigationToggler from '../MobileNavigationToggler';
import { cn } from '@/shadcn/lib/utils';

interface TopBarProps {
  className?: string;
}

const TopBar: React.FC<TopBarProps> = ({ className }) => {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <MobileNavigationToggler />

      {/* Spacer ocupa el espacio a la izquierda. Antes había aquí un
          GlobalCommandPalette (búsqueda global del template). Se eliminó
          en Inmolender porque dependía de módulos que ya no existen. */}
      <div className="flex-1" />

      <UtilityOptions />
    </div>
  );
};

export default TopBar;
