import { useEffect } from 'react';
import { AppShell } from './components/layout/AppShell';
import { SkeletonPage } from './components/ui';
import { AuthView } from './features/auth/AuthView';
import { ProfileView } from './features/profile/ProfileView';
import { NotFoundView } from './features/shell/NotFoundView';
import { PlannedModuleView } from './features/shell/PlannedModuleView';
import { SettingsShellView } from './features/shell/SettingsShellView';
import { AuthProvider, useAuth } from './lib/auth';
import { RouterProvider, useRouter } from './lib/router';
import { ThemeProvider } from './lib/theme';

function ProtectedWorkspace() {
  const { pathname, currentRoute, isNavigating, navigate } = useRouter();
  const { user, authReady } = useAuth();

  useEffect(() => {
    if (!authReady) return;
    if (!user && pathname !== '/auth') {
      navigate('/auth');
    } else if (user && pathname === '/auth') {
      navigate('/');
    }
  }, [authReady, user, pathname, navigate]);

  if (!authReady) {
    return (
      <main className="mx-auto min-h-screen max-w-[1280px] bg-[var(--pp-bg)] px-6 py-10">
        <SkeletonPage />
      </main>
    );
  }

  if (!user) {
    return <AuthView />;
  }

  const renderContent = () => {
    if (isNavigating) {
      return <SkeletonPage />;
    }

    if (!currentRoute) {
      return <NotFoundView pathname={pathname} />;
    }

    if (currentRoute.path === '/settings') {
      return <SettingsShellView />;
    }

    if (currentRoute.path === '/profile') {
      return <ProfileView />;
    }

    return <PlannedModuleView route={currentRoute} />;
  };

  return <AppShell currentUser={user}>{renderContent()}</AppShell>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RouterProvider>
          <ProtectedWorkspace />
        </RouterProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
