import { useEffect } from 'react';
import { AppShell } from './components/layout/AppShell';
import { SkeletonPage } from './components/ui';
import { AuthView } from './features/auth/AuthView';
import { DashboardView } from './features/dashboard/DashboardView';
import { ExamSimulatorView } from './features/exam/ExamSimulatorView';
import { OnboardingView } from './features/onboarding/OnboardingView';
import { PapersLibraryView } from './features/papers/PapersLibraryView';
import { ProfileView } from './features/profile/ProfileView';
import { RepositoryView } from './features/repository/RepositoryView';
import { SettingsView } from './features/settings/SettingsView';
import { NotFoundView } from './features/shell/NotFoundView';
import { PlannedModuleView } from './features/shell/PlannedModuleView';
import { normalizePath } from './config/navigation';
import { AcademicProvider, useAcademic } from './lib/academic';
import { AuthProvider, useAuth } from './lib/auth';
import { RepositoryProvider } from './lib/repository';
import { ResourcesProvider } from './lib/resources';
import { RouterProvider, useRouter } from './lib/router';
import { ThemeProvider } from './lib/theme';

function ProtectedWorkspace() {
  const { pathname, currentRoute, isNavigating, navigate } = useRouter();
  const { user, profile, authReady } = useAuth();
  const { userSubjects, loading: academicLoading } = useAcademic();
  const normalizedPath = normalizePath(pathname);

  useEffect(() => {
    if (!authReady) return;
    if (!user && normalizedPath !== '/auth') {
      navigate('/auth');
    } else if (user && normalizedPath === '/auth') {
      if (
        profile &&
        !profile.onboardingCompleted &&
        !academicLoading &&
        userSubjects.length === 0
      ) {
        navigate('/onboarding');
      } else {
        navigate('/');
      }
    }
  }, [authReady, user, profile, academicLoading, userSubjects.length, normalizedPath, navigate]);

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

    if (normalizedPath === '/onboarding') {
      return <OnboardingView />;
    }

    if (!currentRoute) {
      return <NotFoundView pathname={pathname} />;
    }

    if (currentRoute.path === '/') {
      return <DashboardView />;
    }

    if (currentRoute.path === '/papers') {
      return <PapersLibraryView />;
    }

    if (currentRoute.path === '/repository') {
      return <RepositoryView />;
    }

    if (currentRoute.path === '/exam-simulator') {
      return <ExamSimulatorView />;
    }

    if (currentRoute.path === '/settings') {
      return <SettingsView />;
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
        <RepositoryProvider>
          <AcademicProvider>
            <ResourcesProvider>
              <RouterProvider>
                <ProtectedWorkspace />
              </RouterProvider>
            </ResourcesProvider>
          </AcademicProvider>
        </RepositoryProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
