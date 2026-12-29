import { useState, type ReactNode } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { ErrorBoundary } from '../ErrorBoundary';
import { MobileBottomNav, MobileDrawer } from './MobileNav';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

const SIDEBAR_STORAGE_KEY = 'paperpilot.sidebarCollapsed';

function readSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export interface AppShellProps {
  children: ReactNode;
  currentUser: FirebaseUser | null;
}

export function AppShell({ children, currentUser }: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => readSidebarCollapsed());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  return (
    <div className="flex min-h-screen bg-[var(--pp-bg)] text-[var(--pp-text-primary)]">
      <a href="#main-content" className="pp-skip-link">
        Skip to main content
      </a>

      <Sidebar collapsed={sidebarCollapsed} onToggleCollapse={toggleSidebar} />

      <MobileDrawer open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} currentUser={currentUser} />

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-6 pb-24 sm:px-6 md:px-8 md:pb-10"
        >
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
