import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { findRouteByPath, normalizePath, type AppRouteDefinition } from '../config/navigation';

interface RouterContextValue {
  pathname: string;
  currentRoute: AppRouteDefinition | undefined;
  isNavigating: boolean;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizePath(window.location.pathname) : '/',
  );
  const [isNavigating, setIsNavigating] = useState(false);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback(
    (to: string) => {
      const target = normalizePath(to);
      if (target === pathname) {
        return;
      }

      setIsNavigating(true);
      window.history.pushState(null, '', target);
      setPathname(target);

      window.requestAnimationFrame(() => {
        setIsNavigating(false);
        window.scrollTo({ top: 0 });
      });
    },
    [pathname],
  );

  const currentRoute = useMemo(() => findRouteByPath(pathname), [pathname]);

  const value = useMemo(
    () => ({
      pathname,
      currentRoute,
      isNavigating,
      navigate,
    }),
    [pathname, currentRoute, isNavigating, navigate],
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterContextValue {
  const context = useContext(RouterContext);
  if (!context) {
    throw new Error('useRouter must be used within a RouterProvider.');
  }
  return context;
}
