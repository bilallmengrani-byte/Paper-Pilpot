import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import { checkCurrentUserIsAdmin } from './repositoryService';

interface RepositoryContextValue {
  isAdmin: boolean;
  adminLoading: boolean;
  refreshAdminStatus: () => Promise<void>;
}

const RepositoryContext = createContext<RepositoryContextValue | null>(null);

export function RepositoryProvider({ children }: { children: ReactNode }) {
  const { user, authReady } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminLoading, setAdminLoading] = useState(true);

  const refreshAdminStatus = useCallback(async () => {
    if (!authReady) return;
    if (!user) {
      setIsAdmin(false);
      setAdminLoading(false);
      return;
    }
    setAdminLoading(true);
    try {
      const nextAdmin = await checkCurrentUserIsAdmin(user);
      setIsAdmin(nextAdmin);
    } finally {
      setAdminLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady) return;
    let active = true;
    checkCurrentUserIsAdmin(user)
      .then((nextAdmin) => {
        if (!active) return;
        setIsAdmin(nextAdmin);
        setAdminLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setIsAdmin(false);
        setAdminLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  return (
    <RepositoryContext.Provider value={{ isAdmin, adminLoading, refreshAdminStatus }}>
      {children}
    </RepositoryContext.Provider>
  );
}

export function useRepository(): RepositoryContextValue {
  const ctx = useContext(RepositoryContext);
  if (!ctx) {
    throw new Error('useRepository must be used within a RepositoryProvider.');
  }
  return ctx;
}
