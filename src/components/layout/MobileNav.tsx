import { useEffect } from 'react';
import { APP_NAME } from '@paperpilot/shared';
import { Compass, X } from 'lucide-react';
import {
  APP_ROUTES,
  MOBILE_BOTTOM_NAV_PATHS,
  SIDEBAR_SECTIONS,
  findRouteByPath,
} from '../../config/navigation';
import { useRouter } from '../../lib/router';
import { NavIcon } from './NavIcon';

export function MobileBottomNav() {
  const { pathname, navigate } = useRouter();

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t border-[var(--pp-border)] bg-[var(--pp-surface)] md:hidden"
    >
      {MOBILE_BOTTOM_NAV_PATHS.map((path) => {
        const route = findRouteByPath(path);
        if (!route) return null;
        const isActive = pathname === route.path;
        return (
          <button
            key={route.path}
            type="button"
            onClick={() => navigate(route.path)}
            aria-current={isActive ? 'page' : undefined}
            className={[
              'flex min-h-[44px] flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors',
              isActive
                ? 'text-[var(--pp-accent)]'
                : 'text-[var(--pp-text-secondary)] hover:text-[var(--pp-text-primary)]',
            ].join(' ')}
          >
            <NavIcon name={route.icon} className="h-5 w-5" />
            <span className="truncate">{route.shortLabel ?? route.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function MobileDrawer({ open, onClose }: MobileDrawerProps) {
  const { pathname, navigate } = useRouter();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex md:hidden">
      <div aria-hidden="true" onClick={onClose} className="fixed inset-0 bg-black/60" />
      <aside
        aria-label="Mobile navigation menu"
        className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[var(--pp-border)] bg-[var(--pp-surface)]"
      >
        <div className="flex h-[60px] items-center justify-between border-b border-[var(--pp-border)] px-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-[var(--pp-accent)]">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-wider text-[var(--pp-text-primary)] uppercase">
              {APP_NAME}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-[var(--pp-radius-md)] text-[var(--pp-text-secondary)] hover:bg-[var(--pp-surface-elevated)] hover:text-[var(--pp-text-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {SIDEBAR_SECTIONS.map((section) => {
            const items = APP_ROUTES.filter((r) => r.section === section.id);
            return (
              <div key={section.id}>
                {section.title && (
                  <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-[var(--pp-text-muted)] uppercase">
                    {section.title}
                  </p>
                )}
                <ul className="space-y-1">
                  {items.map((item) => {
                    const isActive = pathname === item.path;
                    return (
                      <li key={item.path}>
                        <button
                          type="button"
                          onClick={() => {
                            navigate(item.path);
                            onClose();
                          }}
                          aria-current={isActive ? 'page' : undefined}
                          className={[
                            'flex min-h-[44px] w-full items-center gap-3 rounded-[var(--pp-radius-md)] px-3 py-2 text-sm font-medium transition-colors',
                            isActive
                              ? 'bg-[var(--pp-accent-subtle)] text-[var(--pp-accent)]'
                              : 'text-[var(--pp-text-secondary)] hover:bg-[var(--pp-surface-elevated)] hover:text-[var(--pp-text-primary)]',
                          ].join(' ')}
                        >
                          <NavIcon name={item.icon} className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
      </aside>
    </div>
  );
}
