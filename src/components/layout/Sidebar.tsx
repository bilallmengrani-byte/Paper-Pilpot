import { APP_NAME } from '@paperpilot/shared';
import { Compass, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { APP_ROUTES, SIDEBAR_SECTIONS } from '../../config/navigation';
import { useRouter } from '../../lib/router';
import { Tooltip } from '../ui';
import { NavIcon } from './NavIcon';

export interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  const { pathname, navigate } = useRouter();

  const mainSections = SIDEBAR_SECTIONS.filter((s) => s.id !== 'bottom');
  const bottomRoutes = APP_ROUTES.filter((r) => r.section === 'bottom');

  return (
    <aside
      aria-label="Primary navigation"
      className={[
        'hidden shrink-0 flex-col border-r border-[var(--pp-border)] bg-[var(--pp-surface)] transition-[width] duration-150 md:flex',
        collapsed ? 'w-[72px]' : 'w-[240px]',
      ].join(' ')}
    >
      {/* Brand header */}
      <div className="flex h-[60px] items-center justify-between border-b border-[var(--pp-border)] px-3.5">
        <button
          type="button"
          onClick={() => navigate('/')}
          className={[
            'flex items-center gap-2.5 rounded-[var(--pp-radius-md)] px-1.5 py-1 text-left',
            'hover:bg-[var(--pp-surface-elevated)]',
          ].join(' ')}
          aria-label={`${APP_NAME} home`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] text-[var(--pp-accent)]">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </span>
          {!collapsed && (
            <span className="text-sm font-semibold tracking-wider text-[var(--pp-text-primary)] uppercase">
              {APP_NAME}
            </span>
          )}
        </button>

        {!collapsed && (
          <Tooltip content="Collapse sidebar" side="right">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-[var(--pp-radius-md)] text-[var(--pp-text-muted)] hover:bg-[var(--pp-surface-elevated)] hover:text-[var(--pp-text-primary)]"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>
        )}
      </div>

      {collapsed && (
        <div className="flex justify-center border-b border-[var(--pp-border)] py-2">
          <Tooltip content="Expand sidebar" side="right">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-[var(--pp-radius-md)] text-[var(--pp-text-muted)] hover:bg-[var(--pp-surface-elevated)] hover:text-[var(--pp-text-primary)]"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>
        </div>
      )}

      {/* Primary grouped navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {mainSections.map((section) => {
          const items = APP_ROUTES.filter((r) => r.section === section.id);
          return (
            <div key={section.id}>
              {!collapsed && section.title && (
                <p className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider text-[var(--pp-text-muted)] uppercase">
                  {section.title}
                </p>
              )}
              <ul className="space-y-1">
                {items.map((item) => {
                  const isActive = pathname === item.path;
                  const button = (
                    <button
                      type="button"
                      onClick={() => navigate(item.path)}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      className={[
                        'flex w-full items-center gap-2.5 rounded-[var(--pp-radius-md)] px-2.5 py-2 text-sm font-medium transition-colors duration-150',
                        collapsed ? 'justify-center' : 'justify-start',
                        isActive
                          ? 'bg-[var(--pp-accent-subtle)] text-[var(--pp-accent)]'
                          : 'text-[var(--pp-text-secondary)] hover:bg-[var(--pp-surface-elevated)] hover:text-[var(--pp-text-primary)]',
                      ].join(' ')}
                    >
                      <NavIcon name={item.icon} className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );

                  return (
                    <li key={item.path}>
                      {collapsed ? (
                        <Tooltip content={item.label} side="right">
                          {button}
                        </Tooltip>
                      ) : (
                        button
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Bottom account section */}
      <div className="border-t border-[var(--pp-border)] px-3 py-3">
        <ul className="space-y-1">
          {bottomRoutes.map((item) => {
            const isActive = pathname === item.path;
            const button = (
              <button
                type="button"
                onClick={() => navigate(item.path)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={[
                  'flex w-full items-center gap-2.5 rounded-[var(--pp-radius-md)] px-2.5 py-2 text-sm font-medium transition-colors duration-150',
                  collapsed ? 'justify-center' : 'justify-start',
                  isActive
                    ? 'bg-[var(--pp-accent-subtle)] text-[var(--pp-accent)]'
                    : 'text-[var(--pp-text-secondary)] hover:bg-[var(--pp-surface-elevated)] hover:text-[var(--pp-text-primary)]',
                ].join(' ')}
              >
                <NavIcon name={item.icon} className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );

            return (
              <li key={item.path}>
                {collapsed ? (
                  <Tooltip content={item.label} side="right">
                    {button}
                  </Tooltip>
                ) : (
                  button
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
