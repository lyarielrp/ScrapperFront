import type { ReactNode, FC } from 'react';
import { cn } from '@/shadcn/lib/utils';
import { applyLayoutBehavior } from '../../../behaviors';
import type { LayoutBehavior } from '../../../behaviors';
import { useLayout } from '../../../app';
import { QuickActionRail } from '@/shared/ui/layouts/components/panels';

interface VerticalShellProps {
  behavior: LayoutBehavior;
  children: ReactNode;
  rightSlot?: ReactNode;
}

export const VerticalShell: FC<VerticalShellProps> = ({ behavior, children, rightSlot: explicitRightSlot }) => {
  const { settings } = useLayout();

  // El panel derecho original ofrecía dos modos: 'rail' (solo el carril
  // de acciones rápidas) y 'dual' (rail + ActivityPanel con widgets de
  // apps borradas). Mantenemos el rail; el modo 'dual' se renderiza ahora
  // como rail también.
  const rightSlot = explicitRightSlot || (
    <>
      {(settings.rightPanel === 'rail' || settings.rightPanel === 'dual') && <QuickActionRail />}
    </>
  );

  return (
    <div className={cn(
      'flex w-full',
      applyLayoutBehavior(behavior)
    )}>
      {children}
      {settings.rightPanel !== 'none' && rightSlot}
    </div>
  );
};
