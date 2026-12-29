import { APP_NAME } from '@paperpilot/shared';
import { Compass, Menu, Moon, Sun, User } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { useRouter } from '../../lib/router';
import { useTheme } from '../../lib/theme';
import { Tooltip } from '../ui';

export interface TopBarProps {
  onOpenMobileMenu: () => void;
  currentUser: FirebaseUser | null;
}

export function TopBar({ onOpenMobileMenu, currentUser }: TopBarProps) {
  const { currentRoute, navigate } = useRouter();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 flex h-[60px] shrink-0 items-center justify-between border-b border-[var(--pp-border)] bg-[var(--pp-surface)] px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 items-center justify-center rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] text-[var(--pp-text-secondary)] hover:bg-[var(--pp-surface-elevated)] hover:text-[var(--pp-text-primary)] md:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center gap-2 md:hidden"
          aria-label={`${APP_NAME} home`}
        >
          <Compass className="h-4 w-4 text-[var(--pp-accent)]" aria-hidden="true" />
          <span className="text-sm font-semibold tracking-wider text-[var(--pp-text-primary)] uppercase">
            {APP_NAME}
          </span>
        </button>

        <div className="hidden items-center gap-2 text-xs text-[var(--pp-text-muted)] md:flex">
          <span>{currentRoute ? currentRoute.sectionLabel : 'PaperPilot'}</span>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-[var(--pp-text-primary)]">
            {currentRoute ? currentRoute.label : 'Page not found'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Tooltip
          content={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          side="bottom"
        >
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="flex h-9 items-center gap-2 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] px-3 text-xs font-medium text-[var(--pp-text-secondary)] hover:border-[var(--pp-border-strong)] hover:text-[var(--pp-text-primary)]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
        </Tooltip>

        <button
          type="button"
          onClick={() => navigate('/profile')}
          aria-label="Open student profile"
          className="flex h-9 items-center gap-2 rounded-[var(--pp-radius-md)] border border-[var(--pp-border)] bg-[var(--pp-surface-elevated)] px-3 text-xs font-medium text-[var(--pp-text-primary)] hover:border-[var(--pp-border-strong)]"
        >
          <User className="h-4 w-4 text-[var(--pp-accent)]" aria-hidden="true" />
          <span className="hidden max-w-[140px] truncate sm:inline">
            {currentUser?.displayName || currentUser?.email || 'Account'}
          </span>
        </button>
      </div>
    </header>
  );
}
